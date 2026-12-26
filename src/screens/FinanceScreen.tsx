import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  X,
  Search,
  Pencil,
  Download,
  Receipt,
  Table2,
  ShoppingCart,
  BarChart3,
  Copy,
  Check,
  Clock,
  Repeat,
  Eye,
  EyeOff,
  HandCoins,
} from 'lucide-react';
import AnnualBalanceTable from '../components/AnnualBalanceTable';
import ShoppingListSegmented from '../components/ShoppingListSegmented';
import DebtsManager from '../components/DebtsManager';
import FinanceInsights, { FinanceTransaction } from '../components/FinanceInsights';
import ModernTabs from '../components/ModernTabs';
import { useTodayStr } from '../lib/dateCounters';
import { isValuesHidden, toggleValuesHidden, formatMoney } from '../lib/privacy';

const MONTH_LABELS: Record<string, string> = {
  '01': 'Jan',
  '02': 'Fev',
  '03': 'Mar',
  '04': 'Abr',
  '05': 'Mai',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Ago',
  '09': 'Set',
  '10': 'Out',
  '11': 'Nov',
  '12': 'Dez',
};

const PRESET_CATEGORIES = [
  'Salário',
  'Freelance',
  'Investimentos',
  'Alimentação',
  'Moradia',
  'Transporte',
  'Saúde',
  'Educação',
  'Lazer',
  'Assinaturas',
  'Compras',
  'Geral',
];

const PRESET_ACCOUNTS = ['Principal', 'Poupança', 'Investimentos', 'Carteira'];

const PAYMENT_OPTIONS: { id: string; label: string }[] = [
  { id: 'pix', label: 'Pix' },
  { id: 'credito', label: 'Cartão de crédito' },
  { id: 'debito', label: 'Cartão de débito' },
  { id: 'dinheiro', label: 'Dinheiro' },
  { id: 'transferencia', label: 'Transferência' },
  { id: 'boleto', label: 'Boleto' },
];

const PAYMENT_LABEL_MAP: Record<string, string> = PAYMENT_OPTIONS.reduce(
  (acc, item) => ({ ...acc, [item.id]: item.label }),
  {} as Record<string, string>
);

const formatMonthKey = (key: string) => {
  const [y, m] = key.split('-');
  return `${MONTH_LABELS[m] || m} ${y}`;
};

const getPreviousMonthKey = (monthKey: string): string => {
  const [yStr, mStr] = monthKey.split('-');
  let y = Number(yStr);
  let m = Number(mStr) - 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
};

