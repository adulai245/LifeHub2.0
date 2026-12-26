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
  Percent, 
  Clock, 
  Calendar,
  RotateCcw,
  Sparkles,
  Edit2
} from 'lucide-react';
import { Habit } from '../screens/HabitsScreen';
import CategoryBadge from './CategoryBadge';

interface HabitHistoryModalProps {
  habit: Habit | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleDateStatus: (habitId: string, dateStr: string, newStatus: 'done' | 'failed' | 'clear') => void;
  onEditHabit?: (habit: Habit) => void;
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

export default function HabitHistoryModal({
  habit,
  isOpen,
  onClose,
  onToggleDateStatus,
  onEditHabit
}: HabitHistoryModalProps) {
  const todayStr = getTodayStr();
  const today = new Date();

  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [selectedDayToEdit, setSelectedDayToEdit] = useState<string | null>(null);

  if (!isOpen || !habit) return null;

  const datesCompleted = habit.datesCompleted || [];
  const datesFailed = habit.datesFailed || [];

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

  // Stats for the current selected month
  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
  const monthCompletedCount = datesCompleted.filter(d => d.startsWith(monthPrefix)).length;
  const monthFailedCount = datesFailed.filter(d => d.startsWith(monthPrefix)).length;
  const totalTrackedInMonth = monthCompletedCount + monthFailedCount;
  const monthRate = totalTrackedInMonth > 0 
    ? Math.round((monthCompletedCount / totalTrackedInMonth) * 100) 
    : 0;

  // All-time stats
  const totalAllTimeCompleted = datesCompleted.length;
  const totalAllTimeFailed = datesFailed.length;
  const totalTrackedAllTime = totalAllTimeCompleted + totalAllTimeFailed;
  const allTimeRate = totalTrackedAllTime > 0 
    ? Math.round((totalAllTimeCompleted / totalTrackedAllTime) * 100) 
    : 0;

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 overscroll-contain animate-in fade-in duration-200">
      <div className="flex min-h-full items-center justify-center py-4">
        <div className="glass-modal w-full max-w-lg p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 animate-in zoom-in-95 duration-200 my-auto text-left relative max-h-[88vh] overflow-y-auto overscroll-contain">
          
          {/* Header */}
          <div className="flex items-start justify-between border-b pb-3 sm:pb-4 gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
              >
                <CalendarDays size={19} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                  <h3 className="text-base sm:text-lg font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>{habit.name}</h3>
                  {habit.categoria && <CategoryBadge categoryId={habit.categoria} size="xs" />}
                </div>
                <p className="text-[11px] sm:text-xs font-medium flex items-center gap-2 truncate" style={{ color: 'var(--ink-muted)' }}>
                  <span>Horário: {habit.time}</span>
                  <span>·</span>
                  <span>Frequência: {habit.frequency}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onEditHabit && (
                <button
                  onClick={() => {
                    onClose();
                    onEditHabit(habit);
                  }}
                  className="btn-secondary px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer"
                  title="Editar dados deste hábito"
                >
                  <Edit2 size={13} />
                  <span className="hidden sm:inline">Editar</span>
                </button>
              )}
              <button 
                onClick={onClose}
                className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Quick KPIs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div
              className="p-2.5 sm:p-3 rounded-xl border flex flex-col"
              style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-[10px] font-medium" style={{ color: 'var(--status-success)' }}>Cumpridos</span>
              <span className="font-data text-xl sm:text-2xl font-semibold mt-0.5" style={{ color: 'var(--ink-primary)' }}>{totalAllTimeCompleted}</span>
              <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>dias no total</span>
            </div>

            <div
              className="p-2.5 sm:p-3 rounded-xl border flex flex-col"
              style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-[10px] font-medium" style={{ color: 'var(--status-danger)' }}>Não cumpridos</span>
              <span className="font-data text-xl sm:text-2xl font-semibold mt-0.5" style={{ color: 'var(--ink-primary)' }}>{totalAllTimeFailed}</span>
              <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>dias registrados</span>
            </div>

