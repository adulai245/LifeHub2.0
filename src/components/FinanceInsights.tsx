import React, { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { getActiveYear } from '../lib/storage';

export interface FinanceTransaction {
  id: string;
  type: 'receita' | 'despesa';
  amount: number;
  description: string;
  category: string;
  date: string;
  paymentMethod?: string;
  status?: 'pago' | 'pendente';
  recurring?: boolean;
  account?: string;
  notes?: string;
}

const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

const PAYMENT_LABELS: Record<string, string> = {
  pix: 'Pix',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
  boleto: 'Boleto',
};

interface FinanceInsightsProps {
  transactions: FinanceTransaction[];
  onSelectMonth?: (monthKey: string) => void;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div
      className="rounded-xl px-3.5 py-2.5 text-xs border shadow-lg"
      style={{
        backgroundColor: 'var(--bg-surface-elevated)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--ink-primary)',
      }}
    >
      <p className="font-semibold mb-1.5">{label}</p>
      <div className="flex flex-col gap-1">
        {payload.map((entry: any) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span style={{ color: 'var(--ink-muted)' }}>{entry.name}</span>
            <span className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {Number(entry.value || 0).toLocaleString('pt-BR')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function FinanceInsights({ transactions, onSelectMonth }: FinanceInsightsProps) {
  const [currentYear, setCurrentYear] = useState<number>(getActiveYear);

  useEffect(() => {
    const onYear = () => setCurrentYear(getActiveYear());
    window.addEventListener('lifehub_year_changed', onYear);
    return () => window.removeEventListener('lifehub_year_changed', onYear);
  }, []);

  const safeAmount = (t: FinanceTransaction) => (Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0);

  const yearTransactions = useMemo(
    () => transactions.filter((t) => t.date && t.date.startsWith(String(currentYear))),
    [transactions, currentYear]
  );

  const monthlySeries = useMemo(() => {
    let runningBalance = 0;
    return MONTH_SHORT.map((label, idx) => {
      const mm = String(idx + 1).padStart(2, '0');
      const key = `${currentYear}-${mm}`;
      const list = yearTransactions.filter((t) => t.date && t.date.startsWith(key));
      const receitas = list.filter((t) => t.type === 'receita').reduce((s, t) => s + safeAmount(t), 0);
      const despesas = list.filter((t) => t.type === 'despesa').reduce((s, t) => s + safeAmount(t), 0);
      const saldo = receitas - despesas;
      runningBalance += saldo;
      return {
        key,
        label,
        receitas,
        despesas,
        saldo,
        acumulado: runningBalance,
        count: list.length,
      };
    });
  }, [yearTransactions, currentYear]);

  const activeMonths = monthlySeries.filter((m) => m.receitas > 0 || m.despesas > 0);
  const divisor = Math.max(1, activeMonths.length);

  const totalReceitas = monthlySeries.reduce((s, m) => s + m.receitas, 0);
  const totalDespesas = monthlySeries.reduce((s, m) => s + m.despesas, 0);
  const avgReceita = totalReceitas / divisor;
  const avgDespesa = totalDespesas / divisor;
  const avgSaldo = avgReceita - avgDespesa;
  const avgSavingsRate = totalReceitas > 0 ? Math.round(((totalReceitas - totalDespesas) / totalReceitas) * 100) : 0;
  const projectedAnnualSavings = avgSaldo * 12;

  const topExpenses = useMemo(() => {
    return yearTransactions
      .filter((t) => t.type === 'despesa')
      .sort((a, b) => safeAmount(b) - safeAmount(a))
      .slice(0, 5);
  }, [yearTransactions]);

  const accountSummary = useMemo(() => {
    const map: Record<string, { receitas: number; despesas: number; count: number }> = {};
    transactions.forEach((t) => {
      const key = (t.account || 'Principal').trim() || 'Principal';
      if (!map[key]) map[key] = { receitas: 0, despesas: 0, count: 0 };
      if (t.type === 'receita') map[key].receitas += safeAmount(t);
      else map[key].despesas += safeAmount(t);
      map[key].count += 1;
    });
    return Object.entries(map)
      .map(([name, stats]) => ({
        name,
        ...stats,
        saldo: stats.receitas - stats.despesas,
      }))
      .sort((a, b) => b.saldo - a.saldo);
  }, [transactions]);

  const paymentBreakdown = useMemo(() => {
    const map: Record<string, { amount: number; count: number }> = {};
    const expList = yearTransactions.filter((t) => t.type === 'despesa');
    const total = expList.reduce((s, t) => s + safeAmount(t), 0);
    expList.forEach((t) => {
      const raw = t.paymentMethod || 'outro';
      const label = PAYMENT_LABELS[raw] || 'Não informado';
      if (!map[label]) map[label] = { amount: 0, count: 0 };
      map[label].amount += safeAmount(t);
      map[label].count += 1;
    });
    return Object.entries(map)
      .map(([label, stats]) => ({
        label,
        ...stats,
        pct: total > 0 ? Math.round((stats.amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [yearTransactions]);

  const bestMonth = useMemo(() => {
    if (activeMonths.length === 0) return null;
    return [...activeMonths].sort((a, b) => b.saldo - a.saldo)[0];
  }, [activeMonths]);

  const highestExpenseMonth = useMemo(() => {
    if (activeMonths.length === 0) return null;
    return [...activeMonths].sort((a, b) => b.despesas - a.despesas)[0];
  }, [activeMonths]);

  const recurringSummary = useMemo(() => {
    const rec = transactions.filter((t) => t.recurring);
    const recIncome = rec.filter((t) => t.type === 'receita').reduce((s, t) => s + safeAmount(t), 0);
    const recExpense = rec.filter((t) => t.type === 'despesa').reduce((s, t) => s + safeAmount(t), 0);
    return { count: rec.length, recIncome, recExpense, net: recIncome - recExpense };
  }, [transactions]);

  return (
    <div className="flex flex-col gap-5 text-left">
      {/* Automatic Averages & Projection KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Receita média / mês
          </span>
          <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--status-positive)' }}>
            {Math.round(avgReceita).toLocaleString('pt-BR')}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {activeMonths.length} {activeMonths.length === 1 ? 'mês ativo' : 'meses ativos'} em {currentYear}
          </span>
        </div>

        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Despesa média / mês
          </span>
          <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--status-danger)' }}>
            {Math.round(avgDespesa).toLocaleString('pt-BR')}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {highestExpenseMonth
              ? `Pico em ${highestExpenseMonth.label} (${highestExpenseMonth.despesas.toLocaleString('pt-BR')})`
              : 'Sem despesas'}
          </span>
        </div>

        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Poupança média
          </span>
          <span
            className="font-data text-xl sm:text-2xl font-semibold"
            style={{ color: avgSavingsRate >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
          >
            {totalReceitas > 0 ? `${avgSavingsRate}%` : '—'}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {bestMonth ? `Melhor mês: ${bestMonth.label}` : 'Aguardando registros'}
          </span>
        </div>

        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Projeção anual
          </span>
          <span
            className="font-data text-xl sm:text-2xl font-semibold"
            style={{ color: projectedAnnualSavings >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
          >
            {Math.round(projectedAnnualSavings).toLocaleString('pt-BR')}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            Estimativa pelo ritmo atual
          </span>
        </div>
      </section>

      {/* Cash Flow & Cumulative Balance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-7 silver-surface p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Fluxo de caixa mensal ({currentYear})
              </h3>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Comparativo automático de receitas e despesas
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--status-positive)' }} />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--ink-muted)' }} />
                Despesas
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--bg-track)', opacity: 0.45 }} />
                <Bar dataKey="receitas" name="Receitas" fill="var(--status-positive)" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="despesas" name="Despesas" fill="var(--ink-muted)" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 silver-surface p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Evolução do saldo acumulado
            </h3>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Trajetória líquida ao longo de {currentYear}
            </p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="silverBalanceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-solid)" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="var(--accent-solid)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="acumulado"
                  name="Saldo acumulado"
                  stroke="var(--accent-solid)"
                  strokeWidth={2.25}
                  fill="url(#silverBalanceGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Accounts, Payment Methods, Top Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Accounts / Wallets */}
        <section className="silver-surface p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Contas e carteiras
            </h3>
            <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
              {accountSummary.length}
            </span>
          </div>
          {accountSummary.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>
              Nenhuma conta registrada ainda.
            </p>
          ) : (
            <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {accountSummary.map((acc) => (
                <div
                  key={acc.name}
                  className="py-2.5 flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                      {acc.name}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {acc.count} {acc.count === 1 ? 'lançamento' : 'lançamentos'}
                    </p>
                  </div>
                  <span
                    className="font-data text-sm font-semibold shrink-0"
                    style={{ color: acc.saldo >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
                  >
                    {acc.saldo.toLocaleString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          )}

          {recurringSummary.count > 0 && (
            <div
              className="mt-2 pt-3 border-t flex items-center justify-between text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span style={{ color: 'var(--ink-muted)' }}>
                Recorrentes ({recurringSummary.count})
              </span>
              <span
                className="font-data font-semibold"
                style={{ color: recurringSummary.net >= 0 ? 'var(--status-positive)' : 'var(--status-danger)' }}
              >
                {recurringSummary.net >= 0 ? '+' : ''}
                {recurringSummary.net.toLocaleString('pt-BR')}
              </span>
            </div>
          )}
        </section>

        {/* Payment Methods */}
        <section className="silver-surface p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Formas de pagamento
            </h3>
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Despesas {currentYear}
            </span>
          </div>
          {paymentBreakdown.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>
              Sem despesas registradas neste ano.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {paymentBreakdown.map((pm) => (
                <div key={pm.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                      {pm.label} <span style={{ color: 'var(--ink-muted)' }}>({pm.count})</span>
                    </span>
                    <span className="font-data shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                      {pm.amount.toLocaleString('pt-BR')} · {pm.pct}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                    <div className="h-full rounded-full silver-bar" style={{ width: `${pm.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top 5 Expenses */}
        <section className="silver-surface p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Maiores despesas
            </h3>
            <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
              Top 5
            </span>
          </div>
          {topExpenses.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--ink-muted)' }}>
              Nenhuma despesa em {currentYear}.
            </p>
          ) : (
            <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {topExpenses.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectMonth && tx.date && onSelectMonth(tx.date.slice(0, 7))}
                  className="py-2.5 flex items-center justify-between gap-2 text-left hover:opacity-80 cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                      {tx.description}
                    </p>
                    <p className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                      {tx.category || 'Geral'} · <span className="font-data">{tx.date}</span>
                    </p>
                  </div>
                  <span className="font-data text-xs font-semibold shrink-0" style={{ color: 'var(--status-danger)' }}>
                    − {safeAmount(tx).toLocaleString('pt-BR')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
