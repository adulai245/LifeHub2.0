import React, { useState, useEffect, useMemo } from 'react';
import { Trophy, Lock, Check, BookText } from 'lucide-react';
import { getActiveYear } from '../lib/storage';
import { calculateXp } from '../lib/xp';
import { useTodayStr, computeHabitStreaks } from '../lib/dateCounters';
import MonthlyReflection from '../components/MonthlyReflection';
import ModernTabs from '../components/ModernTabs';

const STOIC_PRINCIPLES = [
  { author: 'Marco Aurélio', quote: 'Você tem poder sobre sua mente, não sobre eventos externos. Perceba isso, e você encontrará sua força.' },
  { author: 'Sêneca', quote: 'Não é porque as coisas são difíceis que nós não ousamos; é porque nós não ousamos que elas são difíceis.' },
  { author: 'Epiteto', quote: 'Não espere que os acontecimentos aconteçam como você deseja. Deseje que eles aconteçam como acontecem, e você será feliz.' },
];

interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: 'habitos' | 'tarefas' | 'nivel' | 'geral';
  rewardXp: number;
  checkUnlocked: (habits: any[], tasks: any[], level: number, xpBreakdown: any, goals: any[]) => boolean;
  getProgress: (habits: any[], tasks: any[], level: number, xpBreakdown: any, goals: any[]) => { current: number; max: number };
}

