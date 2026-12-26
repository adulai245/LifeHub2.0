import { isValuesHidden } from './privacy';

export type NpiliMood =
  | 'serena'
  | 'curiosa'
  | 'provocadora'
  | 'focada'
  | 'carinhosa'
  | 'seca'
  | 'ciumenta'
  | 'irritada'
  | 'calma'
  | 'atenta'
  | 'animada'
  | 'reflexiva'
  | 'firme'
  | 'acolhedora';

export const NPILI_AVATAR_URL = '/assets/aistudio/33_Sem_T_tulo_20251207152149_4d5b8be8.png';

export interface NpiliMessage {
  id: string;
  role: 'user' | 'npili';
  text: string;
  mood?: NpiliMood;
  createdAt: number;
}

export interface NpiliOperationalMemory {
  estadoAtual: string;
  fatosEstaveis: string[];
  padroesESubtexto: string[];
  diarioNpili: string[];
  updatedAt: number;
}

export const NPILI_STORAGE_KEYS = {
  messages: 'lifehub_npili_messages',
  operationalMemory: 'lifehub_npili_operational_memory',
  // Legacy keys kept for cleanup/backwards compatibility
  persona: 'lifehub_npili_persona',
  memories: 'lifehub_npili_memories',
} as const;

export const DEFAULT_OPERATIONAL_MEMORY: NpiliOperationalMemory = {
  estadoAtual: 'Início de conversa: atenta, tranquila e aberta para ler o momento dele.',
  fatosEstaveis: [],
  padroesESubtexto: [],
  diarioNpili: [],
  updatedAt: 0,
};

export const NPILI_INITIAL_GREETING =
  'Oi. Tô por aqui. Como tá a tua cabeça hoje — quer resolver alguma coisa ou só conversar?';

export const MOOD_META: Record<string, { label: string; color: string; glow: string }> = {
  serena: { label: 'serena', color: '#2F7D83', glow: 'rgba(47, 125, 131, 0.38)' },
  curiosa: { label: 'curiosa', color: '#B99A4E', glow: 'rgba(185, 154, 78, 0.42)' },
  provocadora: { label: 'provocadora', color: '#C48E3F', glow: 'rgba(196, 142, 63, 0.42)' },
  focada: { label: 'focada', color: '#1E5A60', glow: 'rgba(30, 90, 96, 0.44)' },
  carinhosa: { label: 'carinhosa', color: '#C7A95E', glow: 'rgba(199, 169, 94, 0.40)' },
  seca: { label: 'seca', color: '#64748B', glow: 'rgba(100, 116, 139, 0.35)' },
  ciumenta: { label: 'ciumenta', color: '#B45353', glow: 'rgba(180, 83, 83, 0.38)' },
  irritada: { label: 'sem paciência', color: '#A63A3A', glow: 'rgba(166, 58, 58, 0.42)' },
  // Legacy mood aliases
  calma: { label: 'serena', color: '#2F7D83', glow: 'rgba(47, 125, 131, 0.38)' },
  atenta: { label: 'atenta', color: '#1E5A60', glow: 'rgba(30, 90, 96, 0.40)' },
  animada: { label: 'animada', color: '#B99A4E', glow: 'rgba(185, 154, 78, 0.42)' },
  reflexiva: { label: 'reflexiva', color: '#4F7A82', glow: 'rgba(79, 122, 130, 0.38)' },
  firme: { label: 'firme', color: '#234B50', glow: 'rgba(35, 75, 80, 0.42)' },
  acolhedora: { label: 'acolhedora', color: '#C7A95E', glow: 'rgba(199, 169, 94, 0.38)' },
};

function readArr(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readObj(key: string): Record<string, any> {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function readStr(key: string): string {
  try {
    return (localStorage.getItem(key) || '').trim();
  } catch {
    return '';
  }
}

function cleanStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim().slice(0, maxLen);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function loadNpiliMessages(): NpiliMessage[] {
  const list = readArr(NPILI_STORAGE_KEYS.messages);
  return list
    .filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'npili'))
    .slice(-100);
}

export function saveNpiliMessages(messages: NpiliMessage[]): void {
  localStorage.setItem(NPILI_STORAGE_KEYS.messages, JSON.stringify(messages.slice(-100)));
  window.dispatchEvent(new Event('lifehub_data_changed'));
}

