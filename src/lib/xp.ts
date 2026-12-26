export interface XpBreakdown {
  habitsXpTotal: number;
  tasksXpTotal: number;
  bonusXpTotal: number;
  penaltiesXpTotal: number;
  overdueTasksCount: number;
  grossXpTotal: number;
  totalXp: number; // Net XP clamped to >= 0
  
  habitsXpToday: number;
  tasksXpToday: number;
  totalXpToday: number;
  dailyGoal: number;
  dailyGoalProgress: number;
  isDailyGoalReached: boolean;
  
  completedHabitsTodayCount: number;
  totalHabitsCount: number;
  completedTasksTodayCount: number;
  pendingTasksTodayCount: number;
}

export interface LevelInfo {
  level: number;
  title: string;
  totalXp: number;
  levelStartXp: number;
  levelEndXp: number;
  currentLevelXp: number;
  xpNeededForNextLevel: number;
  progressPercent: number;
}

export const XP_REWARDS = {
  HABIT_COMPLETION: 20,
  TASK_HIGH: 25,
  TASK_MEDIUM: 15,
  TASK_LOW: 10,
  DAILY_GOAL_TARGET: 80,
  DAILY_GOAL_BONUS: 30,
} as const;

export const XP_PENALTIES = {
  TASK_OVERDUE_HIGH: 25,
  TASK_OVERDUE_MEDIUM: 15,
  TASK_OVERDUE_LOW: 10,
  TASK_OVERDUE_DEFAULT: 15,
} as const;

export function getTaskOverduePenalty(prioridade?: string): number {
  if (prioridade === 'alta') return XP_PENALTIES.TASK_OVERDUE_HIGH;
  if (prioridade === 'baixa') return XP_PENALTIES.TASK_OVERDUE_LOW;
  return XP_PENALTIES.TASK_OVERDUE_MEDIUM;
}

export interface LevelTier {
  level: number;
  title: string;
  minXp: number;
  cost: number;
  description: string;
}

export const LEVEL_TIERS: LevelTier[] = [
  { level: 1, title: 'Novato Curioso', minXp: 0, cost: 500, description: 'Primeiros passos rumo ao autocontrole' },
  { level: 2, title: 'Iniciante Focado', minXp: 500, cost: 850, description: 'Construindo o hábito da disciplina diária' },
  { level: 3, title: 'Em Evolução', minXp: 1350, cost: 1350, description: 'Superando a preguiça e criando ritmo' },
  { level: 4, title: 'Consistente', minXp: 2700, cost: 2000, description: 'Ações diárias sem depender de motivação' },
  { level: 5, title: 'Disciplinado', minXp: 4700, cost: 2800, description: 'A rotina tornou-se um pilar inabalável' },
  { level: 6, title: 'Produtivo', minXp: 7500, cost: 3800, description: 'Foco afiado e execução diária exemplar' },
  { level: 7, title: 'Mestre da Rotina', minXp: 11300, cost: 5000, description: 'Domínio sobre o próprio tempo e energia' },
  { level: 8, title: 'Alta Performance', minXp: 16300, cost: 6500, description: 'Padrão elevado mantido sem oscilações' },
  { level: 9, title: 'Imparável', minXp: 22800, cost: 8400, description: 'Resiliência total contra qualquer distração' },
  { level: 10, title: 'Lenda do Foco', minXp: 31200, cost: 10800, description: 'Meses de dedicação inquebrantável' },
  { level: 11, title: 'Elite LifeHub', minXp: 42000, cost: 14000, description: 'Nível supremo de autodomínio pessoal' },
  { level: 12, title: 'Mestre Supremo', minXp: 56000, cost: 18000, description: 'O ápice da disciplina e excelência' },
];

export const LEVEL_TITLES: { [level: number]: string } = LEVEL_TIERS.reduce((acc, tier) => {
  acc[tier.level] = tier.title;
  return acc;
}, {} as { [level: number]: string });

export function getLevelTitle(level: number): string {
  if (LEVEL_TITLES[level]) return LEVEL_TITLES[level];
  return `Grande Mestre Nv. ${level}`;
}

/**
 * Retorna o XP necessário para progredir do nível atual para o próximo.
 * Sistema Hardcore / Disciplina Real:
 * Subir de nível exige semanas de consistência sólida e não é trivial.
 */
export function getLevelCost(level: number): number {
  const tier = LEVEL_TIERS.find(t => t.level === level);
  if (tier) return tier.cost;
  // Para níveis além do 12: escalonamento progressivo
  return Math.round(18000 + (level - 12) * 4500 + Math.pow(level - 11, 2) * 600);
}

