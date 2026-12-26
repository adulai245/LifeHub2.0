import { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';

interface WeeklyInsightsProps {
  habits: any[];
  tasks: any[];
  onNavigate?: (tab: string) => void;
}

interface DayData {
  date: string;
  dayLabel: string;
  fullDate: string;
  habitos: number;
  tarefas: number;
  total: number;
}

const WEEKDAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function WeeklyInsights({ habits, tasks, onNavigate }: WeeklyInsightsProps) {
  const chartData = useMemo<DayData[]>(() => {
    const days: DayData[] = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const localDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      const dateStr = localDate.toISOString().split('T')[0];
      const dayLabel = i === 0 ? 'Hoje' : WEEKDAY_NAMES[d.getDay()];
      const fullDate = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

      const habitCount = (habits || []).filter(
        (h: any) => Array.isArray(h?.datesCompleted) && h.datesCompleted.includes(dateStr)
      ).length;

      const taskCount = (tasks || []).filter((t: any) => {
        if (t?.status !== 'concluida') return false;
        if (t.dataConclusao === dateStr) return true;
        if (!t.dataConclusao && t.data === dateStr) return true;
        if (!t.dataConclusao && t.updatedAt) {
          const updatedDateStr = new Date(t.updatedAt - new Date().getTimezoneOffset() * 60000)
            .toISOString()
            .split('T')[0];
          return updatedDateStr === dateStr;
        }
        return false;
      }).length;

      days.push({
        date: dateStr,
        dayLabel,
        fullDate,
        habitos: habitCount,
        tarefas: taskCount,
        total: habitCount + taskCount,
      });
    }

    return days;
  }, [habits, tasks]);

  const summary = useMemo(() => {
    const totalHabits = chartData.reduce((acc, curr) => acc + curr.habitos, 0);
    const totalTasks = chartData.reduce((acc, curr) => acc + curr.tarefas, 0);
    const totalCompletions = totalHabits + totalTasks;

    let peakDay = chartData[0];
    for (const day of chartData) {
      if (day.total > peakDay.total) {
        peakDay = day;
      }
    }

    return {
      totalHabits,
      totalTasks,
      totalCompletions,
      peakDayLabel: peakDay && peakDay.total > 0 ? `${peakDay.dayLabel} (${peakDay.total})` : '—',
    };
  }, [chartData]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    const currentItem = chartData.find((d) => d.dayLabel === label) || payload[0]?.payload;

    return (
      <div
        className="p-3 rounded-xl text-xs flex flex-col gap-1.5 min-w-[140px] shadow-lg"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--ink-primary)',
        }}
      >
        <div
          className="flex items-center justify-between border-b pb-1.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="font-semibold">{label}</span>
          <span className="font-data text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {currentItem?.fullDate}
          </span>
        </div>

        {payload.map((entry: any) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span style={{ color: 'var(--ink-secondary)' }}>
              {entry.dataKey === 'habitos' ? 'Hábitos' : 'Tarefas'}
            </span>
            <span className="font-data font-semibold">{entry.value}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="silver-surface p-3.5 sm:p-6 flex flex-col gap-3 sm:gap-5">
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-semibold tracking-tight truncate" style={{ color: 'var(--ink-primary)' }}>
            Consistência dos últimos 7 dias
          </h3>
          <p className="text-[11px] sm:text-xs mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
            {summary.totalHabits} hábitos · {summary.totalTasks} tarefas · Pico: {summary.peakDayLabel}
          </p>
        </div>

        {onNavigate && (
          <button
            onClick={() => onNavigate('progress')}
            className="text-[11px] sm:text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer hover:underline"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <span>Relatório</span>
            <ArrowUpRight size={13} />
          </button>
        )}
      </div>

      <div className="w-full h-44 sm:h-56">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-subtle)"
              vertical={false}
            />
            <XAxis
              dataKey="dayLabel"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
              dy={8}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="habitos"
              name="Hábitos"
              stroke="var(--accent-solid)"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: 'var(--accent-solid)', strokeWidth: 0 }}
              activeDot={{ r: 5.5, fill: 'var(--accent-solid)', stroke: 'var(--bg-surface)', strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="tarefas"
              name="Tarefas"
              stroke="var(--accent-gold)"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={{ r: 3, fill: 'var(--accent-gold)', strokeWidth: 0 }}
              activeDot={{ r: 5, fill: 'var(--accent-gold)', stroke: 'var(--bg-surface)', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div
        className="flex items-center justify-between text-xs pt-3 border-t"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-muted)' }}
      >
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: 'var(--accent-solid)' }} />
            Hábitos
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-0.5 inline-block border-t-2 border-dashed"
              style={{ borderColor: 'var(--accent-gold)' }}
            />
            Tarefas
          </span>
        </div>
        <span className="font-data font-medium" style={{ color: 'var(--ink-secondary)' }}>
          {summary.totalCompletions} ações no período
        </span>
      </div>
    </section>
  );
}
