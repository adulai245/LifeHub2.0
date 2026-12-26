import React, { useState } from 'react';
import { 
  X, 
  CalendarDays, 
  ChevronLeft, 
  ChevronRight, 
  Check, 
  CheckCircle2, 
  XCircle, 
  Flame, 
  Trophy, 
  Calendar,
  RotateCcw
} from 'lucide-react';
import { RoutineItem } from './RoutineBlocks';

interface RoutineHistoryModalProps {
  item: RoutineItem | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleDateStatus: (itemId: string, dateStr: string, newStatus: 'done' | 'failed' | 'clear') => void;
  onEditItem?: (item: RoutineItem) => void;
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

const calculateStreaks = (dates: string[]) => {
  const sorted = [...new Set(dates)].sort();
  if (sorted.length === 0) return { currentStreak: 0, bestStreak: 0, lastCompletedDate: null };

  let currentStreak = 1;
  let bestStreak = 1;

  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]);
    const curr = new Date(sorted[i]);
    const diffTime = curr.getTime() - prev.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      currentStreak++;
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
    if (currentStreak > bestStreak) {
      bestStreak = currentStreak;
    }
  }

  const lastCompletedDate = sorted[sorted.length - 1];
  const todayStr = getTodayStr();
  const todayDate = new Date(todayStr);
  const lastDate = new Date(lastCompletedDate);
  const diffTime = todayDate.getTime() - lastDate.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays > 1) {
    currentStreak = 0;
  }

  return { currentStreak, bestStreak, lastCompletedDate };
};

