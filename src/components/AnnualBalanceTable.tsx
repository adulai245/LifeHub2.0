import React, { useState, useEffect, useMemo } from 'react';
import { getActiveYear } from '../lib/storage';

interface Transaction {
  id: string;
  type: 'receita' | 'despesa';
  amount: number;
  category: string;
  date: string;
}

interface AnnualBalanceProps {
  transactions: Transaction[];
  onSelectMonth?: (monthKey: string) => void;
}

const MONTHS = [
  { num: '01', name: 'Janeiro' },
  { num: '02', name: 'Fevereiro' },
  { num: '03', name: 'Março' },
  { num: '04', name: 'Abril' },
  { num: '05', name: 'Maio' },
  { num: '06', name: 'Junho' },
  { num: '07', name: 'Julho' },
  { num: '08', name: 'Agosto' },
  { num: '09', name: 'Setembro' },
  { num: '10', name: 'Outubro' },
  { num: '11', name: 'Novembro' },
  { num: '12', name: 'Dezembro' },
];

export default function AnnualBalanceTable({ transactions, onSelectMonth }: AnnualBalanceProps) {
  const [currentYear, setCurrentYear] = useState<number>(getActiveYear);

  useEffect(() => {
    const handleYearChange = () => setCurrentYear(getActiveYear());
    window.addEventListener('lifehub_year_changed', handleYearChange);
    return () => window.removeEventListener('lifehub_year_changed', handleYearChange);
  }, []);

  const monthlyStats = useMemo(() => {
    let running = 0;
    return MONTHS.map((m) => {
      const monthPrefix = `${currentYear}-${m.num}`;
      const monthTx = transactions.filter((t) => t.date && t.date.startsWith(monthPrefix));

      const receita = monthTx
        .filter((t) => t.type === 'receita')
        .reduce((sum, t) => sum + (Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0), 0);

      const despesa = monthTx
        .filter((t) => t.type === 'despesa')
        .reduce((sum, t) => sum + (Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0), 0);

      const saldo = receita - despesa;
      running += saldo;
      const taxa = receita > 0 ? Math.round((saldo / receita) * 100) : null;

      return {
        key: monthPrefix,
        month: m.name,
        receita,
        despesa,
        saldo,
        acumulado: running,
        taxa,
        count: monthTx.length,
      };
    });
  }, [transactions, currentYear]);

  const totals = useMemo(() => {
    const totalReceita = monthlyStats.reduce((acc, m) => acc + m.receita, 0);
    const totalDespesa = monthlyStats.reduce((acc, m) => acc + m.despesa, 0);
    const totalSaldo = totalReceita - totalDespesa;
    const taxaAnual = totalReceita > 0 ? Math.round((totalSaldo / totalReceita) * 100) : 0;
    const activeMonthsCount = Math.max(1, monthlyStats.filter((m) => m.count > 0).length);
    return {
      receita: totalReceita,
      despesa: totalDespesa,
      saldo: totalSaldo,
      taxaAnual,
      mediaReceita: Math.round(totalReceita / activeMonthsCount),
      mediaDespesa: Math.round(totalDespesa / activeMonthsCount),
      mediaSaldo: Math.round(totalSaldo / activeMonthsCount),
      hasData: monthlyStats.some((m) => m.count > 0),
    };
  }, [monthlyStats]);

  return (
    <div className="flex flex-col gap-5 text-left">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Receitas ({currentYear})</span>
          <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--status-positive)' }}>
            {totals.receita.toLocaleString('pt-BR')}
          </span>
        </div>
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Despesas ({currentYear})</span>
          <span className="font-data text-xl sm:text-2xl font-semibold" style={{ color: 'var(--status-danger)' }}>
            {totals.despesa.toLocaleString('pt-BR')}
          </span>
        </div>
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Saldo anual</span>
          <span
            className="font-data text-xl sm:text-2xl font-semibold"
            style={{ color: totals.saldo >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
          >
            {totals.saldo.toLocaleString('pt-BR')}
          </span>
        </div>
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Taxa de poupança</span>
          <span
            className="font-data text-xl sm:text-2xl font-semibold"
            style={{ color: totals.taxaAnual >= 0 ? 'var(--ink-primary)' : 'var(--status-danger)' }}
          >
            {totals.receita > 0 ? `${totals.taxaAnual}%` : '—'}
          </span>
        </div>
      </section>

      <section className="silver-surface overflow-x-auto">
        <div
          className="px-5 py-3 border-b flex items-center justify-between text-xs"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
        >
          <span>Detalhamento mensal de {currentYear}</span>
          {onSelectMonth && <span>Toque em um mês para abrir os lançamentos</span>}
        </div>
        <table className="w-full text-sm text-left min-w-[640px]">
          <thead>
            <tr
              className="border-b text-xs font-medium"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
            >
              <th className="py-3 px-5">Mês</th>
              <th className="py-3 px-4 text-right">Itens</th>
              <th className="py-3 px-4 text-right">Receitas</th>
              <th className="py-3 px-4 text-right">Despesas</th>
              <th className="py-3 px-4 text-right">Saldo líquido</th>
              <th className="py-3 px-4 text-right">Poupança</th>
              <th className="py-3 px-5 text-right">Acumulado</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {monthlyStats.map((row) => (
              <tr
                key={row.key}
                onClick={() => onSelectMonth && row.count > 0 && onSelectMonth(row.key)}
                className={`transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02] ${
                  onSelectMonth && row.count > 0 ? 'cursor-pointer' : ''
                }`}
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <td className="py-3 px-5 font-medium" style={{ color: 'var(--ink-primary)' }}>
                  {row.month}
                </td>
                <td className="py-3 px-4 text-right font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {row.count > 0 ? row.count : '—'}
                </td>
                <td
                  className="py-3 px-4 text-right font-data"
                  style={{ color: row.receita > 0 ? 'var(--status-positive)' : 'var(--ink-muted)' }}
                >
                  {row.receita > 0 ? row.receita.toLocaleString('pt-BR') : '—'}
                </td>
                <td
                  className="py-3 px-4 text-right font-data"
                  style={{ color: row.despesa > 0 ? 'var(--status-danger)' : 'var(--ink-muted)' }}
                >
                  {row.despesa > 0 ? row.despesa.toLocaleString('pt-BR') : '—'}
                </td>
                <td
                  className="py-3 px-4 text-right font-data font-semibold"
                  style={{
                    color:
                      row.count === 0
                        ? 'var(--ink-muted)'
                        : row.saldo >= 0
                          ? 'var(--ink-primary)'
                          : 'var(--status-danger)',
                  }}
                >
                  {row.count > 0 ? row.saldo.toLocaleString('pt-BR') : '—'}
                </td>
                <td
                  className="py-3 px-4 text-right font-data text-xs"
                  style={{
                    color:
                      row.taxa === null
                        ? 'var(--ink-muted)'
                        : row.taxa >= 20
                          ? 'var(--status-positive)'
                          : row.taxa < 0
                            ? 'var(--status-danger)'
                            : 'var(--ink-secondary)',
                  }}
                >
                  {row.taxa !== null ? `${row.taxa}%` : '—'}
                </td>
                <td
                  className="py-3 px-5 text-right font-data"
                  style={{ color: totals.hasData ? 'var(--ink-secondary)' : 'var(--ink-muted)' }}
                >
                  {totals.hasData ? row.acumulado.toLocaleString('pt-BR') : '—'}
                </td>
              </tr>
            ))}
          </tbody>
          {totals.hasData && (
            <tfoot>
              <tr
                className="border-t text-xs font-semibold"
                style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-track)' }}
              >
                <td className="py-3 px-5" style={{ color: 'var(--ink-primary)' }}>
                  Média mensal (ativos)
                </td>
                <td className="py-3 px-4 text-right font-data" style={{ color: 'var(--ink-muted)' }}>
                  —
                </td>
                <td className="py-3 px-4 text-right font-data" style={{ color: 'var(--status-positive)' }}>
                  {totals.mediaReceita.toLocaleString('pt-BR')}
                </td>
                <td className="py-3 px-4 text-right font-data" style={{ color: 'var(--status-danger)' }}>
                  {totals.mediaDespesa.toLocaleString('pt-BR')}
                </td>
                <td className="py-3 px-4 text-right font-data" style={{ color: 'var(--ink-primary)' }}>
                  {totals.mediaSaldo.toLocaleString('pt-BR')}
                </td>
                <td className="py-3 px-4 text-right font-data" style={{ color: 'var(--ink-secondary)' }}>
                  {totals.receita > 0 ? `${totals.taxaAnual}%` : '—'}
                </td>
                <td className="py-3 px-5 text-right font-data" style={{ color: 'var(--ink-primary)' }}>
                  {totals.saldo.toLocaleString('pt-BR')}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </section>
    </div>
  );
}
