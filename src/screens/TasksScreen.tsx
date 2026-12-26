import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Check, Trash2, X, Search, Pencil } from 'lucide-react';
import { PERSONAL_DEVELOPMENT_CATEGORIES, getCategoryById } from '../lib/categories';
import { useTodayStr } from '../lib/dateCounters';
import { triggerCompletionHaptic } from '../lib/haptics';

export interface Task {
  id: string;
  titulo: string;
  data: string;
  prioridade: 'baixa' | 'media' | 'alta';
  status: 'pendente' | 'concluida';
  categoria?: string;
  notas?: string;
  dataConclusao?: string;
}

const PRIO_WEIGHT: Record<string, number> = { alta: 3, media: 2, baixa: 1 };

export default function TasksScreen({ onBack }: { onBack?: () => void }) {
  const todayStr = useTodayStr();

  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_tasks');
      if (!saved) {
        return [
          {
            id: 'tsk_1',
            titulo: 'Completar tarefas de alta prioridade',
            data: todayStr,
            prioridade: 'alta',
            status: 'pendente',
            categoria: 'produtividade_foco',
          },
        ];
      }
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed)
        ? parsed.map((t: any) => ({
            ...t,
            titulo: String(t?.titulo ?? t?.title ?? ''),
            data: String(t?.data ?? t?.dueDate ?? todayStr),
            prioridade: (['baixa', 'media', 'alta'].includes(t?.prioridade)
              ? t.prioridade
              : t?.priority === 'média'
                ? 'media'
                : ['baixa', 'media', 'alta'].includes(t?.priority)
                  ? t.priority
                  : 'media') as 'baixa' | 'media' | 'alta',
            status: (t?.status === 'concluida' || t?.completed ? 'concluida' : 'pendente') as 'pendente' | 'concluida',
            categoria: t?.categoria ?? t?.category,
            notas: t?.notas ? String(t.notas) : undefined,
          }))
        : [];
    } catch {
      return [];
    }
  });

  const [filter, setFilter] = useState<'all' | 'pendente' | 'concluida'>('all');
  const [prioFilter, setPrioFilter] = useState<'all' | 'alta' | 'media' | 'baixa'>('all');
  const [sortBy, setSortBy] = useState<'priority' | 'date'>('priority');
  const [searchQuery, setSearchQuery] = useState('');

  // Create / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('');
  const [prio, setPrio] = useState<'baixa' | 'media' | 'alta'>('media');
  const [cat, setCat] = useState('produtividade_foco');
  const [dueDate, setDueDate] = useState(todayStr);
  const [notas, setNotas] = useState('');
  const [pulseTaskId, setPulseTaskId] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_tasks');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setTasks(
            parsed.map((t: any) => ({
              ...t,
              titulo: String(t?.titulo ?? t?.title ?? ''),
              data: String(t?.data ?? t?.dueDate ?? todayStr),
              prioridade: (['baixa', 'media', 'alta'].includes(t?.prioridade)
                ? t.prioridade
                : t?.priority === 'média'
                  ? 'media'
                  : ['baixa', 'media', 'alta'].includes(t?.priority)
                    ? t.priority
                    : 'media') as 'baixa' | 'media' | 'alta',
              status: (t?.status === 'concluida' || t?.completed ? 'concluida' : 'pendente') as 'pendente' | 'concluida',
              categoria: t?.categoria ?? t?.category,
              notas: t?.notas ? String(t.notas) : undefined,
            }))
          );
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, [todayStr]);

  const persist = (updated: Task[]) => {
    setTasks(updated);
    localStorage.setItem('lifehub_tasks', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const openCreateModal = () => {
    setEditingTaskId(null);
    setTitulo('');
    setPrio('media');
    setCat('produtividade_foco');
    setDueDate(todayStr);
    setNotas('');
    setIsModalOpen(true);
  };

  const openEditModal = (t: Task) => {
    setEditingTaskId(t.id);
    setTitulo(t.titulo);
    setPrio(t.prioridade);
    setCat(t.categoria || 'produtividade_foco');
    setDueDate(t.data || todayStr);
    setNotas(t.notas || '');
    setIsModalOpen(true);
  };

  const handleToggle = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    const becomingDone = target ? target.status !== 'concluida' : false;
    const updated: Task[] = tasks.map((t) => {
      if (t.id !== id) return t;
      const nextStatus = t.status === 'concluida' ? 'pendente' : 'concluida';
      return {
        ...t,
        status: nextStatus,
        dataConclusao: nextStatus === 'concluida' ? todayStr : undefined,
      };
    });
    if (becomingDone) {
      setPulseTaskId(id);
      triggerCompletionHaptic('task');
      window.setTimeout(() => setPulseTaskId((prev) => (prev === id ? null : prev)), 580);
    } else {
      triggerCompletionHaptic('undo');
    }
    persist(updated);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;

    if (editingTaskId) {
      persist(
        tasks.map((t) =>
          t.id === editingTaskId
            ? {
                ...t,
                titulo: titulo.trim(),
                prioridade: prio,
                categoria: cat,
                data: dueDate || todayStr,
                notas: notas.trim() || undefined,
              }
            : t
        )
      );
    } else {
      const newT: Task = {
        id: 'tsk_' + Date.now(),
        titulo: titulo.trim(),
        data: dueDate || todayStr,
        prioridade: prio,
        status: 'pendente',
        categoria: cat,
        notas: notas.trim() || undefined,
      };
      persist([newT, ...tasks]);
    }

    setTitulo('');
    setNotas('');
    setEditingTaskId(null);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    persist(tasks.filter((t) => t.id !== id));
  };

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => {
        if (filter !== 'all' && t.status !== filter) return false;
        if (prioFilter !== 'all' && t.prioridade !== prioFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          return (
            t.titulo.toLowerCase().includes(q) ||
            (t.notas || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        // Always push completed tasks below pending when viewing all
        if (filter === 'all' && a.status !== b.status) {
          return a.status === 'pendente' ? -1 : 1;
        }
        if (sortBy === 'priority') {
          const diff = (PRIO_WEIGHT[b.prioridade] || 0) - (PRIO_WEIGHT[a.prioridade] || 0);
          if (diff !== 0) return diff;
        }
        return (a.data || '').localeCompare(b.data || '');
      });
  }, [tasks, filter, prioFilter, searchQuery, sortBy]);

  const prioLabel: Record<string, string> = {
    alta: 'Alta',
    media: 'Média',
    baixa: 'Baixa',
  };

  const pendingCount = tasks.filter((t) => t.status === 'pendente').length;
  const doneCount = tasks.filter((t) => t.status === 'concluida').length;
  const overdueCount = tasks.filter((t) => t.status === 'pendente' && t.data && t.data < todayStr).length;

  return (
    <div className="flex flex-col gap-6 text-left">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Tarefas
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Execução diária, prazos, notas e prioridades
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="btn-primary py-2.5 px-5 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus size={16} />
          <span>Nova tarefa</span>
        </button>
      </header>

      {/* Summary Strip */}
      <section className="grid grid-cols-3 gap-3">
        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Pendentes</span>
          <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{pendingCount}</span>
        </div>
        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Concluídas</span>
          <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--status-positive)' }}>{doneCount}</span>
        </div>
        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Atrasadas</span>
          <span
            className="font-data text-xl sm:text-2xl font-semibold"
            style={{ color: overdueCount > 0 ? 'var(--status-danger)' : 'var(--ink-primary)' }}
          >
            {overdueCount}
          </span>
        </div>
      </section>

      {/* Status Tabs & Search/Filter Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="flex gap-1 p-1 rounded-xl w-fit"
            style={{ backgroundColor: 'var(--bg-track)', border: '1px solid var(--border-subtle)' }}
          >
            {[
              { id: 'all', label: `Todas (${tasks.length})` },
              { id: 'pendente', label: `Pendentes (${pendingCount})` },
              { id: 'concluida', label: `Concluídas (${doneCount})` },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id as any)}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap"
                style={
                  filter === f.id
                    ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--ink-primary)' }
                    : { color: 'var(--ink-muted)' }
                }
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={prioFilter}
              onChange={(e) => setPrioFilter(e.target.value as any)}
              className="input-field text-xs py-1.5 w-36"
            >
              <option value="all">Todas prioridades</option>
              <option value="alta">Alta</option>
              <option value="media">Média</option>
              <option value="baixa">Baixa</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="input-field text-xs py-1.5 w-32"
            >
              <option value="priority">Por prioridade</option>
              <option value="date">Por data</option>
            </select>
          </div>
        </div>

        <div className="relative">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar tarefa ou nota..."
            className="input-field pl-9 text-xs py-2.5"
          />
        </div>
      </div>

      <section className="silver-surface p-2 sm:p-3 flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filtered.length === 0 ? (
          <p className="text-sm text-center py-10" style={{ color: 'var(--ink-muted)' }}>
            Nenhuma tarefa neste filtro.
          </p>
        ) : (
          filtered.map((t) => {
            const isDone = t.status === 'concluida';
            const isOverdue = !isDone && t.data && t.data < todayStr;
            const catObj = t.categoria ? getCategoryById(t.categoria) : null;

            const isPulsing = pulseTaskId === t.id;

            return (
              <div
                key={t.id}
                className={`flex items-start sm:items-center justify-between gap-3 px-3.5 py-3.5 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-all duration-200 min-h-[56px] ${
                  isPulsing ? 'row-complete-flash' : ''
                }`}
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  onClick={() => handleToggle(t.id)}
                  className="flex items-start gap-3.5 min-w-0 flex-1 text-left cursor-pointer active:scale-[0.985] transition-transform duration-150"
                >
                  <span
                    className={`w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isPulsing ? 'check-pop check-ripple' : ''
                    }`}
                    style={
                      isDone
                        ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                        : { borderColor: 'var(--border-strong)' }
                    }
                  >
                    {isDone && <Check size={13} strokeWidth={3} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4
                      className={`text-sm truncate transition-all duration-200 ${isDone ? 'line-through opacity-50' : 'font-medium'}`}
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {t.titulo}
                    </h4>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
                      {catObj ? `${catObj.shortName || catObj.name} · ` : ''}
                      Prioridade{' '}
                      <span
                        className="font-medium"
                        style={{
                          color: t.prioridade === 'alta' && !isDone ? 'var(--ink-primary)' : 'var(--ink-muted)',
                        }}
                      >
                        {prioLabel[t.prioridade] || 'Média'}
                      </span>{' '}
                      ·{' '}
                      <span
                        className="font-data"
                        style={{ color: isOverdue ? 'var(--status-danger)' : 'var(--ink-muted)' }}
                      >
                        {t.data}{isOverdue ? ' (atrasada)' : ''}
                      </span>
                    </p>
                    {t.notas && (
                      <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--ink-secondary)' }}>
                        {t.notas}
                      </p>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={() => openEditModal(t)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    style={{ color: 'var(--ink-secondary)' }}
                    aria-label="Editar tarefa"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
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
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {editingTaskId ? 'Editar tarefa' : 'Nova tarefa'}
              </h4>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSave} className="flex flex-col gap-3.5">
              <input
                type="text"
                placeholder="Nome da tarefa..."
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                className="input-field text-sm"
                autoFocus
                required
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={prio}
                  onChange={(e) => setPrio(e.target.value as any)}
                  className="input-field text-sm"
                >
                  <option value="baixa">Prioridade baixa</option>
                  <option value="media">Prioridade média</option>
                  <option value="alta">Prioridade alta</option>
                </select>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input-field text-sm font-data"
                />
              </div>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                className="input-field text-sm"
              >
                {PERSONAL_DEVELOPMENT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <textarea
                placeholder="Notas ou detalhes (opcional)"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                rows={3}
                className="input-field text-xs resize-none"
              />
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
                  {editingTaskId ? 'Salvar alterações' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