export default function RoutineHistoryModal({
  item,
  isOpen,
  onClose,
  onToggleDateStatus,
  onEditItem
}: RoutineHistoryModalProps) {
  const todayStr = getTodayStr();
  const today = new Date();

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDayToEdit, setSelectedDayToEdit] = useState<string | null>(null);

  if (!isOpen || !item) return null;

  const datesCompleted = item.datesCompleted || [];
  const datesFailed = item.datesFailed || [];
  const stats = calculateStreaks(datesCompleted);

  // Month navigation
  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
    setSelectedDayToEdit(null);
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
    setSelectedDayToEdit(null);
  };

  const resetToCurrentMonth = () => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedDayToEdit(null);
  };

  // Build calendar days
  const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
  const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
  const prevMonthTotalDays = new Date(currentYear, currentMonth, 0).getDate();

  const calendarDays: { dateStr: string; dayNumber: number; isCurrentMonth: boolean }[] = [];

  for (let i = firstDayIndex - 1; i >= 0; i--) {
    const dayNum = prevMonthTotalDays - i;
    const pMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const pYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    const dateStr = `${pYear}-${String(pMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNumber: dayNum, isCurrentMonth: false });
  }

  for (let d = 1; d <= totalDays; d++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNumber: d, isCurrentMonth: true });
  }

  const remaining = (7 - (calendarDays.length % 7)) % 7;
  for (let n = 1; n <= remaining; n++) {
    const nMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const nYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    const dateStr = `${nYear}-${String(nMonth + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
    calendarDays.push({ dateStr, dayNumber: n, isCurrentMonth: false });
  }

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const monthCompletedCount = datesCompleted.filter(d => d.startsWith(monthPrefix)).length;
  const monthFailedCount = datesFailed.filter(d => d.startsWith(monthPrefix)).length;
  const totalTrackedInMonth = monthCompletedCount + monthFailedCount;
  const monthRate = totalTrackedInMonth > 0 
    ? Math.round((monthCompletedCount / totalTrackedInMonth) * 100) 
    : 0;

  const totalAllTimeCompleted = datesCompleted.length;
  const totalAllTimeFailed = datesFailed.length;
  const totalTrackedAllTime = totalAllTimeCompleted + totalAllTimeFailed;
  const allTimeRate = totalTrackedAllTime > 0 
    ? Math.round((totalAllTimeCompleted / totalTrackedAllTime) * 100) 
    : 0;

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 overscroll-contain animate-in fade-in duration-200">
      <div className="flex min-h-full items-center justify-center py-4">
        <div className="glass-card w-full max-w-lg p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 border border-indigo-500/30 bg-slate-900/95 shadow-2xl animate-in zoom-in-95 duration-200 my-auto text-left relative max-h-[88vh] overflow-y-auto overscroll-contain">
          
          {/* Header */}
          <div className="flex items-start justify-between border-b border-white/10 pb-3 sm:pb-4 gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 border border-indigo-500/30">
                <CalendarDays size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base sm:text-lg font-black text-foreground truncate">{item.title}</h3>
                <p className="text-[11px] sm:text-xs opacity-60 font-medium flex items-center gap-2 truncate">
                  <span>Bloco: {item.timeSlot}</span>
                  {item.startTime && (
                    <>
                      <span>•</span>
                      <span>Horário: {item.startTime}</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onEditItem && (
                <button
                  onClick={() => {
                    onClose();
                    onEditItem(item);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 font-bold text-xs flex items-center gap-1.5 transition-colors border border-indigo-500/20"
                  title="Editar bloco"
                >
                  <span>Editar</span>
                </button>
              )}
              <button 
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors text-foreground/70"
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Quick KPIs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-black/20 p-2.5 sm:p-3 rounded-2xl border border-white/5 flex flex-col">
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-400">Cumpridos</span>
              <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5">{totalAllTimeCompleted}</span>
              <span className="text-[9px] sm:text-[10px] opacity-40">dias no total</span>
            </div>

            <div className="bg-black/20 p-2.5 sm:p-3 rounded-2xl border border-white/5 flex flex-col">
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-rose-400">Não Cumpridos</span>
              <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5">{totalAllTimeFailed}</span>
              <span className="text-[9px] sm:text-[10px] opacity-40">dias registrados</span>
            </div>

            <div className="bg-black/20 p-2.5 sm:p-3 rounded-2xl border border-white/5 flex flex-col">
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1">
                <Flame size={10} /> Sequência
              </span>
              <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5">{stats.currentStreak}d</span>
              <span className="text-[9px] sm:text-[10px] opacity-40">recorde: {stats.bestStreak}d</span>
            </div>

            <div className="bg-black/20 p-2.5 sm:p-3 rounded-2xl border border-white/5 flex flex-col">
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-indigo-400">Consistência</span>
              <span className="text-xl sm:text-2xl font-black text-foreground mt-0.5">{allTimeRate}%</span>
              <span className="text-[9px] sm:text-[10px] opacity-40">aproveitamento</span>
            </div>
          </div>

          {/* Interactive Calendar Section */}
          <div className="bg-black/25 p-3 sm:p-4 rounded-2xl sm:rounded-3xl border border-white/5 flex flex-col gap-2.5 sm:gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h4 className="font-extrabold text-sm text-foreground flex items-center gap-1.5">
                  <Calendar size={15} className="text-indigo-400" />
                  {MONTH_NAMES[currentMonth]} {currentYear}
                </h4>
                {(currentYear !== today.getFullYear() || currentMonth !== today.getMonth()) && (
                  <button
                    onClick={resetToCurrentMonth}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-bold hover:bg-indigo-500/30 transition-colors"
                  >
                    Hoje
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={prevMonth}
                  className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-foreground/80 active:scale-95"
                  title="Mês anterior"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={nextMonth}
                  className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors text-foreground/80 active:scale-95"
                  title="Próximo mês"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_NAMES.map(w => (
                <span key={w} className="text-[10px] font-black uppercase tracking-wider opacity-40 py-1">
                  {w}
                </span>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map(({ dateStr, dayNumber, isCurrentMonth }, idx) => {
                const isDone = datesCompleted.includes(dateStr);
                const isFailed = datesFailed.includes(dateStr);
                const isToday = dateStr === todayStr;
                const isSelected = selectedDayToEdit === dateStr;

                return (
                  <div key={idx} className="relative">
                    <button
                      onClick={() => setSelectedDayToEdit(isSelected ? null : dateStr)}
                      className={`w-full aspect-square rounded-xl flex flex-col items-center justify-center text-xs font-bold transition-all relative ${
                        !isCurrentMonth ? 'opacity-25 scale-95' : 'opacity-100'
                      } ${
                        isDone 
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                          : isFailed
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                          : isToday
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/50 ring-1 ring-indigo-500/50'
                          : 'bg-white/5 text-foreground/80 hover:bg-white/10 border border-white/5'
                      } ${isSelected ? 'ring-2 ring-amber-400 scale-105 z-10' : ''}`}
                    >
                      <span>{dayNumber}</span>
                      <div className="flex items-center gap-0.5 mt-0.5">
                        {isDone && <Check size={10} className="text-emerald-400" />}
                        {isFailed && <XCircle size={10} className="text-rose-400" />}
                      </div>
                    </button>

                    {/* Popover for Day Action */}
                    {isSelected && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-30 w-40 glass-card p-2 rounded-xl shadow-2xl border border-indigo-500/40 bg-slate-900/95 flex flex-col gap-1.5 animate-in fade-in zoom-in-95">
                        <span className="text-[10px] font-bold text-center text-slate-300 border-b border-white/10 pb-1">
                          {dateStr.split('-').reverse().join('/')}
                        </span>
                        <button
                          onClick={() => {
                            onToggleDateStatus(item.id, dateStr, 'done');
                            setSelectedDayToEdit(null);
                          }}
                          className="w-full py-1.5 px-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Check size={12} /> Cumprido
                        </button>
                        <button
                          onClick={() => {
                            onToggleDateStatus(item.id, dateStr, 'failed');
                            setSelectedDayToEdit(null);
                          }}
                          className="w-full py-1.5 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <XCircle size={12} /> Não Cumprido
                        </button>
                        {(isDone || isFailed) && (
                          <button
                            onClick={() => {
                              onToggleDateStatus(item.id, dateStr, 'clear');
                              setSelectedDayToEdit(null);
                            }}
                            className="w-full py-1.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <RotateCcw size={11} /> Limpar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-4 pt-1 text-[10px] font-bold opacity-60">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500/40 border border-emerald-500" /> Cumprido</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500/40 border border-rose-500" /> Não Cumprido</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500/40 border border-indigo-500" /> Hoje</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