export function loadOperationalMemory(): NpiliOperationalMemory {
  try {
    const raw = localStorage.getItem(NPILI_STORAGE_KEYS.operationalMemory);
    if (!raw) {
      // Seed from legacy manual memories if any existed before upgrade
      const legacy = readArr(NPILI_STORAGE_KEYS.memories)
        .map((m) => (typeof m?.text === 'string' ? m.text.trim() : ''))
        .filter(Boolean)
        .slice(0, 12);
      return {
        ...DEFAULT_OPERATIONAL_MEMORY,
        fatosEstaveis: legacy,
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_OPERATIONAL_MEMORY;
    return {
      estadoAtual:
        typeof parsed.estadoAtual === 'string' && parsed.estadoAtual.trim()
          ? parsed.estadoAtual.trim().slice(0, 400)
          : DEFAULT_OPERATIONAL_MEMORY.estadoAtual,
      fatosEstaveis: cleanStringList(parsed.fatosEstaveis, 15, 160),
      padroesESubtexto: cleanStringList(parsed.padroesESubtexto, 12, 160),
      diarioNpili: cleanStringList(parsed.diarioNpili, 10, 160),
      updatedAt: Number.isFinite(Number(parsed.updatedAt)) ? Number(parsed.updatedAt) : 0,
    };
  } catch {
    return DEFAULT_OPERATIONAL_MEMORY;
  }
}

export function saveOperationalMemory(mem: NpiliOperationalMemory): void {
  const sanitized: NpiliOperationalMemory = {
    estadoAtual: (mem.estadoAtual || DEFAULT_OPERATIONAL_MEMORY.estadoAtual).trim().slice(0, 400),
    fatosEstaveis: cleanStringList(mem.fatosEstaveis, 15, 160),
    padroesESubtexto: cleanStringList(mem.padroesESubtexto, 12, 160),
    diarioNpili: cleanStringList(mem.diarioNpili, 10, 160),
    updatedAt: Date.now(),
  };
  localStorage.setItem(NPILI_STORAGE_KEYS.operationalMemory, JSON.stringify(sanitized));
  window.dispatchEvent(new Event('lifehub_data_changed'));
}

function fmtMoney(val: unknown, hidden: boolean): string {
  if (hidden) return '[valor oculto]';
  const num = Number(val);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function clipText(val: unknown, maxLen = 140): string {
  if (typeof val !== 'string') return '';
  const cleaned = val.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1)}…` : cleaned;
}

function computeDaysClean(vicio: any, todayStr: string): number {
  const startRaw = typeof vicio?.startedAt === 'string' && vicio.startedAt.length >= 10
    ? vicio.startedAt.slice(0, 10)
    : typeof vicio?.startDate === 'string' && vicio.startDate.length >= 10
      ? vicio.startDate.slice(0, 10)
      : todayStr;
  const startMs = new Date(startRaw + 'T00:00:00').getTime();
  const todayMs = new Date(todayStr + 'T00:00:00').getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(todayMs)) return Number(vicio?.daysClean) || 0;
  return Math.max(0, Math.floor((todayMs - startMs) / 86400000));
}

export function buildLifeHubContextSummary(todayStr: string, userName?: string): string {
  const hidden = isValuesHidden();
  const activeYear = readStr('lifehub_active_year') || todayStr.slice(0, 4);
  const weekdayKeys = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
  const todayDateObj = new Date(todayStr + 'T12:00:00');
  const todayWeekdayKey = weekdayKeys[todayDateObj.getDay()] || 'segunda';
  const monthPrefix = todayStr.slice(0, 7);

  const sections: string[] = [];

  // 0. Perfil e data
  const profileBits = [
    userName ? `Nome do usuário: ${userName}` : '',
    `Data atual: ${todayStr} (ano ativo no app: ${activeYear})`,
    hidden ? 'Modo privacidade financeira: ATIVADO (valores numéricos ocultos)' : '',
  ].filter(Boolean);
  sections.push(`PERFIL & DATA:\n- ${profileBits.join('\n- ')}`);

  // 1. Hábitos
  const habits = readArr('lifehub_habits');
  if (habits.length > 0) {
    const doneTodayCount = habits.filter(
      (h) => Array.isArray(h?.datesCompleted) && h.datesCompleted.includes(todayStr)
    ).length;
    const habitLines = habits.slice(0, 20).map((h) => {
      const doneToday = Array.isArray(h?.datesCompleted) && h.datesCompleted.includes(todayStr);
      const failedToday = Array.isArray(h?.datesFailed) && h.datesFailed.includes(todayStr);
      const state = doneToday ? 'FEITO hoje' : failedToday ? 'FALHOU hoje' : 'pendente hoje';
      const streak = Number(h?.currentStreak ?? h?.streak ?? 0);
      const time = h?.time ? ` às ${h.time}` : '';
      return `  • ${clipText(h?.name, 80)}${time} [${state}, sequência ${streak}d${h?.categoria ? `, ${h.categoria}` : ''}]`;
    });
    sections.push(`HÁBITOS (${doneTodayCount}/${habits.length} concluídos hoje):\n${habitLines.join('\n')}`);
  } else {
    sections.push('HÁBITOS: nenhum hábito cadastrado ainda.');
  }

  // 2. Rotinas do Dia & Planejamento Semanal
  const routines = readArr('lifehub_routine_blocks');
  if (routines.length > 0) {
    const routineLines = routines.slice(0, 18).map((r) => {
      const done = Array.isArray(r?.datesCompleted) && r.datesCompleted.includes(todayStr);
      return `  • [${r?.timeSlot || 'rotina'}${r?.startTime ? ` ${r.startTime}` : ''}] ${clipText(r?.title, 80)} (${done ? 'feito hoje' : 'pendente'})`;
    });
    sections.push(`BLOCOS DE ROTINA:\n${routineLines.join('\n')}`);
  }

  const weeklyPlan = readObj('lifehub_weekly_plan_v2');
  const todayPlanTasks = Array.isArray(weeklyPlan?.[todayWeekdayKey]?.tasks)
    ? weeklyPlan[todayWeekdayKey].tasks
    : [];
  const allWeekSummary = Object.values(weeklyPlan)
    .map((day: any) => {
      const list = Array.isArray(day?.tasks) ? day.tasks : [];
      if (list.length === 0) return '';
      const done = list.filter((t: any) => t?.completed).length;
      return `${day?.shortName || day?.dayKey}: ${done}/${list.length}`;
    })
    .filter(Boolean);
  if (todayPlanTasks.length > 0 || allWeekSummary.length > 0) {
    const lines = [
      allWeekSummary.length > 0 ? `  Resumo semana: ${allWeekSummary.join(' | ')}` : '',
      ...todayPlanTasks.slice(0, 10).map(
        (t: any) =>
          `  • Hoje (${todayWeekdayKey}): ${clipText(t?.title, 80)}${t?.startTime ? ` às ${t.startTime}` : ''} (${t?.completed ? 'concluído' : 'pendente'}${t?.isPriority ? ', prioridade' : ''})`
      ),
    ].filter(Boolean);
    sections.push(`PLANEJAMENTO SEMANAL:\n${lines.join('\n')}`);
  }

  // 3. Tarefas
  const tasks = readArr('lifehub_tasks');
  if (tasks.length > 0) {
    const pendingTasks = tasks.filter((t) => t?.status !== 'concluida');
    const completedTasks = tasks.filter((t) => t?.status === 'concluida');
    const overdueTasks = pendingTasks.filter((t) => typeof t?.data === 'string' && t.data < todayStr);
    const taskLines = pendingTasks.slice(0, 22).map((t) => {
      const isLate = typeof t?.data === 'string' && t.data < todayStr;
      const notes = t?.notas ? ` — nota: "${clipText(t.notas, 70)}"` : '';
      return `  • ${clipText(t?.titulo || t?.title, 90)} [prio: ${t?.prioridade || 'media'}, data: ${t?.data || 'sem data'}${isLate ? ' ATRASADA' : ''}${t?.categoria ? `, ${t.categoria}` : ''}]${notes}`;
    });
    const recentDone = completedTasks.slice(-5).map((t) => clipText(t?.titulo || t?.title, 60)).filter(Boolean);
    sections.push(
      `TAREFAS (${pendingTasks.length} pendentes, ${overdueTasks.length} atrasadas, ${completedTasks.length} concluídas):\n${
        taskLines.length > 0 ? taskLines.join('\n') : '  • Nenhuma tarefa pendente!'
      }${recentDone.length > 0 ? `\n  Recém-concluídas: ${recentDone.join('; ')}` : ''}`
    );
  } else {
    sections.push('TAREFAS: nenhuma tarefa cadastrada.');
  }

  // 4. Metas, Vision Board, Bucket List & Manifesto
  const goals = readArr('lifehub_goals');
  if (goals.length > 0) {
    const goalLines = goals.slice(0, 15).map((g) => {
      const total = Number(g?.metaTotal) || 100;
      const cur = Number(g?.progressoAtual) || 0;
      const pct = Math.round((cur / total) * 100);
      const milestones = Array.isArray(g?.milestones) ? g.milestones : [];
      const doneMs = milestones.filter((m: any) => m?.concluida).length;
      const nextMs = milestones.find((m: any) => !m?.concluida)?.titulo;
      return `  • ${clipText(g?.titulo, 85)} (${pct}%${g?.prazo ? `, prazo ${g.prazo}` : ''}${g?.area ? `, ${g.area}` : ''}) — marcos: ${doneMs}/${milestones.length}${nextMs ? `, próximo: "${clipText(nextMs, 60)}"` : ''}`;
    });
    sections.push(`METAS (${goals.length}):\n${goalLines.join('\n')}`);
  }

  const vision = readArr('lifehub_vision_board');
  if (vision.length > 0) {
    const vLines = vision.slice(0, 10).map(
      (v) => `  • ${clipText(v?.title, 70)}${v?.category ? ` (${v.category})` : ''}${v?.completed ? ' [REALIZADO]' : ''}${v?.quote ? ` — "${clipText(v.quote, 60)}"` : ''}`
    );
    sections.push(`QUADRO DOS SONHOS / VISION BOARD (${vision.length}):\n${vLines.join('\n')}`);
  }

  const bucket = readArr('lifehub_bucket_list');
  if (bucket.length > 0) {
    const doneB = bucket.filter((b) => b?.completed).length;
    const bLines = bucket.slice(0, 10).map(
      (b) => `  • ${clipText(b?.title, 75)} (${b?.category || 'Geral'}${b?.targetYear ? `, ${b.targetYear}` : ''}) [${b?.completed ? 'feito' : 'pendente'}]`
    );
    sections.push(`BUCKET LIST (${doneB}/${bucket.length} realizados):\n${bLines.join('\n')}`);
  }

  const manifesto = readStr('lifehub_commitment_manifesto');
  if (manifesto) {
    sections.push(`MANIFESTO PESSOAL DE COMPROMISSO:\n  "${clipText(manifesto, 350)}"`);
  }

  // 5. Vícios & Controle / Abstinência
  const vicios = readArr('lifehub_vicios');
  if (vicios.length > 0) {
    const vLines = vicios.slice(0, 10).map((v) => {
      const days = computeDaysClean(v, todayStr);
      const best = Number(v?.bestStreak ?? days);
      const relapses = Array.isArray(v?.relapseHistory) ? v.relapseHistory.length : 0;
      const reason = v?.reason ? `, motivo: "${clipText(v.reason, 60)}"` : '';
      return `  • ${clipText(v?.name, 70)}: ${days} dias limpo (recorde ${best}d, recaídas registradas: ${relapses}${reason})`;
    });
    sections.push(`CONTROLE DE VÍCIOS / ABSTINÊNCIA:\n${vLines.join('\n')}`);
  }

  // 6. Finanças & Orçamento
  const txs = readArr('lifehub_finance_transactions');
  const monthlyBudget = Number(readStr('lifehub_monthly_budget') || readStr('lifehub_finance_limit') || 0);
  if (txs.length > 0 || monthlyBudget > 0) {
    const monthTxs = txs.filter((t) => typeof t?.date === 'string' && t.date.startsWith(monthPrefix));
    const totalIncome = txs.filter((t) => t?.type === 'receita').reduce((s, t) => s + (Number(t?.amount) || 0), 0);
    const totalExpense = txs.filter((t) => t?.type === 'despesa').reduce((s, t) => s + (Number(t?.amount) || 0), 0);
    const monthIncome = monthTxs.filter((t) => t?.type === 'receita').reduce((s, t) => s + (Number(t?.amount) || 0), 0);
    const monthExpense = monthTxs.filter((t) => t?.type === 'despesa').reduce((s, t) => s + (Number(t?.amount) || 0), 0);

    const catMap: Record<string, number> = {};
    for (const t of monthTxs) {
      if (t?.type === 'despesa') {
        const cat = String(t?.category || 'Outros');
        catMap[cat] = (catMap[cat] || 0) + (Number(t?.amount) || 0);
      }
    }
    const topCats = Object.entries(catMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([c, v]) => `${c}: ${fmtMoney(v, hidden)}`);

    const recentTxs = [...txs]
      .sort((a, b) => String(b?.date || '').localeCompare(String(a?.date || '')))
      .slice(0, 10)
      .map(
        (t) =>
          `  • ${t?.date || '?'} | ${t?.type === 'receita' ? '+' : '-'}${fmtMoney(t?.amount, hidden)} | ${t?.category || 'Geral'}: ${clipText(t?.description, 65)}${t?.status === 'pendente' ? ' [pendente]' : ''}`
      );

    sections.push(
      [
        `FINANÇAS:`,
        `  • Saldo acumulado geral: ${fmtMoney(totalIncome - totalExpense, hidden)} (Receitas: ${fmtMoney(totalIncome, hidden)} | Despesas: ${fmtMoney(totalExpense, hidden)})`,
        `  • Mês atual (${monthPrefix}): Receitas ${fmtMoney(monthIncome, hidden)} | Despesas ${fmtMoney(monthExpense, hidden)}${monthlyBudget > 0 ? ` | Orçamento mensal: ${fmtMoney(monthlyBudget, hidden)}` : ''}`,
        topCats.length > 0 ? `  • Maiores gastos do mês: ${topCats.join(', ')}` : '',
        recentTxs.length > 0 ? `  Últimos lançamentos:\n${recentTxs.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    );
  } else {
    sections.push('FINANÇAS: nenhum lançamento financeiro registrado.');
  }

  // 7. Dívidas (Me devem & Eu devo)
  const debts = readArr('lifehub_debts');
  if (debts.length > 0) {
    const openDebts = debts.filter((d) => d?.status !== 'quitada');
    const receivables = openDebts.filter((d) => d?.direction !== 'payable');
    const payables = openDebts.filter((d) => d?.direction === 'payable');
    const sumRemaining = (list: any[]) =>
      list.reduce((s, d) => s + Math.max(0, (Number(d?.amount) || 0) - (Number(d?.paidAmount) || 0)), 0);

    const fmtDebt = (d: any) => {
      const total = Number(d?.amount) || 0;
      const paid = Number(d?.paidAmount) || 0;
      const rem = Math.max(0, total - paid);
      const due = d?.dueDate ? `, vence ${d.dueDate}${d.dueDate < todayStr ? ' ATRASADA' : ''}` : '';
      return `  • ${clipText(d?.person, 45)} — ${clipText(d?.description, 65)} (falta ${fmtMoney(rem, hidden)} de ${fmtMoney(total, hidden)}${due})`;
    };

    const debtLines = [
      `DÍVIDAS (${openDebts.length} em aberto, ${debts.length - openDebts.length} quitadas):`,
      `  • Total que devem a ele (${receivables.length}): ${fmtMoney(sumRemaining(receivables), hidden)}`,
      ...receivables.slice(0, 10).map(fmtDebt),
      `  • Total que ele deve (${payables.length}): ${fmtMoney(sumRemaining(payables), hidden)}`,
      ...payables.slice(0, 10).map(fmtDebt),
    ];
    sections.push(debtLines.join('\n'));
  }

  // 8. Lista de Compras
  const shopping = readArr('lifehub_shopping_list');
  if (shopping.length > 0) {
    const pendingShop = shopping.filter((s) => s?.segment !== 'comprei');
    if (pendingShop.length > 0) {
      const sLines = pendingShop.slice(0, 10).map(
        (s) => `  • [${s?.segment || 'desejo'}] ${clipText(s?.title, 70)} (~${fmtMoney(s?.estimatedPrice, hidden)})`
      );
      sections.push(`LISTA DE COMPRAS (${pendingShop.length} pendentes):\n${sLines.join('\n')}`);
    }
  }

  // 9. Estudos & Aprendizado + Foco Pomodoro
  const learning = readArr('lifehub_learning_items');
  const learningSessions = readArr('lifehub_learning_sessions');
  const focusSessions = readObj('lifehub_focus_sessions');
  const focusToday = Number(focusSessions?.[todayStr]) || 0;
  const totalStudyMinutes = learningSessions.reduce((s, l) => s + (Number(l?.minutes) || 0), 0);

  if (learning.length > 0 || totalStudyMinutes > 0 || focusToday > 0) {
    const lLines = learning.slice(0, 14).map((item) => {
      const mods = Array.isArray(item?.modules) ? item.modules : [];
      const doneMods = mods.filter((m: any) => m?.done).length;
      const cards = Array.isArray(item?.flashcards) ? item.flashcards : [];
      const masteredCards = cards.filter((c: any) => c?.mastered).length;
      return `  • ${clipText(item?.title, 75)} [${item?.status || 'quero_aprender'}, ${item?.category || 'Geral'}, nível ${item?.level || 'iniciante'}, módulos ${doneMods}/${mods.length}, flashcards ${masteredCards}/${cards.length}${item?.reminderTime ? `, lembrete ${item.reminderTime}` : ''}]${item?.why ? ` — por quê: "${clipText(item.why, 60)}"` : ''}`;
    });
    const recentSessions = learningSessions
      .slice(-5)
      .reverse()
      .map((s) => `  • ${s?.date || ''}: ${clipText(s?.itemTitle, 55)} (${Number(s?.minutes) || 0} min${s?.note ? ` — "${clipText(s.note, 50)}"` : ''})`);

    sections.push(
      [
        `ESTUDOS & FOCO (${learning.length} tópicos, ${totalStudyMinutes} min totais estudados, ${focusToday} sessões Pomodoro hoje):`,
        ...lLines,
        recentSessions.length > 0 ? `  Últimas sessões de estudo:\n${recentSessions.join('\n')}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    );
  }

  // 10. Diário Pessoal & Reflexões (Semanal / Mensal)
  const journal = readArr('lifehub_journal_entries');
  if (journal.length > 0) {
    const jLines = journal.slice(0, 6).map(
      (j) => `  • ${j?.date || ''} — ${clipText(j?.title || 'Sem título', 60)}: "${clipText(j?.content, 130)}"`
    );
    sections.push(`DIÁRIO PESSOAL (${journal.length} entradas, últimas):\n${jLines.join('\n')}`);
  }

  const weeklyReviews = readObj('lifehub_weekly_reviews');
  const reviewKeys = Object.keys(weeklyReviews).sort();
  if (reviewKeys.length > 0) {
    const latestKey = reviewKeys[reviewKeys.length - 1];
    const rev = weeklyReviews[latestKey];
    if (rev && typeof rev === 'object') {
      sections.push(
        `ÚLTIMA REVISÃO SEMANAL (${latestKey}, nota geral ${rev?.score ?? '?'}/10):\n` +
          [
            rev?.vitoria ? `  • Vitória: ${clipText(rev.vitoria, 110)}` : '',
            rev?.obstaculo ? `  • Obstáculo: ${clipText(rev.obstaculo, 110)}` : '',
            rev?.licao ? `  • Lição: ${clipText(rev.licao, 110)}` : '',
            rev?.prioridade ? `  • Prioridade: ${clipText(rev.prioridade, 110)}` : '',
          ]
            .filter(Boolean)
            .join('\n')
      );
    }
  }

  const monthlyReflections = readObj('lifehub_monthly_reflections');
  const monthRefKeys = Object.keys(monthlyReflections).sort();
  if (monthRefKeys.length > 0) {
    const latestM = monthRefKeys[monthRefKeys.length - 1];
    const mr = monthlyReflections[latestM];
    if (mr && typeof mr === 'object' && (mr.memoravel || mr.aprendizado || mr.melhorar)) {
      sections.push(
        `REFLEXÃO MENSAL (${latestM}):\n` +
          [
            mr.memoravel ? `  • Memorável: ${clipText(mr.memoravel, 100)}` : '',
            mr.aprendizado ? `  • Aprendizado: ${clipText(mr.aprendizado, 100)}` : '',
            mr.melhorar ? `  • Melhorar: ${clipText(mr.melhorar, 100)}` : '',
          ]
            .filter(Boolean)
            .join('\n')
      );
    }
  }

  // 11. Lembretes personalizados
  const reminders = readArr('lifehub_custom_reminders').filter((r) => r?.enabled !== false);
  if (reminders.length > 0) {
    const rLines = reminders.slice(0, 8).map(
      (r) => `  • ${clipText(r?.title, 65)} às ${r?.time || '--:--'} (${r?.date || r?.repeat || 'recorrente'})`
    );
    sections.push(`LEMBRETES ATIVOS:\n${rLines.join('\n')}`);
  }

  return sections.join('\n\n').slice(0, 15000);
}

