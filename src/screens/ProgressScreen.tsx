import { useState, useEffect, useMemo } from 'react';
import { ChevronLeft } from 'lucide-react';
import { calculateXp, LEVEL_TIERS } from '../lib/xp';
import { useTodayStr, computeHabitStreaks } from '../lib/dateCounters';
import PerformanceCharts from '../components/PerformanceCharts';
import { PERSONAL_DEVELOPMENT_CATEGORIES, getCategoryById } from '../lib/categories';

interface ProgressScreenProps {
  onBack?: () => void;
}

export default function ProgressScreen({ onBack }: ProgressScreenProps) {
  const [data, setData] = useState({
    habits: [] as any[],
    tasks: [] as any[],
  });

  const loadData = () => {
    try {
      const habits = JSON.parse(localStorage.getItem('lifehub_habits') || '[]');
      const tasks = JSON.parse(localStorage.getItem('lifehub_tasks') || '[]');
      setData({
        habits: Array.isArray(habits) ? habits : [],
        tasks: Array.isArray(tasks) ? tasks : [],
      });
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
    window.addEventListener('lifehub_data_changed', loadData);
    window.addEventListener('lifehub_sync_completed', loadData);
    return () => {
      window.removeEventListener('lifehub_data_changed', loadData);
      window.removeEventListener('lifehub_sync_completed', loadData);
    };
  }, []);

  const todayStr = useTodayStr();

  const { levelInfo, breakdown } = useMemo(() => {
    return calculateXp(data.habits, data.tasks, todayStr);
  }, [data.habits, data.tasks, todayStr]);

  const maxStreak = useMemo(() => {
    if (data.habits.length === 0) return 0;
    return Math.max(
      ...data.habits.map((h: any) => computeHabitStreaks(h.datesCompleted || [], h.bestStreak || 0, todayStr).currentStreak),
      0
    );
  }, [data.habits, todayStr]);

  const completionRate = useMemo(() => {
    if (data.habits.length === 0) return 0;
    const completed = data.habits.filter(
      (h: any) => Array.isArray(h.datesCompleted) && h.datesCompleted.includes(todayStr)
    ).length;
    return Math.round((completed / data.habits.length) * 100);
  }, [data.habits, todayStr]);

  const topCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    data.habits.forEach((h: any) => {
      const catId = h.categoria || h.area || h.category || 'produtividade_foco';
      const actualId = getCategoryById(catId).id;
      const count = Array.isArray(h.datesCompleted) ? h.datesCompleted.length : 0;
      counts[actualId] = (counts[actualId] || 0) + count;
    });

    data.tasks.forEach((t: any) => {
      if (t.status === 'concluida') {
        const catId = t.categoria || t.area || t.category || 'produtividade_foco';
        const actualId = getCategoryById(catId).id;
        counts[actualId] = (counts[actualId] || 0) + 1;
      }
    });

    return PERSONAL_DEVELOPMENT_CATEGORIES.map((cat) => ({
      ...cat,
      totalActions: counts[cat.id] || 0,
    }))
      .sort((a, b) => b.totalActions - a.totalActions)
      .slice(0, 4);
  }, [data.habits, data.tasks]);

  return (
    <div className="flex flex-col gap-6 text-left">
      <header className="flex items-center gap-3">
        {onBack && (
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-xl flex items-center justify-center btn-secondary cursor-pointer shrink-0"
            aria-label="Voltar"
          >
            <ChevronLeft size={18} />
          </button>
        )}
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Desempenho
          </h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--ink-muted)' }}>
            Análise de consistência, níveis e evolução pessoal
          </p>
        </div>
      </header>

      {/* Level Highlight */}
      <section className="silver-surface p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0"
              style={{ background: 'var(--silver-chrome)', color: 'var(--accent-ink)' }}
            >
              <span className="text-[10px] opacity-80 leading-none">NV</span>
              <span className="font-data text-2xl font-bold leading-none mt-0.5">{levelInfo.level}</span>
            </div>
            <div>
              <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {levelInfo.title}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                {levelInfo.xpNeededForNextLevel > 0
                  ? `Faltam ${levelInfo.xpNeededForNextLevel} XP para o Nível ${levelInfo.level + 1}`
                  : 'Nível máximo alcançado'}
              </p>
            </div>
          </div>
          <span className="font-data text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
            {levelInfo.totalXp.toLocaleString('pt-BR')} XP
          </span>
        </div>
        <div className="w-full h-2 rounded-full overflow-hidden silver-track">
          <div className="h-full rounded-full silver-bar" style={{ width: `${Math.max(2, levelInfo.progressPercent)}%` }} />
        </div>
      </section>

      {/* 4-Column Stats */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Maior sequência</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{maxStreak}d</span>
        </div>
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>Conclusão hoje</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{completionRate}%</span>
        </div>
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>XP de hábitos</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{breakdown.habitsXpTotal}</span>
        </div>
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>XP de tarefas</span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>{breakdown.tasksXpTotal}</span>
        </div>
      </section>

      {/* Performance Charts */}
      <PerformanceCharts habits={data.habits} tasks={data.tasks} />

      {/* Top Focus Areas & Patent Scale */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 silver-surface p-5 sm:p-6 flex flex-col gap-3">
          <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Principais áreas de foco
          </h3>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {topCategories.map((cat) => (
              <div
                key={cat.id}
                className="py-3 flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                  {cat.name}
                </span>
                <span className="font-data text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  {cat.totalActions} {cat.totalActions === 1 ? 'ação' : 'ações'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 silver-surface p-5 sm:p-6 flex flex-col gap-3">
          <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Escala de níveis
          </h3>
          <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y pr-1" style={{ borderColor: 'var(--border-subtle)' }}>
            {LEVEL_TIERS.map((tier) => {
              const isCurrent = tier.level === levelInfo.level;
              return (
                <div
                  key={tier.level}
                  className="py-2.5 flex items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-7 h-7 rounded-lg font-data text-xs font-bold flex items-center justify-center shrink-0"
                      style={
                        isCurrent
                          ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                          : { backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }
                      }
                    >
                      {tier.level}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                        {tier.title}{isCurrent ? ' (Atual)' : ''}
                      </p>
                      <p className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
                        {tier.description}
                      </p>
                    </div>
                  </div>
                  <span className="font-data text-xs shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                    {tier.minXp.toLocaleString('pt-BR')} XP
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
