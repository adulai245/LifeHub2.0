export const LIFEHUB_STORAGE_KEYS = {
  habits: 'lifehub_habits',
  tasks: 'lifehub_tasks',
  goals: 'lifehub_goals',
  finances: 'lifehub_finance_transactions',
  debts: 'lifehub_debts',
  financeLimit: 'lifehub_finance_limit',
  vicios: 'lifehub_vicios',
  activeYear: 'lifehub_active_year',
  availableYears: 'lifehub_available_years',
  visionBoard: 'lifehub_vision_board',
  commitment: 'lifehub_commitment_manifesto',
  routineBlocks: 'lifehub_routine_blocks',
  weeklyPlan: 'lifehub_weekly_plan_v2',
  journal: 'lifehub_journal_entries',
  bucketList: 'lifehub_bucket_list',
  reflections: 'lifehub_monthly_reflections',
  weeklyReviews: 'lifehub_weekly_reviews',
  shoppingList: 'lifehub_shopping_list',
  budgetMonthly: 'lifehub_monthly_budget',
  moments: 'lifehub_moments',
  learningItems: 'lifehub_learning_items',
  learningSessions: 'lifehub_learning_sessions',
  focusSessions: 'lifehub_focus_sessions',
  customAvatar: 'lifehub_custom_avatar',
  notificationSettings: 'lifehub_notification_settings',
  customReminders: 'lifehub_custom_reminders',
  npiliOperationalMemory: 'lifehub_npili_operational_memory',
  npiliMessages: 'lifehub_npili_messages',
} as const;

export const saveLocalData = (key: string, data: any) => {
  localStorage.setItem(key, JSON.stringify(data));
  window.dispatchEvent(new Event('lifehub_data_changed'));
};

export const getAvailableYears = (): number[] => {
  try {
    const saved = localStorage.getItem(LIFEHUB_STORAGE_KEYS.availableYears);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.map(Number).filter(y => !isNaN(y) && y >= 2020 && y <= 2040);
        if (valid.length > 0) {
          return Array.from(new Set(valid)).sort((a, b) => a - b);
        }
      }
    }
  } catch (e) {
    // ignore
  }
  return [2026];
};

export const saveAvailableYears = (years: number[]) => {
  const sanitized = Array.from(new Set(years.map(Number).filter(y => !isNaN(y)))).sort((a, b) => a - b);
  localStorage.setItem(LIFEHUB_STORAGE_KEYS.availableYears, JSON.stringify(sanitized));
  window.dispatchEvent(new Event('lifehub_years_updated'));
};

export const getActiveYear = (): number => {
  const saved = localStorage.getItem(LIFEHUB_STORAGE_KEYS.activeYear);
  const num = saved ? Number(saved) : 2026;
  return isNaN(num) ? 2026 : num;
};

export const setActiveYear = (year: number) => {
  localStorage.setItem(LIFEHUB_STORAGE_KEYS.activeYear, String(year));
  const available = getAvailableYears();
  if (!available.includes(year)) {
    saveAvailableYears([...available, year]);
  }
  window.dispatchEvent(new Event('lifehub_data_changed'));
  window.dispatchEvent(new Event('lifehub_year_changed'));
};

/**
 * Gera absolutamente todos os dados padrão (hábitos, tarefas, metas, histórico financeiro mensal, rotinas, etc.)
 * para que contas novas ou recém-criadas tenham uma experiência completa e rica instantaneamente.
 */