/**
 * Calcula o nível e o progresso baseado na curva desafiadora de XP.
 * Nível 1: 0 a 499 (500 XP)
 * Nível 2: 500 a 1.349 (850 XP)
 * Nível 3: 1.350 a 2.699 (1.350 XP)
 * Nível 4: 2.700 a 4.699 (2.000 XP)
 * etc.
 */
export function calculateLevel(totalXp: number): LevelInfo {
  const safeXp = Number.isFinite(totalXp) ? Math.max(0, Math.floor(totalXp)) : 0;
  let level = 1;
  let currentCap = 0;

  while (true) {
    const levelCost = getLevelCost(level);
    if (safeXp < currentCap + levelCost) {
      const levelStartXp = currentCap;
      const levelEndXp = currentCap + levelCost;
      const currentLevelXp = safeXp - levelStartXp;
      const xpNeededForNextLevel = levelEndXp - safeXp;
      const progressPercent = Math.min(100, Math.max(0, Math.round((currentLevelXp / levelCost) * 100)));

      return {
        level,
        title: getLevelTitle(level),
        totalXp: safeXp,
        levelStartXp,
        levelEndXp,
        currentLevelXp,
        xpNeededForNextLevel,
        progressPercent,
      };
    }
    currentCap += levelCost;
    level++;
  }
}

export function calculateXp(
  habits: any[] = [],
  tasks: any[] = [],
  todayStr: string,
  bonusXp: number = 0
): { breakdown: XpBreakdown; levelInfo: LevelInfo } {
  // Habits XP
  let habitsXpTotal = 0;
  let habitsXpToday = 0;
  let completedHabitsTodayCount = 0;

  habits.forEach((h) => {
    const dates: string[] = Array.isArray(h.datesCompleted) ? h.datesCompleted : [];
    habitsXpTotal += dates.length * XP_REWARDS.HABIT_COMPLETION;

    if (dates.includes(todayStr)) {
      habitsXpToday += XP_REWARDS.HABIT_COMPLETION;
      completedHabitsTodayCount++;
    }
  });

  // Tasks XP & Penalties
  let tasksXpTotal = 0;
  let tasksXpToday = 0;
  let completedTasksTodayCount = 0;
  let pendingTasksTodayCount = 0;
  let penaltiesXpTotal = 0;
  let overdueTasksCount = 0;

  tasks.forEach((t) => {
    let xpVal: number = XP_REWARDS.TASK_MEDIUM;
    if (t.prioridade === 'alta') xpVal = XP_REWARDS.TASK_HIGH;
    else if (t.prioridade === 'baixa') xpVal = XP_REWARDS.TASK_LOW;

    if (t.status === 'concluida') {
      tasksXpTotal += xpVal;
      // If completed today or task date is today
      if (t.dataConclusao === todayStr || (!t.dataConclusao && t.data === todayStr)) {
        tasksXpToday += xpVal;
        completedTasksTodayCount++;
      }
    } else {
      if (t.data === todayStr) {
        pendingTasksTodayCount++;
      } else if (t.data && t.data < todayStr) {
        // Expired/Overdue task: incurs XP deduction penalty
        const penalty = getTaskOverduePenalty(t.prioridade);
        penaltiesXpTotal += penalty;
        overdueTasksCount++;
      }
    }
  });

  const totalXpToday = habitsXpToday + tasksXpToday;
  const isDailyGoalReached = totalXpToday >= XP_REWARDS.DAILY_GOAL_TARGET;
  const safeBonusXp = Number.isFinite(Number(bonusXp)) ? Number(bonusXp) : 0;
  
  const grossXpTotal = habitsXpTotal + tasksXpTotal + safeBonusXp;
  // Net XP cannot be below 0
  const totalXp = Math.max(0, grossXpTotal - penaltiesXpTotal);

  const dailyGoalProgress = Math.min(
    100,
    Math.round((totalXpToday / XP_REWARDS.DAILY_GOAL_TARGET) * 100)
  );

  const breakdown: XpBreakdown = {
    habitsXpTotal,
    tasksXpTotal,
    bonusXpTotal: safeBonusXp,
    penaltiesXpTotal,
    overdueTasksCount,
    grossXpTotal,
    totalXp,
    habitsXpToday,
    tasksXpToday,
    totalXpToday,
    dailyGoal: XP_REWARDS.DAILY_GOAL_TARGET,
    dailyGoalProgress,
    isDailyGoalReached,
    completedHabitsTodayCount,
    totalHabitsCount: habits.length,
    completedTasksTodayCount,
    pendingTasksTodayCount,
  };

  const levelInfo = calculateLevel(totalXp);

  return { breakdown, levelInfo };
}
