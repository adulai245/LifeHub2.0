import React, { useState, useEffect } from 'react';
import { Plus, Check, Trash2, X } from 'lucide-react';
import { getCategoryById } from '../lib/categories';

export interface WeeklyTaskItem {
  id: string;
  title: string;
  completed: boolean;
  category?: string;
  startTime?: string;
  timeEstimate?: string;
  isPriority?: boolean;
  createdAt?: number;
}

export interface DayPlan {
  dayKey: string;
  dayLabel: string;
  shortName: string;
  tasks: WeeklyTaskItem[];
}

export const WEEK_DAYS_CONFIG = [
  { key: 'segunda', label: 'Segunda-feira', short: 'Seg' },
  { key: 'terca', label: 'Terça-feira', short: 'Ter' },
  { key: 'quarta', label: 'Quarta-feira', short: 'Qua' },
  { key: 'quinta', label: 'Quinta-feira', short: 'Qui' },
  { key: 'sexta', label: 'Sexta-feira', short: 'Sex' },
  { key: 'sabado', label: 'Sábado', short: 'Sáb' },
  { key: 'domingo', label: 'Domingo', short: 'Dom' },
];

const DEFAULT_WEEKLY_PLAN: Record<string, DayPlan> = {
  segunda: { dayKey: 'segunda', dayLabel: 'Segunda-feira', shortName: 'Seg', tasks: [] },
  terca: { dayKey: 'terca', dayLabel: 'Terça-feira', shortName: 'Ter', tasks: [] },
  quarta: { dayKey: 'quarta', dayLabel: 'Quarta-feira', shortName: 'Qua', tasks: [] },
  quinta: { dayKey: 'quinta', dayLabel: 'Quinta-feira', shortName: 'Qui', tasks: [] },
  sexta: { dayKey: 'sexta', dayLabel: 'Sexta-feira', shortName: 'Sex', tasks: [] },
  sabado: { dayKey: 'sabado', dayLabel: 'Sábado', shortName: 'Sáb', tasks: [] },
  domingo: { dayKey: 'domingo', dayLabel: 'Domingo', shortName: 'Dom', tasks: [] },
};