const addOneMonthToDateStr = (dateStr: string): string => {
  const d = new Date((dateStr || new Date().toISOString().split('T')[0]) + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
  const targetDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(targetDay, maxDay));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const getDaysRemainingInMonth = (todayStr: string): number => {
  const d = new Date(todayStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return 1;
  const totalDays = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return Math.max(1, totalDays - d.getDate() + 1);
};

const safeAmount = (t: FinanceTransaction) =>
  Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0;

export default function FinanceScreen() {
  const todayStr = useTodayStr();
  const [hideValues, setHideValues] = useState<boolean>(isValuesHidden);

  useEffect(() => {
    const syncPrivacy = () => setHideValues(isValuesHidden());
    window.addEventListener('lifehub_privacy_changed', syncPrivacy);
    return () => window.removeEventListener('lifehub_privacy_changed', syncPrivacy);
  }, []);

  const [transactions, setTransactions] = useState<FinanceTransaction[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_finance_transactions');
      return saved
        ? JSON.parse(saved)
        : [
            {
              id: 'tx_1',
              type: 'receita',
              amount: 5000,
              description: 'Salário / Renda',
              category: 'Salário',
              date: '2026-10-01',
              account: 'Principal',
              paymentMethod: 'transferencia',
              status: 'pago',
              recurring: true,
            },
            {
              id: 'tx_2',
              type: 'despesa',
              amount: 800,
              description: 'Supermercado e Alimentação',
              category: 'Alimentação',
              date: '2026-10-05',
              account: 'Principal',
              paymentMethod: 'debito',
              status: 'pago',
            },
          ];
    } catch {
      return [];
    }
  });

  const [monthlyBudget, setMonthlyBudget] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('lifehub_monthly_budget'));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  const [view, setView] = useState<'ledger' | 'debts' | 'insights' | 'annual' | 'shopping'>('ledger');
  const [openDebtsCount, setOpenDebtsCount] = useState<number>(() => {
    try {
      const raw = localStorage.getItem('lifehub_debts');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((d: any) => d?.status !== 'quitada').length : 0;
    } catch {
      return 0;
    }
  });
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'receita' | 'despesa'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pago' | 'pendente'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [breakdownType, setBreakdownType] = useState<'despesa' | 'receita'>('despesa');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Add / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [fType, setFType] = useState<'receita' | 'despesa'>('despesa');
  const [fAmount, setFAmount] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fCategory, setFCategory] = useState('Geral');
  const [fDate, setFDate] = useState(() => todayStr);
  const [fPayment, setFPayment] = useState('pix');
  const [fStatus, setFStatus] = useState<'pago' | 'pendente'>('pago');
  const [fAccount, setFAccount] = useState('Principal');
  const [fRecurring, setFRecurring] = useState(false);
  const [fNotes, setFNotes] = useState('');

  const showFeedback = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => setFeedbackMsg(null), 2600);
  };

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_finance_transactions');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setTransactions(parsed);
        }
        const savedDebts = localStorage.getItem('lifehub_debts');
        if (savedDebts) {
          const parsedDebts = JSON.parse(savedDebts);
          if (Array.isArray(parsedDebts)) {
            setOpenDebtsCount(parsedDebts.filter((d: any) => d?.status !== 'quitada').length);
          }
        }
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (t?.date && t.date.length >= 7) {
        set.add(t.date.slice(0, 7));
      }
    });
    return Array.from(set).sort().reverse();
  }, [transactions]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => {
      if (t?.category) set.add(t.category);
    });
    return Array.from(set).sort();
  }, [transactions]);

  const monthTransactions = useMemo(() => {
    if (selectedMonth === 'all') return transactions;
    return transactions.filter((t) => t?.date && t.date.startsWith(selectedMonth));
  }, [transactions, selectedMonth]);

  const previousMonthTotals = useMemo(() => {
    if (selectedMonth === 'all') return null;
    const prevKey = getPreviousMonthKey(selectedMonth);
    const prevTx = transactions.filter((t) => t?.date && t.date.startsWith(prevKey));
    if (prevTx.length === 0) return null;
    const rec = prevTx.filter((t) => t.type === 'receita').reduce((s, t) => s + safeAmount(t), 0);
    const exp = prevTx.filter((t) => t.type === 'despesa').reduce((s, t) => s + safeAmount(t), 0);
    return { key: prevKey, receitas: rec, despesas: exp, saldo: rec - exp };
  }, [transactions, selectedMonth]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        const effectiveStatus = t.status || 'pago';
        if (statusFilter !== 'all' && effectiveStatus !== statusFilter) return false;
        if (categoryFilter !== 'all' && (t.category || 'Geral') !== categoryFilter) return false;
        if (paymentFilter !== 'all' && (t.paymentMethod || '') !== paymentFilter) return false;
        if (q) {
          return (
            t.description.toLowerCase().includes(q) ||
            (t.category || '').toLowerCase().includes(q) ||
            (t.account || '').toLowerCase().includes(q) ||
            (t.notes || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'date_asc') return (a.date || '').localeCompare(b.date || '');
        if (sortBy === 'amount_desc') return safeAmount(b) - safeAmount(a);
        if (sortBy === 'amount_asc') return safeAmount(a) - safeAmount(b);
        return (b.date || '').localeCompare(a.date || '');
      });
  }, [monthTransactions, typeFilter, statusFilter, categoryFilter, paymentFilter, searchQuery, sortBy]);

  const totalReceitas = monthTransactions
    .filter((t) => t.type === 'receita')
    .reduce((acc, t) => acc + safeAmount(t), 0);
  const totalDespesas = monthTransactions
    .filter((t) => t.type === 'despesa')
    .reduce((acc, t) => acc + safeAmount(t), 0);
  const saldo = totalReceitas - totalDespesas;

  const pendingReceitas = monthTransactions
    .filter((t) => t.type === 'receita' && t.status === 'pendente')
    .reduce((acc, t) => acc + safeAmount(t), 0);
  const pendingDespesas = monthTransactions
    .filter((t) => t.type === 'despesa' && t.status === 'pendente')
    .reduce((acc, t) => acc + safeAmount(t), 0);
  const pendingCount = monthTransactions.filter((t) => t.status === 'pendente').length;

  const totalAllTimeBalance = useMemo(() => {
    const inc = transactions.filter((t) => t.type === 'receita').reduce((acc, t) => acc + safeAmount(t), 0);
    const exp = transactions.filter((t) => t.type === 'despesa').reduce((acc, t) => acc + safeAmount(t), 0);
    return inc - exp;
  }, [transactions]);

  const savingsRate = totalReceitas > 0 ? Math.round(((totalReceitas - totalDespesas) / totalReceitas) * 100) : 0;

  // Automatic comparison helper
  const calcDeltaPct = (curr: number, prev: number | undefined): string | null => {
    if (prev === undefined || prev === 0) return null;
    const pct = Math.round(((curr - prev) / Math.abs(prev)) * 100);
    return `${pct >= 0 ? '+' : ''}${pct}% vs ${MONTH_LABELS[previousMonthTotals!.key.split('-')[1]]}`;
  };

  const expenseDaysDivisor = useMemo(() => {
    if (selectedMonth === 'all') {
      const uniqueDates = new Set(monthTransactions.map((t) => t.date).filter(Boolean));
      return Math.max(1, uniqueDates.size);
    }
    if (selectedMonth === todayStr.slice(0, 7)) {
      return Math.max(1, Number(todayStr.slice(8, 10)));
    }
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }, [selectedMonth, monthTransactions, todayStr]);

  const avgDailyExpense = Math.round(totalDespesas / expenseDaysDivisor);
  const daysRemaining = getDaysRemainingInMonth(todayStr);
  const dailySafeBudget =
    monthlyBudget > 0 && totalDespesas < monthlyBudget
      ? Math.round((monthlyBudget - totalDespesas) / daysRemaining)
      : 0;

  // Detailed category breakdown (toggleable between Despesas and Receitas)
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { amount: number; count: number }> = {};
    const list = monthTransactions.filter((t) => t.type === breakdownType);
    const total = list.reduce((s, t) => s + safeAmount(t), 0);
    list.forEach((t) => {
      const key = t.category || 'Geral';
      if (!map[key]) map[key] = { amount: 0, count: 0 };
      map[key].amount += safeAmount(t);
      map[key].count += 1;
    });
    return Object.entries(map)
      .map(([name, stats]) => ({
        name,
        amount: stats.amount,
        count: stats.count,
        avg: Math.round(stats.amount / Math.max(1, stats.count)),
        pct: total > 0 ? Math.round((stats.amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTransactions, breakdownType]);

  const budgetPct = monthlyBudget > 0 ? Math.min(100, Math.round((totalDespesas / monthlyBudget) * 100)) : 0;

  const persist = (updated: FinanceTransaction[]) => {
    setTransactions(updated);
    localStorage.setItem('lifehub_finance_transactions', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const openCreateModal = () => {
    setEditingTxId(null);
    setFType('despesa');
    setFAmount('');
    setFDesc('');
    setFCategory('Geral');
    setFDate(todayStr);
    setFPayment('pix');
    setFStatus('pago');
    setFAccount('Principal');
    setFRecurring(false);
    setFNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (t: FinanceTransaction) => {
    setEditingTxId(t.id);
    setFType(t.type);
    setFAmount(String(t.amount));
    setFDesc(t.description);
    setFCategory(t.category || 'Geral');
    setFDate(t.date || todayStr);
    setFPayment(t.paymentMethod || 'pix');
    setFStatus(t.status || 'pago');
    setFAccount(t.account || 'Principal');
    setFRecurring(Boolean(t.recurring));
    setFNotes(t.notes || '');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(fAmount.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0 || !fDesc.trim()) return;

    const payload = {
      type: fType,
      amount: val,
      description: fDesc.trim(),
      category: fCategory.trim() || (fType === 'receita' ? 'Renda' : 'Despesa'),
      date: fDate || todayStr,
      paymentMethod: fPayment,
      status: fStatus,
      account: fAccount.trim() || 'Principal',
      recurring: fRecurring,
      notes: fNotes.trim() || undefined,
    };

    if (editingTxId) {
      persist(transactions.map((t) => (t.id === editingTxId ? { ...t, ...payload } : t)));
      showFeedback('Transação atualizada.');
    } else {
      const newTx: FinanceTransaction = {
        id: 'tx_' + Date.now(),
        ...payload,
      };
      persist([newTx, ...transactions]);
      showFeedback('Transação adicionada.');
    }

    setEditingTxId(null);
    setIsModalOpen(false);
  };

  const handleToggleStatus = (id: string) => {
    persist(
      transactions.map((t) =>
        t.id === id ? { ...t, status: (t.status || 'pago') === 'pago' ? 'pendente' : 'pago' } : t
      )
    );
  };

  const handleDuplicateNextMonth = (t: FinanceTransaction) => {
    const nextDate = addOneMonthToDateStr(t.date || todayStr);
    const cloned: FinanceTransaction = {
      ...t,
      id: 'tx_' + Date.now(),
      date: nextDate,
      status: 'pendente',
    };
    persist([cloned, ...transactions]);
    showFeedback(`Duplicado para ${formatMonthKey(nextDate.slice(0, 7))} como pendente.`);
  };

  const handleConvertShoppingToExpense = (item: { title: string; amount: number }) => {
    const newTx: FinanceTransaction = {
      id: 'tx_' + Date.now(),
      type: 'despesa',
      amount: item.amount,
      description: item.title,
      category: 'Compras',
      date: todayStr,
      paymentMethod: 'pix',
      status: 'pago',
      account: 'Principal',
      notes: 'Convertido da lista de compras',
    };
    persist([newTx, ...transactions]);
    showFeedback(`“${item.title}” lançado como despesa.`);
  };

  const handleRegisterDebtPaymentTx = (payload: {
    type: 'receita' | 'despesa';
    amount: number;
    description: string;
    category: string;
    notes?: string;
  }) => {
    const newTx: FinanceTransaction = {
      id: 'tx_' + Date.now(),
      type: payload.type,
      amount: payload.amount,
      description: payload.description,
      category: payload.category,
      date: todayStr,
      paymentMethod: 'pix',
      status: 'pago',
      account: 'Principal',
      notes: payload.notes,
    };
    persist([newTx, ...transactions]);
  };

  const handleDelete = (id: string) => {
    persist(transactions.filter((t) => t.id !== id));
  };

  const handleSaveBudget = () => {
    const num = Number(budgetInput.replace(',', '.'));
    if (Number.isFinite(num) && num >= 0) {
      setMonthlyBudget(num);
      localStorage.setItem('lifehub_monthly_budget', String(num));
    }
    setIsEditingBudget(false);
  };

  const handleClearFilters = () => {
    setTypeFilter('all');
    setStatusFilter('all');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setSearchQuery('');
  };

  const hasActiveFilters =
    typeFilter !== 'all' ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    Boolean(searchQuery.trim());

  const handleExportCsv = () => {
    const rows = [
      ['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Pagamento', 'Status', 'Recorrente', 'Valor', 'Notas'],
      ...filteredTransactions.map((t) => [
        t.date,
        t.type,
        `"${t.description.replace(/"/g, '""')}"`,
        `"${(t.category || 'Geral').replace(/"/g, '""')}"`,
        `"${(t.account || 'Principal').replace(/"/g, '""')}"`,
        `"${PAYMENT_LABEL_MAP[t.paymentMethod || ''] || '—'}"`,
        t.status || 'pago',
        t.recurring ? 'Sim' : 'Não',
        String(t.amount),
        `"${(t.notes || '').replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifehub-financas-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSelectMonthFromReport = (monthKey: string) => {
    setSelectedMonth(monthKey);
    setView('ledger');
  };

  const savingsStatusLabel =
    totalReceitas <= 0
      ? 'Sem receitas'
      : savingsRate >= 25
        ? 'Excelente'
        : savingsRate >= 10
          ? 'Equilibrada'
          : savingsRate >= 0
            ? 'Baixa margem'
            : 'Déficit';

  return (
    <div className="flex flex-col gap-6 text-left">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Finanças
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Fluxo de caixa, contas pendentes, gráficos anuais, categorias e simulador de compras
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleValuesHidden()}
            className="btn-secondary py-2.5 px-3 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
            title={hideValues ? 'Mostrar valores financeiros' : 'Ocultar valores financeiros'}
            aria-label={hideValues ? 'Mostrar valores financeiros' : 'Ocultar valores financeiros'}
          >
            {hideValues ? <Eye size={14} /> : <EyeOff size={14} />}
            <span className="hidden sm:inline">{hideValues ? 'Mostrar' : 'Ocultar'}</span>
          </button>
          {view === 'ledger' && filteredTransactions.length > 0 && (
            <button
              onClick={handleExportCsv}
              className="btn-secondary py-2.5 px-3.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
              title="Exportar lançamentos filtrados em CSV"
            >
              <Download size={14} />
              <span className="hidden sm:inline">CSV</span>
            </button>
          )}
          {view !== 'debts' && (
            <button
              onClick={openCreateModal}
              className="btn-primary py-2.5 px-5 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus size={16} />
              <span>Nova transação</span>
            </button>
          )}
        </div>
      </header>

      {feedbackMsg && (
        <div
          className="px-4 py-2.5 rounded-xl text-xs font-medium border"
          style={{
            backgroundColor: 'var(--status-positive-bg)',
            borderColor: 'var(--status-positive)',
            color: 'var(--ink-primary)',
          }}
        >
          {feedbackMsg}
        </div>
      )}

      {/* Modern View Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ModernTabs
          tabs={[
            { id: 'ledger', label: 'Lançamentos', icon: Receipt, count: transactions.length },
            { id: 'debts', label: 'Dívidas', icon: HandCoins, count: openDebtsCount },
            { id: 'insights', label: 'Análises', icon: BarChart3 },
            { id: 'annual', label: 'Balanço anual', icon: Table2 },
            { id: 'shopping', label: 'Compras', icon: ShoppingCart },
          ]}
          activeTab={view}
          onChange={setView}
          ariaLabel="Seções de Finanças"
        />

        {view === 'ledger' && availableMonths.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setSelectedMonth('all')}
              className="px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors"
              style={
                selectedMonth === 'all'
                  ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                  : { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-secondary)', border: '1px solid var(--border-subtle)' }
              }
            >
              Todos
            </button>
            {availableMonths.map((mk) => (
              <button
                key={mk}
                onClick={() => setSelectedMonth(mk)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium font-data whitespace-nowrap cursor-pointer transition-colors"
                style={
                  selectedMonth === mk
                    ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                    : { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-secondary)', border: '1px solid var(--border-subtle)' }
                }
              >
                {formatMonthKey(mk)}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === 'ledger' ? (
        <>
          {/* 4-Column Financial Summary with Automatic Comparisons */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
            <div className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
                Receitas
              </span>
              <span className="font-data text-base sm:text-2xl font-semibold truncate" style={{ color: 'var(--status-positive)' }}>
                + {formatMoney(totalReceitas, hideValues)}
              </span>
              <span className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                {previousMonthTotals
                  ? calcDeltaPct(totalReceitas, previousMonthTotals.receitas) || 'Sem comparativo'
                  : pendingReceitas > 0
                    ? `${formatMoney(pendingReceitas, hideValues)} pendentes`
                    : `${monthTransactions.filter((t) => t.type === 'receita').length} entradas`}
              </span>
            </div>

            <div className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
                Despesas
              </span>
              <span className="font-data text-base sm:text-2xl font-semibold truncate" style={{ color: 'var(--status-danger)' }}>
                − {formatMoney(totalDespesas, hideValues)}
              </span>
              <span className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                {previousMonthTotals
                  ? calcDeltaPct(totalDespesas, previousMonthTotals.despesas) || `Média ${formatMoney(avgDailyExpense, hideValues)}/dia`
                  : `Média ${formatMoney(avgDailyExpense, hideValues)}/dia`}
              </span>
            </div>

            <div className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
                Saldo do período
              </span>
              <span
                className="font-data text-base sm:text-2xl font-semibold truncate"
                style={{ color: hideValues || saldo >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
              >
                {formatMoney(saldo, hideValues)}
              </span>
              <span className="text-[10px] sm:text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                Acumulado: <span className="font-data">{formatMoney(totalAllTimeBalance, hideValues)}</span>
              </span>
            </div>

            <div className="silver-surface p-3 sm:p-5 flex flex-col gap-0.5 sm:gap-1 min-w-0">
              <span className="text-[11px] sm:text-xs font-medium truncate" style={{ color: 'var(--ink-muted)' }}>
                Taxa de poupança
              </span>
              <span
                className="font-data text-base sm:text-2xl font-semibold truncate"
                style={{
                  color:
                    savingsRate >= 20
                      ? 'var(--status-positive)'
                      : savingsRate < 0
                        ? 'var(--status-danger)'
                        : 'var(--ink-primary)',
                }}
              >
                {totalReceitas > 0 ? `${savingsRate}%` : '—'}
              </span>
              <span className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                {savingsStatusLabel}
              </span>
            </div>
          </section>

          {/* Budget Target + Pending Overview + Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Monthly Budget Card */}
              <section className="silver-surface p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Teto de despesas
                  </h3>
                  {!isEditingBudget && (
                    <button
                      onClick={() => {
                        setBudgetInput(monthlyBudget > 0 ? String(monthlyBudget) : '');
                        setIsEditingBudget(true);
                      }}
                      className="text-xs font-medium hover:underline cursor-pointer"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {monthlyBudget > 0 ? 'Ajustar' : 'Definir meta'}
                    </button>
                  )}
                </div>

                {isEditingBudget ? (
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Ex: 3000"
                      value={budgetInput}
                      onChange={(e) => setBudgetInput(e.target.value)}
                      className="input-field text-xs font-data py-2"
                      min="0"
                      autoFocus
                    />
                    <button onClick={handleSaveBudget} className="btn-primary px-3 rounded-lg text-xs cursor-pointer">
                      Salvar
                    </button>
                    <button onClick={() => setIsEditingBudget(false)} className="btn-secondary px-2.5 rounded-lg text-xs cursor-pointer">
                      <X size={13} />
                    </button>
                  </div>
                ) : monthlyBudget > 0 ? (
                  <>
                    <div className="flex items-baseline justify-between">
                      <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {formatMoney(totalDespesas, hideValues)}
                        <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                          {' '}/ {formatMoney(monthlyBudget, hideValues)}
                        </span>
                      </span>
                      <span
                        className="font-data text-xs font-semibold"
                        style={{ color: totalDespesas > monthlyBudget ? 'var(--status-danger)' : 'var(--ink-secondary)' }}
                      >
                        {budgetPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden silver-track">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${budgetPct}%`,
                          background: totalDespesas > monthlyBudget ? 'var(--status-danger)' : 'var(--silver-metal-bar)',
                        }}
                      />
                    </div>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {totalDespesas > monthlyBudget
                        ? `Excedido em ${formatMoney(totalDespesas - monthlyBudget, hideValues)}.`
                        : `Margem de ${formatMoney(monthlyBudget - totalDespesas, hideValues)} · ~${formatMoney(dailySafeBudget, hideValues)}/dia restante.`}
                    </p>
                  </>
                ) : (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                    Defina um limite para acompanhar margem restante e média diária segura de gastos.
                  </p>
                )}
              </section>

              {/* Pending Items Strip */}
              <section className="silver-surface p-5 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Pendências ({pendingCount})
                  </span>
                  <span className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                    {pendingCount === 0
                      ? 'Tudo quitado neste período'
                      : `A pagar: ${formatMoney(pendingDespesas, hideValues)} · A receber: ${formatMoney(pendingReceitas, hideValues)}`}
                  </span>
                </div>
                {pendingCount > 0 && (
                  <button
                    onClick={() => setStatusFilter(statusFilter === 'pendente' ? 'all' : 'pendente')}
                    className="btn-secondary px-3 py-1.5 rounded-lg text-xs shrink-0 cursor-pointer"
                  >
                    {statusFilter === 'pendente' ? 'Mostrar tudo' : 'Ver pendentes'}
                  </button>
                )}
              </section>
            </div>

            {/* Category Breakdown (Interactive + Toggleable) */}
            <section className="lg:col-span-7 silver-surface p-5 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Distribuição por categoria
                  </h3>
                  <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    Toque em uma categoria para filtrar os lançamentos
                  </p>
                </div>
                <ModernTabs
                  tabs={[
                    { id: 'despesa', label: 'Despesas' },
                    { id: 'receita', label: 'Receitas' },
                  ]}
                  activeTab={breakdownType}
                  onChange={setBreakdownType}
                  size="sm"
                  fullWidthMobile={false}
                  ariaLabel="Tipo de categoria"
                />
              </div>

              {categoryBreakdown.length === 0 ? (
                <p className="text-xs py-4" style={{ color: 'var(--ink-muted)' }}>
                  Nenhum lançamento de {breakdownType} registrado neste período.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                  {categoryBreakdown.slice(0, 8).map((cat) => {
                    const isSelected = categoryFilter === cat.name;
                    return (
                      <button
                        key={cat.name}
                        type="button"
                        onClick={() => setCategoryFilter(isSelected ? 'all' : cat.name)}
                        className="flex flex-col gap-1 text-left rounded-lg p-1.5 -m-1.5 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.03] cursor-pointer"
                        style={isSelected ? { backgroundColor: 'var(--bg-track)' } : undefined}
                      >
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                            {cat.name}{' '}
                            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              ({cat.count} · méd {formatMoney(cat.avg, hideValues)})
                            </span>
                          </span>
                          <span className="font-data shrink-0 font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                            {formatMoney(cat.amount, hideValues)} · {cat.pct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                          <div className="h-full rounded-full silver-bar" style={{ width: `${cat.pct}%` }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Search & Detailed Filter Controls */}
          <div className="flex flex-col gap-2.5">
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
                  placeholder="Buscar por descrição, categoria, conta ou notas..."
                  className="input-field pl-9 text-xs py-2.5"
                />
              </div>
              <ModernTabs
                tabs={[
                  { id: 'all', label: 'Todas' },
                  { id: 'receita', label: 'Receitas' },
                  { id: 'despesa', label: 'Despesas' },
                ]}
                activeTab={typeFilter}
                onChange={setTypeFilter}
                size="sm"
                fullWidthMobile={false}
                ariaLabel="Filtrar tipo de transação"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="input-field text-xs py-2 w-auto"
              >
                <option value="all">Status: Todos</option>
                <option value="pago">Pagos / recebidos</option>
                <option value="pendente">Pendentes</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="input-field text-xs py-2 w-auto"
              >
                <option value="all">Categoria: Todas</option>
                {availableCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="input-field text-xs py-2 w-auto"
              >
                <option value="all">Pagamento: Todos</option>
                {PAYMENT_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="input-field text-xs py-2 w-auto"
              >
                <option value="date_desc">Mais recentes</option>
                <option value="date_asc">Mais antigas</option>
                <option value="amount_desc">Maior valor</option>
                <option value="amount_asc">Menor valor</option>
              </select>

              {hasActiveFilters && (
                <button
                  onClick={handleClearFilters}
                  className="text-xs font-medium px-2.5 py-2 hover:underline cursor-pointer"
                  style={{ color: 'var(--ink-secondary)' }}
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>

          {/* Ledger List */}
          <section className="silver-surface overflow-hidden">
            <div
              className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Histórico {selectedMonth === 'all' ? 'completo' : `de ${formatMonthKey(selectedMonth)}`}
              </h3>
              <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                {filteredTransactions.length} {filteredTransactions.length === 1 ? 'registro' : 'registros'}
              </span>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center gap-3 text-sm" style={{ color: 'var(--ink-muted)' }}>
                <p>Nenhuma transação encontrada neste filtro.</p>
                {hasActiveFilters && (
                  <button onClick={handleClearFilters} className="btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer">
                    Limpar filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {filteredTransactions.map((t) => {
                  const isInc = t.type === 'receita';
                  const isPending = t.status === 'pendente';
                  const payLabel = t.paymentMethod ? PAYMENT_LABEL_MAP[t.paymentMethod] : null;
                  return (
                    <div
                      key={t.id}
                      className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            backgroundColor: isInc ? 'var(--status-positive-bg)' : 'var(--status-danger-bg)',
                            color: isInc ? 'var(--status-positive)' : 'var(--status-danger)',
                          }}
                        >
                          {isInc ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <h4 className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                              {t.description}
                            </h4>
                            {t.recurring && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-medium"
                                style={{ color: 'var(--ink-muted)' }}
                                title="Lançamento recorrente"
                              >
                                <Repeat size={10} /> mensal
                              </span>
                            )}
                          </div>
                          <p className="text-xs truncate mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                            {t.category || 'Geral'}
                            {t.account ? ` · ${t.account}` : ''}
                            {payLabel ? ` · ${payLabel}` : ''}
                            {' · '}
                            <span className="font-data">{t.date}</span>
                            {isPending && (
                              <>
                                {' · '}
                                <span style={{ color: 'var(--status-warning)' }}>Pendente</span>
                              </>
                            )}
                          </p>
                          {t.notes && (
                            <p className="text-[11px] truncate mt-0.5 italic" style={{ color: 'var(--ink-secondary)' }}>
                              {t.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-1.5 pl-11 sm:pl-0 shrink-0">
                        <span
                          className="font-data text-sm font-semibold mr-2"
                          style={{
                            color: isPending
                              ? 'var(--ink-secondary)'
                              : isInc
                                ? 'var(--status-positive)'
                                : 'var(--ink-primary)',
                          }}
                        >
                          {isInc ? '+' : '−'} {formatMoney(safeAmount(t), hideValues)}
                        </span>
                        <button
                          onClick={() => handleToggleStatus(t.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: isPending ? 'var(--status-warning)' : 'var(--status-positive)' }}
                          title={isPending ? 'Marcar como pago/recebido' : 'Marcar como pendente'}
                          aria-label={isPending ? 'Marcar como pago' : 'Marcar como pendente'}
                        >
                          {isPending ? <Clock size={13} /> : <Check size={13} />}
                        </button>
                        <button
                          onClick={() => handleDuplicateNextMonth(t)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--ink-secondary)' }}
                          title="Duplicar para o próximo mês como pendente"
                          aria-label="Duplicar para o próximo mês"
                        >
                          <Copy size={12} />
                        </button>
                        <button
                          onClick={() => openEditModal(t)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--ink-secondary)' }}
                          aria-label="Editar transação"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          onClick={() => handleDelete(t.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--ink-muted)' }}
                          aria-label="Excluir transação"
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
        </>
      ) : view === 'debts' ? (
        <DebtsManager
          hideValues={hideValues}
          onRegisterTransaction={handleRegisterDebtPaymentTx}
          onOpenCountChange={setOpenDebtsCount}
        />
      ) : view === 'insights' ? (
        <FinanceInsights transactions={transactions} onSelectMonth={handleSelectMonthFromReport} />
      ) : view === 'annual' ? (
        <AnnualBalanceTable transactions={transactions} onSelectMonth={handleSelectMonthFromReport} />
      ) : (
        <ShoppingListSegmented
          currentBalance={totalAllTimeBalance}
          onConvertToExpense={handleConvertShoppingToExpense}
        />
      )}

      {/* Detailed Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-md w-full p-6 flex flex-col gap-4 text-left max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {editingTxId ? 'Editar transação' : 'Nova transação'}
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
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-track)' }}>
                <button
                  type="button"
                  onClick={() => setFType('receita')}
                  className="py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                  style={
                    fType === 'receita'
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--status-positive)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  Receita
                </button>
                <button
                  type="button"
                  onClick={() => setFType('despesa')}
                  className="py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                  style={
                    fType === 'despesa'
                      ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--status-danger)' }
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  Despesa
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  placeholder="Valor"
                  value={fAmount}
                  onChange={(e) => setFAmount(e.target.value)}
                  className="input-field text-sm font-data"
                  step="any"
                  autoFocus
                  required
                />
                <input
                  type="date"
                  value={fDate}
                  onChange={(e) => setFDate(e.target.value)}
                  className="input-field text-sm font-data"
                />
              </div>

              <input
                type="text"
                placeholder="Descrição (ex: Aluguel, Salário)"
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                className="input-field text-sm"
                required
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <input
                    list="finance-categories"
                    type="text"
                    placeholder="Categoria"
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value)}
                    className="input-field text-sm"
                  />
                  <datalist id="finance-categories">
                    {PRESET_CATEGORIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <input
                    list="finance-accounts"
                    type="text"
                    placeholder="Conta"
                    value={fAccount}
                    onChange={(e) => setFAccount(e.target.value)}
                    className="input-field text-sm"
                  />
                  <datalist id="finance-accounts">
                    {PRESET_ACCOUNTS.map((a) => (
                      <option key={a} value={a} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={fPayment}
                  onChange={(e) => setFPayment(e.target.value)}
                  className="input-field text-sm"
                >
                  {PAYMENT_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <select
                  value={fStatus}
                  onChange={(e) => setFStatus(e.target.value as 'pago' | 'pendente')}
                  className="input-field text-sm"
                >
                  <option value="pago">{fType === 'receita' ? 'Recebido' : 'Pago'}</option>
                  <option value="pendente">Pendente</option>
                </select>
              </div>

              <label className="flex items-center gap-2.5 text-xs cursor-pointer select-none py-0.5" style={{ color: 'var(--ink-secondary)' }}>
                <input
                  type="checkbox"
                  checked={fRecurring}
                  onChange={(e) => setFRecurring(e.target.checked)}
                  className="w-4 h-4 accent-neutral-800 dark:accent-neutral-200 cursor-pointer"
                />
                <span>Lançamento recorrente mensal</span>
              </label>

              <textarea
                placeholder="Observações ou detalhes (opcional)"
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
                  {editingTxId ? 'Salvar alterações' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
