import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Check,
  Trash2,
  X,
  CalendarDays,
  Pencil,
  Search,
  Flame,
  Trophy,
  CheckCircle2,
  Clock,
  CalendarRange,
  BookOpen,
  ShieldOff,
} from 'lucide-react';
import { PERSONAL_DEVELOPMENT_CATEGORIES, getCategoryById } from '../lib/categories';
import RoutineBlocks from '../components/RoutineBlocks';
import PersonalJournal from '../components/PersonalJournal';
import ViciosScreen from './ViciosScreen';
import WeeklyPlan from '../components/WeeklyPlan';
import HabitHistoryModal from '../components/HabitHistoryModal';
import ModernTabs from '../components/ModernTabs';
import { getTodayStr, useTodayStr, computeHabitStreaks } from '../lib/dateCounters';
import { triggerCompletionHaptic } from '../lib/haptics';

export interface Habit {
  id: string;
  name: string;
  frequency: string;
  time: string;
  categoria?: string;
  streak?: number;
  datesCompleted: string[];
  datesFailed?: string[];
  currentStreak?: number;
  bestStreak?: number;
  lastCompletedDate?: string | null;
}

const DEFAULT_HABITS: Habit[] = [
  { id: 'hb_1', name: 'Beber 2.5L de Água', frequency: 'diário', time: '07:00', categoria: 'saude_fisico', streak: 5, currentStreak: 5, bestStreak: 5, datesCompleted: [] },
  { id: 'hb_2', name: 'Treino de Força / Hipertrofia', frequency: 'diário', time: '08:00', categoria: 'saude_fisico', streak: 3, currentStreak: 3, bestStreak: 3, datesCompleted: [] },
  { id: 'hb_3', name: 'Leitura de 15 páginas', frequency: 'diário', time: '21:00', categoria: 'aprendizado_intelecto', streak: 12, currentStreak: 12, bestStreak: 12, datesCompleted: [] },
];

const getLastNDates = (n: number, todayStr: string): { dateStr: string; label: string; isToday: boolean }[] => {
  const dayLetters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const list: { dateStr: string; label: string; isToday: boolean }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(todayStr + 'T00:00:00');
    d.setDate(d.getDate() - i);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    const dateStr = d.toISOString().split('T')[0];
    list.push({
      dateStr,
      label: dayLetters[d.getDay()],
      isToday: i === 0,
    });
  }
  return list;
};

function normalizeHabitsList(raw: any[], todayStr: string): Habit[] {
  return raw.map((h: any) => {
    const datesCompleted = Array.isArray(h?.datesCompleted) ? h.datesCompleted : [];
    const prevBest = Number.isFinite(Number(h?.bestStreak)) ? Number(h.bestStreak) : 0;
    const computed = computeHabitStreaks(datesCompleted, prevBest, todayStr);
    return {
      ...h,
      categoria: h?.categoria ?? h?.category,
      datesCompleted,
      datesFailed: Array.isArray(h?.datesFailed) ? h.datesFailed : [],
      streak: computed.currentStreak,
      currentStreak: computed.currentStreak,
      bestStreak: computed.bestStreak,
    };
  });
}

