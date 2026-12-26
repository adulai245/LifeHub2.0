import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Edit2, X, Check, CalendarDays } from 'lucide-react';
import WeeklyPlan from './WeeklyPlan';
import HabitHistoryModal from './HabitHistoryModal';
import { Habit } from '../screens/HabitsScreen';
import { getTodayStr, useTodayStr, computeHabitStreaks } from '../lib/dateCounters';

export interface RoutineItem {
  id: string;
  title: string;
  timeSlot: 'matinal' | 'tarde' | 'noturna';
  startTime?: string;
  datesCompleted: string[];
  datesFailed?: string[];
  createdAt?: number;
}

const DEFAULT_ROUTINES: RoutineItem[] = [
  { id: 'rt_1', title: 'Oração & Meditação de Clareza', timeSlot: 'matinal', startTime: '06:00', datesCompleted: [], datesFailed: [] },
  { id: 'rt_2', title: 'Treino de Força / Cardio', timeSlot: 'matinal', startTime: '06:45', datesCompleted: [], datesFailed: [] },
  { id: 'rt_3', title: 'Higiene pessoal & Café nutritivo', timeSlot: 'matinal', startTime: '07:45', datesCompleted: [], datesFailed: [] },
  { id: 'rt_4', title: 'Bloco de Trabalho Profundo (Deep Work)', timeSlot: 'tarde', startTime: '14:00', datesCompleted: [], datesFailed: [] },
  { id: 'rt_5', title: 'Leitura de 15 páginas', timeSlot: 'noturna', startTime: '21:00', datesCompleted: [], datesFailed: [] },
  { id: 'rt_6', title: 'Higiene & Preparação do dia seguinte', timeSlot: 'noturna', startTime: '22:00', datesCompleted: [], datesFailed: [] },
];

