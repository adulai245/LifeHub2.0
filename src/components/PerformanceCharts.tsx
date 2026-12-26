import { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend
} from 'recharts';
import { 
  TrendingUp, 
  Target, 
  Flame, 
  Sparkles, 
  Award,
  Layers,
  CalendarDays
} from 'lucide-react';
import { PERSONAL_DEVELOPMENT_CATEGORIES, getCategoryById } from '../lib/categories';
import { getCategoryIcon } from './CategoryBadge';

interface PerformanceChartsProps {
  habits: any[];
  tasks: any[];
}

export default function PerformanceCharts({ habits, tasks }: PerformanceChartsProps) {
  const [timeRange, setTimeRange] = useState<7 | 14 | 30>(7);
  const [activeChartTab, setActiveChartTab] = useState<'trends' | 'categories' | 'comparison'>('trends');

  // Compute daily metrics for the chosen time range
  const { timelineData, kpis } = useMemo(() => {
    const list = [];
    const now = new Date();

    let totalCompletedHabits = 0;
    let totalCompletedTasks = 0;
    let daysWithActivity = 0;
    let peakDayName = '-';
    let peakDayScore = 0;

    for (let i = timeRange - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      const dateStr = d.toISOString().split('T')[0];

      // Format display date
      const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      const dayShort = dayNames[d.getDay()];
      const dayLabel = timeRange <= 7 
        ? (i === 0 ? 'Hoje' : `${dayShort}`) 
        : `${d.getDate()}/${d.getMonth() + 1}`;

      // Count completed habits for this date
      const habitsDone = habits.filter(h => h.datesCompleted?.includes(dateStr)).length;
      
      // Count completed tasks for this date (using dataConclusao or data when status is concluida)
      const tasksDone = tasks.filter(t => {
        if (t.status !== 'concluida') return false;
        if (t.dataConclusao === dateStr) return true;
        return t.data === dateStr;
      }).length;

      const totalDone = habitsDone + tasksDone;
      totalCompletedHabits += habitsDone;
      totalCompletedTasks += tasksDone;

      if (totalDone > 0) daysWithActivity++;
      if (totalDone > peakDayScore) {
        peakDayScore = totalDone;
        peakDayName = i === 0 ? 'Hoje' : `${dayShort} (${d.getDate()}/${d.getMonth() + 1})`;
      }

      // Calculate a completion / performance score (0 - 100%)
      const scheduledHabits = Math.max(habits.length, 1);
      const habitScore = Math.min(100, Math.round((habitsDone / scheduledHabits) * 100));
      const performanceRate = habits.length > 0
        ? Math.min(100, Math.round((habitsDone / habits.length) * 80 + Math.min(tasksDone * 10, 20)))
        : Math.min(100, tasksDone * 20);

      list.push({
        dateStr,
        dayLabel,
        fullDate: `${d.getDate()}/${d.getMonth() + 1}`,
        habitos: habitsDone,
        tarefas: tasksDone,
        total: totalDone,
        taxaSucesso: performanceRate,
        habitScore,
      });
    }

    const avgSuccess = list.length > 0
      ? Math.round(list.reduce((acc, curr) => acc + curr.taxaSucesso, 0) / list.length)
      : 0;

    return {
      timelineData: list,
      kpis: {
        totalActions: totalCompletedHabits + totalCompletedTasks,
        totalHabits: totalCompletedHabits,
        totalTasks: totalCompletedTasks,
        avgSuccess,
        consistencyRate: Math.round((daysWithActivity / timeRange) * 100),
        peakDayName: peakDayScore > 0 ? peakDayName : 'Nenhum ainda',
        peakDayScore,
      }
    };
  }, [habits, tasks, timeRange]);

  // Compute distribution across personal development categories
  const categoryPerformance = useMemo(() => {
    // Map counts per category id
    const countMap: Record<string, { completedHabits: number; completedTasks: number; total: number }> = {};

    PERSONAL_DEVELOPMENT_CATEGORIES.forEach(cat => {
      countMap[cat.id] = { completedHabits: 0, completedTasks: 0, total: 0 };
    });

    // Count habits in this timeRange
    const rangeDates = new Set(timelineData.map(d => d.dateStr));

    habits.forEach(h => {
      const catId = h.categoria || h.area || 'produtividade_foco';
      const targetCat = getCategoryById(catId).id;
      if (!countMap[targetCat]) {
        countMap[targetCat] = { completedHabits: 0, completedTasks: 0, total: 0 };
      }
      
      const completionsInRange = (h.datesCompleted || []).filter((d: string) => rangeDates.has(d)).length;
      countMap[targetCat].completedHabits += completionsInRange;
      countMap[targetCat].total += completionsInRange;
    });

    tasks.forEach(t => {
      if (t.status === 'concluida') {
        const taskDate = t.dataConclusao || t.data;
        if (rangeDates.has(taskDate)) {
          const catId = t.categoria || t.area || 'produtividade_foco';
          const targetCat = getCategoryById(catId).id;
          if (!countMap[targetCat]) {
            countMap[targetCat] = { completedHabits: 0, completedTasks: 0, total: 0 };
          }
          countMap[targetCat].completedTasks += 1;
          countMap[targetCat].total += 1;
        }
      }
    });

    const totalAllActions = Object.values(countMap).reduce((acc, c) => acc + c.total, 0);

    const result = PERSONAL_DEVELOPMENT_CATEGORIES.map(cat => {
      const data = countMap[cat.id] || { completedHabits: 0, completedTasks: 0, total: 0 };
      const percentage = totalAllActions > 0 ? Math.round((data.total / totalAllActions) * 100) : 0;
      return {
        id: cat.id,
        name: cat.shortName,
        fullName: cat.name,
        colorHex: cat.colorHex,
        badgeBg: cat.badgeBg,
        badgeText: cat.badgeText,
        icon: cat.icon,
        total: data.total,
        habitos: data.completedHabits,
        tarefas: data.completedTasks,
        percentage,
      };
    }).sort((a, b) => b.total - a.total);

    const topCategory = result[0]?.total > 0 ? result[0] : null;

    return {
      items: result,
      totalAllActions,
      topCategory,
    };
  }, [habits, tasks, timelineData]);

  return (
    <div className="flex flex-col gap-5 text-left">
      {/* Controls & Filter Header */}
      <div className="silver-surface p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
          >
            <TrendingUp size={18} />
          </div>
          <div>
            <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>Métricas de desempenho</h3>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Análise de consistência e evolução</p>
          </div>
        </div>

        {/* Time Range Selector */}
        <div
          className="flex p-1 rounded-xl self-stretch sm:self-auto justify-between gap-1 border"
          style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
        >
          {([7, 14, 30] as const).map(range => (
            <button
              key={range}
              onClick={() => setTimeRange(range)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer"
              style={
                timeRange === range
                  ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                  : { color: 'var(--ink-secondary)' }
              }
            >
              {range} dias
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Total concluído</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{kpis.totalActions}</span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {kpis.totalHabits} hábitos · {kpis.totalTasks} tarefas
          </span>
        </div>

        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Taxa média</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{kpis.avgSuccess}%</span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>no período</span>
        </div>

        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Consistência</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{kpis.consistencyRate}%</span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>dias ativos</span>
        </div>

        <div className="silver-surface p-4 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Pico de foco</span>
          <span className="text-lg font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>{kpis.peakDayName}</span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {kpis.peakDayScore > 0 ? `${kpis.peakDayScore} ações feitas` : 'Sem registros'}
          </span>
        </div>
      </div>

      {/* Chart Selector Tabs */}
      <div
        className="flex p-1 rounded-xl gap-1 border"
        style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          onClick={() => setActiveChartTab('trends')}
          className="flex-1 py-2 px-2 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          style={
            activeChartTab === 'trends'
              ? { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-primary)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
              : { color: 'var(--ink-muted)' }
          }
        >
          <TrendingUp size={14} />
          <span className="truncate">Evolução (%)</span>
        </button>

        <button
          onClick={() => setActiveChartTab('categories')}
          className="flex-1 py-2 px-2 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          style={
            activeChartTab === 'categories'
              ? { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-primary)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
              : { color: 'var(--ink-muted)' }
          }
        >
          <Layers size={14} />
          <span className="truncate">Áreas</span>
        </button>

        <button
          onClick={() => setActiveChartTab('comparison')}
          className="flex-1 py-2 px-2 text-xs font-medium rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          style={
            activeChartTab === 'comparison'
              ? { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-primary)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }
              : { color: 'var(--ink-muted)' }
          }
        >
          <CalendarDays size={14} />
          <span className="truncate">Hábitos vs Tarefas</span>
        </button>
      </div>

      {/* CHART 1: EVOLUÇÃO E TAXA (%) */}
      {activeChartTab === 'trends' && (
        <div className="silver-surface p-5 flex flex-col gap-4">
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <div>
              <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>Taxa de conclusão e rendimento</h4>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Curva diária de disciplina e cumprimento</p>
            </div>
            <span className="font-data text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Média: {kpis.avgSuccess}%
            </span>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="taxaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#64748B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#64748B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis 
                  dataKey="dayLabel" 
                  tickLine={false} 
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                />
                <YAxis 
                  domain={[0, 100]} 
                  tickLine={false} 
                  axisLine={false}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  unit="%"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div
                          className="rounded-xl p-3 text-xs flex flex-col gap-1.5 min-w-[170px] border shadow-lg"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          <p className="font-semibold border-b pb-1" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}>
                            {d.dayLabel} ({d.fullDate})
                          </p>
                          <div className="flex justify-between items-center">
                            <span style={{ color: 'var(--ink-muted)' }}>Rendimento:</span>
                            <span className="font-data font-semibold">{d.taxaSucesso}%</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span style={{ color: 'var(--ink-muted)' }}>Hábitos feitos:</span>
                            <span className="font-data font-semibold">{d.habitos}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span style={{ color: 'var(--ink-muted)' }}>Tarefas feitas:</span>
                            <span className="font-data font-semibold">{d.tarefas}</span>
                          </div>
                          <div className="flex justify-between items-center pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                            <span className="font-medium" style={{ color: 'var(--ink-secondary)' }}>Total:</span>
                            <span className="font-data font-bold">{d.total}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area 
                  type="monotone" 
                  dataKey="taxaSucesso" 
                  name="Taxa de Rendimento (%)"
                  stroke="var(--ink-primary)" 
                  strokeWidth={2.25} 
                  fillOpacity={1} 
                  fill="url(#taxaGradient)" 
                  dot={{ r: 3, fill: 'var(--ink-primary)', strokeWidth: 0 }}
                  activeDot={{ r: 5.5, fill: 'var(--ink-primary)', stroke: 'var(--bg-surface)', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* CHART 2: ÁREAS DE DESENVOLVIMENTO PESSOAL */}
      {activeChartTab === 'categories' && (
        <div className="silver-surface p-5 flex flex-col gap-4">
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <div>
              <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>Distribuição por área da vida</h4>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Onde você investiu mais foco neste período</p>
            </div>
            {categoryPerformance.topCategory && (
              <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Destaque: <strong style={{ color: 'var(--ink-primary)' }}>{categoryPerformance.topCategory.name}</strong>
              </span>
            )}
          </div>

          {/* Bar Chart by Category */}
          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryPerformance.items.slice(0, 7)}
                margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis 
                  dataKey="name" 
                  tickLine={false} 
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 10 }}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                />
                <YAxis 
                  tickLine={false} 
                  axisLine={false}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  allowDecimals={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload;
                      return (
                        <div
                          className="rounded-xl p-3 text-xs flex flex-col gap-1.5 min-w-[180px] border shadow-lg"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          <p className="font-semibold border-b pb-1" style={{ borderColor: 'var(--border-subtle)' }}>
                            {item.fullName}
                          </p>
                          <div className="flex justify-between items-center">
                            <span style={{ color: 'var(--ink-muted)' }}>Total de ações:</span>
                            <span className="font-data font-bold text-sm">{item.total}</span>
                          </div>
                          <div className="flex justify-between items-center text-[11px]">
                            <span style={{ color: 'var(--ink-muted)' }}>Hábitos:</span>
                            <span className="font-data">{item.habitos}</span>
                          </div>
                          <div className="flex justify-between items-center text-[11px]">
                            <span style={{ color: 'var(--ink-muted)' }}>Tarefas:</span>
                            <span className="font-data">{item.tarefas}</span>
                          </div>
                          <div className="flex justify-between items-center pt-1 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                            <span style={{ color: 'var(--ink-muted)' }}>% do esforço:</span>
                            <span className="font-data font-semibold">{item.percentage}%</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                  {categoryPerformance.items.slice(0, 7).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.colorHex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* List breakdown of all categories */}
          <div className="flex flex-col gap-2 mt-1">
            <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>Detalhamento por área</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
              {categoryPerformance.items.map(cat => {
                const Icon = getCategoryIcon(cat.icon);
                return (
                  <div 
                    key={cat.id} 
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div 
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" 
                        style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--ink-primary)' }}
                      >
                        <Icon size={14} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>{cat.fullName}</p>
                        <p className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                          {cat.habitos} hábitos · {cat.tarefas} tarefas
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-data text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                        {cat.total}
                      </span>
                      <p className="font-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>{cat.percentage}%</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* CHART 3: HÁBITOS VS TAREFAS */}
      {activeChartTab === 'comparison' && (
        <div className="silver-surface p-5 flex flex-col gap-4">
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <div>
              <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>Hábitos vs tarefas concluídas</h4>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>Rotina sustentada e demandas pontuais</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--ink-primary)' }}></span> Hábitos
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: '#8B93A2' }}></span> Tarefas
              </span>
            </div>
          </div>

          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                <XAxis 
                  dataKey="dayLabel" 
                  tickLine={false} 
                  axisLine={{ stroke: 'var(--border-subtle)' }}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                />
                <YAxis 
                  tickLine={false} 
                  axisLine={false}
                  tick={{ fill: 'var(--ink-muted)', fontSize: 11 }}
                  allowDecimals={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div
                          className="rounded-xl p-3 text-xs flex flex-col gap-1.5 min-w-[160px] border shadow-lg"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--ink-primary)',
                          }}
                        >
                          <p className="font-semibold border-b pb-1" style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}>
                            {d.dayLabel} ({d.fullDate})
                          </p>
                          <div className="flex justify-between items-center">
                            <span style={{ color: 'var(--ink-muted)' }}>Hábitos:</span>
                            <span className="font-data font-semibold">{d.habitos}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span style={{ color: 'var(--ink-muted)' }}>Tarefas:</span>
                            <span className="font-data font-semibold">{d.tarefas}</span>
                          </div>
                          <div className="flex justify-between items-center pt-1 border-t font-semibold" style={{ borderColor: 'var(--border-subtle)' }}>
                            <span>Total:</span>
                            <span className="font-data">{d.total}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="habitos" name="Hábitos" fill="var(--ink-primary)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="tarefas" name="Tarefas" fill="#8B93A2" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
