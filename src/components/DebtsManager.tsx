import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  RotateCcw,
  Pencil,
  Trash2,
  X,
  CalendarClock,
  Wallet,
} from 'lucide-react';
import ModernTabs from './ModernTabs';
import { useTodayStr } from '../lib/dateCounters';
import { formatMoney } from '../lib/privacy';

export type DebtDirection = 'receivable' | 'payable';
export type DebtStatus = 'pendente' | 'quitada';

export interface DebtItem {
  id: string;
  direction: DebtDirection;
  person: string;
  description: string;
  amount: number;
  paidAmount: number;
  dueDate?: string;
  status: DebtStatus;
  notes?: string;
  createdAt: number;
  settledAt?: string;
}

interface DebtsManagerProps {
  hideValues: boolean;
  onRegisterTransaction: (payload: {
    type: 'receita' | 'despesa';
    amount: number;
    description: string;
    category: string;
    notes?: string;
  }) => void;
  onOpenCountChange?: (count: number) => void;
}

const STORAGE_KEY = 'lifehub_debts';

function safeNum(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function getRemaining(item: DebtItem): number {
  if (item.status === 'quitada') return 0;
  return Math.max(0, safeNum(item.amount) - safeNum(item.paidAmount));
}

function loadDebts(): DebtItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((d) => d && typeof d === 'object' && d.person)
      .map((d) => ({
        id: String(d.id || `dbt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
        direction: d.direction === 'payable' ? 'payable' : 'receivable',
        person: String(d.person),
        description: String(d.description || ''),
        amount: safeNum(d.amount),
        paidAmount: Math.min(safeNum(d.paidAmount), safeNum(d.amount)),
        dueDate: typeof d.dueDate === 'string' && d.dueDate ? d.dueDate : undefined,
        status: d.status === 'quitada' ? 'quitada' : 'pendente',
        notes: typeof d.notes === 'string' && d.notes ? d.notes : undefined,
        createdAt: Number.isFinite(Number(d.createdAt)) ? Number(d.createdAt) : Date.now(),
        settledAt: typeof d.settledAt === 'string' && d.settledAt ? d.settledAt : undefined,
      }));
  } catch {
    return [];
  }
}

export default function DebtsManager({
  hideValues,
  onRegisterTransaction,
  onOpenCountChange,
}: DebtsManagerProps) {
  const todayStr = useTodayStr();
  const [debts, setDebts] = useState<DebtItem[]>(loadDebts);
  const [directionFilter, setDirectionFilter] = useState<'all' | DebtDirection>('all');
  const [statusFilter, setStatusFilter] = useState<'pendente' | 'quitada' | 'all'>('pendente');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fDirection, setFDirection] = useState<DebtDirection>('receivable');
  const [fPerson, setFPerson] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fPaid, setFPaid] = useState('');
  const [fDescription, setFDescription] = useState('');
  const [fDueDate, setFDueDate] = useState('');
  const [fNotes, setFNotes] = useState('');

  // Payment / Settle modal
  const [payingDebt, setPayingDebt] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [recordInLedger, setRecordInLedger] = useState(true);

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const persist = (next: DebtItem[]) => {
    setDebts(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  useEffect(() => {
    const sync = () => setDebts(loadDebts());
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  const openDebts = useMemo(() => debts.filter((d) => d.status === 'pendente'), [debts]);

  useEffect(() => {
    onOpenCountChange?.(openDebts.length);
  }, [openDebts.length, onOpenCountChange]);

  const totals = useMemo(() => {
    const receivableOpen = debts
      .filter((d) => d.direction === 'receivable' && d.status === 'pendente')
      .reduce((sum, d) => sum + getRemaining(d), 0);
    const payableOpen = debts
      .filter((d) => d.direction === 'payable' && d.status === 'pendente')
      .reduce((sum, d) => sum + getRemaining(d), 0);
    const receivableCount = debts.filter((d) => d.direction === 'receivable' && d.status === 'pendente').length;
    const payableCount = debts.filter((d) => d.direction === 'payable' && d.status === 'pendente').length;
    const overdueCount = debts.filter(
      (d) => d.status === 'pendente' && Boolean(d.dueDate) && (d.dueDate as string) < todayStr
    ).length;
    return {
      receivableOpen,
      payableOpen,
      netBalance: receivableOpen - payableOpen,
      receivableCount,
      payableCount,
      overdueCount,
    };
  }, [debts, todayStr]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return debts
      .filter((d) => {
        if (directionFilter !== 'all' && d.direction !== directionFilter) return false;
        if (statusFilter !== 'all' && d.status !== statusFilter) return false;
        if (q) {
          return (
            d.person.toLowerCase().includes(q) ||
            d.description.toLowerCase().includes(q) ||
            (d.notes || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pendente' ? -1 : 1;
        if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return b.createdAt - a.createdAt;
      });
  }, [debts, directionFilter, statusFilter, searchQuery]);

  const openCreateModal = (preset: DebtDirection = 'receivable') => {
    setEditingId(null);
    setFDirection(preset);
    setFPerson('');
    setFAmount('');
    setFPaid('');
    setFDescription('');
    setFDueDate('');
    setFNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (d: DebtItem) => {
    setEditingId(d.id);
    setFDirection(d.direction);
    setFPerson(d.person);
    setFAmount(String(d.amount));
    setFPaid(d.paidAmount > 0 ? String(d.paidAmount) : '');
    setFDescription(d.description);
    setFDueDate(d.dueDate || '');
    setFNotes(d.notes || '');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(fAmount.replace(',', '.'));
    const paidRaw = fPaid.trim() ? parseFloat(fPaid.replace(',', '.')) : 0;
    const paidAmount = Number.isFinite(paidRaw) && paidRaw > 0 ? Math.min(paidRaw, amount) : 0;
    if (!fPerson.trim() || !Number.isFinite(amount) || amount <= 0) return;

    const isSettled = paidAmount >= amount;

    if (editingId) {
      persist(
        debts.map((d) =>
          d.id === editingId
            ? {
                ...d,
                direction: fDirection,
                person: fPerson.trim(),
                description: fDescription.trim(),
                amount,
                paidAmount,
                dueDate: fDueDate || undefined,
                notes: fNotes.trim() || undefined,
                status: isSettled ? 'quitada' : 'pendente',
                settledAt: isSettled ? d.settledAt || todayStr : undefined,
              }
            : d
        )
      );
      notify('Registro de dívida atualizado.');
    } else {
      const created: DebtItem = {
        id: `dbt_${Date.now()}`,
        direction: fDirection,
        person: fPerson.trim(),
        description: fDescription.trim(),
        amount,
        paidAmount,
        dueDate: fDueDate || undefined,
        notes: fNotes.trim() || undefined,
        status: isSettled ? 'quitada' : 'pendente',
        settledAt: isSettled ? todayStr : undefined,
        createdAt: Date.now(),
      };
      persist([created, ...debts]);
      notify(fDirection === 'receivable' ? 'Valor a receber adicionado.' : 'Dívida a pagar adicionada.');
    }
    setIsModalOpen(false);
    setEditingId(null);
  };

  const openPaymentModal = (d: DebtItem) => {
    const remaining = getRemaining(d);
    setPayingDebt(d);
    setPayAmount(remaining > 0 ? String(remaining) : '');
    setRecordInLedger(true);
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingDebt) return;
    const remaining = getRemaining(payingDebt);
    const val = parseFloat(payAmount.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) return;
    const applied = Math.min(val, remaining);
    const newPaid = safeNum(payingDebt.paidAmount) + applied;
    const isNowSettled = newPaid >= safeNum(payingDebt.amount) - 0.0001;

    persist(
      debts.map((d) =>
        d.id === payingDebt.id
          ? {
              ...d,
              paidAmount: isNowSettled ? d.amount : newPaid,
              status: isNowSettled ? 'quitada' : 'pendente',
              settledAt: isNowSettled ? todayStr : undefined,
            }
          : d
      )
    );

    if (recordInLedger && applied > 0) {
      const label = payingDebt.direction === 'receivable' ? 'Recebido de' : 'Pagamento a';
      const detail = payingDebt.description ? ` · ${payingDebt.description}` : '';
      onRegisterTransaction({
        type: payingDebt.direction === 'receivable' ? 'receita' : 'despesa',
        amount: applied,
        description: `${label} ${payingDebt.person}${detail}`,
        category: 'Dívidas',
        notes: isNowSettled ? 'Dívida quitada' : 'Pagamento parcial de dívida',
      });
    }

    notify(
      isNowSettled
        ? `Quitado com ${payingDebt.person}!`
        : `Registrado ${formatMoney(applied, hideValues)} para ${payingDebt.person}.`
    );
    setPayingDebt(null);
    setPayAmount('');
  };

  const handleReopen = (id: string) => {
    persist(
      debts.map((d) =>
        d.id === id
          ? {
              ...d,
              status: 'pendente',
              paidAmount: d.paidAmount >= d.amount ? 0 : d.paidAmount,
              settledAt: undefined,
            }
          : d
      )
    );
    notify('Dívida reaberta.');
  };

  const handleDelete = (id: string) => {
    persist(debts.filter((d) => d.id !== id));
    notify('Registro removido.');
  };

  return (
    <div className="flex flex-col gap-4 sm:gap-5 text-left">
      {/* KPI Summary */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-4">
        <button
          type="button"
          onClick={() => setDirectionFilter(directionFilter === 'receivable' ? 'all' : 'receivable')}
          className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0 text-left cursor-pointer transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
          style={
            directionFilter === 'receivable'
              ? { borderColor: 'var(--status-positive)' }
              : undefined
          }
        >
          <span className="text-[11px] sm:text-xs font-medium inline-flex items-center gap-1 truncate" style={{ color: 'var(--ink-muted)' }}>
            <ArrowDownLeft size={13} style={{ color: 'var(--status-positive)' }} />
            Me devem
          </span>
          <span className="font-data text-base sm:text-2xl font-semibold truncate" style={{ color: 'var(--status-positive)' }}>
            + {formatMoney(totals.receivableOpen, hideValues)}
          </span>
          <span className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
            {totals.receivableCount} {totals.receivableCount === 1 ? 'pendência' : 'pendências'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDirectionFilter(directionFilter === 'payable' ? 'all' : 'payable')}
          className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0 text-left cursor-pointer transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
          style={
            directionFilter === 'payable'
              ? { borderColor: 'var(--status-danger)' }
              : undefined
          }
        >
          <span className="text-[11px] sm:text-xs font-medium inline-flex items-center gap-1 truncate" style={{ color: 'var(--ink-muted)' }}>
            <ArrowUpRight size={13} style={{ color: 'var(--status-danger)' }} />
            Eu devo
          </span>
          <span className="font-data text-base sm:text-2xl font-semibold truncate" style={{ color: 'var(--status-danger)' }}>
            − {formatMoney(totals.payableOpen, hideValues)}
          </span>
          <span className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
            {totals.payableCount} {totals.payableCount === 1 ? 'pendência' : 'pendências'}
          </span>
        </button>

        <div className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0 col-span-2 sm:col-span-1">
          <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
            Saldo de dívidas
          </span>
          <span
            className="font-data text-base sm:text-2xl font-semibold truncate"
            style={{
              color:
                hideValues || totals.netBalance === 0
                  ? 'var(--ink-primary)'
                  : totals.netBalance > 0
                    ? 'var(--status-positive)'
                    : 'var(--status-danger)',
            }}
          >
            {totals.netBalance > 0 ? '+ ' : totals.netBalance < 0 ? '− ' : ''}
            {formatMoney(Math.abs(totals.netBalance), hideValues)}
          </span>
          <span className="text-[10px] sm:text-[11px] truncate" style={{ color: totals.overdueCount > 0 ? 'var(--status-warning)' : 'var(--ink-muted)' }}>
            {totals.overdueCount > 0
              ? `${totals.overdueCount} vencida${totals.overdueCount > 1 ? 's' : ''}`
              : totals.netBalance >= 0
                ? 'A receber maior que a pagar'
                : 'A pagar maior que a receber'}
          </span>
        </div>
      </section>

      {feedback && (
        <div
          className="px-3.5 py-2 rounded-xl text-xs font-medium border"
          style={{
            backgroundColor: 'var(--status-positive-bg)',
            borderColor: 'var(--status-positive)',
            color: 'var(--ink-primary)',
          }}
        >
          {feedback}
        </div>
      )}

      {/* Quick Action Bar + Filters */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ModernTabs
            tabs={[
              { id: 'all', label: 'Todas' },
              { id: 'receivable', label: 'Me devem', count: totals.receivableCount },
              { id: 'payable', label: 'Eu devo', count: totals.payableCount },
            ]}
            activeTab={directionFilter}
            onChange={setDirectionFilter}
            size="sm"
            fullWidthMobile={false}
            ariaLabel="Filtrar dívidas por tipo"
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openCreateModal('receivable')}
              className="btn-secondary py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} style={{ color: 'var(--status-positive)' }} />
              <span>Me devem</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal('payable')}
              className="btn-primary py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Eu devo</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar pessoa, motivo ou observação..."
              className="input-field pl-9 text-xs py-2"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'pendente' | 'quitada' | 'all')}
            className="input-field text-xs py-2 w-auto"
          >
            <option value="pendente">Pendentes</option>
            <option value="quitada">Quitadas</option>
            <option value="all">Todas</option>
          </select>
        </div>
      </div>

      {/* Debt List */}
      <section className="silver-surface overflow-hidden">
        <div
          className="px-4 sm:px-5 py-3 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {statusFilter === 'pendente'
              ? 'Dívidas em aberto'
              : statusFilter === 'quitada'
                ? 'Dívidas quitadas'
                : 'Todos os registros'}
          </h3>
          <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
            {filtered.length} {filtered.length === 1 ? 'item' : 'itens'}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 sm:p-10 text-center flex flex-col items-center gap-2.5 text-sm" style={{ color: 'var(--ink-muted)' }}>
            <Wallet size={24} className="opacity-50" />
            <p className="text-xs sm:text-sm">
              {statusFilter === 'pendente'
                ? 'Nenhuma dívida em aberto por aqui.'
                : 'Nenhum registro encontrado neste filtro.'}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openCreateModal('receivable')}
                className="btn-secondary py-1.5 px-3 rounded-lg text-xs cursor-pointer"
              >
                + Me devem
              </button>
              <button
                type="button"
                onClick={() => openCreateModal('payable')}
                className="btn-primary py-1.5 px-3 rounded-lg text-xs cursor-pointer"
              >
                + Eu devo
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {filtered.map((item) => {
              const isReceivable = item.direction === 'receivable';
              const isSettled = item.status === 'quitada';
              const remaining = getRemaining(item);
              const pct = item.amount > 0 ? Math.min(100, Math.round((item.paidAmount / item.amount) * 100)) : 0;
              const isOverdue = !isSettled && Boolean(item.dueDate) && (item.dueDate as string) < todayStr;

              return (
                <div
                  key={item.id}
                  className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        backgroundColor: isSettled
                          ? 'var(--bg-track)'
                          : isReceivable
                            ? 'var(--status-positive-bg)'
                            : 'var(--status-danger-bg)',
                        color: isSettled
                          ? 'var(--ink-muted)'
                          : isReceivable
                            ? 'var(--status-positive)'
                            : 'var(--status-danger)',
                      }}
                    >
                      {isReceivable ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h4
                          className={`text-sm font-semibold truncate ${isSettled ? 'line-through opacity-70' : ''}`}
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {item.person}
                        </h4>
                        <span
                          className="text-[10px] font-semibold uppercase tracking-wide"
                          style={{
                            color: isSettled
                              ? 'var(--ink-muted)'
                              : isReceivable
                                ? 'var(--status-positive)'
                                : 'var(--status-danger)',
                          }}
                        >
                          {isSettled ? 'Quitada' : isReceivable ? 'Me deve' : 'Eu devo'}
                        </span>
                      </div>

                      <p className="text-xs truncate mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {item.description || 'Sem descrição'}
                        {item.dueDate && (
                          <>
                            {' · '}
                            <span
                              className="inline-flex items-center gap-0.5 font-data"
                              style={{ color: isOverdue ? 'var(--status-danger)' : 'var(--ink-muted)' }}
                            >
                              <CalendarClock size={10} />
                              {item.dueDate}
                              {isOverdue ? ' (vencida)' : ''}
                            </span>
                          </>
                        )}
                      </p>

                      {item.paidAmount > 0 && !isSettled && (
                        <div className="mt-1.5 max-w-[220px] space-y-1">
                          <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: isReceivable ? 'var(--status-positive)' : 'var(--accent-gold, #B99A4E)',
                              }}
                            />
                          </div>
                          <p className="text-[10px] font-data" style={{ color: 'var(--ink-muted)' }}>
                            {isReceivable ? 'Recebido' : 'Pago'}: {formatMoney(item.paidAmount, hideValues)} de{' '}
                            {formatMoney(item.amount, hideValues)} ({pct}%)
                          </p>
                        </div>
                      )}

                      {item.notes && (
                        <p className="text-[11px] truncate mt-0.5 italic" style={{ color: 'var(--ink-secondary)' }}>
                          {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 pl-11 sm:pl-0 shrink-0">
                    <div className="text-left sm:text-right mr-1.5">
                      <span
                        className="font-data text-sm font-semibold block"
                        style={{
                          color: isSettled
                            ? 'var(--ink-muted)'
                            : isReceivable
                              ? 'var(--status-positive)'
                              : 'var(--status-danger)',
                        }}
                      >
                        {isSettled
                          ? formatMoney(item.amount, hideValues)
                          : `${isReceivable ? '+' : '−'} ${formatMoney(remaining, hideValues)}`}
                      </span>
                      {item.paidAmount > 0 && !isSettled && (
                        <span className="text-[10px] font-data block" style={{ color: 'var(--ink-muted)' }}>
                          restante
                        </span>
                      )}
                    </div>

                    {isSettled ? (
                      <button
                        type="button"
                        onClick={() => handleReopen(item.id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        style={{ color: 'var(--ink-secondary)' }}
                        title="Reabrir dívida"
                        aria-label="Reabrir dívida"
                      >
                        <RotateCcw size={13} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openPaymentModal(item)}
                        className="px-2.5 h-8 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        style={{
                          backgroundColor: isReceivable ? 'var(--status-positive-bg)' : 'var(--bg-track)',
                          color: isReceivable ? 'var(--status-positive)' : 'var(--ink-primary)',
                        }}
                        title={isReceivable ? 'Registrar recebimento / quitar' : 'Registrar pagamento / quitar'}
                      >
                        <Check size={12} />
                        <span>{isReceivable ? 'Receber' : 'Pagar'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      style={{ color: 'var(--ink-secondary)' }}
                      aria-label="Editar dívida"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      style={{ color: 'var(--ink-muted)' }}
                      aria-label="Excluir dívida"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add / Edit Debt Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-md w-full p-5 sm:p-6 flex flex-col gap-4 text-left max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {editingId ? 'Editar dívida' : 'Registrar dívida'}
              </h4>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-track)' }}>
                <button
                  type="button"
                  onClick={() => setFDirection('receivable')}
                  className="py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                  style={
                    fDirection === 'receivable'
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--status-positive)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  Me devem
                </button>
                <button
                  type="button"
                  onClick={() => setFDirection('payable')}
                  className="py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                  style={
                    fDirection === 'payable'
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--status-danger)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  Eu devo
                </button>
              </div>

              <input
                type="text"
                placeholder={fDirection === 'receivable' ? 'Quem te deve (nome)' : 'A quem você deve (nome ou loja)'}
                value={fPerson}
                onChange={(e) => setFPerson(e.target.value)}
                className="input-field text-sm"
                autoFocus
                required
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  placeholder="Valor total"
                  value={fAmount}
                  onChange={(e) => setFAmount(e.target.value)}
                  className="input-field text-sm font-data"
                  step="any"
                  min="0.01"
                  required
                />
                <input
                  type="number"
                  placeholder={fDirection === 'receivable' ? 'Já recebido (opc.)' : 'Já pago (opc.)'}
                  value={fPaid}
                  onChange={(e) => setFPaid(e.target.value)}
                  className="input-field text-sm font-data"
                  step="any"
                  min="0"
                />
              </div>

              <input
                type="text"
                placeholder="Motivo (ex: Empréstimo, almoço, conta dividida)"
                value={fDescription}
                onChange={(e) => setFDescription(e.target.value)}
                className="input-field text-sm"
              />

              <div>
                <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                  Previsão de pagamento / vencimento (opcional)
                </label>
                <input
                  type="date"
                  value={fDueDate}
                  onChange={(e) => setFDueDate(e.target.value)}
                  className="input-field text-sm font-data"
                />
              </div>

              <textarea
                placeholder="Observações (ex: combinamos em 2x, Pix...)"
                value={fNotes}
                onChange={(e) => setFNotes(e.target.value)}
                className="input-field text-xs h-16 resize-none"
              />

              <div className="flex gap-2.5 pt-1">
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
                  {editingId ? 'Salvar alterações' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment / Settle Modal */}
      {payingDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-5 flex flex-col gap-3.5 text-left">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {payingDebt.direction === 'receivable' ? 'Registrar recebimento' : 'Registrar pagamento'}
              </h4>
              <button
                type="button"
                onClick={() => setPayingDebt(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              <strong style={{ color: 'var(--ink-primary)' }}>{payingDebt.person}</strong>
              {payingDebt.description ? ` · ${payingDebt.description}` : ''}
              <br />
              Faltam <span className="font-data font-semibold">{formatMoney(getRemaining(payingDebt), hideValues)}</span>.
            </p>

            <form onSubmit={handleConfirmPayment} className="flex flex-col gap-3">
              <input
                type="number"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Valor pago"
                className="input-field text-sm font-data"
                step="any"
                min="0.01"
                max={getRemaining(payingDebt)}
                autoFocus
                required
              />

              <label className="flex items-center gap-2 text-xs cursor-pointer select-none" style={{ color: 'var(--ink-secondary)' }}>
                <input
                  type="checkbox"
                  checked={recordInLedger}
                  onChange={(e) => setRecordInLedger(e.target.checked)}
                  className="w-4 h-4 cursor-pointer"
                />
                <span>
                  Lançar também como{' '}
                  {payingDebt.direction === 'receivable' ? 'receita' : 'despesa'} em Finanças
                </span>
              </label>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPayingDebt(null)}
                  className="flex-1 btn-secondary py-2 px-3 rounded-xl text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 btn-primary py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
