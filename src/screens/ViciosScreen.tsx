import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  RotateCcw,
  Pencil,
  X,
  ChevronDown,
  ChevronUp,
  History,
  Check,
} from 'lucide-react';
import {
  getTodayStr,
  addDaysToDateStr,
  diffDaysBetween,
  useTodayStr,
  computeElapsedBreakdown,
  getMilestoneProgress,
  ABSTINENCE_MILESTONES,
  formatDatePT,
  toDateTimeLocalValue,
} from '../lib/dateCounters';

interface RelapseEntry {
  id: string;
  startedAt: string;
  endedAt: string;
  durationDays: number;
  durationHours: number;
  note?: string;
}

interface VicioItem {
  id: string;
  name: string;
  startedAt: string; // ISO/local datetime YYYY-MM-DDTHH:mm (live source of truth)
  startDate: string; // YYYY-MM-DD kept in sync for compatibility
  bestStreak?: number; // in days
  bestStreakHours?: number;
  lastRelapseDate?: string;
  daysClean?: number; // kept synced automatically
  reason?: string;
  dailyCost?: number; // optional daily cost saved
  relapseHistory?: RelapseEntry[];
}

function normalizeVicio(v: any, todayStr: string): VicioItem {
  const rawStartedAt =
    typeof v?.startedAt === 'string' && v.startedAt.length >= 10
      ? v.startedAt.length === 10
        ? `${v.startedAt}T00:00`
        : v.startedAt.slice(0, 16)
      : null;

  const existingStartDate =
    typeof v?.lastRelapseDate === 'string' && v.lastRelapseDate.length >= 10
      ? v.lastRelapseDate.slice(0, 10)
      : typeof v?.startDate === 'string' && v.startDate.length >= 10
        ? v.startDate.slice(0, 10)
        : null;

  const legacyDays = Number.isFinite(Number(v?.daysClean)) ? Math.max(0, Math.floor(Number(v.daysClean))) : 0;
  const startDate = rawStartedAt
    ? rawStartedAt.slice(0, 10)
    : existingStartDate || addDaysToDateStr(todayStr, -legacyDays);
  const startedAt = rawStartedAt || `${startDate}T00:00`;

  const elapsed = computeElapsedBreakdown(startedAt);
  const prevBestDays = Number.isFinite(Number(v?.bestStreak)) ? Math.max(0, Math.floor(Number(v.bestStreak))) : 0;
  const prevBestHours = Number.isFinite(Number(v?.bestStreakHours))
    ? Math.max(0, Math.floor(Number(v.bestStreakHours)))
    : prevBestDays * 24;
  const bestStreak = Math.max(prevBestDays, elapsed.totalDays);
  const bestStreakHours = Math.max(prevBestHours, elapsed.totalHours);
  const dailyCost = Number.isFinite(Number(v?.dailyCost)) && Number(v.dailyCost) > 0 ? Number(v.dailyCost) : 0;
  const relapseHistory = Array.isArray(v?.relapseHistory) ? v.relapseHistory : [];

  return {
    ...v,
    id: String(v?.id || 'vc_' + Date.now()),
    name: String(v?.name || 'Desafio'),
    startedAt,
    startDate,
    lastRelapseDate: startDate,
    daysClean: elapsed.totalDays,
    bestStreak,
    bestStreakHours,
    dailyCost,
    reason: typeof v?.reason === 'string' ? v.reason : '',
    relapseHistory,
  };
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
}

