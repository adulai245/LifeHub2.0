import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, X, Minus, Pencil, Check, ChevronDown, ChevronUp, Target, LayoutGrid, Bookmark, Shield } from 'lucide-react';
import { PERSONAL_DEVELOPMENT_CATEGORIES, getCategoryById } from '../lib/categories';
import { getActiveYear } from '../lib/storage';
import VisionBoard from '../components/VisionBoard';
import BucketList from '../components/BucketList';
import ModernTabs from '../components/ModernTabs';
import MindsetScreen from './MindsetScreen';

export type GoalsView = 'goals' | 'vision' | 'bucket' | 'mindset';

export interface Milestone {
  id: string;
  titulo: string;
  concluida: boolean;
}

export interface Goal {
  id: string;
  titulo: string;
  descricao: string;
  area: string;
  prazo: string;
  progressoAtual: number;
  metaTotal: number;
  year?: number;
  milestones?: Milestone[];
}

const DEFAULT_GOALS: Goal[] = [
  {
    id: 'gl_1',
    titulo: 'Construir Físico Atlético e Definido',
    descricao: 'Treinos regulares e dieta limpa',
    area: 'saude_fisico',
    prazo: '2026-12-31',
    progressoAtual: 45,
    metaTotal: 100,
    year: 2026,
    milestones: [
      { id: 'ms_1', titulo: 'Definir ficha de treino semanal', concluida: true },
      { id: 'ms_2', titulo: 'Manter 4 treinos/semana por 1 mês', concluida: false },
    ],
  },
  {
    id: 'gl_2',
    titulo: 'Reserva Financeira & Aportes',
    descricao: 'Construir patrimônio sólido',
    area: 'financas_investimentos',
    prazo: '2026-12-31',
    progressoAtual: 60,
    metaTotal: 100,
    year: 2026,
    milestones: [
      { id: 'ms_3', titulo: 'Separar reserva de emergência', concluida: true },
      { id: 'ms_4', titulo: 'Automatizar aporte mensal', concluida: false },
    ],
  },
];

const normalizeGoal = (g: any): Goal => {
  const rawProg = g?.progressoAtual ?? g?.progress;
  const rawMeta = g?.metaTotal;
  const progressoAtual = Number.isFinite(Number(rawProg)) ? Number(rawProg) : 0;
  const metaTotal = Number.isFinite(Number(rawMeta)) && Number(rawMeta) > 0 ? Number(rawMeta) : 100;
  return {
    ...g,
    id: String(g?.id || 'gl_' + Date.now()),
    titulo: String(g?.titulo ?? g?.title ?? 'Objetivo'),
    descricao: String(g?.descricao ?? ''),
    area: String(g?.area ?? g?.category ?? 'saude_fisico'),
    prazo: String(g?.prazo ?? g?.targetDate ?? '2026-12-31'),
    progressoAtual,
    metaTotal,
    year: g?.year ?? 2026,
    milestones: Array.isArray(g?.milestones)
      ? g.milestones.map((m: any) => ({
          id: String(m?.id || 'ms_' + Math.random().toString(36).slice(2, 8)),
          titulo: String(m?.titulo ?? m?.title ?? ''),
          concluida: Boolean(m?.concluida ?? m?.completed),
        }))
      : [],
  };
};

