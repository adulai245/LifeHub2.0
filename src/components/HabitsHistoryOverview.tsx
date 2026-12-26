import React, { useState, useMemo } from 'react';
import { 
  CalendarDays, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  Flame, 
  Trophy, 
  Percent, 
  Filter, 
  Sparkles, 
  ArrowRight,
  TrendingUp,
  Clock,
  Calendar,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { Habit } from '../screens/HabitsScreen';
import CategoryBadge from './CategoryBadge';

interface HabitsHistoryOverviewProps {
  habits: Habit[];
  onOpenHabitHistory: (habit: Habit) => void;
  onToggleDateStatus: (habitId: string, dateStr: string, newStatus: 'done' | 'failed' | 'clear') => void;
}

const getTodayStr = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
};

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

const WEEKDAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function HabitsHistoryOverview({
  habits,
  onOpenHabitHistory,
  onToggleDateStatus
}: HabitsHistoryOverviewProps) {
  const today = new Date();
  const todayStr = getTodayStr();

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedHabitFilter, setSelectedHabitFilter] = useState<string>('all');

  // Month navigation
  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
  };

  const resetToToday = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
  };

  // Build calendar days
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
  const prevMonthTotalDays = new Date(currentYear, currentMonth, 0).getDate();

  const calendarDays: { dateStr: string; dayNumber: number; isCurrentMonth: boolean }[] = [];

  // Prev month padding
  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthTotalDays - i;
    const pMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const pYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const dateStr = `${pYear}-${String(pMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNumber: dayNum, isCurrentMonth: false });
  }

  // Current month days
  for (let d = 1; d <= totalDays; d++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNumber: d, isCurrentMonth: true });
  }

  // Next month padding
  const remaining = (7 - (calendarDays.length % 7)) % 7;
  for (let n = 1; n <= remaining; n++) {
    const nMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const dateStr = `${nYear}-${String(nMonth + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNumber: n, isCurrentMonth: false });
  }

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  // Filtered habits according to dropdown
  const filteredHabits = useMemo(() => {
    if (selectedHabitFilter === 'all') return habits;
    return habits.filter(h => h.id === selectedHabitFilter);
  }, [habits, selectedHabitFilter]);

  // Overall month stats
  const { totalChecksInMonth, totalPossibleInMonth, monthSuccessRate } = useMemo(() => {
    let totalChecks = 0;
    habits.forEach(h => {
      const checks = (h.datesCompleted || []).filter(d => d.startsWith(monthPrefix)).length;
      totalChecks += checks;
    });

    const totalPossible = habits.length * totalDays;
    const rate = totalPossible > 0 ? Math.round((totalChecks / totalPossible) * 100) : 0;

    return {
      totalChecksInMonth: totalChecks,
      totalPossibleInMonth: totalPossible,
      monthSuccessRate: rate,
    };
  }, [habits, monthPrefix, totalDays]);

  return (
    <div className="flex flex-col gap-5 text-left">
      {/* Month Navigator Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg sm:text-xl font-black text-foreground flex items-center gap-1.5 sm:gap-2 truncate">
            <CalendarDays className="text-indigo-400 shrink-0" size={20} />
            Histórico Mensal
          </h2>
          <p className="text-[11px] sm:text-xs opacity-60 font-medium truncate">
            Acompanhe sua consistência e evolução em cada hábito
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={prevMonth}
            className="w-8 h-8 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center transition-colors text-foreground active:scale-95"
            title="Mês anterior"
          >
            <ChevronLeft size={16} />
          </button>

          <span className="text-[11px] sm:text-xs font-bold px-2 py-1 rounded-xl bg-black/5 dark:bg-white/5 border border-black/5 dark:border-white/5 text-foreground">
            {MONTH_NAMES[currentMonth].slice(0, 3)} {currentYear}
          </span>

          <button
            onClick={nextMonth}
            className="w-8 h-8 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 flex items-center justify-center transition-colors text-foreground active:scale-95"
            title="Próximo mês"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Monthly KPIs Summary Card */}
      <div className="glass-card p-4 sm:p-5 accent-gradient text-white relative overflow-hidden shadow-lg shadow-indigo-500/20 !rounded-2xl sm:!rounded-3xl">
        <div className="absolute -right-8 -bottom-8 w-36 h-36 bg-white/10 rounded-full blur-2xl"></div>
        <div className="relative z-10 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                Resumo de {MONTH_NAMES[currentMonth]}
              </span>
              <h3 className="text-2xl font-black mt-0.5">
                {totalChecksInMonth} <span className="text-sm font-semibold opacity-80">checks realizados</span>
              </h3>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center font-black text-lg">
              {monthSuccessRate}%
            </div>
          </div>

          <div className="w-full bg-black/20 h-2.5 rounded-full overflow-hidden p-0.5">
            <div 
              className="bg-white h-full rounded-full transition-all duration-700 shadow-sm"
              style={{ width: `${Math.min(100, Math.max(monthSuccessRate, 5))}%` }}
            ></div>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold opacity-90 pt-1 border-t border-white/15">
            <span>{habits.length} hábitos ativos</span>
            <span>Meta de consistência: 80%+</span>
          </div>
        </div>
      </div>

      {/* Filter by Habit */}
      {habits.length > 0 && (
        <div className="flex items-center gap-2">
          <Filter size={14} className="opacity-50 shrink-0" />
          <select
            value={selectedHabitFilter}
            onChange={(e) => setSelectedHabitFilter(e.target.value)}
            className="glass-input flex-1 py-2 px-3 text-xs font-bold rounded-xl bg-slate-900 text-white"
          >
            <option value="all">Visão Consolidada (Todos os Hábitos)</option>
            {habits.map(h => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Monthly Heatmap / Calendar */}
      <div className="glass-card p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-black/5 dark:border-white/5 pb-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
            <Calendar size={14} className="text-indigo-400" />
            {selectedHabitFilter === 'all' ? 'Mapa de Atividades no Mês' : 'Histórico do Hábito Selecionado'}
          </h4>
          <span className="text-[10px] opacity-50">Toque em qualquer dia para ver detalhes</span>
        </div>

        {/* Weekday headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_NAMES.map(w => (
            <span key={w} className="text-[10px] font-bold uppercase tracking-wider opacity-40 py-1">
              {w}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((cd) => {
            const isToday = cd.dateStr === todayStr;
            const isFuture = cd.dateStr > todayStr;

            // Count checks on this date
            const completedOnDate = filteredHabits.filter(h => (h.datesCompleted || []).includes(cd.dateStr)).length;
            const failedOnDate = filteredHabits.filter(h => (h.datesFailed || []).includes(cd.dateStr)).length;
            const totalHabitsCount = filteredHabits.length;

            let bgClass = 'bg-black/5 dark:bg-white/5 text-foreground/70';

            if (!cd.isCurrentMonth) {
              bgClass = 'opacity-20 text-foreground/40 bg-transparent';
            } else if (isFuture) {
              bgClass = 'opacity-30 cursor-not-allowed bg-black/10';
            } else if (completedOnDate > 0) {
              if (completedOnDate === totalHabitsCount && totalHabitsCount > 0) {
                bgClass = 'bg-emerald-500 text-white font-bold shadow-sm shadow-emerald-500/30';
              } else if (completedOnDate >= Math.ceil(totalHabitsCount / 2)) {
                bgClass = 'bg-emerald-500/75 text-white font-bold';
              } else {
                bgClass = 'bg-emerald-500/35 text-emerald-200 font-semibold';
              }
            } else if (failedOnDate > 0) {
              bgClass = 'bg-rose-500/30 text-rose-300 font-semibold';
            }

            return (
              <div
                key={cd.dateStr}
                className={`aspect-square rounded-xl p-1 flex flex-col items-center justify-center relative transition-all ${bgClass} ${
                  isToday ? 'ring-2 ring-indigo-400 ring-offset-2 ring-offset-slate-900' : ''
                }`}
                title={`${cd.dateStr}: ${completedOnDate} de ${totalHabitsCount} hábitos concluídos`}
              >
                <span className="text-xs font-semibold leading-none">{cd.dayNumber}</span>
                {completedOnDate > 0 && cd.isCurrentMonth && (
                  <span className="text-[9px] font-bold opacity-90 mt-0.5 leading-none">
                    {completedOnDate}✓
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Heatmap Legend */}
        <div className="flex items-center justify-between text-[10px] opacity-60 pt-2 border-t border-black/5 dark:border-white/5 flex-wrap gap-2">
          <span>Menos checks</span>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-black/10 dark:bg-white/10" title="Sem checks"></span>
            <span className="w-3 h-3 rounded bg-emerald-500/35" title="Alguns checks"></span>
            <span className="w-3 h-3 rounded bg-emerald-500/75" title="Maioria dos checks"></span>
            <span className="w-3 h-3 rounded bg-emerald-500" title="100% dos hábitos"></span>
          </div>
          <span>Mais checks</span>
        </div>
      </div>

      {/* Individual Habit Cards with Full History Button */}
      <div className="flex flex-col gap-3">
        <h4 className="text-xs font-bold uppercase tracking-wider opacity-60 flex items-center justify-between">
          <span>Desempenho por Hábito em {MONTH_NAMES[currentMonth]}</span>
          <span className="text-indigo-400 font-semibold lowercase">toque para ver histórico</span>
        </h4>

        {habits.length === 0 ? (
          <div className="glass-card p-6 text-center opacity-60 text-xs font-semibold">
            Nenhum hábito cadastrado ainda.
          </div>
        ) : (
          habits.map((habit) => {
            const completedInMonth = (habit.datesCompleted || []).filter(d => d.startsWith(monthPrefix)).length;
            const failedInMonth = (habit.datesFailed || []).filter(d => d.startsWith(monthPrefix)).length;
            const monthRateHabit = totalDays > 0 ? Math.round((completedInMonth / totalDays) * 100) : 0;

            return (
              <div
                key={habit.id}
                onClick={() => onOpenHabitHistory(habit)}
                className="glass-card p-4 flex flex-col gap-3 cursor-pointer hover:border-indigo-500/40 transition-all active:scale-[0.99] border group"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-2">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <CalendarDays size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h5 className="font-bold text-sm text-foreground truncate group-hover:text-indigo-300 transition-colors">
                          {habit.name}
                        </h5>
                        <CategoryBadge categoryId={habit.categoria} size="xs" />
                      </div>
                      <p className="text-[11px] opacity-50 mt-0.5 truncate">
                        {completedInMonth} de {totalDays} dias concluídos neste mês
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <span className="text-sm font-black text-foreground">{monthRateHabit}%</span>
                      <span className="text-[10px] opacity-40 block">consistência</span>
                    </div>
                    <div className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-indigo-500/20 group-hover:text-indigo-300 transition-colors">
                      <ChevronRight size={14} />
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-black/10 dark:bg-white/5 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(monthRateHabit, 3))}%` }}
                  ></div>
                </div>

                {/* Quick stats footer */}
                <div className="flex items-center justify-between text-[11px] opacity-70 pt-1 border-t border-black/5 dark:border-white/5 flex-wrap gap-2">
                  <span className="flex items-center gap-1 font-bold text-orange-400">
                    <Flame size={12} /> Sequência: {habit.currentStreak}d
                  </span>
                  <span className="flex items-center gap-1">
                    <Trophy size={12} className="text-amber-400" /> Recorde: {habit.bestStreak}d
                  </span>
                  <span className="text-indigo-400 font-bold group-hover:underline flex items-center gap-0.5 ml-auto">
                    Histórico →
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
