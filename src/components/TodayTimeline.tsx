import React, { useMemo, useState } from 'react';
import { Check, Clock, CheckCircle2, ListTodo, GraduationCap, Repeat, ArrowUpRight } from 'lucide-react';
import { triggerCompletionHaptic } from '../lib/haptics';

interface TimelineEntry {
  id: string;
  rawId: string;
  time: string;
  sortKey: number;
  kind: 'habit' | 'task' | 'routine' | 'learning';
  kindLabel: string;
  title: string;
  done: boolean;
  targetTab: string;
}

interface TodayTimelineProps {
  todayStr: string;
  habits: any[];
  tasks: any[];
  onToggleHabit: (id: string) => void;
  onToggleTask: (id: string) => void;
  onNavigate: (tab: string) => void;
}

function readArr(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function timeToMinutes(hhmm: string): number {
  if (!hhmm || !/^\d{1,2}:\d{2}/.test(hhmm)) return 9999;
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 9999;
  return h * 60 + m;
}

const KIND_ICONS: Record<TimelineEntry['kind'], React.ComponentType<any>> = {
  habit: CheckCircle2,
  task: ListTodo,
  routine: Repeat,
  learning: GraduationCap,
};

export default function TodayTimeline({
  todayStr,
  habits,
  tasks,
  onToggleHabit,
  onToggleTask,
  onNavigate,
}: TodayTimelineProps) {
  const [pulseId, setPulseId] = useState<string | null>(null);
  const entries = useMemo<TimelineEntry[]>(() => {
    const list: TimelineEntry[] = [];

    // 1. Habits
    habits.forEach((h) => {
      if (!h?.id || !h?.name) return;
      const t = String(h.time || '');
      const done = Array.isArray(h.datesCompleted) && h.datesCompleted.includes(todayStr);
      list.push({
        id: `habit_${h.id}`,
        rawId: String(h.id),
        time: t || '—',
        sortKey: t ? timeToMinutes(t) : 1440,
        kind: 'habit',
        kindLabel: 'Hábito',
        title: String(h.name),
        done,
        targetTab: 'habits',
      });
    });

    // 2. Tasks due today (or overdue open tasks)
    tasks.forEach((t) => {
      const due = String(t?.data || t?.dueDate || '');
      const done = t?.status === 'concluida' || Boolean(t?.completed);
      if (due !== todayStr && !(due && due < todayStr && !done)) return;
      const time = String(t?.hora || '');
      list.push({
        id: `task_${t.id}`,
        rawId: String(t.id),
        time: time || (due < todayStr ? 'Atrasada' : 'Hoje'),
        sortKey: time ? timeToMinutes(time) : due < todayStr ? 0 : 1450,
        kind: 'task',
        kindLabel: 'Tarefa',
        title: String(t?.titulo || t?.title || 'Tarefa'),
        done,
        targetTab: 'tasks',
      });
    });

    // 3. Routine blocks
    readArr('lifehub_routine_blocks').forEach((r) => {
      if (!r?.id || !r?.title) return;
      const time = String(r.time || '');
      const done = Array.isArray(r.datesCompleted) && r.datesCompleted.includes(todayStr);
      const slotFallback = r.slot === 'matinal' ? 420 : r.slot === 'tarde' ? 840 : 1200;
      list.push({
        id: `routine_${r.id}`,
        rawId: String(r.id),
        time: time || (r.slot === 'matinal' ? 'Manhã' : r.slot === 'tarde' ? 'Tarde' : 'Noite'),
        sortKey: time ? timeToMinutes(time) : slotFallback,
        kind: 'routine',
        kindLabel: 'Rotina',
        title: String(r.title),
        done,
        targetTab: 'habits',
      });
    });

    // 4. Learning items with active reminder
    readArr('lifehub_learning_items').forEach((item) => {
      if (!item?.id || item?.status !== 'em_estudo' || !item?.reminderTime) return;
      const sessions = readArr('lifehub_learning_sessions');
      const studiedToday = sessions.some((s) => s?.itemId === item.id && s?.date === todayStr);
      list.push({
        id: `learning_${item.id}`,
        rawId: String(item.id),
        time: String(item.reminderTime),
        sortKey: timeToMinutes(String(item.reminderTime)),
        kind: 'learning',
        kindLabel: 'Estudo',
        title: String(item.title),
        done: studiedToday,
        targetTab: 'learning',
      });
    });

    return list.sort((a, b) => a.sortKey - b.sortKey);
  }, [habits, tasks, todayStr]);

  const handleToggleRoutine = (routineId: string) => {
    const list = readArr('lifehub_routine_blocks');
    const updated = list.map((r) => {
      if (String(r.id) !== routineId) return r;
      const completed = Array.isArray(r.datesCompleted) ? r.datesCompleted : [];
      const isDone = completed.includes(todayStr);
      return {
        ...r,
        datesCompleted: isDone ? completed.filter((d: string) => d !== todayStr) : [...completed, todayStr],
      };
    });
    localStorage.setItem('lifehub_routine_blocks', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_sync_completed'));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const handleEntryClick = (entry: TimelineEntry) => {
    if (entry.kind === 'habit') {
      onToggleHabit(entry.rawId);
      return;
    }
    if (entry.kind === 'task') {
      onToggleTask(entry.rawId);
      return;
    }
    if (entry.kind === 'routine') {
      handleToggleRoutine(entry.rawId);
      return;
    }
    onNavigate(entry.targetTab);
  };

  const completedCount = entries.filter((e) => e.done).length;
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  return (
    <section className="silver-surface p-3.5 sm:p-6 flex flex-col gap-2.5 sm:gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Clock size={15} style={{ color: 'var(--ink-secondary)' }} />
          <h3 className="text-sm sm:text-base font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Linha do tempo de hoje
          </h3>
        </div>
        <span className="font-data text-[11px] sm:text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
          {completedCount}/{entries.length} feitos
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs sm:text-sm py-2.5" style={{ color: 'var(--ink-muted)' }}>
          Nenhuma atividade agendada para hoje ainda.
        </p>
      ) : (
        <div className="flex flex-col divide-y max-h-[300px] sm:max-h-[360px] overflow-y-auto pr-1" style={{ borderColor: 'var(--border-subtle)' }}>
          {entries.map((entry) => {
            const Icon = KIND_ICONS[entry.kind];
            const isPast = entry.sortKey < 1440 && entry.sortKey < nowMinutes && !entry.done;
            const isPulsing = pulseId === entry.id;
            return (
              <div
                key={entry.id}
                className={`py-2 sm:py-2.5 first:pt-1 last:pb-1 px-1.5 -mx-1.5 rounded-xl flex items-center justify-between gap-2 sm:gap-3 transition-all duration-200 ${
                  isPulsing ? 'row-complete-flash' : ''
                }`}
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!entry.done && entry.kind !== 'learning') {
                      setPulseId(entry.id);
                      triggerCompletionHaptic(entry.kind === 'habit' ? 'habit' : 'task');
                      window.setTimeout(() => setPulseId((prev) => (prev === entry.id ? null : prev)), 580);
                    } else if (entry.done && entry.kind !== 'learning') {
                      triggerCompletionHaptic('undo');
                    }
                    handleEntryClick(entry);
                  }}
                  className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 text-left cursor-pointer active:scale-[0.985] transition-transform duration-150"
                >
                  <span
                    className="w-12 sm:w-14 font-data text-[10px] sm:text-[11px] font-semibold shrink-0 text-right"
                    style={{
                      color: isPast ? 'var(--status-warning)' : 'var(--ink-muted)',
                    }}
                  >
                    {entry.time}
                  </span>

                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-all duration-200 ${
                      isPulsing ? 'check-pop check-ripple' : ''
                    }`}
                    style={
                      entry.done
                        ? {
                            backgroundColor: 'var(--accent-solid)',
                            borderColor: 'var(--accent-solid)',
                            color: 'var(--accent-ink)',
                          }
                        : { borderColor: 'var(--border-strong)' }
                    }
                  >
                    {entry.done && <Check size={12} strokeWidth={3} />}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm truncate transition-all duration-200 ${entry.done ? 'line-through opacity-55' : 'font-medium'}`}
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {entry.title}
                    </p>
                    <p className="text-[10px] inline-flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                      <Icon size={10} />
                      <span>{entry.kindLabel}</span>
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate(entry.targetTab)}
                  className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                  aria-label={`Abrir ${entry.kindLabel}`}
                >
                  <ArrowUpRight size={13} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