export const seedAbsoluteEverything = () => {
  try {
    // 1. Habits
    const sampleHabits = [
      { id: 'hb_1', name: 'Oração Fajr & Meditação', time: '06:00', frequency: 'diário', categoria: 'espiritualidade_proposito', streak: 4, currentStreak: 4, bestStreak: 4, datesCompleted: ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04'], datesFailed: [], startDate: '2026-01-01' },
      { id: 'hb_2', name: 'Treino de Força / Hipertrofia', time: '06:45', frequency: 'diário', categoria: 'saude_fisico', streak: 2, currentStreak: 1, bestStreak: 2, datesCompleted: ['2026-03-01', '2026-03-03'], datesFailed: ['2026-03-02'], startDate: '2026-01-01' },
      { id: 'hb_3', name: 'Leitura de 20 páginas', time: '21:00', frequency: 'diário', categoria: 'aprendizado_intelecto', streak: 4, currentStreak: 4, bestStreak: 4, datesCompleted: ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04'], datesFailed: [], startDate: '2026-01-01' },
      { id: 'hb_4', name: 'Deep Work (2h Foco Total)', time: '14:00', frequency: 'diário', categoria: 'produtividade_foco', streak: 2, currentStreak: 1, bestStreak: 2, datesCompleted: ['2026-03-02', '2026-03-04'], datesFailed: [], startDate: '2026-01-01' },
    ];
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.habits, JSON.stringify(sampleHabits));

    // 2. Tasks
    const sampleTasks = [
      { id: 'tsk_1', titulo: 'Revisar orçamento e metas financeiras mensais', status: 'concluida', prioridade: 'alta', categoria: 'financas_investimentos', data: '2026-03-05' },
      { id: 'tsk_2', titulo: 'Finalizar módulo avançado de desenvolvimento', status: 'pendente', prioridade: 'alta', categoria: 'aprendizado_intelecto', data: '2026-03-08' },
      { id: 'tsk_3', titulo: 'Organizar espaço de trabalho e planejar a semana', status: 'pendente', prioridade: 'media', categoria: 'organizacao_ambiente', data: '2026-03-09' },
    ];
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.tasks, JSON.stringify(sampleTasks));

    // 3. Goals
    const sampleGoals = [
      {
        id: 'gol_1',
        titulo: 'Alcançar Liberdade Financeira & Poupança Robusta',
        descricao: 'Consolidar reserva de emergência e aportes consistentes',
        area: 'financas_investimentos',
        prazo: '2026-12-31',
        progressoAtual: 65,
        metaTotal: 100,
        year: 2026,
        status: 'em_andamento',
        milestones: [
          { id: 'm_1', titulo: 'Criar fundo de emergência de 6 meses', concluida: true },
          { id: 'm_2', titulo: 'Aportar mensalmente em investimentos', concluida: true },
          { id: 'm_3', titulo: 'Zerar dívidas de curto prazo', concluida: false },
        ]
      },
      {
        id: 'gol_2',
        titulo: 'Domínio Completo em Inteligência Artificial & Engenharia',
        descricao: 'Aprofundar estudos práticos e publicar projetos',
        area: 'aprendizado_intelecto',
        prazo: '2026-09-30',
        progressoAtual: 40,
        metaTotal: 100,
        year: 2026,
        status: 'em_andamento',
        milestones: [
          { id: 'm_4', titulo: 'Concluir 3 cursos especializados', concluida: true },
          { id: 'm_5', titulo: 'Publicar projeto de destaque', concluida: false },
        ]
      }
    ];
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.goals, JSON.stringify(sampleGoals));

    // 4. Finances (Transactions across months for historical monthly data)
    const sampleFinances = [
      // Janeiro 2026
      { id: 'tx_jan_1', type: 'receita', amount: 450000, category: 'Salário', date: '2026-01-05', description: 'Salário Mensal', createdAt: Date.now() - 60000000 },
      { id: 'tx_jan_2', type: 'despesa', amount: 120000, category: 'Moradia', date: '2026-01-06', description: 'Aluguel', createdAt: Date.now() - 59000000 },
      { id: 'tx_jan_3', type: 'despesa', amount: 65000, category: 'Alimentação', date: '2026-01-10', description: 'Supermercado', createdAt: Date.now() - 58000000 },
      // Fevereiro 2026
      { id: 'tx_feb_1', type: 'receita', amount: 480000, category: 'Salário', date: '2026-02-05', description: 'Salário Mensal', createdAt: Date.now() - 30000000 },
      { id: 'tx_feb_2', type: 'receita', amount: 150000, category: 'Freelance', date: '2026-02-15', description: 'Projeto Consultoria', createdAt: Date.now() - 28000000 },
      { id: 'tx_feb_3', type: 'despesa', amount: 120000, category: 'Moradia', date: '2026-02-06', description: 'Aluguel', createdAt: Date.now() - 29000000 },
      { id: 'tx_feb_4', type: 'despesa', amount: 75000, category: 'Alimentação', date: '2026-02-12', description: 'Supermercado e Feira', createdAt: Date.now() - 25000000 },
      { id: 'tx_feb_5', type: 'despesa', amount: 25000, category: 'Lazer', date: '2026-02-20', description: 'Jantar fora', createdAt: Date.now() - 20000000 },
      // Março 2026 (Atual)
      { id: 'tx_mar_1', type: 'receita', amount: 500000, category: 'Salário', date: '2026-03-05', description: 'Salário Mensal', createdAt: Date.now() - 500000 },
      { id: 'tx_mar_2', type: 'despesa', amount: 120000, category: 'Moradia', date: '2026-03-06', description: 'Aluguel', createdAt: Date.now() - 400000 },
      { id: 'tx_mar_3', type: 'despesa', amount: 80000, category: 'Alimentação', date: '2026-03-08', description: 'Supermercado semanal', createdAt: Date.now() - 300000 },
      { id: 'tx_mar_4', type: 'despesa', amount: 35000, category: 'Transporte', date: '2026-03-10', description: 'Combustível / Uber', createdAt: Date.now() - 200000 },
    ];
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.finances, JSON.stringify(sampleFinances));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.financeLimit, '300000');

    // 5. Vicios
    const sampleVicios = [
      { id: 'vc_1', name: 'Uso excessivo de Redes Sociais', daysClean: 0, trigger: 'Tédio ou ansiedade', penalty: '10 flexões por cada deslize', startDate: '2026-02-01', relapseDates: [], active: true }
    ];
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.vicios, JSON.stringify(sampleVicios));

    window.dispatchEvent(new Event('lifehub_data_changed'));
    window.dispatchEvent(new Event('lifehub_sync_completed'));
  } catch (err) {
    console.error('Erro ao semear dados absolutos:', err);
  }
};