export default function RoutineBlocks() {
  const [activeTab, setActiveTab] = useState<'blocos' | 'historico' | 'semanal'>('blocos');

  const [routines, setRoutines] = useState<RoutineItem[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_routine_blocks');
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed)
          ? parsed.map((item: any) => ({
              ...item,
              datesCompleted: Array.isArray(item.datesCompleted)
                ? item.datesCompleted
                : item.completedToday
                  ? [getTodayStr()]
                  : [],
              datesFailed: Array.isArray(item.datesFailed) ? item.datesFailed : [],
            }))
          : DEFAULT_ROUTINES;
      }
      return DEFAULT_ROUTINES;
    } catch {
      return DEFAULT_ROUTINES;
    }
  });

  const [selectedRoutineForHistory, setSelectedRoutineForHistory] = useState<RoutineItem | null>(null);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RoutineItem | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newSlot, setNewSlot] = useState<'matinal' | 'tarde' | 'noturna'>('matinal');
  const [newTime, setNewTime] = useState('');

  const todayStr = useTodayStr();

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_routine_blocks');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setRoutines(parsed);
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  useEffect(() => {
    if ((window as any)._isCloudSyncing) return;
    localStorage.setItem('lifehub_routine_blocks', JSON.stringify(routines));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  }, [routines]);

  const handleToggleDone = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const completed = r.datesCompleted || [];
        const failed = (r.datesFailed || []).filter((d) => d !== todayStr);
        const isDone = completed.includes(todayStr);
        return {
          ...r,
          datesCompleted: isDone ? completed.filter((d) => d !== todayStr) : [...completed, todayStr],
          datesFailed: failed,
        };
      })
    );
  };

  const handleToggleFailed = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const failed = r.datesFailed || [];
        const completed = (r.datesCompleted || []).filter((d) => d !== todayStr);
        const isFailed = failed.includes(todayStr);
        return {
          ...r,
          datesCompleted: completed,
          datesFailed: isFailed ? failed.filter((d) => d !== todayStr) : [...failed, todayStr],
        };
      })
    );
  };

  const openRoutineHistory = (item: RoutineItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedRoutineForHistory(item);
    setIsHistoryModalOpen(true);
  };

  const handleToggleDateStatus = (itemId: string, dateStr: string, newStatus: 'done' | 'failed' | 'clear') => {
    setRoutines((prev) =>
      prev.map((r) => {
        if (r.id !== itemId) return r;
        let completed = [...(r.datesCompleted || [])];
        let failed = [...(r.datesFailed || [])];

        if (newStatus === 'done') {
          if (!completed.includes(dateStr)) completed.push(dateStr);
          failed = failed.filter((d) => d !== dateStr);
        } else if (newStatus === 'failed') {
          completed = completed.filter((d) => d !== dateStr);
          if (!failed.includes(dateStr)) failed.push(dateStr);
        } else {
          completed = completed.filter((d) => d !== dateStr);
          failed = failed.filter((d) => d !== dateStr);
        }

        const updated = { ...r, datesCompleted: completed, datesFailed: failed };
        if (selectedRoutineForHistory?.id === itemId) setSelectedRoutineForHistory(updated);
        return updated;
      })
    );
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setRoutines((prev) => prev.filter((r) => r.id !== id));
  };

  const openEdit = (item: RoutineItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingItem(item);
    setNewTitle(item.title);
    setNewSlot(item.timeSlot);
    setNewTime(item.startTime || '');
    setIsAddOpen(true);
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    if (editingItem) {
      setRoutines((prev) =>
        prev.map((r) =>
          r.id === editingItem.id
            ? { ...r, title: newTitle.trim(), timeSlot: newSlot, startTime: newTime || undefined }
            : r
        )
      );
      setEditingItem(null);
    } else {
      setRoutines((prev) => [
        ...prev,
        {
          id: 'rt_' + Date.now(),
          title: newTitle.trim(),
          timeSlot: newSlot,
          startTime: newTime || undefined,
          datesCompleted: [],
          datesFailed: [],
          createdAt: Date.now(),
        },
      ]);
    }

    setNewTitle('');
    setNewTime('');
    setIsAddOpen(false);
  };

  const slotLabels: Record<'matinal' | 'tarde' | 'noturna', string> = {
    matinal: 'Manhã',
    tarde: 'Tarde',
    noturna: 'Noite',
  };

  const routineStreaks = selectedRoutineForHistory
    ? computeHabitStreaks(selectedRoutineForHistory.datesCompleted || [], 0, todayStr)
    : { currentStreak: 0, bestStreak: 0 };

  const routineAsHabit: Habit | null = selectedRoutineForHistory
    ? {
        id: selectedRoutineForHistory.id,
        name: selectedRoutineForHistory.title,
        frequency: 'diário',
        time: selectedRoutineForHistory.startTime || '08:00',
        datesCompleted: selectedRoutineForHistory.datesCompleted || [],
        datesFailed: selectedRoutineForHistory.datesFailed || [],
        currentStreak: routineStreaks.currentStreak,
        bestStreak: routineStreaks.bestStreak,
        streak: routineStreaks.currentStreak,
        lastCompletedDate: null,
        categoria:
          selectedRoutineForHistory.timeSlot === 'matinal'
            ? 'saude_fisico'
            : selectedRoutineForHistory.timeSlot === 'noturna'
              ? 'mente_mindfulness'
              : 'produtividade_foco',
      }
    : null;

  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex gap-1 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--bg-track)', border: '1px solid var(--border-subtle)' }}
        >
          {[
            { id: 'blocos', label: 'Blocos diários' },
            { id: 'historico', label: 'Histórico' },
            { id: 'semanal', label: 'Planejamento' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={
                activeTab === t.id
                  ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--ink-primary)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'blocos' && (
          <button
            onClick={() => {
              setEditingItem(null);
              setNewTitle('');
              setNewTime('');
              setNewSlot('matinal');
              setIsAddOpen(true);
            }}
            className="btn-primary py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Adicionar ação</span>
          </button>
        )}
      </div>

      {activeTab === 'blocos' && (
        <div className="flex flex-col gap-4">
          {isAddOpen && (
            <form onSubmit={handleSaveItem} className="silver-surface p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {editingItem ? 'Editar ação' : 'Nova ação na rotina'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  <X size={14} />
                </button>
              </div>
              <input
                type="text"
                placeholder="Ex: Leitura 20 minutos"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="input-field text-sm"
                required
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select value={newSlot} onChange={(e) => setNewSlot(e.target.value as any)} className="input-field text-sm">
                  <option value="matinal">Manhã</option>
                  <option value="tarde">Tarde</option>
                  <option value="noturna">Noite</option>
                </select>
                <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} className="input-field text-sm font-data" />
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button type="button" onClick={() => setIsAddOpen(false)} className="btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer">
                  {editingItem ? 'Atualizar' : 'Salvar'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {(['matinal', 'tarde', 'noturna'] as const).map((slotKey) => {
              const slotItems = routines
                .filter((r) => r.timeSlot === slotKey)
                .sort((a, b) => {
                  if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
                  return 0;
                });
              const doneCount = slotItems.filter((i) => (i.datesCompleted || []).includes(todayStr)).length;

              return (
                <section key={slotKey} className="silver-surface p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between pb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <h4 className="font-display text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {slotLabels[slotKey]}
                    </h4>
                    <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {doneCount}/{slotItems.length}
                    </span>
                  </div>

                  {slotItems.length === 0 ? (
                    <p className="text-xs py-3" style={{ color: 'var(--ink-muted)' }}>
                      Nenhuma ação neste bloco.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {slotItems.map((item) => {
                        const isDone = (item.datesCompleted || []).includes(todayStr);
                        const isFailed = (item.datesFailed || []).includes(todayStr);

                        return (
                          <div
                            key={item.id}
                            className="py-3 flex items-center justify-between gap-2.5"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <button
                                onClick={(e) => handleToggleDone(item.id, e)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors cursor-pointer"
                                style={
                                  isDone
                                    ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                                    : { borderColor: 'var(--border-strong)', color: 'var(--ink-muted)' }
                                }
                                title="Marcar como cumprido"
                              >
                                <Check size={13} strokeWidth={2.5} />
                              </button>
                              <button
                                onClick={(e) => handleToggleFailed(item.id, e)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors cursor-pointer"
                                style={
                                  isFailed
                                    ? { backgroundColor: '#B91C1C', borderColor: '#B91C1C', color: '#FFFFFF' }
                                    : { borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }
                                }
                                title="Marcar como não cumprido"
                              >
                                <X size={13} strokeWidth={2.5} />
                              </button>

                              <button
                                onClick={(e) => openRoutineHistory(item, e)}
                                className="min-w-0 text-left cursor-pointer"
                              >
                                <p
                                  className={`text-sm truncate ${isDone ? 'line-through opacity-50' : isFailed ? 'opacity-60' : 'font-medium'}`}
                                  style={{ color: 'var(--ink-primary)' }}
                                >
                                  {item.title}
                                </p>
                                {item.startTime && (
                                  <span className="font-data text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                                    {item.startTime}
                                  </span>
                                )}
                              </button>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                onClick={(e) => openEdit(item, e)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                style={{ color: 'var(--ink-muted)' }}
                                title="Editar"
                              >
                                <Edit2 size={12} />
                              </button>
                              <button
                                onClick={(e) => handleDelete(item.id, e)}
                                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                style={{ color: 'var(--ink-muted)' }}
                                title="Excluir"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'historico' && (
        <section className="silver-surface divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {routines.map((item) => {
            const completedCount = (item.datesCompleted || []).length;
            const isDoneToday = (item.datesCompleted || []).includes(todayStr);

            return (
              <div
                key={item.id}
                onClick={() => openRoutineHistory(item)}
                className="p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                    {item.title}
                  </h4>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {slotLabels[item.timeSlot]} · <span className="font-data">{completedCount}</span> dias cumpridos ·{' '}
                    {isDoneToday ? 'Feito hoje' : 'Pendente hoje'}
                  </p>
                </div>

                <button
                  onClick={(e) => openRoutineHistory(item, e)}
                  className="btn-secondary py-1.5 px-3 rounded-lg text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <CalendarDays size={13} />
                  <span>Histórico</span>
                </button>
              </div>
            );
          })}
        </section>
      )}

      {activeTab === 'semanal' && <WeeklyPlan />}

      <HabitHistoryModal
        habit={routineAsHabit}
        isOpen={isHistoryModalOpen}
        onClose={() => {
          setIsHistoryModalOpen(false);
          setSelectedRoutineForHistory(null);
        }}
        onToggleDateStatus={handleToggleDateStatus}
      />
    </div>
  );
}
