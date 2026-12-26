import React, { useState, useEffect, useMemo } from 'react';
import { Save, Check, ChevronLeft, ChevronRight, CalendarDays, CalendarRange, TrendingUp } from 'lucide-react';
import ModernTabs from './ModernTabs';
import { getActiveYear } from '../lib/storage';
import { getTodayStr, addDaysToDateStr } from '../lib/dateCounters';

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

interface PillarScores {
  disciplina: number;
  estudos: number;
  financas: number;
  energia: number;
}

interface MonthlyReflectionData {
  memoravel: string;
  aprendizado: string;
  melhorar: string;
  score?: number;
  pillars?: PillarScores;
}

interface WeeklyReviewData {
  vitoria: string;
  obstaculo: string;
  licao: string;
  prioridade: string;
  score: number;
  pillars: PillarScores;
  updatedAt: number;
}

const DEFAULT_PILLARS: PillarScores = {
  disciplina: 7,
  estudos: 7,
  financas: 7,
  energia: 7,
};

function getMondayOfDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getWeekDates(mondayStr: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysToDateStr(mondayStr, i));
}

function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function safeReadArray(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ScoreSelector({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (score: number) => void;
  label: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
          {label}
        </span>
        <span className="font-data text-sm font-bold" style={{ color: 'var(--ink-primary)' }}>
          {value}/10
        </span>
      </div>
      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }, (_, idx) => {
          const n = idx + 1;
          const active = n === value;
          const filled = n <= value;
          return (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className="h-9 rounded-lg font-data text-xs font-semibold transition-all cursor-pointer border"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-solid)',
                      borderColor: 'var(--accent-solid)',
                      color: 'var(--accent-ink)',
                    }
                  : filled
                    ? {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }
                    : {
                        backgroundColor: 'var(--bg-track)',
                        borderColor: 'transparent',
                        color: 'var(--ink-muted)',
                      }
              }
              aria-label={`Nota ${n}`}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PillarGrid({
  pillars,
  onChange,
}: {
  pillars: PillarScores;
  onChange: (next: PillarScores) => void;
}) {
  const rows: { key: keyof PillarScores; label: string }[] = [
    { key: 'disciplina', label: 'Disciplina' },
    { key: 'estudos', label: 'Estudos' },
    { key: 'financas', label: 'Finanças' },
    { key: 'energia', label: 'Energia' },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {rows.map((row) => (
        <div
          key={row.key}
          className="p-3 rounded-xl border flex flex-col gap-1.5"
          style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              {row.label}
            </span>
            <span className="font-data text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              {pillars[row.key]}/10
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            value={pillars[row.key]}
            onChange={(e) => onChange({ ...pillars, [row.key]: Number(e.target.value) })}
            className="w-full accent-neutral-700 dark:accent-neutral-200 cursor-pointer"
            aria-label={`Nota de ${row.label}`}
          />
        </div>
      ))}
    </div>
  );
}

export default function MonthlyReflection() {
  const [mode, setMode] = useState<'weekly' | 'monthly'>('weekly');
  const [currentYear, setCurrentYear] = useState<number>(getActiveYear);
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth());
  const [selectedMonday, setSelectedMonday] = useState<string>(() => getMondayOfDate(getTodayStr()));
  const [dataTick, setDataTick] = useState(0);

  const [weeklyReviews, setWeeklyReviews] = useState<Record<string, WeeklyReviewData>>(() => {
    try {
      const saved = localStorage.getItem('lifehub_weekly_reviews');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [reflections, setReflections] = useState<Record<string, MonthlyReflectionData>>(() => {
    try {
      const saved = localStorage.getItem('lifehub_monthly_reflections');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const handleYearChange = () => setCurrentYear(getActiveYear());
    const handleDataSync = () => {
      try {
        const wRaw = localStorage.getItem('lifehub_weekly_reviews');
        if (wRaw) setWeeklyReviews(JSON.parse(wRaw));
        const mRaw = localStorage.getItem('lifehub_monthly_reflections');
        if (mRaw) setReflections(JSON.parse(mRaw));
      } catch {
        // ignore
      }
      setDataTick((t) => t + 1);
    };
    window.addEventListener('lifehub_year_changed', handleYearChange);
    window.addEventListener('lifehub_sync_completed', handleDataSync);
    window.addEventListener('lifehub_data_changed', handleDataSync);
    return () => {
      window.removeEventListener('lifehub_year_changed', handleYearChange);
      window.removeEventListener('lifehub_sync_completed', handleDataSync);
      window.removeEventListener('lifehub_data_changed', handleDataSync);
    };
  }, []);

  // Weekly form state
  const currentWeekly = weeklyReviews[selectedMonday];
  const [wVitoria, setWVitoria] = useState(currentWeekly?.vitoria || '');
  const [wObstaculo, setWObstaculo] = useState(currentWeekly?.obstaculo || '');
  const [wLicao, setWLicao] = useState(currentWeekly?.licao || '');
  const [wPrioridade, setWPrioridade] = useState(currentWeekly?.prioridade || '');
  const [wScore, setWScore] = useState(currentWeekly?.score || 7);
  const [wPillars, setWPillars] = useState<PillarScores>(currentWeekly?.pillars || { ...DEFAULT_PILLARS });

  useEffect(() => {
    const w = weeklyReviews[selectedMonday];
    setWVitoria(w?.vitoria || '');
    setWObstaculo(w?.obstaculo || '');
    setWLicao(w?.licao || '');
    setWPrioridade(w?.prioridade || '');
    setWScore(Number.isFinite(w?.score) ? w.score : 7);
    setWPillars(w?.pillars ? { ...DEFAULT_PILLARS, ...w.pillars } : { ...DEFAULT_PILLARS });
  }, [selectedMonday, weeklyReviews]);

  // Monthly form state
  const reflectionKey = `${currentYear}_${selectedMonth}`;
  const currentMonthly = reflections[reflectionKey];
  const [memoravel, setMemoravel] = useState(currentMonthly?.memoravel || '');
  const [aprendizado, setAprendizado] = useState(currentMonthly?.aprendizado || '');
  const [melhorar, setMelhorar] = useState(currentMonthly?.melhorar || '');
  const [mScore, setMScore] = useState(currentMonthly?.score || 7);
  const [mPillars, setMPillars] = useState<PillarScores>(currentMonthly?.pillars || { ...DEFAULT_PILLARS });

  useEffect(() => {
    const d = reflections[reflectionKey];
    setMemoravel(d?.memoravel || '');
    setAprendizado(d?.aprendizado || '');
    setMelhorar(d?.melhorar || '');
    setMScore(Number.isFinite(d?.score) ? Number(d.score) : 7);
    setMPillars(d?.pillars ? { ...DEFAULT_PILLARS, ...d.pillars } : { ...DEFAULT_PILLARS });
  }, [reflectionKey, reflections]);

  const [savedToast, setSavedToast] = useState(false);

  const showSaved = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleSaveWeekly = () => {
    const updated: Record<string, WeeklyReviewData> = {
      ...weeklyReviews,
      [selectedMonday]: {
        vitoria: wVitoria.trim(),
        obstaculo: wObstaculo.trim(),
        licao: wLicao.trim(),
        prioridade: wPrioridade.trim(),
        score: wScore,
        pillars: wPillars,
        updatedAt: Date.now(),
      },
    };
    setWeeklyReviews(updated);
    localStorage.setItem('lifehub_weekly_reviews', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
    showSaved();
  };

  const handleSaveMonthly = () => {
    const updated: Record<string, MonthlyReflectionData> = {
      ...reflections,
      [reflectionKey]: {
        memoravel: memoravel.trim(),
        aprendizado: aprendizado.trim(),
        melhorar: melhorar.trim(),
        score: mScore,
        pillars: mPillars,
      },
    };
    setReflections(updated);
    localStorage.setItem('lifehub_monthly_reflections', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
    showSaved();
  };

  // Automatic stats for selected week
  const weekDates = useMemo(() => getWeekDates(selectedMonday), [selectedMonday]);
  const weekSet = useMemo(() => new Set(weekDates), [weekDates]);
  const weekStats = useMemo(() => {
    const habits = safeReadArray('lifehub_habits');
    const tasks = safeReadArray('lifehub_tasks');
    const sessions = safeReadArray('lifehub_learning_sessions');
    const txs = safeReadArray('lifehub_finance_transactions');

    const totalPossible = habits.length * 7;
    const habitChecks = habits.reduce((sum, h) => {
      const done = Array.isArray(h?.datesCompleted) ? h.datesCompleted : [];
      return sum + done.filter((d: string) => weekSet.has(d)).length;
    }, 0);
    const habitPct = totalPossible > 0 ? Math.round((habitChecks / totalPossible) * 100) : 0;

    const tasksDone = tasks.filter(
      (t) => t?.status === 'concluida' && weekSet.has(t?.dataConclusao || t?.data)
    ).length;

    const studyMinutes = sessions
      .filter((s) => weekSet.has(s?.date))
      .reduce((sum, s) => sum + (Number(s?.minutes) || 0), 0);

    const expenses = txs
      .filter((tx) => tx?.type === 'despesa' && weekSet.has(tx?.date))
      .reduce((sum, tx) => sum + (Number(tx?.amount) || 0), 0);
    const income = txs
      .filter((tx) => tx?.type === 'receita' && weekSet.has(tx?.date))
      .reduce((sum, tx) => sum + (Number(tx?.amount) || 0), 0);

    return { habitPct, habitChecks, totalPossible, tasksDone, studyMinutes, expenses, income };
  }, [weekSet, dataTick]);

  // Automatic stats for selected month
  const monthPrefix = `${currentYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
  const monthStats = useMemo(() => {
    const habits = safeReadArray('lifehub_habits');
    const tasks = safeReadArray('lifehub_tasks');
    const sessions = safeReadArray('lifehub_learning_sessions');
    const txs = safeReadArray('lifehub_finance_transactions');

    const habitChecks = habits.reduce((sum, h) => {
      const done = Array.isArray(h?.datesCompleted) ? h.datesCompleted : [];
      return sum + done.filter((d: string) => typeof d === 'string' && d.startsWith(monthPrefix)).length;
    }, 0);

    const tasksDone = tasks.filter(
      (t) => t?.status === 'concluida' && String(t?.dataConclusao || t?.data || '').startsWith(monthPrefix)
    ).length;

    const studyMinutes = sessions
      .filter((s) => String(s?.date || '').startsWith(monthPrefix))
      .reduce((sum, s) => sum + (Number(s?.minutes) || 0), 0);

    const income = txs
      .filter((tx) => tx?.type === 'receita' && String(tx?.date || '').startsWith(monthPrefix))
      .reduce((sum, tx) => sum + (Number(tx?.amount) || 0), 0);
    const expenses = txs
      .filter((tx) => tx?.type === 'despesa' && String(tx?.date || '').startsWith(monthPrefix))
      .reduce((sum, tx) => sum + (Number(tx?.amount) || 0), 0);

    return { habitChecks, tasksDone, studyMinutes, net: income - expenses };
  }, [monthPrefix, dataTick]);

  const recentWeeklyHistory = useMemo(() => {
    return (Object.entries(weeklyReviews) as [string, WeeklyReviewData][])
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8)
      .map(([monday, data]) => ({ monday, score: Number(data?.score) || 0 }));
  }, [weeklyReviews]);

  const filledMonthsCount = MONTH_NAMES.filter((_, idx) => {
    const d = reflections[`${currentYear}_${idx}`];
    return d && (d.memoravel || d.aprendizado || d.melhorar || d.score);
  }).length;

  const avgMonthScore = useMemo(() => {
    const scores = MONTH_NAMES.map((_, idx) => reflections[`${currentYear}_${idx}`]?.score).filter(
      (s): s is number => Number.isFinite(Number(s)) && Number(s) > 0
    );
    if (scores.length === 0) return null;
    return (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
  }, [reflections, currentYear]);

  const weekEnd = weekDates[6];
  const isCurrentWeek = selectedMonday === getMondayOfDate(getTodayStr());

  return (
    <div className="flex flex-col gap-5 text-left">
      <ModernTabs
        tabs={[
          { id: 'weekly', label: 'Revisão semanal', icon: CalendarDays, count: Object.keys(weeklyReviews).length },
          { id: 'monthly', label: 'Revisão mensal', icon: CalendarRange, count: filledMonthsCount },
        ]}
        activeTab={mode}
        onChange={setMode}
        size="sm"
        ariaLabel="Tipo de revisão guiada"
      />

      {mode === 'weekly' ? (
        <>
          {/* Week Selector */}
          <div className="silver-surface p-3.5 sm:p-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedMonday(addDaysToDateStr(selectedMonday, -7))}
              className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
              aria-label="Semana anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="text-center">
              <p className="text-sm sm:text-base font-semibold font-data" style={{ color: 'var(--ink-primary)' }}>
                {formatShortDate(selectedMonday)} – {formatShortDate(weekEnd)}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {isCurrentWeek ? 'Semana atual' : 'Semana anterior'} · {weeklyReviews[selectedMonday] ? `Nota ${weeklyReviews[selectedMonday].score}/10` : 'Pendente'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMonday(addDaysToDateStr(selectedMonday, 7))}
              className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
              aria-label="Próxima semana"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Automatic Weekly Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Hábitos</span>
              <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {weekStats.habitPct}%
              </span>
              <span className="text-[10px] font-data" style={{ color: 'var(--ink-muted)' }}>
                {weekStats.habitChecks} check-ins
              </span>
            </div>
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Tarefas</span>
              <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {weekStats.tasksDone}
              </span>
              <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                concluídas
              </span>
            </div>
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Estudos</span>
              <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {Math.round((weekStats.studyMinutes / 60) * 10) / 10}h
              </span>
              <span className="text-[10px] font-data" style={{ color: 'var(--ink-muted)' }}>
                {weekStats.studyMinutes} min
              </span>
            </div>
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Saldo semanal</span>
              <span
                className="font-data text-lg font-semibold"
                style={{
                  color:
                    weekStats.income - weekStats.expenses >= 0
                      ? 'var(--status-positive)'
                      : 'var(--status-danger)',
                }}
              >
                {(weekStats.income - weekStats.expenses).toLocaleString('pt-BR')}
              </span>
              <span className="text-[10px] font-data" style={{ color: 'var(--ink-muted)' }}>
                -{weekStats.expenses.toLocaleString('pt-BR')} saídas
              </span>
            </div>
          </div>

          {/* Weekly Form */}
          <div className="silver-surface p-5 sm:p-6 flex flex-col gap-5">
            <div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Revisão semanal guiada
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Avalie sua execução real e defina o foco da próxima semana.
              </p>
            </div>

            <ScoreSelector label="Nota geral da semana" value={wScore} onChange={setWScore} />

            <PillarGrid pillars={wPillars} onChange={setWPillars} />

            <div className="flex flex-col gap-3.5 pt-1">
              {[
                { label: 'Maior vitória da semana', val: wVitoria, set: setWVitoria, ph: 'O que você concluiu que deu mais orgulho?' },
                { label: 'O que travou ou drenou energia?', val: wObstaculo, set: setWObstaculo, ph: 'Distrações, adiamentos ou gargalos que surgiram...' },
                { label: 'Principal aprendizado', val: wLicao, set: setWLicao, ph: 'Qual ajuste prático você leva desta semana?' },
                { label: 'Prioridade nº 1 da próxima semana', val: wPrioridade, set: setWPrioridade, ph: 'Se você só pudesse vencer uma coisa semana que vem...' },
              ].map((q, idx) => (
                <div key={q.label} className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                    <span
                      className="w-5 h-5 rounded-md font-data text-[11px] flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }}
                    >
                      {idx + 1}
                    </span>
                    {q.label}
                  </label>
                  <textarea
                    value={q.val}
                    onChange={(e) => q.set(e.target.value)}
                    placeholder={q.ph}
                    rows={2}
                    className="input-field text-sm resize-none"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              {savedToast && (
                <span className="text-xs font-medium" style={{ color: 'var(--status-positive)' }}>
                  Revisão salva.
                </span>
              )}
              <button
                type="button"
                onClick={handleSaveWeekly}
                className="btn-primary py-2.5 px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {savedToast ? <Check size={15} /> : <Save size={15} />}
                <span>{savedToast ? 'Registrado' : 'Salvar revisão semanal'}</span>
              </button>
            </div>
          </div>

          {/* Weekly Score Evolution */}
          {recentWeeklyHistory.length > 0 && (
            <div className="silver-surface p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp size={15} style={{ color: 'var(--ink-secondary)' }} />
                <h4 className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Evolução das notas semanais
                </h4>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 items-end h-24 pt-2">
                {recentWeeklyHistory.map((item) => (
                  <button
                    key={item.monday}
                    type="button"
                    onClick={() => setSelectedMonday(item.monday)}
                    className="flex flex-col items-center gap-1 h-full justify-end cursor-pointer group"
                  >
                    <span className="font-data text-[10px] font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {item.score}
                    </span>
                    <div className="w-full max-w-[28px] h-14 rounded-md overflow-hidden flex items-end silver-track">
                      <div
                        className="w-full rounded-md silver-bar transition-all"
                        style={{ height: `${Math.max(10, item.score * 10)}%` }}
                      />
                    </div>
                    <span className="font-data text-[9px]" style={{ color: 'var(--ink-muted)' }}>
                      {formatShortDate(item.monday)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Month Selector Header */}
          <div className="silver-surface p-3.5 sm:p-4 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedMonth((prev) => Math.max(0, prev - 1))}
              disabled={selectedMonth === 0}
              className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-30 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
              aria-label="Mês anterior"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="text-center">
              <p className="text-sm sm:text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {MONTH_NAMES[selectedMonth]} de {currentYear}
              </p>
              <p className="text-[11px] font-data" style={{ color: 'var(--ink-muted)' }}>
                {filledMonthsCount}/12 meses registrados{avgMonthScore ? ` · Média ${avgMonthScore}/10` : ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedMonth((prev) => Math.min(11, prev + 1))}
              disabled={selectedMonth === 11}
              className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-30 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
              aria-label="Próximo mês"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Year Month Mini Strip */}
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
            {MONTH_NAMES.map((name, idx) => {
              const d = reflections[`${currentYear}_${idx}`];
              const hasContent = Boolean(d && (d.memoravel || d.aprendizado || d.melhorar || d.score));
              const isActive = selectedMonth === idx;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setSelectedMonth(idx)}
                  className="py-1.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer border flex flex-col items-center leading-tight"
                  style={
                    isActive
                      ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                      : hasContent
                        ? { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--ink-primary)' }
                        : { backgroundColor: 'var(--bg-track)', borderColor: 'transparent', color: 'var(--ink-muted)' }
                  }
                >
                  <span>{name.slice(0, 3)}</span>
                  {d?.score ? <span className="font-data text-[9px] opacity-80">{d.score}</span> : null}
                </button>
              );
            })}
          </div>

          {/* Automatic Monthly Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Check-ins</span>
              <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {monthStats.habitChecks}
              </span>
            </div>
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Tarefas</span>
              <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {monthStats.tasksDone}
              </span>
            </div>
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Estudos</span>
              <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {Math.round((monthStats.studyMinutes / 60) * 10) / 10}h
              </span>
            </div>
            <div className="silver-surface p-3.5 flex flex-col gap-0.5">
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Saldo do mês</span>
              <span
                className="font-data text-lg font-semibold"
                style={{ color: monthStats.net >= 0 ? 'var(--status-positive)' : 'var(--status-danger)' }}
              >
                {monthStats.net.toLocaleString('pt-BR')}
              </span>
            </div>
          </div>

          {/* Monthly Guided Form */}
          <div className="silver-surface p-5 sm:p-6 flex flex-col gap-5">
            <div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Prestação de contas mensal
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                Dê uma nota ao seu mês e responda às três perguntas essenciais de evolução.
              </p>
            </div>

            <ScoreSelector label="Nota geral do mês" value={mScore} onChange={setMScore} />

            <PillarGrid pillars={mPillars} onChange={setMPillars} />

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                <span
                  className="w-5 h-5 rounded-md font-data text-[11px] flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }}
                >
                  1
                </span>
                Momento memorável do mês
              </label>
              <textarea
                value={memoravel}
                onChange={(e) => setMemoravel(e.target.value)}
                placeholder="Qual foi a maior vitória, experiência ou conquista deste mês?"
                rows={3}
                className="input-field text-sm resize-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                <span
                  className="w-5 h-5 rounded-md font-data text-[11px] flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }}
                >
                  2
                </span>
                O que eu aprendi de mais valioso?
              </label>
              <textarea
                value={aprendizado}
                onChange={(e) => setAprendizado(e.target.value)}
                placeholder="Lições práticas, insights de leitura ou erros convertidos em clareza..."
                rows={3}
                className="input-field text-sm resize-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--ink-primary)' }}>
                <span
                  className="w-5 h-5 rounded-md font-data text-[11px] flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }}
                >
                  3
                </span>
                O que vou melhorar no próximo mês?
              </label>
              <textarea
                value={melhorar}
                onChange={(e) => setMelhorar(e.target.value)}
                placeholder="Ajuste de rotina, foco ou meta prioritária para o próximo ciclo..."
                rows={3}
                className="input-field text-sm resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              {savedToast && (
                <span className="text-xs font-medium" style={{ color: 'var(--status-positive)' }}>
                  Reflexão salva.
                </span>
              )}
              <button
                type="button"
                onClick={handleSaveMonthly}
                className="btn-primary py-2.5 px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {savedToast ? <Check size={15} /> : <Save size={15} />}
                <span>{savedToast ? 'Registrado' : 'Salvar reflexão mensal'}</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