/**
 * Zera todos os dados locais do LifeHub para permitir que o usuário comece do zero.
 */
export const resetAllData = () => {
  try {
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.habits, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.tasks, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.goals, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.finances, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.debts, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.financeLimit, '0');
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.vicios, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.learningItems, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.learningSessions, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.visionBoard, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.bucketList, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.journal, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.reflections, JSON.stringify({}));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.weeklyReviews, JSON.stringify({}));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.routineBlocks, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.weeklyPlan, JSON.stringify({}));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.shoppingList, JSON.stringify([]));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.budgetMonthly, '0');
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.focusSessions, JSON.stringify({}));
    localStorage.setItem(LIFEHUB_STORAGE_KEYS.npiliMessages, JSON.stringify([]));
    localStorage.removeItem(LIFEHUB_STORAGE_KEYS.npiliOperationalMemory);
    localStorage.removeItem('lifehub_npili_unread_count');
    localStorage.removeItem('lifehub_npili_last_proactive_at');
    localStorage.removeItem(LIFEHUB_STORAGE_KEYS.commitment);
    localStorage.removeItem(LIFEHUB_STORAGE_KEYS.customAvatar);

    window.dispatchEvent(new Event('lifehub_avatar_updated'));
    window.dispatchEvent(new Event('lifehub_data_changed'));
    window.dispatchEvent(new Event('lifehub_sync_completed'));
  } catch (error) {
    console.error('Erro ao resetar dados locais:', error);
  }
};