const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_habit',
    title: 'Primeiro Passo',
    description: 'Conclua seu primeiro hábito na rotina.',
    category: 'habitos',
    rewardXp: 50,
    checkUnlocked: (habits) => habits.some((h) => (h.datesCompleted || []).length > 0),
    getProgress: (habits) => ({ current: habits.some((h) => (h.datesCompleted || []).length > 0) ? 1 : 0, max: 1 }),
  },
  {
    id: 'streak_7',
    title: 'Consistência de Ferro',
    description: 'Alcance uma sequência de 7 dias em qualquer hábito.',
    category: 'habitos',
    rewardXp: 150,
    checkUnlocked: (habits) => habits.some((h) => computeHabitStreaks(h.datesCompleted || [], h.bestStreak || 0).bestStreak >= 7),
    getProgress: (habits) => {
      const maxStreak = habits.reduce((max, h) => Math.max(max, computeHabitStreaks(h.datesCompleted || [], h.bestStreak || 0).bestStreak), 0);
      return { current: Math.min(maxStreak, 7), max: 7 };
    },
  },
  {
    id: 'streak_21',
    title: 'Forja de Hábito',
    description: 'Mantenha 21 dias consecutivos em um hábito.',
    category: 'habitos',
    rewardXp: 350,
    checkUnlocked: (habits) => habits.some((h) => computeHabitStreaks(h.datesCompleted || [], h.bestStreak || 0).bestStreak >= 21),
    getProgress: (habits) => {
      const maxStreak = habits.reduce((max, h) => Math.max(max, computeHabitStreaks(h.datesCompleted || [], h.bestStreak || 0).bestStreak), 0);
      return { current: Math.min(maxStreak, 21), max: 21 };
    },
  },
  {
    id: 'habits_30_checks',
    title: 'Mestre da Repetição',
    description: 'Acumule 30 conclusões de hábitos no total.',
    category: 'habitos',
    rewardXp: 200,
    checkUnlocked: (habits) => habits.reduce((s, h) => s + (Array.isArray(h.datesCompleted) ? h.datesCompleted.length : 0), 0) >= 30,
    getProgress: (habits) => {
      const total = habits.reduce((s, h) => s + (Array.isArray(h.datesCompleted) ? h.datesCompleted.length : 0), 0);
      return { current: Math.min(total, 30), max: 30 };
    },
  },
  {
    id: 'tasks_10',
    title: 'Executor Nato',
    description: 'Conclua 10 tarefas com sucesso.',
    category: 'tarefas',
    rewardXp: 100,
    checkUnlocked: (_, tasks) => tasks.filter((t: any) => t.status === 'concluida').length >= 10,
    getProgress: (_, tasks) => ({
      current: Math.min(tasks.filter((t: any) => t.status === 'concluida').length, 10),
      max: 10,
    }),
  },
  {
    id: 'tasks_25',
    title: 'Alta Performance',
    description: 'Conclua 25 tarefas no total.',
    category: 'tarefas',
    rewardXp: 250,
    checkUnlocked: (_, tasks) => tasks.filter((t: any) => t.status === 'concluida').length >= 25,
    getProgress: (_, tasks) => ({
      current: Math.min(tasks.filter((t: any) => t.status === 'concluida').length, 25),
      max: 25,
    }),
  },
  {
    id: 'daily_goal',
    title: 'Foco Diário',
    description: 'Atinja a meta diária de experiência.',
    category: 'geral',
    rewardXp: 80,
    checkUnlocked: (_, __, ___, breakdown) => Boolean(breakdown?.isDailyGoalReached),
    getProgress: (_, __, ___, breakdown) => ({ current: breakdown?.isDailyGoalReached ? 1 : 0, max: 1 }),
  },
  {
    id: 'goal_complete',
    title: 'Missão Cumprida',
    description: 'Conclua 100% de um objetivo na aba Vida.',
    category: 'geral',
    rewardXp: 300,
    checkUnlocked: (_, __, ___, ____, goals) =>
      goals.some((g: any) => (Number(g.progressoAtual) || 0) >= Math.max(Number(g.metaTotal) || 100, 1)),
    getProgress: (_, __, ___, ____, goals) => ({
      current: goals.some((g: any) => (Number(g.progressoAtual) || 0) >= Math.max(Number(g.metaTotal) || 100, 1)) ? 1 : 0,
      max: 1,
    }),
  },
  {
    id: 'reflection_first',
    title: 'Autoanálise',
    description: 'Registre pelo menos uma reflexão mensal.',
    category: 'geral',
    rewardXp: 100,
    checkUnlocked: () => {
      try {
        const refs = JSON.parse(localStorage.getItem('lifehub_monthly_reflections') || '{}');
        return Object.values(refs).some((r: any) => r && (r.memoravel || r.aprendizado || r.melhorar));
      } catch {
        return false;
      }
    },
    getProgress: () => {
      try {
        const refs = JSON.parse(localStorage.getItem('lifehub_monthly_reflections') || '{}');
        const has = Object.values(refs).some((r: any) => r && (r.memoravel || r.aprendizado || r.melhorar));
        return { current: has ? 1 : 0, max: 1 };
      } catch {
        return { current: 0, max: 1 };
      }
    },
  },
  {
    id: 'level_3',
    title: 'Iniciado no Estoicismo',
    description: 'Alcance o Nível 3 de disciplina.',
    category: 'nivel',
    rewardXp: 200,
    checkUnlocked: (_, __, level) => level >= 3,
    getProgress: (_, __, level) => ({ current: Math.min(level, 3), max: 3 }),
  },
  {
    id: 'level_5',
    title: 'Mente Inabalável',
    description: 'Alcance o Nível 5 de maestria.',
    category: 'nivel',
    rewardXp: 400,
    checkUnlocked: (_, __, level) => level >= 5,
    getProgress: (_, __, level) => ({ current: Math.min(level, 5), max: 5 }),
  },
  {
    id: 'level_10',
    title: 'Lenda do Foco',
    description: 'Alcance o Nível 10.',
    category: 'nivel',
    rewardXp: 1000,
    checkUnlocked: (_, __, level) => level >= 10,
    getProgress: (_, __, level) => ({ current: Math.min(level, 10), max: 10 }),
  },
];