export default function HabitsScreen() {
  const todayStr = useTodayStr();
  const [mode, setMode] = useState<'build' | 'weekly' | 'routine' | 'journal' | 'stop'>('build');
  const [habits, setHabits] = useState<Habit[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_habits');
      if (!saved) return DEFAULT_HABITS;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? normalizeHabitsList(parsed, getTodayStr()) : DEFAULT_HABITS;
    } catch {
      return DEFAULT_HABITS;
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Add / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newTime, setNewTime] = useState('08:00');
  const [newCategory, setNewCategory] = useState('saude_fisico');
  const [newFrequency, setNewFrequency] = useState('diário');

  // History calendar modal
  const [historyHabitId, setHistoryHabitId] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState<string | null>(null);

  const last7Days = useMemo(() => getLastNDates(7, todayStr), [todayStr]);

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_habits');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setHabits(normalizeHabitsList(parsed, todayStr));
      } catch {
        // ignore
      }
    };
    sync();
    window.addEventListener('lifehub_data_changed', sync);
    window.addEventListener('lifehub_sync_completed', sync);
    return () => {
      window.removeEventListener('lifehub_data_changed', sync);
      window.removeEventListener('lifehub_sync_completed', sync);
    };
  }, [todayStr]);

  const persistHabits = (next: Habit[]) => {
    setHabits(next);
    localStorage.setItem('lifehub_habits', JSON.stringify(next));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const openCreateModal = () => {
    setEditingHabitId(null);
    setNewName('');
    setNewTime('08:00');
    setNewCategory('saude_fisico');
    setNewFrequency('diário');
    setIsModalOpen(true);
  };

  const openEditModal = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setNewName(habit.name);
    setNewTime(habit.time || '08:00');
    setNewCategory(habit.categoria || 'saude_fisico');
    setNewFrequency(habit.frequency || 'diário');
    setIsModalOpen(true);
  };

  const handleToggleDate = (habitId: string, dateStr: string) => {
    const target = habits.find((h) => h.id === habitId);
    const wasDone = target ? Array.isArray(target.datesCompleted) && target.datesCompleted.includes(dateStr) : false;
    const next = habits.map((h) => {
      if (h.id !== habitId) return h;
      const dates = Array.isArray(h.datesCompleted) ? h.datesCompleted : [];
      const failed = Array.isArray(h.datesFailed) ? h.datesFailed : [];
      const isDone = dates.includes(dateStr);
      const newDates = isDone ? dates.filter((d) => d !== dateStr) : [...dates, dateStr];
      const newFailed = !isDone ? failed.filter((d) => d !== dateStr) : failed;
      const { currentStreak, bestStreak } = computeHabitStreaks(newDates, h.bestStreak || 0, todayStr);
      return {
        ...h,
        datesCompleted: newDates,
        datesFailed: newFailed,
        streak: currentStreak,
        currentStreak,
        bestStreak,
        lastCompletedDate: !isDone ? dateStr : h.lastCompletedDate,
      };
    });
    if (!wasDone) {
      const key = `${habitId}:${dateStr}`;
      setPulseKey(key);
      triggerCompletionHaptic('habit');
      window.setTimeout(() => setPulseKey((prev) => (prev === key ? null : prev)), 580);
    } else {
      triggerCompletionHaptic('undo');
    }
    persistHabits(next);
  };

  const handleToggleDateStatus = (habitId: string, dateStr: string, status: 'done' | 'failed' | 'clear') => {
    const next = habits.map((h) => {
      if (h.id !== habitId) return h;
      let dates = (Array.isArray(h.datesCompleted) ? h.datesCompleted : []).filter((d) => d !== dateStr);
      let failed = (Array.isArray(h.datesFailed) ? h.datesFailed : []).filter((d) => d !== dateStr);

      if (status === 'done') dates = [...dates, dateStr];
      if (status === 'failed') failed = [...failed, dateStr];

      const { currentStreak, bestStreak } = computeHabitStreaks(dates, h.bestStreak || 0, todayStr);
      return {
        ...h,
        datesCompleted: dates,
        datesFailed: failed,
        streak: currentStreak,
        currentStreak,
        bestStreak,
      };
    });
    persistHabits(next);
  };

  const handleSaveHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    if (editingHabitId) {
      const next = habits.map((h) =>
        h.id === editingHabitId
          ? {
              ...h,
              name: newName.trim(),
              time: newTime || '08:00',
              categoria: newCategory,
              frequency: newFrequency || 'diário',
            }
          : h
      );
      persistHabits(next);
    } else {
      const newH: Habit = {
        id: 'hb_' + Date.now(),
        name: newName.trim(),
        frequency: newFrequency || 'diário',
        time: newTime || '08:00',
        categoria: newCategory,
        streak: 0,
        currentStreak: 0,
        bestStreak: 0,
        datesCompleted: [],
        datesFailed: [],
      };
      persistHabits([newH, ...habits]);
    }

    setNewName('');
    setEditingHabitId(null);
    setIsModalOpen(false);
  };

  const handleDeleteHabit = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    persistHabits(habits.filter((h) => h.id !== id));
  };

  const filteredHabits = useMemo(() => {
    return habits
      .filter((h) => {
        if (categoryFilter !== 'all' && h.categoria !== categoryFilter) return false;
        if (searchQuery.trim() && !h.name.toLowerCase().includes(searchQuery.trim().toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }, [habits, categoryFilter, searchQuery]);

  const availableCategories = useMemo(() => {
    const ids = new Set(habits.map((h) => h.categoria).filter(Boolean) as string[]);
    return Array.from(ids);
  }, [habits]);

  const completedTodayCount = habits.filter(
    (h) => Array.isArray(h.datesCompleted) && h.datesCompleted.includes(todayStr)
  ).length;
  const progressPercent = habits.length > 0 ? Math.round((completedTodayCount / habits.length) * 100) : 0;

  const bestActiveStreak = habits.reduce((m, h) => Math.max(m, h.currentStreak ?? h.streak ?? 0), 0);
  const totalCheckins = habits.reduce((s, h) => s + (Array.isArray(h.datesCompleted) ? h.datesCompleted.length : 0), 0);

  const historyHabit = historyHabitId ? habits.find((h) => h.id === historyHabitId) || null : null;

  const tabs = [
    { id: 'build' as const, label: 'Hábitos', icon: CheckCircle2, count: habits.length },
    { id: 'routine' as const, label: 'Rotinas', icon: Clock },
    { id: 'weekly' as const, label: 'Semana', icon: CalendarRange },
    { id: 'journal' as const, label: 'Diário', icon: BookOpen },
    { id: 'stop' as const, label: 'Vícios', icon: ShieldOff },
  ];

  return (
    <div className="flex flex-col gap-6 text-left">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Dia a Dia
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Hábitos diários, sequências, blocos de rotina e planejamento semanal
          </p>
        </div>

        {mode === 'build' && (
          <button
            onClick={openCreateModal}
            className="btn-primary py-2.5 px-5 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus size={16} />
            <span>Novo hábito</span>
          </button>
        )}
      </header>

      <ModernTabs
        tabs={tabs}
        activeTab={mode}
        onChange={setMode}
        ariaLabel="Seções do Dia a Dia"
      />

      {mode === 'build' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Progress Overview Card */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <div className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
              <span className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                Progresso de hoje
              </span>
              <div className="flex items-baseline justify-between">
                <span className="font-data text-4xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {progressPercent}%
                </span>
                <span className="font-data text-sm" style={{ color: 'var(--ink-secondary)' }}>
                  {completedTodayCount} de {habits.length}
                </span>
              </div>
              <div className="w-full h-2 rounded-full overflow-hidden silver-track">
                <div
                  className="h-full rounded-full silver-bar transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                Toque nos dias da semana para marcar retroativamente ou abra o calendário completo de cada hábito.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="silver-surface p-4 flex flex-col gap-1">
                <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                  <Flame size={12} /> Maior sequência
                </span>
                <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {bestActiveStreak}d
                </span>
              </div>
              <div className="silver-surface p-4 flex flex-col gap-1">
                <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                  <Trophy size={12} /> Total de checks
                </span>
                <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {totalCheckins}
                </span>
              </div>
            </div>
          </aside>

          {/* Habits List & Controls */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            {/* Search & Category Filter */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--ink-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar hábito..."
                  className="input-field pl-9 text-xs py-2.5"
                />
              </div>
              {availableCategories.length > 0 && (
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="input-field text-xs py-2.5 sm:w-48"
                >
                  <option value="all">Todas as áreas</option>
                  {availableCategories.map((id) => {
                    const cat = getCategoryById(id);
                    return (
                      <option key={id} value={id}>
                        {cat.shortName || cat.name}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>

            <section className="silver-surface p-2 sm:p-3 flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredHabits.length === 0 ? (
                <div className="p-10 text-center flex flex-col items-center gap-3">
                  <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                    {habits.length === 0 ? 'Nenhum hábito cadastrado ainda.' : 'Nenhum hábito encontrado neste filtro.'}
                  </p>
                  {habits.length === 0 && (
                    <button
                      onClick={openCreateModal}
                      className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer"
                    >
                      Criar primeiro hábito
                    </button>
                  )}
                </div>
              ) : (
                filteredHabits.map((habit) => {
                  const isDone = Array.isArray(habit.datesCompleted) && habit.datesCompleted.includes(todayStr);
                  const catObj = habit.categoria ? getCategoryById(habit.categoria) : null;
                  const streakVal = habit.currentStreak ?? habit.streak ?? 0;

                  const isTodayPulsing = pulseKey === `${habit.id}:${todayStr}`;

                  return (
                    <div
                      key={habit.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-3.5 py-3.5 rounded-xl transition-all duration-200 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] ${
                        isTodayPulsing ? 'row-complete-flash' : ''
                      }`}
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleDate(habit.id, todayStr)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer min-h-[44px] active:scale-[0.985] transition-transform duration-150"
                      >
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all duration-200 ${
                            isTodayPulsing ? 'check-pop check-ripple' : ''
                          }`}
                          style={
                            isDone
                              ? {
                                  backgroundColor: 'var(--accent-solid)',
                                  borderColor: 'var(--accent-solid)',
                                  color: 'var(--accent-ink)',
                                }
                              : {
                                  borderColor: 'var(--border-strong)',
                                }
                          }
                        >
                          {isDone && <Check size={13} strokeWidth={3} />}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4
                            className={`text-sm truncate transition-all duration-200 ${isDone ? 'line-through opacity-50' : 'font-medium'}`}
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {habit.name}
                          </h4>
                          <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
                            {catObj ? `${catObj.shortName || catObj.name} · ` : ''}
                            <span className="font-data">{habit.time}</span> · {habit.frequency} ·{' '}
                            <span className="font-data font-medium" style={{ color: 'var(--ink-secondary)' }}>
                              {streakVal}d seguidos
                            </span>
                          </p>
                        </div>
                      </button>

                      {/* 7-Day Mini Strip + Actions */}
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 pl-8 sm:pl-0 shrink-0">
                        <div className="flex items-center gap-1" aria-label="Últimos 7 dias">
                          {last7Days.map((day) => {
                            const doneDay = Array.isArray(habit.datesCompleted) && habit.datesCompleted.includes(day.dateStr);
                            const failedDay = Array.isArray(habit.datesFailed) && habit.datesFailed.includes(day.dateStr);
                            const isDayPulsing = pulseKey === `${habit.id}:${day.dateStr}`;
                            return (
                              <button
                                key={day.dateStr}
                                type="button"
                                onClick={() => handleToggleDate(habit.id, day.dateStr)}
                                title={`${day.dateStr} — toque para alternar`}
                                className={`w-6 h-6 rounded-md text-[10px] font-data font-semibold flex items-center justify-center transition-all duration-150 cursor-pointer border active:scale-90 ${
                                  isDayPulsing ? 'check-pop check-ripple' : ''
                                }`}
                                style={
                                  doneDay
                                    ? {
                                        backgroundColor: 'var(--accent-solid)',
                                        borderColor: 'var(--accent-solid)',
                                        color: 'var(--accent-ink)',
                                      }
                                    : failedDay
                                      ? {
                                          backgroundColor: 'var(--status-danger-bg)',
                                          borderColor: 'var(--status-danger)',
                                          color: 'var(--status-danger)',
                                        }
                                      : {
                                          backgroundColor: 'var(--bg-track)',
                                          borderColor: day.isToday ? 'var(--border-strong)' : 'transparent',
                                          color: 'var(--ink-muted)',
                                        }
                                }
                              >
                                {day.label}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={() => setHistoryHabitId(habit.id)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--ink-secondary)' }}
                            aria-label="Ver histórico"
                            title="Calendário e histórico"
                          >
                            <CalendarDays size={14} />
                          </button>
                          <button
                            onClick={() => openEditModal(habit)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--ink-secondary)' }}
                            aria-label="Editar hábito"
                            title="Editar"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={(e) => handleDeleteHabit(habit.id, e)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                            style={{ color: 'var(--ink-muted)' }}
                            aria-label="Excluir hábito"
                            title="Excluir"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </div>
        </div>
      ) : mode === 'weekly' ? (
        <WeeklyPlan />
      ) : mode === 'routine' ? (
        <RoutineBlocks />
      ) : mode === 'journal' ? (
        <PersonalJournal />
      ) : (
        <ViciosScreen />
      )}

      {/* Modal Criar / Editar Hábito */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {editingHabitId ? 'Editar hábito' : 'Novo hábito'}
              </h4>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveHabit} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  Nome
                </label>
                <input
                  type="text"
                  placeholder="Ex: Leitura de 20 páginas"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="input-field text-sm"
                  autoFocus
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  Área
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="input-field text-sm"
                >
                  {PERSONAL_DEVELOPMENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    Horário
                  </label>
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="input-field text-sm font-data"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    Frequência
                  </label>
                  <select
                    value={newFrequency}
                    onChange={(e) => setNewFrequency(e.target.value)}
                    className="input-field text-sm"
                  >
                    <option value="diário">Diário</option>
                    <option value="seg–sex">Seg–Sex</option>
                    <option value="3x/semana">3x/semana</option>
                    <option value="semanal">Semanal</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 btn-secondary py-2.5 px-4 rounded-xl text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 btn-primary py-2.5 px-4 rounded-xl text-sm cursor-pointer"
                >
                  {editingHabitId ? 'Salvar alterações' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Interactive Calendar History Modal */}
      <HabitHistoryModal
        habit={historyHabit}
        isOpen={Boolean(historyHabit)}
        onClose={() => setHistoryHabitId(null)}
        onToggleDateStatus={handleToggleDateStatus}
        onEditHabit={(h) => openEditModal(h)}
      />
    </div>
  );
}