export default function ViciosScreen({
  externalOpenAdd,
  onCloseAdd,
}: {
  externalOpenAdd?: boolean;
  onCloseAdd?: () => void;
}) {
  const todayStr = useTodayStr();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadNormalized = (refDate: string): VicioItem[] => {
    try {
      const saved = localStorage.getItem('lifehub_vicios');
      if (!saved) {
        return [
          normalizeVicio(
            {
              id: 'vc_1',
              name: 'Rolagem Infinita em Redes Sociais',
              daysClean: 4,
              reason: 'Mais foco e clareza mental durante o dia.',
            },
            refDate
          ),
          normalizeVicio(
            {
              id: 'vc_2',
              name: 'Açúcar / Doces Processados',
              daysClean: 7,
              dailyCost: 15,
              reason: 'Mais energia estável e saúde metabólica.',
            },
            refDate
          ),
        ];
      }
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.map((v: any) => normalizeVicio(v, refDate)) : [];
    } catch {
      return [];
    }
  };

  const [vicios, setVicios] = useState<VicioItem[]>(() => loadNormalized(getTodayStr()));
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [startedAtInput, setStartedAtInput] = useState(() => toDateTimeLocalValue());
  const [reasonInput, setReasonInput] = useState('');
  const [dailyCostInput, setDailyCostInput] = useState('');

  // Expandable details & relapse confirmation
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});
  const [relapseConfirmId, setRelapseConfirmId] = useState<string | null>(null);
  const [relapseNote, setRelapseNote] = useState('');

  // Live 1-second tick for real-time counters
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync automatically on day rollover or external data updates
  useEffect(() => {
    const sync = () => {
      const normalized = loadNormalized(todayStr);
      setVicios(normalized);
      localStorage.setItem('lifehub_vicios', JSON.stringify(normalized));
    };
    sync();
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, [todayStr]);

  const persist = (updated: VicioItem[]) => {
    const synced = updated.map((v) => {
      const safeStartedAt = v.startedAt && v.startedAt.length >= 10 ? v.startedAt : `${v.startDate || todayStr}T00:00`;
      const elapsed = computeElapsedBreakdown(safeStartedAt, Date.now());
      const startDate = safeStartedAt.slice(0, 10);
      return {
        ...v,
        startedAt: safeStartedAt,
        startDate,
        lastRelapseDate: startDate,
        daysClean: elapsed.totalDays,
        bestStreak: Math.max(v.bestStreak || 0, elapsed.totalDays),
        bestStreakHours: Math.max(v.bestStreakHours || 0, elapsed.totalHours),
      };
    });
    setVicios(synced);
    localStorage.setItem('lifehub_vicios', JSON.stringify(synced));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setStartedAtInput(toDateTimeLocalValue());
    setReasonInput('');
    setDailyCostInput('');
    setIsAddOpen(true);
  };

  const openEdit = (v: VicioItem) => {
    setEditingId(v.id);
    setName(v.name);
    setStartedAtInput(toDateTimeLocalValue(v.startedAt || v.startDate));
    setReasonInput(v.reason || '');
    setDailyCostInput(v.dailyCost && v.dailyCost > 0 ? String(v.dailyCost) : '');
    setIsAddOpen(true);
  };

  const closeForm = () => {
    setIsAddOpen(false);
    setEditingId(null);
    if (onCloseAdd) onCloseAdd();
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const nowLocal = toDateTimeLocalValue();
    const safeStartedAt = startedAtInput && startedAtInput <= nowLocal ? startedAtInput : nowLocal;
    const safeDate = safeStartedAt.slice(0, 10);
    const parsedCost = parseFloat(dailyCostInput.replace(',', '.'));
    const safeCost = Number.isFinite(parsedCost) && parsedCost > 0 ? parsedCost : 0;

    if (editingId) {
      persist(
        vicios.map((v) =>
          v.id === editingId
            ? {
                ...v,
                name: name.trim(),
                startedAt: safeStartedAt,
                startDate: safeDate,
                lastRelapseDate: safeDate,
                reason: reasonInput.trim(),
                dailyCost: safeCost,
              }
            : v
        )
      );
    } else {
      const elapsed = computeElapsedBreakdown(safeStartedAt, Date.now());
      const newV: VicioItem = {
        id: 'vc_' + Date.now(),
        name: name.trim(),
        startedAt: safeStartedAt,
        startDate: safeDate,
        lastRelapseDate: safeDate,
        daysClean: elapsed.totalDays,
        bestStreak: elapsed.totalDays,
        bestStreakHours: elapsed.totalHours,
        reason: reasonInput.trim(),
        dailyCost: safeCost,
        relapseHistory: [],
      };
      persist([newV, ...vicios]);
    }

    closeForm();
  };

  const handleConfirmRelapse = (id: string) => {
    const nowLocal = toDateTimeLocalValue();
    const nowDate = nowLocal.slice(0, 10);
    const trimmedNote = relapseNote.trim();

    persist(
      vicios.map((v) => {
        if (v.id !== id) return v;
        const elapsed = computeElapsedBreakdown(v.startedAt || v.startDate, Date.now());
        const entry: RelapseEntry = {
          id: 'rl_' + Date.now(),
          startedAt: v.startedAt || `${v.startDate}T00:00`,
          endedAt: nowLocal,
          durationDays: elapsed.totalDays,
          durationHours: elapsed.totalHours,
          note: trimmedNote || undefined,
        };
        const nextHistory = [entry, ...(v.relapseHistory || [])].slice(0, 20);
        return {
          ...v,
          startedAt: nowLocal,
          startDate: nowDate,
          lastRelapseDate: nowDate,
          daysClean: 0,
          bestStreak: Math.max(v.bestStreak || 0, elapsed.totalDays),
          bestStreakHours: Math.max(v.bestStreakHours || 0, elapsed.totalHours),
          relapseHistory: nextHistory,
        };
      })
    );

    setRelapseConfirmId(null);
    setRelapseNote('');
  };

  const handleDelete = (id: string) => {
    persist(vicios.filter((v) => v.id !== id));
  };

  // Summary metrics computed live from all active challenges
  const summary = useMemo(() => {
    let bestActiveDays = 0;
    let totalCleanDays = 0;
    let totalSaved = 0;
    let hasCost = false;
    let totalRelapses = 0;
    let nextGlobalMilestoneLabel = '—';
    let soonestRemainingMs = Infinity;

    vicios.forEach((v) => {
      const elapsed = computeElapsedBreakdown(v.startedAt || v.startDate, nowMs);
      totalCleanDays += elapsed.totalDays;
      if (elapsed.totalDays > bestActiveDays) bestActiveDays = elapsed.totalDays;
      if (v.dailyCost && v.dailyCost > 0) {
        hasCost = true;
        totalSaved += elapsed.exactDays * v.dailyCost;
      }
      totalRelapses += (v.relapseHistory || []).length;
      const ms = getMilestoneProgress(elapsed.exactDays);
      if (ms.nextMilestone && ms.remainingMs < soonestRemainingMs) {
        soonestRemainingMs = ms.remainingMs;
        nextGlobalMilestoneLabel = `${ms.nextMilestone.label} · ${ms.remainingLabel}`;
      }
    });

    return {
      activeCount: vicios.length,
      bestActiveDays,
      totalCleanDays,
      totalSaved,
      hasCost,
      totalRelapses,
      nextGlobalMilestoneLabel,
    };
  }, [vicios, nowMs]);

  return (
    <div className="flex flex-col gap-5 text-left">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Abstinência e autocontrole
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Contagem detalhada em tempo real, marcos progressivos, economia e histórico de tentativas
          </p>
        </div>
        <button
          onClick={openCreate}
          className="btn-primary py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer min-h-[40px]"
        >
          <Plus size={14} />
          <span>Novo desafio</span>
        </button>
      </div>

      {/* Live Summary KPI Strip */}
      {vicios.length > 0 && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="silver-surface p-4 flex flex-col gap-1">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Desafios ativos
            </span>
            <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {summary.activeCount}
            </span>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {summary.totalRelapses === 0
                ? 'Sem reinícios registrados'
                : `${summary.totalRelapses} ${summary.totalRelapses === 1 ? 'recaída' : 'recaídas'} no histórico`}
            </span>
          </div>

          <div className="silver-surface p-4 flex flex-col gap-1">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Maior sequência ativa
            </span>
            <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {summary.bestActiveDays}d
            </span>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              {summary.bestActiveDays === 1 ? '1 dia consecutivo' : `${summary.bestActiveDays} dias consecutivos`}
            </span>
          </div>

          <div className="silver-surface p-4 flex flex-col gap-1">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Soma de dias limpos
            </span>
            <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {summary.totalCleanDays}d
            </span>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Acumulado em todos os desafios
            </span>
          </div>

          <div className="silver-surface p-4 flex flex-col gap-1">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              {summary.hasCost ? 'Economia acumulada' : 'Próximo marco'}
            </span>
            <span
              className="font-data text-xl sm:text-2xl font-semibold truncate"
              style={{ color: summary.hasCost ? 'var(--status-positive)' : 'var(--ink-primary)' }}
            >
              {summary.hasCost ? formatBRL(summary.totalSaved) : summary.nextGlobalMilestoneLabel.split(' · ')[0]}
            </span>
            <span className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
              {summary.hasCost
                ? 'Calculada automaticamente'
                : summary.nextGlobalMilestoneLabel.split(' · ')[1] || 'Em progresso'}
            </span>
          </div>
        </section>
      )}

      {/* Create / Edit Form */}
      {(isAddOpen || externalOpenAdd) && (
        <form onSubmit={handleSave} className="silver-surface p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {editingId ? 'Editar desafio' : 'Novo desafio'}
            </h4>
            <button
              type="button"
              onClick={closeForm}
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
              aria-label="Fechar formulário"
            >
              <X size={15} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Hábito ou vício a superar
              </label>
              <input
                type="text"
                placeholder="Ex: Cigarro, redes sociais, doces..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field text-sm"
                autoFocus
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Data e hora de início
              </label>
              <input
                type="datetime-local"
                value={startedAtInput}
                max={toDateTimeLocalValue()}
                onChange={(e) => setStartedAtInput(e.target.value)}
                className="input-field text-sm font-data"
                required
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Motivação principal (opcional)
              </label>
              <input
                type="text"
                placeholder="Por que você quer manter essa promessa?"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                className="input-field text-sm"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Gasto diário estimado em R$ (opcional)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Ex: 20,00"
                value={dailyCostInput}
                onChange={(e) => setDailyCostInput(e.target.value)}
                className="input-field text-sm font-data"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Anos, meses, dias, horas, minutos, segundos e marcos atualizam sozinhos.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer">
                {editingId ? 'Salvar alterações' : 'Iniciar contagem'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Detailed Challenge Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {vicios.length === 0 ? (
          <div className="silver-surface p-10 text-center text-sm xl:col-span-2 flex flex-col items-center gap-3" style={{ color: 'var(--ink-muted)' }}>
            <p>Nenhum desafio cadastrado ainda.</p>
            <button onClick={openCreate} className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer">
              Criar primeiro desafio
            </button>
          </div>
        ) : (
          vicios.map((v) => {
            const elapsed = computeElapsedBreakdown(v.startedAt || v.startDate, nowMs);
            const milestoneInfo = getMilestoneProgress(elapsed.exactDays);
            const recordDays = Math.max(v.bestStreak || 0, elapsed.totalDays, diffDaysBetween(v.startDate, todayStr));
            const savedAmount = v.dailyCost && v.dailyCost > 0 ? elapsed.exactDays * v.dailyCost : 0;
            const projectedYear = v.dailyCost && v.dailyCost > 0 ? v.dailyCost * 365 : 0;
            const history = v.relapseHistory || [];
            const avgAttemptDays =
              history.length > 0
                ? Math.round(history.reduce((acc, item) => acc + item.durationDays, 0) / history.length)
                : null;
            const isHistoryExpanded = Boolean(expandedHistoryIds[v.id]);
            const isConfirmingRelapse = relapseConfirmId === v.id;

            const timeSegments: { value: string; label: string }[] = [];
            if (elapsed.years > 0) timeSegments.push({ value: String(elapsed.years), label: elapsed.years === 1 ? 'ano' : 'anos' });
            if (elapsed.years > 0 || elapsed.months > 0) {
              timeSegments.push({ value: String(elapsed.months), label: elapsed.months === 1 ? 'mês' : 'meses' });
            }
            timeSegments.push({ value: String(elapsed.days), label: elapsed.days === 1 ? 'dia' : 'dias' });
            timeSegments.push({ value: pad2(elapsed.hours), label: 'h' });
            timeSegments.push({ value: pad2(elapsed.minutes), label: 'min' });
            timeSegments.push({ value: pad2(elapsed.seconds), label: 'seg' });

            return (
              <article key={v.id} className="silver-surface p-5 sm:p-6 flex flex-col gap-5">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-base font-semibold tracking-tight truncate" style={{ color: 'var(--ink-primary)' }}>
                      {v.name}
                    </h4>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
                      Desde <span className="font-data">{formatDatePT(v.startedAt || v.startDate)}</span>
                      {' · '}
                      Recorde <span className="font-data font-medium" style={{ color: 'var(--ink-secondary)' }}>{recordDays}d</span>
                      {milestoneInfo.currentMilestone && (
                        <>
                          {' · '}
                          <span style={{ color: 'var(--status-positive)' }}>{milestoneInfo.currentMilestone.title}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => openEdit(v)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      style={{ color: 'var(--ink-secondary)' }}
                      title="Editar desafio e data de início"
                      aria-label="Editar desafio"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      onClick={() => {
                        setRelapseConfirmId(isConfirmingRelapse ? null : v.id);
                        setRelapseNote('');
                      }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      style={{ color: isConfirmingRelapse ? 'var(--status-warning)' : 'var(--ink-secondary)' }}
                      title="Registrar recaída e reiniciar contagem"
                      aria-label="Registrar recaída"
                    >
                      <RotateCcw size={13} />
                    </button>
                    <button
                      onClick={() => handleDelete(v.id)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
                      style={{ color: 'var(--ink-muted)' }}
                      title="Excluir desafio"
                      aria-label="Excluir desafio"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Live Detailed Clock */}
                <div
                  className="p-4 rounded-xl flex flex-col gap-3"
                  style={{ backgroundColor: 'var(--bg-track)' }}
                >
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
                      {timeSegments.map((seg, idx) => (
                        <div key={idx} className="flex items-baseline gap-0.5">
                          <span
                            className="font-data text-2xl sm:text-3xl font-bold leading-none tracking-tight"
                            style={{ color: 'var(--ink-primary)' }}
                          >
                            {seg.value}
                          </span>
                          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                            {seg.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Equivalent Totals Row */}
                  <div
                    className="pt-2.5 border-t flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    <span>
                      <strong className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {elapsed.totalWeeks}
                      </strong>{' '}
                      {elapsed.totalWeeks === 1 ? 'semana' : 'semanas'}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--ink-muted)' }}>·</span>
                    <span>
                      <strong className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {elapsed.totalHours.toLocaleString('pt-BR')}
                      </strong>{' '}
                      horas
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--ink-muted)' }}>·</span>
                    <span>
                      <strong className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {elapsed.totalMinutes.toLocaleString('pt-BR')}
                      </strong>{' '}
                      min
                    </span>
                    {v.dailyCost && v.dailyCost > 0 && (
                      <>
                        <span aria-hidden="true" style={{ color: 'var(--ink-muted)' }}>·</span>
                        <span style={{ color: 'var(--status-positive)' }}>
                          <strong className="font-data font-semibold">{formatBRL(savedAmount)}</strong> economizados
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Milestone Progress Bar + Ladder */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      {milestoneInfo.nextMilestone
                        ? `Próximo marco: ${milestoneInfo.nextMilestone.title} (${milestoneInfo.nextMilestone.label})`
                        : 'Todos os marcos de 1 ano alcançados'}
                    </span>
                    <span className="font-data text-[11px] font-semibold shrink-0" style={{ color: 'var(--ink-primary)' }}>
                      {Math.round(milestoneInfo.progressPct)}%
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full overflow-hidden silver-track">
                    <div
                      className="h-full rounded-full silver-bar transition-all duration-300"
                      style={{ width: `${Math.max(2, milestoneInfo.progressPct)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    <span>{milestoneInfo.remainingLabel}</span>
                    {projectedYear > 0 && (
                      <span className="font-data">
                        Projeção 1 ano: {formatBRL(projectedYear)}
                      </span>
                    )}
                  </div>

                  {/* Compact Milestone Ladder */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1">
                    {ABSTINENCE_MILESTONES.map((ms) => {
                      const reached = elapsed.exactDays >= ms.days;
                      const isNext = milestoneInfo.nextMilestone?.days === ms.days;
                      return (
                        <div
                          key={ms.days}
                          title={`${ms.title} (${ms.days} ${ms.days === 1 ? 'dia' : 'dias'})`}
                          className="px-2 py-1 rounded-md text-[10px] font-data font-semibold inline-flex items-center gap-1 shrink-0 border"
                          style={
                            reached
                              ? {
                                  backgroundColor: 'var(--accent-solid)',
                                  borderColor: 'var(--accent-solid)',
                                  color: 'var(--accent-ink)',
                                }
                              : isNext
                                ? {
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-strong)',
                                    color: 'var(--ink-primary)',
                                  }
                                : {
                                    backgroundColor: 'transparent',
                                    borderColor: 'var(--border-subtle)',
                                    color: 'var(--ink-muted)',
                                    opacity: 0.7,
                                  }
                          }
                        >
                          {reached && <Check size={9} strokeWidth={3} />}
                          <span>{ms.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Motivation Note */}
                {v.reason && (
                  <p className="text-xs italic leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    “{v.reason}”
                  </p>
                )}

                {/* Inline Relapse Confirmation */}
                {isConfirmingRelapse && (
                  <div
                    className="p-3.5 rounded-xl border flex flex-col gap-2.5"
                    style={{
                      backgroundColor: 'var(--status-warning-bg)',
                      borderColor: 'var(--status-warning)',
                    }}
                  >
                    <p className="text-xs font-medium" style={{ color: 'var(--ink-primary)' }}>
                      Registrar recaída salva esta sequência de{' '}
                      <span className="font-data font-semibold">{elapsed.totalDays}d</span> no histórico e reinicia o relógio para agora.
                    </p>
                    <input
                      type="text"
                      value={relapseNote}
                      onChange={(e) => setRelapseNote(e.target.value)}
                      placeholder="Gatilho ou observação curta (opcional)"
                      className="input-field text-xs py-2"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRelapseConfirmId(null);
                          setRelapseNote('');
                        }}
                        className="btn-secondary py-1.5 px-3 rounded-lg text-xs cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmRelapse(v.id)}
                        className="btn-primary py-1.5 px-3 rounded-lg text-xs cursor-pointer"
                      >
                        Confirmar reinício
                      </button>
                    </div>
                  </div>
                )}

                {/* History & Stats Footer */}
                <div
                  className="pt-3 border-t flex flex-col gap-2.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2" style={{ color: 'var(--ink-muted)' }}>
                      <span>
                        Recorde <strong className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>{recordDays}d</strong>
                      </span>
                      {avgAttemptDays !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Média <strong className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>{avgAttemptDays}d</strong>
                          </span>
                        </>
                      )}
                      {history.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            {history.length} {history.length === 1 ? 'tentativa anterior' : 'tentativas anteriores'}
                          </span>
                        </>
                      )}
                    </div>

                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryIds((prev) => ({ ...prev, [v.id]: !isHistoryExpanded }))
                        }
                        className="inline-flex items-center gap-1 font-medium hover:underline cursor-pointer shrink-0"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <History size={12} />
                        <span>Histórico</span>
                        {isHistoryExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </button>
                    )}
                  </div>

                  {isHistoryExpanded && history.length > 0 && (
                    <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {history.map((item) => (
                        <div
                          key={item.id}
                          className="py-2 flex items-center justify-between gap-3 text-xs"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="min-w-0">
                            <p className="font-data" style={{ color: 'var(--ink-secondary)' }}>
                              {formatDatePT(item.startedAt)} → {formatDatePT(item.endedAt)}
                            </p>
                            {item.note && (
                              <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                                {item.note}
                              </p>
                            )}
                          </div>
                          <span className="font-data font-semibold shrink-0" style={{ color: 'var(--ink-primary)' }}>
                            {item.durationDays > 0 ? `${item.durationDays}d` : `${item.durationHours}h`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