export default function MindsetScreen({ embedded = false }: { embedded?: boolean }) {
  const currentYear = getActiveYear();
  const todayStr = useTodayStr();

  const [view, setView] = useState<'overview' | 'reflection'>('overview');
  const [manifesto, setManifesto] = useState(() => {
    return (
      localStorage.getItem('lifehub_commitment_manifesto') ||
      'Viver com disciplina, honrar meus compromissos e focar apenas no que está sob meu controle.'
    );
  });
  const [isSaved, setIsSaved] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'habitos' | 'tarefas' | 'nivel' | 'geral'>('all');
  const [habits, setHabits] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);

  useEffect(() => {
    const handleSync = () => {
      try {
        const h = JSON.parse(localStorage.getItem('lifehub_habits') || '[]');
        const t = JSON.parse(localStorage.getItem('lifehub_tasks') || '[]');
        const g = JSON.parse(localStorage.getItem('lifehub_goals') || '[]');
        const m = localStorage.getItem('lifehub_commitment_manifesto');
        setHabits(Array.isArray(h) ? h : []);
        setTasks(Array.isArray(t) ? t : []);
        setGoals(Array.isArray(g) ? g : []);
        if (m !== null) setManifesto(m);
      } catch {
        // ignore
      }
    };
    handleSync();
    window.addEventListener('lifehub_data_changed', handleSync);
    window.addEventListener('lifehub_sync_completed', handleSync);
    return () => {
      window.removeEventListener('lifehub_data_changed', handleSync);
      window.removeEventListener('lifehub_sync_completed', handleSync);
    };
  }, []);

  const { breakdown: xpBreakdown, levelInfo } = useMemo(() => {
    return calculateXp(habits, tasks, todayStr);
  }, [habits, tasks, todayStr]);

  const handleSave = () => {
    localStorage.setItem('lifehub_commitment_manifesto', manifesto);
    window.dispatchEvent(new Event('lifehub_data_changed'));
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  const filteredAchievements = ACHIEVEMENTS.filter((ach) =>
    selectedCategory === 'all' ? true : ach.category === selectedCategory
  );

  const unlockedCount = ACHIEVEMENTS.filter((ach) =>
    ach.checkUnlocked(habits, tasks, levelInfo.level, xpBreakdown, goals)
  ).length;
  const achievementCompletionPercent = Math.round((unlockedCount / ACHIEVEMENTS.length) * 100);

  return (
    <div className="flex flex-col gap-6 text-left">
      {!embedded && (
        <header>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Mente & Níveis
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Disciplina, conquistas, manifesto e reflexão mensal · Ciclo <span className="font-data">{currentYear}</span>
          </p>
        </header>
      )}

      <ModernTabs
        tabs={[
          { id: 'overview', label: 'Níveis e conquistas', icon: Trophy, count: unlockedCount },
          { id: 'reflection', label: 'Revisões guiadas', icon: BookText },
        ]}
        activeTab={view}
        onChange={setView}
        ariaLabel="Seções de Mente e Níveis"
      />

      {view === 'overview' ? (
        <>
          {/* Level Progression Card */}
          <section className="silver-surface p-6 sm:p-7 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex flex-col items-center justify-center shrink-0"
                  style={{
                    background: 'var(--silver-chrome)',
                    color: 'var(--accent-ink)',
                  }}
                >
                  <span className="text-[10px] font-medium opacity-80 leading-none">NV</span>
                  <span className="font-data text-2xl font-bold leading-none mt-0.5">{levelInfo.level}</span>
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                    {levelInfo.title}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    <span className="font-data font-medium">{levelInfo.totalXp.toLocaleString('pt-BR')} XP</span> totais · {unlockedCount} de {ACHIEVEMENTS.length} conquistas
                  </p>
                </div>
              </div>

              <span className="font-data text-sm font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {levelInfo.progressPercent}%
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <div className="w-full h-2 rounded-full overflow-hidden silver-track">
                <div
                  className="h-full rounded-full silver-bar transition-all duration-500"
                  style={{ width: `${Math.max(2, levelInfo.progressPercent)}%` }}
                />
              </div>
              <div className="flex justify-between text-xs" style={{ color: 'var(--ink-muted)' }}>
                <span>Progresso para o Nível {levelInfo.level + 1}</span>
                <span className="font-data">
                  {levelInfo.currentLevelXp} / {levelInfo.levelEndXp - levelInfo.levelStartXp} XP
                </span>
              </div>
            </div>

            {/* XP Breakdown Strip */}
            <div
              className="grid grid-cols-3 gap-3 pt-4 border-t"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Hoje</span>
                <p className="font-data text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {xpBreakdown.totalXpToday} / {xpBreakdown.dailyGoal} XP
                </p>
              </div>
              <div>
                <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Hábitos</span>
                <p className="font-data text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {xpBreakdown.habitsXpTotal} XP
                </p>
              </div>
              <div>
                <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Tarefas</span>
                <p className="font-data text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {xpBreakdown.tasksXpTotal} XP
                </p>
              </div>
            </div>
          </section>

          {/* Achievements Grid */}
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                  Conquistas
                </h3>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  {unlockedCount} de {ACHIEVEMENTS.length} desbloqueadas ({achievementCompletionPercent}%)
                </p>
              </div>

              <ModernTabs
                tabs={[
                  { id: 'all', label: 'Todas' },
                  { id: 'habitos', label: 'Hábitos' },
                  { id: 'tarefas', label: 'Tarefas' },
                  { id: 'nivel', label: 'Nível' },
                  { id: 'geral', label: 'Geral' },
                ]}
                activeTab={selectedCategory}
                onChange={setSelectedCategory}
                size="sm"
                fullWidthMobile={false}
                ariaLabel="Filtrar conquistas"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {filteredAchievements.map((ach) => {
                const isUnlocked = ach.checkUnlocked(habits, tasks, levelInfo.level, xpBreakdown, goals);
                const progress = ach.getProgress(habits, tasks, levelInfo.level, xpBreakdown, goals);
                const progressPercent =
                  progress.max > 0 ? Math.min(100, Math.max(0, Math.round((progress.current / progress.max) * 100))) : 0;

                return (
                  <article
                    key={ach.id}
                    className="silver-surface p-4 flex flex-col justify-between gap-4"
                    style={{ opacity: isUnlocked ? 1 : 0.78 }}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center"
                          style={
                            isUnlocked
                              ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                              : { backgroundColor: 'var(--bg-track)', color: 'var(--ink-muted)' }
                          }
                        >
                          {isUnlocked ? <Trophy size={17} /> : <Lock size={15} />}
                        </div>
                        <span className="font-data text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          +{ach.rewardXp} XP
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                          <span>{ach.title}</span>
                          {isUnlocked && <Check size={14} strokeWidth={2.5} />}
                        </h4>
                        <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                          {ach.description}
                        </p>
                      </div>
                    </div>

                    {!isUnlocked ? (
                      <div className="flex flex-col gap-1.5">
                        <div className="flex justify-between font-data text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          <span>{progress.current}/{progress.max}</span>
                          <span>{progressPercent}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                          <div className="h-full rounded-full silver-bar" style={{ width: `${progressPercent}%` }} />
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs font-medium" style={{ color: 'var(--status-positive)' }}>
                        Concluída
                      </span>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Manifesto & Stoic Quotes Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-6 silver-surface p-5 sm:p-6 flex flex-col gap-3">
              <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Manifesto pessoal
              </h3>
              <textarea
                value={manifesto}
                onChange={(e) => setManifesto(e.target.value)}
                className="input-field text-sm h-32 resize-none leading-relaxed"
                placeholder="Escreva seus princípios inegociáveis..."
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium" style={{ color: 'var(--status-positive)' }}>
                  {isSaved ? 'Salvo com sucesso.' : ''}
                </span>
                <button onClick={handleSave} className="btn-primary py-2 px-5 rounded-xl text-xs cursor-pointer">
                  Salvar manifesto
                </button>
              </div>
            </section>

            <section className="lg:col-span-6 silver-surface p-5 sm:p-6 flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold pb-3" style={{ color: 'var(--ink-primary)' }}>
                Sabedoria estoica
              </h3>
              {STOIC_PRINCIPLES.map((st, i) => (
                <blockquote key={i} className="py-3.5 last:pb-0 flex flex-col gap-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-sm italic leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                    “{st.quote}”
                  </p>
                  <cite className="text-xs font-medium not-italic" style={{ color: 'var(--ink-muted)' }}>
                    — {st.author}
                  </cite>
                </blockquote>
              ))}
            </section>
          </div>
        </>
      ) : (
        <MonthlyReflection />
      )}
    </div>
  );
}