export default function GoalsScreen({
  initialView = 'goals',
  navSeq = 0,
}: {
  initialView?: GoalsView;
  navSeq?: number;
}) {
  const [view, setView] = useState<GoalsView>(initialView);

  useEffect(() => {
    setView(initialView);
  }, [initialView, navSeq]);
  const [goals, setGoals] = useState<Goal[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_goals');
      if (!saved) return DEFAULT_GOALS;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.map(normalizeGoal) : DEFAULT_GOALS;
    } catch {
      return DEFAULT_GOALS;
    }
  });

  const [currentYear] = useState<number>(getActiveYear);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'done'>('all');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [expandedGoalIds, setExpandedGoalIds] = useState<Record<string, boolean>>({});
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  // Create / Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [fTitulo, setFTitulo] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fArea, setFArea] = useState('saude_fisico');
  const [fPrazo, setFPrazo] = useState('2026-12-31');

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_goals');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setGoals(parsed.map(normalizeGoal));
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  const persistGoals = (updated: Goal[]) => {
    setGoals(updated);
    localStorage.setItem('lifehub_goals', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const openCreateModal = () => {
    setEditingGoalId(null);
    setFTitulo('');
    setFDesc('');
    setFArea('saude_fisico');
    setFPrazo(`${currentYear}-12-31`);
    setIsModalOpen(true);
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoalId(goal.id);
    setFTitulo(goal.titulo);
    setFDesc(goal.descricao || '');
    setFArea(goal.area || 'saude_fisico');
    setFPrazo(goal.prazo || `${currentYear}-12-31`);
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitulo.trim()) return;

    if (editingGoalId) {
      const updated = goals.map((g) =>
        g.id === editingGoalId
          ? { ...g, titulo: fTitulo.trim(), descricao: fDesc.trim(), area: fArea, prazo: fPrazo }
          : g
      );
      persistGoals(updated);
    } else {
      const newG: Goal = {
        id: 'gl_' + Date.now(),
        titulo: fTitulo.trim(),
        descricao: fDesc.trim(),
        area: fArea,
        prazo: fPrazo,
        progressoAtual: 0,
        metaTotal: 100,
        year: currentYear,
        milestones: [],
      };
      persistGoals([newG, ...goals]);
    }

    setFTitulo('');
    setFDesc('');
    setEditingGoalId(null);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    persistGoals(goals.filter((g) => g.id !== id));
  };

  const handleUpdateProgress = (id: string, delta: number) => {
    const updated = goals.map((g) => {
      if (g.id !== id) return g;
      const safeMeta = Number.isFinite(Number(g.metaTotal)) && Number(g.metaTotal) > 0 ? Number(g.metaTotal) : 100;
      const safeProg = Number.isFinite(Number(g.progressoAtual)) ? Number(g.progressoAtual) : 0;
      const nextProg = Math.max(0, Math.min(safeMeta, safeProg + delta));
      return { ...g, progressoAtual: nextProg, metaTotal: safeMeta };
    });
    persistGoals(updated);
  };

  const computeGoalProgressFromMilestones = (milestones: Milestone[], metaTotal: number, fallback: number) => {
    if (milestones.length === 0) return fallback;
    const doneCount = milestones.filter((m) => m.concluida).length;
    return Math.round((doneCount / milestones.length) * (metaTotal > 0 ? metaTotal : 100));
  };

  const handleAddMilestone = (goalId: string) => {
    const text = (milestoneInputs[goalId] || '').trim();
    if (!text) return;
    const updated = goals.map((g) => {
      if (g.id !== goalId) return g;
      const nextMs: Milestone[] = [
        ...(g.milestones || []),
        { id: 'ms_' + Date.now(), titulo: text, concluida: false },
      ];
      return {
        ...g,
        milestones: nextMs,
        progressoAtual: computeGoalProgressFromMilestones(nextMs, g.metaTotal || 100, g.progressoAtual),
      };
    });
    persistGoals(updated);
    setMilestoneInputs((prev) => ({ ...prev, [goalId]: '' }));
    setExpandedGoalIds((prev) => ({ ...prev, [goalId]: true }));
  };

  const handleToggleMilestone = (goalId: string, msId: string) => {
    const updated = goals.map((g) => {
      if (g.id !== goalId) return g;
      const nextMs = (g.milestones || []).map((m) =>
        m.id === msId ? { ...m, concluida: !m.concluida } : m
      );
      return {
        ...g,
        milestones: nextMs,
        progressoAtual: computeGoalProgressFromMilestones(nextMs, g.metaTotal || 100, g.progressoAtual),
      };
    });
    persistGoals(updated);
  };

  const handleDeleteMilestone = (goalId: string, msId: string) => {
    const updated = goals.map((g) => {
      if (g.id !== goalId) return g;
      const nextMs = (g.milestones || []).filter((m) => m.id !== msId);
      return {
        ...g,
        milestones: nextMs,
        progressoAtual: computeGoalProgressFromMilestones(nextMs, g.metaTotal || 100, 0),
      };
    });
    persistGoals(updated);
  };

  const availableAreas = useMemo(() => {
    return Array.from(new Set(goals.map((g) => g.area).filter(Boolean)));
  }, [goals]);

  const filteredGoals = useMemo(() => {
    return goals.filter((g) => {
      const pct = Math.round(((Number(g.progressoAtual) || 0) / Math.max(Number(g.metaTotal) || 100, 1)) * 100);
      if (statusFilter === 'active' && pct >= 100) return false;
      if (statusFilter === 'done' && pct < 100) return false;
      if (areaFilter !== 'all' && g.area !== areaFilter) return false;
      return true;
    });
  }, [goals, statusFilter, areaFilter]);

  const completedGoalsCount = goals.filter(
    (g) => (Number(g.progressoAtual) || 0) >= (Number(g.metaTotal) || 100)
  ).length;
  const averageProgress =
    goals.length > 0
      ? Math.round(
          goals.reduce((s, g) => s + Math.min(100, Math.round(((Number(g.progressoAtual) || 0) / Math.max(Number(g.metaTotal) || 100, 1)) * 100)), 0) /
            goals.length
        )
      : 0;

  return (
    <div className="flex flex-col gap-6 text-left">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Objetivos & Vida
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Metas com etapas, quadro de visão, desejos e mente · Ciclo <span className="font-data">{currentYear}</span>
          </p>
        </div>

        {view === 'goals' && (
          <button
            onClick={openCreateModal}
            className="btn-primary py-2.5 px-5 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus size={16} />
            <span>Nova meta</span>
          </button>
        )}
      </header>

      <ModernTabs
        tabs={[
          { id: 'goals', label: 'Metas', icon: Target, count: goals.length },
          { id: 'vision', label: 'Quadro de Visão', icon: LayoutGrid },
          { id: 'bucket', label: 'Lista de desejos', icon: Bookmark },
          { id: 'mindset', label: 'Mente', icon: Shield },
        ]}
        activeTab={view}
        onChange={setView}
        ariaLabel="Seções de Objetivos e Vida"
      />

      {view === 'goals' ? (
        <>
          {/* Summary Strip */}
          {goals.length > 0 && (
            <section className="grid grid-cols-3 gap-3">
              <div className="silver-surface p-4 flex flex-col gap-1">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Progresso médio</span>
                <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{averageProgress}%</span>
              </div>
              <div className="silver-surface p-4 flex flex-col gap-1">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Concluídas</span>
                <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {completedGoalsCount}/{goals.length}
                </span>
              </div>
              <div className="silver-surface p-4 flex flex-col gap-1">
                <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>Etapas totais</span>
                <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {goals.reduce((s, g) => s + (g.milestones?.filter((m) => m.concluida).length || 0), 0)}/
                  {goals.reduce((s, g) => s + (g.milestones?.length || 0), 0)}
                </span>
              </div>
            </section>
          )}

          {/* Filters */}
          {goals.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex gap-1.5">
                {[
                  { id: 'all', label: 'Todas' },
                  { id: 'active', label: 'Em andamento' },
                  { id: 'done', label: 'Concluídas' },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id as any)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                    style={
                      statusFilter === f.id
                        ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                        : { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-secondary)', border: '1px solid var(--border-subtle)' }
                    }
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              {availableAreas.length > 1 && (
                <select
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  className="input-field text-xs py-1.5 sm:w-48"
                >
                  <option value="all">Todas as áreas</option>
                  {availableAreas.map((id) => {
                    const cat = getCategoryById(id);
                    return (
                      <option key={id} value={id}>{cat.shortName || cat.name}</option>
                    );
                  })}
                </select>
              )}
            </div>
          )}

          {filteredGoals.length === 0 ? (
            <div className="silver-surface p-10 text-center flex flex-col items-center gap-3">
              <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
                {goals.length === 0 ? 'Nenhum objetivo cadastrado para este ciclo.' : 'Nenhuma meta neste filtro.'}
              </p>
              {goals.length === 0 && (
                <button
                  onClick={openCreateModal}
                  className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer"
                >
                  Criar primeira meta
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredGoals.map((g) => {
                const cat = getCategoryById(g.area);
                const safeMeta = Number.isFinite(Number(g.metaTotal)) && Number(g.metaTotal) > 0 ? Number(g.metaTotal) : 100;
                const safeProg = Number.isFinite(Number(g.progressoAtual)) ? Number(g.progressoAtual) : 0;
                const percent = Math.max(0, Math.min(100, Math.round((safeProg / safeMeta) * 100)));
                const msList = g.milestones || [];
                const isExpanded = Boolean(expandedGoalIds[g.id]);

                return (
                  <article key={g.id} className="silver-surface p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                          {cat.shortName || cat.name} · Prazo <span className="font-data">{g.prazo}</span>
                        </p>
                        <h3 className="text-base font-semibold tracking-tight leading-snug" style={{ color: 'var(--ink-primary)' }}>
                          {g.titulo}
                        </h3>
                        {g.descricao && (
                          <p className="text-xs mt-1.5 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                            {g.descricao}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => openEditModal(g)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          style={{ color: 'var(--ink-secondary)' }}
                          aria-label="Editar meta"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(g.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          style={{ color: 'var(--ink-muted)' }}
                          aria-label="Excluir meta"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium" style={{ color: percent >= 100 ? 'var(--status-positive)' : 'var(--ink-secondary)' }}>
                          {percent >= 100 ? 'Concluída' : 'Progresso'}
                        </span>
                        <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                          {percent}%
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full overflow-hidden silver-track">
                        <div
                          className="h-full rounded-full silver-bar transition-all duration-300"
                          style={{ width: `${percent}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          onClick={() => setExpandedGoalIds((prev) => ({ ...prev, [g.id]: !isExpanded }))}
                          className="text-xs font-medium inline-flex items-center gap-1 cursor-pointer hover:underline"
                          style={{ color: 'var(--ink-secondary)' }}
                        >
                          <span>
                            Etapas ({msList.filter((m) => m.concluida).length}/{msList.length})
                          </span>
                          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>

                        {msList.length > 0 ? (
                          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            Cálculo automático
                          </span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleUpdateProgress(g.id, -10)}
                              className="btn-secondary py-1.5 px-2.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Minus size={12} />
                              <span className="font-data">10%</span>
                            </button>
                            <button
                              onClick={() => handleUpdateProgress(g.id, 10)}
                              className="btn-primary py-1.5 px-2.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={12} />
                              <span className="font-data">10%</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Expandable Milestones Section */}
                      {isExpanded && (
                        <div
                          className="pt-3 border-t flex flex-col gap-2"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {msList.map((ms) => (
                            <div
                              key={ms.id}
                              className="flex items-center justify-between gap-2 p-2 rounded-lg"
                              style={{ backgroundColor: 'var(--bg-track)' }}
                            >
                              <button
                                onClick={() => handleToggleMilestone(g.id, ms.id)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                              >
                                <span
                                  className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                                  style={
                                    ms.concluida
                                      ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                                      : { borderColor: 'var(--border-strong)' }
                                  }
                                >
                                  {ms.concluida && <Check size={10} strokeWidth={3} />}
                                </span>
                                <span
                                  className={`text-xs truncate ${ms.concluida ? 'line-through opacity-55' : 'font-medium'}`}
                                  style={{ color: 'var(--ink-primary)' }}
                                >
                                  {ms.titulo}
                                </span>
                              </button>
                              <button
                                onClick={() => handleDeleteMilestone(g.id, ms.id)}
                                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                style={{ color: 'var(--ink-muted)' }}
                                aria-label="Remover etapa"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}

                          <div className="flex gap-1.5 pt-1">
                            <input
                              type="text"
                              value={milestoneInputs[g.id] || ''}
                              onChange={(e) => setMilestoneInputs((prev) => ({ ...prev, [g.id]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddMilestone(g.id);
                                }
                              }}
                              placeholder="Nova etapa prática..."
                              className="input-field text-xs py-2"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddMilestone(g.id)}
                              className="btn-secondary px-3 rounded-lg text-xs shrink-0 cursor-pointer"
                            >
                              Adicionar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : view === 'vision' ? (
        <VisionBoard
          goals={goals}
          onOpenGoal={(goal) => {
            setView('goals');
            setExpandedGoalIds((prev) => ({ ...prev, [goal.id]: true }));
          }}
        />
      ) : view === 'bucket' ? (
        <BucketList />
      ) : (
        <MindsetScreen embedded />
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {editingGoalId ? 'Editar objetivo' : 'Novo objetivo'}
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
                placeholder="Título do objetivo..."
                value={fTitulo}
                onChange={(e) => setFTitulo(e.target.value)}
                className="input-field text-sm"
                autoFocus
                required
              />
              <input
                type="text"
                placeholder="Descrição curta (opcional)"
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                className="input-field text-sm"
              />
              <select
                value={fArea}
                onChange={(e) => setFArea(e.target.value)}
                className="input-field text-sm"
              >
                {PERSONAL_DEVELOPMENT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                type="date"
                value={fPrazo}
                onChange={(e) => setFPrazo(e.target.value)}
                className="input-field text-sm font-data"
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
                  {editingGoalId ? 'Salvar alterações' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
