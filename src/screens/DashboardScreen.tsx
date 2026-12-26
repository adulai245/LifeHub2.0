import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  ArrowUpRight,
  Target,
  Wallet,
  CheckCircle2,
  Shield,
  ListTodo,
  Play,
  Pause,
  RotateCcw,
  GraduationCap,
  Eye,
  EyeOff,
} from 'lucide-react';
import { getActiveYear } from '../lib/storage';
import { calculateXp } from '../lib/xp';
import { useTodayStr, computeHabitStreaks } from '../lib/dateCounters';
import { isValuesHidden, toggleValuesHidden, formatMoney } from '../lib/privacy';
import WeeklyInsights from '../components/WeeklyInsights';
import TodayTimeline from '../components/TodayTimeline';
import heroTexture from '../assets/images/silver_hero_texture_1798052667119.jpg';

const FOCUS_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;

export default function DashboardScreen({ onNavigate }: { onNavigate: (tab: string) => void }) {
  const [currentYear, setCurrentYear] = useState(getActiveYear);
  const [habits, setHabits] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [hideValues, setHideValues] = useState<boolean>(isValuesHidden);

  // Focus Timer (Pomodoro)
  const todayStr = useTodayStr();
  const [timerMode, setTimerMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);
  const [focusSessionsToday, setFocusSessionsToday] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('lifehub_focus_sessions') || '{}');
      return Number(saved[todayStr]) || 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (timerMode === 'focus') {
            setFocusSessionsToday((count) => {
              const next = count + 1;
              try {
                const saved = JSON.parse(localStorage.getItem('lifehub_focus_sessions') || '{}');
                saved[todayStr] = next;
                localStorage.setItem('lifehub_focus_sessions', JSON.stringify(saved));
              } catch {
                // ignore
              }
              return next;
            });
            setTimerMode('break');
            return BREAK_SECONDS;
          } else {
            setTimerMode('focus');
            return FOCUS_SECONDS;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, timerMode, todayStr]);

  const loadData = () => {
    try {
      const h = JSON.parse(localStorage.getItem('lifehub_habits') || '[]');
      const t = JSON.parse(localStorage.getItem('lifehub_tasks') || '[]');
      const g = JSON.parse(localStorage.getItem('lifehub_goals') || '[]');
      const f = JSON.parse(localStorage.getItem('lifehub_finance_transactions') || '[]');
      setHabits(Array.isArray(h) ? h : []);
      setTasks(Array.isArray(t) ? t : []);
      setGoals(Array.isArray(g) ? g : []);
      setTransactions(Array.isArray(f) ? f : []);
      setCurrentYear(getActiveYear());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
    const syncPrivacy = () => setHideValues(isValuesHidden());
    window.addEventListener('lifehub_data_changed', loadData);
    window.addEventListener('lifehub_sync_completed', loadData);
    window.addEventListener('lifehub_year_changed', loadData);
    window.addEventListener('lifehub_privacy_changed', syncPrivacy);
    return () => {
      window.removeEventListener('lifehub_data_changed', loadData);
      window.removeEventListener('lifehub_sync_completed', loadData);
      window.removeEventListener('lifehub_year_changed', loadData);
      window.removeEventListener('lifehub_privacy_changed', syncPrivacy);
    };
  }, []);

  const { levelInfo, breakdown: xpBreakdown } = useMemo(
    () => calculateXp(habits, tasks, todayStr),
    [habits, tasks, todayStr]
  );

  const completedHabitsToday = habits.filter(
    (h) => Array.isArray(h?.datesCompleted) && h.datesCompleted.includes(todayStr)
  ).length;
  const habitPercent = habits.length > 0 ? Math.round((completedHabitsToday / habits.length) * 100) : 0;

  const pendingTasks = useMemo(() => {
    const prioW: Record<string, number> = { alta: 3, media: 2, baixa: 1 };
    return tasks
      .filter((t) => t?.status !== 'concluida' && !t?.completed)
      .sort((a, b) => (prioW[b.prioridade] || 0) - (prioW[a.prioridade] || 0));
  }, [tasks]);

  const balance = useMemo(() => {
    const inc = transactions
      .filter((t) => t?.type === 'receita')
      .reduce((s, t) => s + (Number.isFinite(Number(t?.amount)) ? Number(t.amount) : 0), 0);
    const exp = transactions
      .filter((t) => t?.type === 'despesa')
      .reduce((s, t) => s + (Number.isFinite(Number(t?.amount)) ? Number(t.amount) : 0), 0);
    return inc - exp;
  }, [transactions]);

  const handleToggleHabit = (id: string) => {
    const updated = habits.map((h) => {
      if (h.id !== id) return h;
      const dates = Array.isArray(h.datesCompleted) ? h.datesCompleted : [];
      const isDone = dates.includes(todayStr);
      const nextDates = isDone ? dates.filter((d: string) => d !== todayStr) : [...dates, todayStr];
      const { currentStreak, bestStreak } = computeHabitStreaks(nextDates, h.bestStreak || 0, todayStr);
      return { ...h, datesCompleted: nextDates, streak: currentStreak, currentStreak, bestStreak };
    });
    setHabits(updated);
    localStorage.setItem('lifehub_habits', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const handleToggleTask = (id: string) => {
    const updated = tasks.map((t) => {
      if (t.id !== id) return t;
      const nextStatus = t.status === 'concluida' ? 'pendente' : 'concluida';
      return { ...t, status: nextStatus, dataConclusao: nextStatus === 'concluida' ? todayStr : undefined };
    });
    setTasks(updated);
    localStorage.setItem('lifehub_tasks', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const switchTimerMode = (nextMode: 'focus' | 'break') => {
    setIsRunning(false);
    setTimerMode(nextMode);
    setSecondsLeft(nextMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
  };

  const formattedClock = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}`;
  const timerTotal = timerMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS;
  const timerPct = Math.round(((timerTotal - secondsLeft) / timerTotal) * 100);

  // Progress ring geometry
  const ringRadius = 34;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (habitPercent / 100) * ringCirc;

  const formattedDate = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <div className="flex flex-col gap-3.5 sm:gap-6 text-left">
      {/* Signature Deep Teal & Gold Hero Banner */}
      <section
        className="relative overflow-hidden rounded-2xl border p-4 sm:p-8 flex flex-row items-center justify-between gap-3 sm:gap-6"
        style={{
          borderColor: 'var(--border-strong)',
          backgroundColor: '#122E34',
        }}
      >
        <img
          src={heroTexture}
          alt="Textura metálica azul-petróleo"
          className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity"
          referrerPolicy="no-referrer"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(108deg, rgba(13,38,44,0.94) 0%, rgba(26,74,80,0.82) 55%, rgba(69,112,110,0.68) 100%)',
          }}
        />
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-20"
          style={{ background: 'radial-gradient(circle, #DFC77B 0%, transparent 68%)' }}
        />

        <div className="relative z-10 flex flex-col gap-1 sm:gap-2 min-w-0 max-w-xl">
          <p className="text-[11px] sm:text-xs font-medium text-zinc-200 capitalize truncate">
            {formattedDate} · {currentYear}
          </p>
          <h1 className="font-display text-lg sm:text-4xl font-semibold tracking-tight text-white leading-tight">
            Visão geral do seu dia
          </h1>
          <p className="hidden sm:block text-sm text-zinc-200/90 leading-relaxed max-w-md">
            Consistência, clareza financeira e foco reunidos em um ambiente de trabalho silencioso.
          </p>
          <p className="sm:hidden font-data text-[11px] text-zinc-200/90">
            {completedHabitsToday}/{habits.length} hábitos · {xpBreakdown.totalXpToday} XP hoje
          </p>
        </div>

        {/* Minimalist Daily Completion Ring */}
        <div className="relative z-10 flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="relative w-14 h-14 sm:w-20 sm:h-20 flex items-center justify-center">
            <svg className="w-14 h-14 sm:w-20 sm:h-20 -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="5"
                fill="none"
              />
              <circle
                cx="40"
                cy="40"
                r={ringRadius}
                stroke="#DFC77B"
                strokeWidth="5"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute font-data text-xs sm:text-base font-bold text-white">
              {habitPercent}%
            </span>
          </div>
          <div className="hidden sm:block text-white">
            <p className="font-data text-lg font-semibold leading-tight">
              {completedHabitsToday}/{habits.length}
            </p>
            <p className="text-xs text-zinc-200">Hábitos hoje</p>
            <p className="font-data text-[11px] text-zinc-300 mt-0.5">
              {xpBreakdown.totalXpToday} XP hoje
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
        <button
          onClick={() => onNavigate('habits')}
          className="silver-surface p-3 sm:p-5 text-left flex flex-col gap-1 sm:gap-2 cursor-pointer transition-colors hover:border-[var(--border-strong)]"
        >
          <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
            Hábitos concluídos
          </span>
          <span className="font-data text-lg sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {completedHabitsToday}
            <span className="text-xs sm:text-sm font-normal" style={{ color: 'var(--ink-muted)' }}>
              /{habits.length}
            </span>
          </span>
        </button>

        <button
          onClick={() => onNavigate('tasks')}
          className="silver-surface p-3 sm:p-5 text-left flex flex-col gap-1 sm:gap-2 cursor-pointer transition-colors hover:border-[var(--border-strong)]"
        >
          <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
            Tarefas abertas
          </span>
          <span className="font-data text-lg sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {pendingTasks.length}
          </span>
        </button>

        <div
          role="button"
          tabIndex={0}
          onClick={() => onNavigate('finances')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigate('finances');
            }
          }}
          className="silver-surface p-3 sm:p-5 text-left flex flex-col gap-1 sm:gap-2 cursor-pointer transition-colors hover:border-[var(--border-strong)]"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
              Saldo líquido
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleValuesHidden();
              }}
              className="w-5 h-5 sm:w-6 sm:h-6 rounded-md flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
              style={{ color: 'var(--ink-muted)' }}
              aria-label={hideValues ? 'Mostrar valores financeiros' : 'Ocultar valores financeiros'}
              title={hideValues ? 'Mostrar valores' : 'Ocultar valores'}
            >
              {hideValues ? <Eye size={12} /> : <EyeOff size={12} />}
            </button>
          </div>
          <span
            className="font-data text-base sm:text-2xl font-semibold truncate"
            style={{ color: hideValues || balance >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
          >
            {formatMoney(balance, hideValues)}
          </span>
        </div>

        <button
          onClick={() => onNavigate('mindset')}
          className="silver-surface p-3 sm:p-5 text-left flex flex-col gap-1 sm:gap-2 cursor-pointer transition-colors hover:border-[var(--border-strong)]"
        >
          <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
            Nível atual
          </span>
          <span className="font-data text-lg sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Nv. {levelInfo.level}
          </span>
        </button>
      </section>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-5">
        {/* Left Column: Chart, Priorities & Active Goals */}
        <div className="lg:col-span-7 flex flex-col gap-3.5 sm:gap-5">
          <WeeklyInsights habits={habits} tasks={tasks} onNavigate={onNavigate} />

          <TodayTimeline
            todayStr={todayStr}
            habits={habits}
            tasks={tasks}
            onToggleHabit={handleToggleHabit}
            onToggleTask={handleToggleTask}
            onNavigate={onNavigate}
          />

          {/* Top Priority Tasks */}
          <section className="silver-surface p-5 sm:p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                Prioridades de hoje
              </h3>
              <button
                onClick={() => onNavigate('tasks')}
                className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span>Ver tarefas</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {pendingTasks.length === 0 ? (
              <p className="text-sm py-3" style={{ color: 'var(--ink-muted)' }}>
                Todas as tarefas foram concluídas.
              </p>
            ) : (
              <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {pendingTasks.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleToggleTask(t.id)}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left cursor-pointer min-h-[44px]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md border shrink-0"
                        style={{ borderColor: 'var(--border-strong)' }}
                      />
                      <span className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                        {t.titulo ?? t.title}
                      </span>
                    </div>
                    <span
                      className="text-xs shrink-0 font-medium capitalize"
                      style={{ color: t.prioridade === 'alta' ? 'var(--ink-primary)' : 'var(--ink-muted)' }}
                    >
                      {t.prioridade || 'média'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Active Goals Summary */}
          <section className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                Metas em andamento
              </h3>
              <button
                onClick={() => onNavigate('goals')}
                className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span>Ver todas</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {goals.length === 0 ? (
              <p className="text-sm py-4" style={{ color: 'var(--ink-muted)' }}>
                Nenhuma meta cadastrada neste ciclo.
              </p>
            ) : (
              <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {goals.slice(0, 4).map((g) => {
                  const title = g.titulo ?? g.title ?? 'Objetivo';
                  const prog = Number.isFinite(Number(g.progressoAtual))
                    ? Number(g.progressoAtual)
                    : Number(g.progress) || 0;
                  const meta = Number.isFinite(Number(g.metaTotal)) && Number(g.metaTotal) > 0
                    ? Number(g.metaTotal)
                    : 100;
                  const pct = Math.max(0, Math.min(100, Math.round((prog / meta) * 100)));

                  return (
                    <div
                      key={g.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex flex-col gap-2"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                          {title}
                        </span>
                        <span className="font-data text-xs font-semibold shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                        <div
                          className="h-full rounded-full silver-bar transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Focus Timer, Quick Habit Checks & Direct Access */}
        <div className="lg:col-span-5 flex flex-col gap-3.5 sm:gap-5">
          {/* Focus Session Timer (Pomodoro) */}
          <section className="silver-surface p-3.5 sm:p-6 flex flex-col gap-3 sm:gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                  Sessão de foco
                </h3>
                <p className="text-xs font-data" style={{ color: 'var(--ink-muted)' }}>
                  {focusSessionsToday} {focusSessionsToday === 1 ? 'ciclo concluído' : 'ciclos concluídos'} hoje
                </p>
              </div>
              <div
                className="flex gap-1 p-0.5 rounded-lg border"
                style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
              >
                <button
                  onClick={() => switchTimerMode('focus')}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                  style={
                    timerMode === 'focus'
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--ink-primary)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  25m
                </button>
                <button
                  onClick={() => switchTimerMode('break')}
                  className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                  style={
                    timerMode === 'break'
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--ink-primary)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  5m
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="font-data text-4xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                {formattedClock}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsRunning((r) => !r)}
                  className="btn-primary h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isRunning ? <Pause size={14} /> : <Play size={14} />}
                  <span>{isRunning ? 'Pausar' : 'Iniciar'}</span>
                </button>
                <button
                  onClick={() => {
                    setIsRunning(false);
                    setSecondsLeft(timerMode === 'focus' ? FOCUS_SECONDS : BREAK_SECONDS);
                  }}
                  className="btn-secondary w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
                  aria-label="Reiniciar timer"
                >
                  <RotateCcw size={14} />
                </button>
              </div>
            </div>

            <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
              <div
                className="h-full rounded-full silver-bar transition-all duration-300"
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </section>

          {/* Today's Habits Quick Check */}
          <section className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                Hábitos de hoje
              </h3>
              <button
                onClick={() => onNavigate('habits')}
                className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <span>Gerenciar</span>
                <ArrowUpRight size={14} />
              </button>
            </div>

            {habits.length === 0 ? (
              <p className="text-sm py-4" style={{ color: 'var(--ink-muted)' }}>
                Nenhum hábito cadastrado.
              </p>
            ) : (
              <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {habits.slice(0, 6).map((h) => {
                  const isDone = Array.isArray(h.datesCompleted) && h.datesCompleted.includes(todayStr);
                  return (
                    <button
                      key={h.id}
                      onClick={() => handleToggleHabit(h.id)}
                      className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left cursor-pointer group min-h-[44px]"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors"
                          style={
                            isDone
                              ? {
                                  backgroundColor: 'var(--accent-solid)',
                                  borderColor: 'var(--accent-solid)',
                                  color: 'var(--accent-ink)',
                                }
                              : {
                                  borderColor: 'var(--border-strong)',
                                  backgroundColor: 'transparent',
                                }
                          }
                        >
                          {isDone && <Check size={12} strokeWidth={3} />}
                        </span>
                        <span
                          className={`text-sm truncate ${isDone ? 'line-through opacity-55' : 'font-medium'}`}
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {h.name}
                        </span>
                      </div>
                      <span className="font-data text-xs shrink-0" style={{ color: 'var(--ink-muted)' }}>
                        {h.time || ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Direct Module Access */}
          <section className="silver-surface p-5 sm:p-6 flex flex-col gap-2">
            <h3 className="text-base font-semibold tracking-tight mb-2" style={{ color: 'var(--ink-primary)' }}>
              Acesso rápido
            </h3>

            {[
              { id: 'learning', label: 'Aprendizado, módulos e flashcards', icon: GraduationCap },
              { id: 'habits', label: 'Rotinas e planejamento semanal', icon: CheckCircle2 },
              { id: 'tasks', label: 'Lista de tarefas e prazos', icon: ListTodo },
              { id: 'goals', label: 'Metas, visão, desejos e mente', icon: Target },
              { id: 'finances', label: 'Controle financeiro e compras', icon: Wallet },
              { id: 'mindset', label: 'Níveis, conquistas e reflexão', icon: Shield },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 -mx-3 rounded-xl text-left transition-colors cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04] min-h-[44px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon size={17} style={{ color: 'var(--ink-secondary)' }} className="shrink-0" />
                    <span className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                      {item.label}
                    </span>
                  </div>
                  <ArrowUpRight size={15} style={{ color: 'var(--ink-muted)' }} className="shrink-0" />
                </button>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
}