export default function WeeklyPlan() {
  const [plans, setPlans] = useState<Record<string, DayPlan>>(() => {
    try {
      const saved = localStorage.getItem('lifehub_weekly_plan_v2');
      return saved ? JSON.parse(saved) : DEFAULT_WEEKLY_PLAN;
    } catch {
      return DEFAULT_WEEKLY_PLAN;
    }
  });

  const [activeDayKey, setActiveDayKey] = useState<string>(() => {
    const dayIdx = new Date().getDay();
    const map = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    return map[dayIdx] || 'segunda';
  });

  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskStartTime, setNewTaskStartTime] = useState('');

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_weekly_plan_v2');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') setPlans(parsed);
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  useEffect(() => {
    if ((window as any)._isCloudSyncing) return;
    localStorage.setItem('lifehub_weekly_plan_v2', JSON.stringify(plans));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  }, [plans]);

  const toggleTask = (dayKey: string, taskId: string) => {
    setPlans((prev) => {
      const day = prev[dayKey];
      if (!day) return prev;
      return {
        ...prev,
        [dayKey]: {
          ...day,
          tasks: day.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t)),
        },
      };
    });
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    const newTask: WeeklyTaskItem = {
      id: 'wpt_' + Date.now(),
      title: newTaskTitle.trim(),
      completed: false,
      category: 'produtividade_foco',
      startTime: newTaskStartTime || undefined,
      createdAt: Date.now(),
    };

    setPlans((prev) => {
      const day = prev[activeDayKey];
      if (!day) return prev;
      return {
        ...prev,
        [activeDayKey]: {
          ...day,
          tasks: [...day.tasks, newTask],
        },
      };
    });

    setNewTaskTitle('');
    setNewTaskStartTime('');
    setIsAddingTask(false);
  };

  const handleDeleteTask = (dayKey: string, taskId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setPlans((prev) => {
      const day = prev[dayKey];
      if (!day) return prev;
      return {
        ...prev,
        [dayKey]: {
          ...day,
          tasks: day.tasks.filter((t) => t.id !== taskId),
        },
      };
    });
  };

  const currentActiveDay = plans[activeDayKey] || plans['segunda'];

  return (
    <div className="flex flex-col gap-5 text-left">
      <div
        className="grid grid-cols-7 gap-1.5 p-1.5 rounded-2xl"
        style={{ backgroundColor: 'var(--bg-track)', border: '1px solid var(--border-subtle)' }}
      >
        {WEEK_DAYS_CONFIG.map((cfg) => {
          const isSelected = activeDayKey === cfg.key;
          const dayTasks = plans[cfg.key]?.tasks || [];
          const done = dayTasks.filter((t) => t.completed).length;

          return (
            <button
              key={cfg.key}
              onClick={() => setActiveDayKey(cfg.key)}
              className="flex flex-col items-center py-2.5 px-1 rounded-xl transition-all cursor-pointer"
              style={
                isSelected
                  ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                  : { color: 'var(--ink-secondary)' }
              }
            >
              <span className="text-xs font-semibold">{cfg.short}</span>
              <span className="font-data text-[11px] opacity-75 mt-0.5">
                {done}/{dayTasks.length}
              </span>
            </button>
          );
        })}
      </div>

      <section className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
        <div
          className="flex items-center justify-between pb-3.5 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h4 className="font-display text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {currentActiveDay.dayLabel}
          </h4>
          <button
            onClick={() => {
              setNewTaskTitle('');
              setNewTaskStartTime('');
              setIsAddingTask(true);
            }}
            className="btn-primary py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Adicionar tarefa</span>
          </button>
        </div>

        <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {currentActiveDay.tasks.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color: 'var(--ink-muted)' }}>
              Nenhuma tarefa planejada para este dia.
            </p>
          ) : (
            [...currentActiveDay.tasks]
              .sort((a, b) => {
                if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
                if (a.startTime && !b.startTime) return -1;
                if (!a.startTime && b.startTime) return 1;
                return (a.createdAt || 0) - (b.createdAt || 0);
              })
              .map((task) => {
                const catObj = task.category ? getCategoryById(task.category) : null;
                return (
                  <div
                    key={task.id}
                    onClick={() => toggleTask(activeDayKey, task.id)}
                    className="py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                        style={
                          task.completed
                            ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                            : { borderColor: 'var(--border-strong)' }
                        }
                      >
                        {task.completed && <Check size={12} strokeWidth={3} />}
                      </span>
                      <div className="min-w-0">
                        <span
                          className={`text-sm truncate block ${task.completed ? 'line-through opacity-50' : 'font-medium'}`}
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {task.title}
                        </span>
                        {catObj && (
                          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            {catObj.shortName || catObj.name}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {task.startTime && (
                        <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                          {task.startTime}
                        </span>
                      )}
                      <button
                        onClick={(e) => handleDeleteTask(activeDayKey, task.id, e)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        style={{ color: 'var(--ink-muted)' }}
                        aria-label="Excluir tarefa"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </section>

      {isAddingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Nova tarefa semanal
              </h4>
              <button
                onClick={() => setIsAddingTask(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveTask} className="flex flex-col gap-3.5">
              <input
                type="text"
                placeholder="Título da tarefa..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="input-field text-sm"
                autoFocus
                required
              />
              <input
                type="time"
                value={newTaskStartTime}
                onChange={(e) => setNewTaskStartTime(e.target.value)}
                className="input-field text-sm font-data"
              />
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddingTask(false)}
                  className="flex-1 btn-secondary py-2.5 px-4 rounded-xl text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="flex-1 btn-primary py-2.5 px-4 rounded-xl text-sm cursor-pointer">
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