            <div
              className="p-2.5 sm:p-3 rounded-xl border flex flex-col"
              style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-[10px] font-medium flex items-center gap-1" style={{ color: 'var(--ink-secondary)' }}>
                <Flame size={10} /> Sequência
              </span>
              <span className="font-data text-xl sm:text-2xl font-semibold mt-0.5" style={{ color: 'var(--ink-primary)' }}>{habit.currentStreak || 0}d</span>
              <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>recorde: {habit.bestStreak || 0}d</span>
            </div>

            <div
              className="p-2.5 sm:p-3 rounded-xl border flex flex-col"
              style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
            >
              <span className="text-[10px] font-medium" style={{ color: 'var(--ink-secondary)' }}>Consistência</span>
              <span className="font-data text-xl sm:text-2xl font-semibold mt-0.5" style={{ color: 'var(--ink-primary)' }}>{allTimeRate}%</span>
              <span className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>aproveitamento</span>
            </div>
          </div>

          {/* Interactive Calendar Section */}
          <div
            className="p-3 sm:p-4 rounded-2xl border flex flex-col gap-2.5 sm:gap-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {/* Month Header Controller */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-sm flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                  <Calendar size={15} style={{ color: 'var(--ink-secondary)' }} />
                  {MONTH_NAMES[currentMonth]} {currentYear}
                </h4>
                {(currentYear !== today.getFullYear() || currentMonth !== today.getMonth()) && (
                  <button
                    onClick={resetToCurrentMonth}
                    className="btn-secondary text-[10px] px-2 py-0.5 rounded-md font-medium cursor-pointer"
                  >
                    Hoje
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={prevMonth}
                  className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
                  title="Mês anterior"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={nextMonth}
                  className="w-8 h-8 rounded-lg flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
                  title="Próximo mês"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_NAMES.map(w => (
                <span key={w} className="text-[10px] font-medium py-1" style={{ color: 'var(--ink-muted)' }}>
                  {w}
                </span>
              ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cd) => {
                const isCompleted = datesCompleted.includes(cd.dateStr);
                const isFailed = datesFailed.includes(cd.dateStr);
                const isToday = cd.dateStr === todayStr;
                const isFuture = cd.dateStr > todayStr;
                const isSelected = selectedDayToEdit === cd.dateStr;

                let style: React.CSSProperties = {
                  backgroundColor: 'var(--bg-track)',
                  color: 'var(--ink-secondary)',
                };

                if (!cd.isCurrentMonth) {
                  style = { backgroundColor: 'transparent', color: 'var(--ink-muted)', opacity: 0.4 };
                } else if (isCompleted) {
                  style = { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)', fontWeight: 600 };
                } else if (isFailed) {
                  style = { backgroundColor: 'var(--status-danger)', color: '#FFFFFF', fontWeight: 600 };
                } else if (isFuture) {
                  style = { backgroundColor: 'var(--bg-track)', color: 'var(--ink-muted)', opacity: 0.45, cursor: 'not-allowed' };
                }

                return (
                  <button
                    key={cd.dateStr}
                    type="button"
                    disabled={isFuture}
                    onClick={() => {
                      if (!isFuture) {
                        setSelectedDayToEdit(selectedDayToEdit === cd.dateStr ? null : cd.dateStr);
                      }
                    }}
                    className={`aspect-square rounded-lg p-1 flex flex-col items-center justify-center relative transition-all active:scale-95 ${
                      !isFuture ? 'cursor-pointer hover:opacity-90' : ''
                    } ${isToday ? 'ring-2 ring-[var(--ink-primary)] ring-offset-1 ring-offset-[var(--bg-surface)]' : ''} ${
                      isSelected ? 'ring-2 ring-[var(--status-warning)]' : ''
                    }`}
                    style={style}
                    title={`${cd.dateStr}: ${isCompleted ? 'Cumprido' : isFailed ? 'Não cumprido' : 'Pendente'}`}
                  >
                    <span className="font-data text-xs leading-none">{cd.dayNumber}</span>
                    {isCompleted && <Check size={9} strokeWidth={3} className="mt-0.5" />}
                    {isFailed && <X size={9} strokeWidth={3} className="mt-0.5" />}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div
              className="flex items-center justify-center gap-4 pt-2 text-[11px] border-t mt-1 flex-wrap"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
            >
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--accent-solid)' }}></span>
                Cumprido ({monthCompletedCount})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--status-danger)' }}></span>
                Não cumprido ({monthFailedCount})
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm border"
                  style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-strong)' }}
                ></span>
                Pendente
              </span>
            </div>
          </div>

          {/* Quick Date Edit Drawer when a day is tapped */}
          {selectedDayToEdit && (
            <div
              className="p-4 rounded-xl border flex flex-col gap-2.5 animate-in zoom-in-95 duration-150"
              style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Alterar registro de {new Date(selectedDayToEdit + 'T00:00:00').toLocaleDateString('pt-BR')}:
                </span>
                <button
                  onClick={() => setSelectedDayToEdit(null)}
                  className="text-[11px] font-medium hover:underline cursor-pointer"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Fechar
                </button>
              </div>

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => {
                    onToggleDateStatus(habit.id, selectedDayToEdit, 'done');
                    setSelectedDayToEdit(null);
                  }}
                  className={`flex-1 py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    datesCompleted.includes(selectedDayToEdit) ? 'btn-primary' : 'btn-secondary'
                  }`}
                >
                  <Check size={14} strokeWidth={2.5} /> Cumprido
                </button>

                <button
                  onClick={() => {
                    onToggleDateStatus(habit.id, selectedDayToEdit, 'failed');
                    setSelectedDayToEdit(null);
                  }}
                  className="flex-1 py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer border"
                  style={
                    datesFailed.includes(selectedDayToEdit)
                      ? { backgroundColor: 'var(--status-danger)', borderColor: 'var(--status-danger)', color: '#FFFFFF' }
                      : { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-strong)', color: 'var(--status-danger)' }
                  }
                >
                  <X size={14} strokeWidth={2.5} /> Não cumprido
                </button>

                <button
                  onClick={() => {
                    onToggleDateStatus(habit.id, selectedDayToEdit, 'clear');
                    setSelectedDayToEdit(null);
                  }}
                  className="btn-secondary py-2 px-3 rounded-lg text-xs font-medium cursor-pointer"
                  title="Remover marcação"
                >
                  Limpar
                </button>
              </div>
            </div>
          )}

          {/* Recent History Log (last 14 days) */}
          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-secondary)' }}>
              <Clock size={13} /> Histórico recente
            </h4>

            <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pr-1">
              {Array.from({ length: 14 }).map((_, idx) => {
                const d = new Date();
                d.setDate(d.getDate() - idx);
                d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
                const dateStr = d.toISOString().split('T')[0];
                const isCompleted = datesCompleted.includes(dateStr);
                const isFailed = datesFailed.includes(dateStr);

                return (
                  <div 
                    key={dateStr}
                    className="p-2.5 rounded-xl flex items-center justify-between border text-xs transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: isCompleted || isFailed ? 'var(--border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                        {idx === 0 ? 'Hoje' : idx === 1 ? 'Ontem' : `${WEEKDAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)}`}
                      </span>
                      <span className="font-data text-[10px] shrink-0" style={{ color: 'var(--ink-muted)' }}>{dateStr}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isCompleted ? (
                        <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: 'var(--status-success)' }}>
                          <Check size={11} strokeWidth={2.5} /> Cumprido
                        </span>
                      ) : isFailed ? (
                        <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: 'var(--status-danger)' }}>
                          <X size={11} strokeWidth={2.5} /> Falhou
                        </span>
                      ) : (
                        <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>—</span>
                      )}

                      <button
                        onClick={() => setSelectedDayToEdit(dateStr)}
                        className="text-[11px] font-medium hover:underline px-1 py-0.5 cursor-pointer"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        Editar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Close button */}
          <div className="pt-3 border-t flex justify-end" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={onClose}
              className="btn-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Concluir
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
