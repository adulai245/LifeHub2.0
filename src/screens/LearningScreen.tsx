import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  X,
  Check,
  Search,
  ChevronDown,
  ChevronUp,
  Play,
  Pause,
  Square,
  BookOpen,
  Layers,
  History,
  Bookmark,
  ExternalLink,
  Bell,
  RotateCcw,
  Sparkles,
  Loader2,
} from 'lucide-react';
import ModernTabs from '../components/ModernTabs';
import { useTodayStr, computeHabitStreaks, formatDatePT, addDaysToDateStr } from '../lib/dateCounters';

export type LearningStatus = 'quero_aprender' | 'em_estudo' | 'pausado' | 'dominado';
export type LearningLevel = 'iniciante' | 'intermediario' | 'avancado';
export type ResourceType = 'curso' | 'livro' | 'video' | 'artigo' | 'pratica';

export interface LearningModule {
  id: string;
  title: string;
  done: boolean;
}

export interface LearningResource {
  id: string;
  title: string;
  type: ResourceType;
  url?: string;
  done: boolean;
}

export interface LearningFlashcard {
  id: string;
  question: string;
  answer: string;
  reviews: number;
  mastered: boolean;
}

export interface LearningItem {
  id: string;
  title: string;
  category: string;
  level: LearningLevel;
  status: LearningStatus;
  priority: 'baixa' | 'media' | 'alta';
  targetHours: number;
  targetDate?: string;
  reminderTime?: string; // HH:mm -> triggers phone notification when em_estudo
  why?: string;
  notes?: string;
  modules: LearningModule[];
  resources: LearningResource[];
  flashcards: LearningFlashcard[];
  createdAt: string;
}

export interface LearningSession {
  id: string;
  itemId: string;
  itemTitle: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  note?: string;
}

const CATEGORIES = [
  'Tecnologia',
  'Idiomas',
  'Finanças',
  'Negócios',
  'Saúde',
  'Criatividade',
  'Ciência',
  'Filosofia',
  'Outro',
];

const STATUS_LABELS: Record<LearningStatus, string> = {
  quero_aprender: 'Quero aprender',
  em_estudo: 'Em estudo',
  pausado: 'Pausado',
  dominado: 'Dominado',
};

const LEVEL_LABELS: Record<LearningLevel, string> = {
  iniciante: 'Iniciante',
  intermediario: 'Intermediário',
  avancado: 'Avançado',
};

const RESOURCE_LABELS: Record<ResourceType, string> = {
  curso: 'Curso',
  livro: 'Livro',
  video: 'Vídeo',
  artigo: 'Artigo',
  pratica: 'Prática',
};

const DEFAULT_ITEMS: LearningItem[] = [
  {
    id: 'lrn_1',
    title: 'Inglês para Conversação',
    category: 'Idiomas',
    level: 'intermediario',
    status: 'em_estudo',
    priority: 'alta',
    targetHours: 40,
    reminderTime: '19:30',
    why: 'Ganhar fluência para reuniões e leitura técnica sem tradutor.',
    notes: 'Focar em shadowing 15 min por dia e expressões comuns do dia a dia.',
    modules: [
      { id: 'm1', title: 'Pronúncia e ritmos naturais (shadowing)', done: true },
      { id: 'm2', title: 'Vocabulário essencial de trabalho', done: false },
      { id: 'm3', title: 'Prática de escuta sem legenda', done: false },
    ],
    resources: [
      { id: 'r1', title: 'Caderno de expressões diárias', type: 'pratica', done: true },
      { id: 'r2', title: 'Podcast diário em inglês (15 min)', type: 'video', done: false },
    ],
    flashcards: [
      {
        id: 'fc1',
        question: 'Qual a diferença entre "say" e "tell"?',
        answer: '"Tell" normalmente exige um destinatário direto (tell me), enquanto "say" foca na fala (say something to me).',
        reviews: 1,
        mastered: false,
      },
    ],
    createdAt: '2026-10-01',
  },
  {
    id: 'lrn_2',
    title: 'Fundamentos de Investimentos',
    category: 'Finanças',
    level: 'iniciante',
    status: 'quero_aprender',
    priority: 'media',
    targetHours: 15,
    why: 'Entender juros compostos, renda fixa, diversificação e risco.',
    notes: '',
    modules: [
      { id: 'm4', title: 'Reserva de emergência e liquidez', done: false },
      { id: 'm5', title: 'Renda fixa vs. renda variável', done: false },
    ],
    resources: [],
    flashcards: [],
    createdAt: '2026-10-02',
  },
];

function formatHoursFromMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${p(h)}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

export default function LearningScreen() {
  const todayStr = useTodayStr();

  const [items, setItems] = useState<LearningItem[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_learning_items');
      return saved ? JSON.parse(saved) : DEFAULT_ITEMS;
    } catch {
      return DEFAULT_ITEMS;
    }
  });

  const [sessions, setSessions] = useState<LearningSession[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_learning_sessions');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [view, setView] = useState<'topics' | 'review' | 'history' | 'queue'>('topics');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LearningStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'modules' | 'resources' | 'notes' | 'cards'>('modules');

  // Inline add inputs inside expanded topic
  const [newModuleText, setNewModuleText] = useState('');
  const [newResTitle, setNewResTitle] = useState('');
  const [newResType, setNewResType] = useState<ResourceType>('curso');
  const [newResUrl, setNewResUrl] = useState('');
  const [newCardQ, setNewCardQ] = useState('');
  const [newCardA, setNewCardA] = useState('');
  const [manualMinutesInput, setManualMinutesInput] = useState('');
  const [manualNoteInput, setManualNoteInput] = useState('');

  // Create / Edit modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fTitle, setFTitle] = useState('');
  const [fCategory, setFCategory] = useState('Tecnologia');
  const [fLevel, setFLevel] = useState<LearningLevel>('iniciante');
  const [fStatus, setFStatus] = useState<LearningStatus>('em_estudo');
  const [fPriority, setFPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [fTargetHours, setFTargetHours] = useState('20');
  const [fTargetDate, setFTargetDate] = useState('');
  const [fReminderTime, setFReminderTime] = useState('');
  const [fWhy, setFWhy] = useState('');

  // Live Study Timer
  const [timerItemId, setTimerItemId] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerNote, setTimerNote] = useState('');

  // Flashcard Review state
  const [reviewIndex, setReviewIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [reviewTopicFilter, setReviewTopicFilter] = useState<string>('all');

  // AI Generation state
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiFeedback, setAiFeedback] = useState<{ itemId: string; type: 'error' | 'ok'; text: string } | null>(null);

  const handleGenerateWithAi = async (item: LearningItem, mode: 'modules' | 'flashcards') => {
    const key = `${mode}:${item.id}`;
    setAiLoadingKey(key);
    setAiFeedback(null);
    try {
      const response = await fetch('/api/ai/learning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          title: item.title,
          category: item.category,
          level: item.level,
          notes: item.notes || item.why || '',
          existing:
            mode === 'modules'
              ? item.modules.map((m) => m.title)
              : item.flashcards.map((f) => f.question),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAiFeedback({
          itemId: item.id,
          type: 'error',
          text: data?.error || 'Não foi possível gerar agora. Tente novamente.',
        });
        return;
      }

      if (mode === 'modules' && Array.isArray(data.modules)) {
        const added: LearningModule[] = data.modules.map((title: string, idx: number) => ({
          id: `mod_ai_${Date.now()}_${idx}`,
          title: String(title),
          done: false,
        }));
        persistItems(
          items.map((i) => (i.id === item.id ? { ...i, modules: [...i.modules, ...added] } : i))
        );
        setAiFeedback({
          itemId: item.id,
          type: 'ok',
          text: `${added.length} módulos adicionados ao roteiro.`,
        });
      } else if (mode === 'flashcards' && Array.isArray(data.flashcards)) {
        const added: LearningFlashcard[] = data.flashcards.map(
          (fc: { question: string; answer: string }, idx: number) => ({
            id: `fc_ai_${Date.now()}_${idx}`,
            question: String(fc.question),
            answer: String(fc.answer),
            reviews: 0,
            mastered: false,
          })
        );
        persistItems(
          items.map((i) => (i.id === item.id ? { ...i, flashcards: [...i.flashcards, ...added] } : i))
        );
        setAiFeedback({
          itemId: item.id,
          type: 'ok',
          text: `${added.length} flashcards prontos para revisão.`,
        });
      }
    } catch {
      setAiFeedback({
        itemId: item.id,
        type: 'error',
        text: 'Erro de conexão ao gerar conteúdo de estudo.',
      });
    } finally {
      setAiLoadingKey(null);
    }
  };

  useEffect(() => {
    const sync = () => {
      try {
        const sItems = localStorage.getItem('lifehub_learning_items');
        const sSessions = localStorage.getItem('lifehub_learning_sessions');
        if (sItems) setItems(JSON.parse(sItems));
        if (sSessions) setSessions(JSON.parse(sSessions));
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const persistItems = (next: LearningItem[]) => {
    setItems(next);
    localStorage.setItem('lifehub_learning_items', JSON.stringify(next));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const persistSessions = (next: LearningSession[]) => {
    setSessions(next);
    localStorage.setItem('lifehub_learning_sessions', JSON.stringify(next));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const openCreateModal = (defaultStatus: LearningStatus = 'em_estudo') => {
    setEditingId(null);
    setFTitle('');
    setFCategory('Tecnologia');
    setFLevel('iniciante');
    setFStatus(defaultStatus);
    setFPriority('media');
    setFTargetHours('20');
    setFTargetDate('');
    setFReminderTime('');
    setFWhy('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: LearningItem) => {
    setEditingId(item.id);
    setFTitle(item.title);
    setFCategory(item.category);
    setFLevel(item.level);
    setFStatus(item.status);
    setFPriority(item.priority);
    setFTargetHours(String(item.targetHours || 10));
    setFTargetDate(item.targetDate || '');
    setFReminderTime(item.reminderTime || '');
    setFWhy(item.why || '');
    setIsModalOpen(true);
  };

  const handleSaveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    const safeHours = Math.max(1, Number(fTargetHours) || 10);

    if (editingId) {
      persistItems(
        items.map((item) =>
          item.id === editingId
            ? {
                ...item,
                title: fTitle.trim(),
                category: fCategory,
                level: fLevel,
                status: fStatus,
                priority: fPriority,
                targetHours: safeHours,
                targetDate: fTargetDate || undefined,
                reminderTime: fReminderTime || undefined,
                why: fWhy.trim() || undefined,
              }
            : item
        )
      );
    } else {
      const newItem: LearningItem = {
        id: 'lrn_' + Date.now(),
        title: fTitle.trim(),
        category: fCategory,
        level: fLevel,
        status: fStatus,
        priority: fPriority,
        targetHours: safeHours,
        targetDate: fTargetDate || undefined,
        reminderTime: fReminderTime || undefined,
        why: fWhy.trim() || undefined,
        notes: '',
        modules: [],
        resources: [],
        flashcards: [],
        createdAt: todayStr,
      };
      persistItems([newItem, ...items]);
      setExpandedId(newItem.id);
    }
    setIsModalOpen(false);
  };

  const handleDeleteTopic = (id: string) => {
    persistItems(items.filter((i) => i.id !== id));
    if (expandedId === id) setExpandedId(null);
    if (timerItemId === id) {
      setTimerItemId(null);
      setTimerRunning(false);
      setTimerSeconds(0);
    }
  };

  const handleSetStatus = (id: string, status: LearningStatus) => {
    persistItems(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  // Module CRUD
  const handleAddModule = (itemId: string) => {
    const text = newModuleText.trim();
    if (!text) return;
    persistItems(
      items.map((i) =>
        i.id === itemId ? { ...i, modules: [...i.modules, { id: 'mod_' + Date.now(), title: text, done: false }] } : i
      )
    );
    setNewModuleText('');
  };

  const handleToggleModule = (itemId: string, modId: string) => {
    persistItems(
      items.map((i) =>
        i.id === itemId
          ? { ...i, modules: i.modules.map((m) => (m.id === modId ? { ...m, done: !m.done } : m)) }
          : i
      )
    );
  };

  const handleDeleteModule = (itemId: string, modId: string) => {
    persistItems(
      items.map((i) => (i.id === itemId ? { ...i, modules: i.modules.filter((m) => m.id !== modId) } : i))
    );
  };

  // Resource CRUD
  const handleAddResource = (itemId: string) => {
    if (!newResTitle.trim()) return;
    const cleanUrl = newResUrl.trim();
    const safeUrl =
      cleanUrl && (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://'))
        ? cleanUrl
        : cleanUrl
          ? `https://${cleanUrl}`
          : undefined;
    persistItems(
      items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              resources: [
                ...i.resources,
                { id: 'res_' + Date.now(), title: newResTitle.trim(), type: newResType, url: safeUrl, done: false },
              ],
            }
          : i
      )
    );
    setNewResTitle('');
    setNewResUrl('');
  };

  const handleToggleResource = (itemId: string, resId: string) => {
    persistItems(
      items.map((i) =>
        i.id === itemId
          ? { ...i, resources: i.resources.map((r) => (r.id === resId ? { ...r, done: !r.done } : r)) }
          : i
      )
    );
  };

  const handleDeleteResource = (itemId: string, resId: string) => {
    persistItems(
      items.map((i) => (i.id === itemId ? { ...i, resources: i.resources.filter((r) => r.id !== resId) } : i))
    );
  };

  // Notes
  const handleUpdateNotes = (itemId: string, notes: string) => {
    persistItems(items.map((i) => (i.id === itemId ? { ...i, notes } : i)));
  };

  // Flashcards
  const handleAddFlashcard = (itemId: string) => {
    if (!newCardQ.trim() || !newCardA.trim()) return;
    persistItems(
      items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              flashcards: [
                ...i.flashcards,
                {
                  id: 'fc_' + Date.now(),
                  question: newCardQ.trim(),
                  answer: newCardA.trim(),
                  reviews: 0,
                  mastered: false,
                },
              ],
            }
          : i
      )
    );
    setNewCardQ('');
    setNewCardA('');
  };

  const handleDeleteFlashcard = (itemId: string, fcId: string) => {
    persistItems(
      items.map((i) => (i.id === itemId ? { ...i, flashcards: i.flashcards.filter((f) => f.id !== fcId) } : i))
    );
  };

  const handleReviewCard = (itemId: string, fcId: string, remembered: boolean) => {
    persistItems(
      items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              flashcards: i.flashcards.map((f) =>
                f.id === fcId ? { ...f, reviews: (f.reviews || 0) + 1, mastered: remembered } : f
              ),
            }
          : i
      )
    );
    setShowAnswer(false);
    setReviewIndex((idx) => idx + 1);
  };

  // Study Timer / Manual log
  const startTimerFor = (itemId: string) => {
    setTimerItemId(itemId);
    setTimerSeconds(0);
    setTimerRunning(true);
    setTimerNote('');
  };

  const handleFinishTimer = () => {
    const item = items.find((i) => i.id === timerItemId);
    if (!item) return;
    const mins = Math.max(1, Math.round(timerSeconds / 60));
    const entry: LearningSession = {
      id: 'ls_' + Date.now(),
      itemId: item.id,
      itemTitle: item.title,
      date: todayStr,
      minutes: mins,
      note: timerNote.trim() || undefined,
    };
    persistSessions([entry, ...sessions]);
    setTimerRunning(false);
    setTimerSeconds(0);
    setTimerItemId(null);
    setTimerNote('');
  };

  const handleLogManualSession = (item: LearningItem) => {
    const mins = Math.max(1, Math.round(Number(manualMinutesInput)));
    if (!Number.isFinite(mins) || mins <= 0) return;
    const entry: LearningSession = {
      id: 'ls_' + Date.now(),
      itemId: item.id,
      itemTitle: item.title,
      date: todayStr,
      minutes: mins,
      note: manualNoteInput.trim() || undefined,
    };
    persistSessions([entry, ...sessions]);
    setManualMinutesInput('');
    setManualNoteInput('');
  };

  // Automatic computed metrics
  const minutesByItem = useMemo(() => {
    const map: Record<string, number> = {};
    sessions.forEach((s) => {
      map[s.itemId] = (map[s.itemId] || 0) + (Number(s.minutes) || 0);
    });
    return map;
  }, [sessions]);

  const stats = useMemo(() => {
    const activeCount = items.filter((i) => i.status === 'em_estudo').length;
    const totalMinutes = sessions.reduce((s, r) => s + (Number(r.minutes) || 0), 0);
    const totalModules = items.reduce((s, i) => s + i.modules.length, 0);
    const doneModules = items.reduce((s, i) => s + i.modules.filter((m) => m.done).length, 0);
    const uniqueStudyDates: string[] = Array.from(new Set<string>(sessions.map((s) => String(s.date))));
    const streak = computeHabitStreaks(uniqueStudyDates, 0, todayStr).currentStreak;
    return { activeCount, totalMinutes, totalModules, doneModules, streak };
  }, [items, sessions, todayStr]);

  const last7DaysStudy = useMemo(() => {
    const out: { date: string; label: string; minutes: number }[] = [];
    const dayLetters = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    for (let i = 6; i >= 0; i--) {
      const dateStr = addDaysToDateStr(todayStr, -i);
      const d = new Date(dateStr + 'T00:00:00');
      const minutes = sessions
        .filter((s) => s.date === dateStr)
        .reduce((acc, s) => acc + (Number(s.minutes) || 0), 0);
      out.push({ date: dateStr, label: dayLetters[d.getDay()], minutes });
    }
    return out;
  }, [sessions, todayStr]);

  const maxDayMin = Math.max(30, ...last7DaysStudy.map((d) => d.minutes));

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.why || '').toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, statusFilter, categoryFilter, searchQuery]);

  const queueItems = useMemo(() => {
    const weight = { alta: 3, media: 2, baixa: 1 };
    return items
      .filter((i) => i.status === 'quero_aprender')
      .sort((a, b) => weight[b.priority] - weight[a.priority]);
  }, [items]);

  const reviewDeck = useMemo(() => {
    const list: { itemId: string; itemTitle: string; card: LearningFlashcard }[] = [];
    items.forEach((i) => {
      if (reviewTopicFilter !== 'all' && i.id !== reviewTopicFilter) return;
      i.flashcards.forEach((card) => {
        list.push({ itemId: i.id, itemTitle: i.title, card });
      });
    });
    return list;
  }, [items, reviewTopicFilter]);

  const currentReview = reviewDeck.length > 0 ? reviewDeck[reviewIndex % reviewDeck.length] : null;
  const activeTimerItem = timerItemId ? items.find((i) => i.id === timerItemId) : null;

  return (
    <div className="flex flex-col gap-6 text-left">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Aprendizado
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
            Estruture novos temas com módulos, recursos, anotações, flashcards, cronômetro e lembretes
          </p>
        </div>

        <button
          onClick={() => openCreateModal(view === 'queue' ? 'quero_aprender' : 'em_estudo')}
          className="btn-primary py-2.5 px-5 rounded-xl text-sm inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <Plus size={16} />
          <span>Novo tema</span>
        </button>
      </header>

      {/* Active Study Timer Banner */}
      {activeTimerItem && (
        <section
          className="silver-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <div className="flex flex-col gap-1 min-w-0">
            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
              Sessão de estudo em andamento
            </span>
            <p className="text-sm font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
              {activeTimerItem.title}
            </p>
            <input
              type="text"
              value={timerNote}
              onChange={(e) => setTimerNote(e.target.value)}
              placeholder="Anotação rápida do que você aprendeu..."
              className="input-field text-xs py-1.5 mt-1 sm:max-w-sm"
            />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-data text-2xl sm:text-3xl font-bold" style={{ color: 'var(--ink-primary)' }}>
              {formatClock(timerSeconds)}
            </span>
            <button
              onClick={() => setTimerRunning((r) => !r)}
              className="btn-secondary w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
              aria-label={timerRunning ? 'Pausar' : 'Continuar'}
            >
              {timerRunning ? <Pause size={15} /> : <Play size={15} />}
            </button>
            <button
              onClick={handleFinishTimer}
              className="btn-primary px-3.5 h-9 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square size={12} />
              <span>Salvar</span>
            </button>
          </div>
        </section>
      )}

      {/* Automatic KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Em estudo agora
          </span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {stats.activeCount}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {items.filter((i) => i.status === 'dominado').length} dominados
          </span>
        </div>

        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Tempo acumulado
          </span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {formatHoursFromMinutes(stats.totalMinutes)}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {sessions.length} {sessions.length === 1 ? 'sessão' : 'sessões'} registradas
          </span>
        </div>

        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Módulos concluídos
          </span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {stats.doneModules}
            <span className="text-sm font-normal" style={{ color: 'var(--ink-muted)' }}>
              /{stats.totalModules}
            </span>
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {stats.totalModules > 0 ? `${Math.round((stats.doneModules / stats.totalModules) * 100)}% do plano` : 'Adicione tópicos'}
          </span>
        </div>

        <div className="silver-surface p-4 sm:p-5 flex flex-col gap-1">
          <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
            Sequência de estudo
          </span>
          <span className="font-data text-2xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            {stats.streak}d
          </span>
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {reviewDeck.length} flashcards prontos
          </span>
        </div>
      </section>

      {/* Modern Tabs */}
      <ModernTabs
        tabs={[
          { id: 'topics', label: 'Temas', icon: BookOpen, count: items.length },
          { id: 'queue', label: 'Fila', icon: Bookmark, count: queueItems.length },
          { id: 'review', label: 'Revisão', icon: Layers, count: reviewDeck.length },
          { id: 'history', label: 'Histórico', icon: History, count: sessions.length },
        ]}
        activeTab={view}
        onChange={setView}
        ariaLabel="Seções de Aprendizado"
      />

      {view === 'topics' && (
        <div className="flex flex-col gap-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar tema, categoria ou anotação..."
                className="input-field pl-9 text-xs py-2.5"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="input-field text-xs py-2.5 sm:w-44"
            >
              <option value="all">Status: Todos</option>
              <option value="em_estudo">Em estudo</option>
              <option value="quero_aprender">Quero aprender</option>
              <option value="pausado">Pausado</option>
              <option value="dominado">Dominado</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-field text-xs py-2.5 sm:w-44"
            >
              <option value="all">Categoria: Todas</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <div className="silver-surface p-10 text-center flex flex-col items-center gap-3 text-sm" style={{ color: 'var(--ink-muted)' }}>
              <p>Nenhum tema encontrado.</p>
              <button onClick={() => openCreateModal('em_estudo')} className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer">
                Adicionar primeiro tema
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {filteredItems.map((item) => {
                const isExpanded = expandedId === item.id;
                const doneMods = item.modules.filter((m) => m.done).length;
                const modPct = item.modules.length > 0 ? Math.round((doneMods / item.modules.length) * 100) : 0;
                const loggedMin = minutesByItem[item.id] || 0;
                const targetMin = Math.max(60, (item.targetHours || 1) * 60);
                const timePct = Math.min(100, Math.round((loggedMin / targetMin) * 100));

                return (
                  <article key={item.id} className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
                          {item.category} · {LEVEL_LABELS[item.level]} · {STATUS_LABELS[item.status]}
                          {item.reminderTime && (
                            <>
                              {' · '}
                              <span className="inline-flex items-center gap-1 font-data" style={{ color: 'var(--ink-secondary)' }}>
                                <Bell size={10} /> {item.reminderTime}
                              </span>
                            </>
                          )}
                        </p>
                        <h3 className="text-base sm:text-lg font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
                          {item.title}
                        </h3>
                        {item.why && (
                          <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                            {item.why}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => startTimerFor(item.id)}
                          className="btn-primary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          title="Iniciar cronômetro de estudo"
                        >
                          <Play size={12} />
                          <span className="hidden sm:inline">Estudar</span>
                        </button>
                        <button
                          onClick={() => openEditModal(item)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--ink-secondary)' }}
                          aria-label="Editar tema"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteTopic(item.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--ink-muted)' }}
                          aria-label="Excluir tema"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Automatic Progress Bars (Modules + Hours) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div className="flex flex-col gap-1.5">
                        <div className="flex justify-between text-xs">
                          <span style={{ color: 'var(--ink-muted)' }}>
                            Módulos ({doneMods}/{item.modules.length})
                          </span>
                          <span className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>
                            {modPct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                          <div className="h-full rounded-full silver-bar transition-all duration-300" style={{ width: `${modPct}%` }} />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex justify-between text-xs">
                          <span style={{ color: 'var(--ink-muted)' }}>
                            Tempo ({formatHoursFromMinutes(loggedMin)} / {item.targetHours}h)
                          </span>
                          <span className="font-data font-semibold" style={{ color: 'var(--ink-primary)' }}>
                            {timePct}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                          <div className="h-full rounded-full silver-bar transition-all duration-300" style={{ width: `${timePct}%` }} />
                        </div>
                      </div>
                    </div>

                    {/* Expand Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        {item.resources.length} recursos · {item.flashcards.length} flashcards
                        {item.targetDate ? ` · Prazo ${formatDatePT(item.targetDate)}` : ''}
                      </span>

                      <button
                        onClick={() => {
                          setExpandedId(isExpanded ? null : item.id);
                          setDetailTab('modules');
                        }}
                        className="text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:underline"
                        style={{ color: 'var(--ink-primary)' }}
                      >
                        <span>{isExpanded ? 'Recolher detalhes' : 'Abrir caderno e módulos'}</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>

                    {/* Expanded Detailed Workspace */}
                    {isExpanded && (
                      <div className="pt-3 flex flex-col gap-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <ModernTabs
                          tabs={[
                            { id: 'modules', label: 'Módulos', count: item.modules.length },
                            { id: 'resources', label: 'Recursos', count: item.resources.length },
                            { id: 'notes', label: 'Anotações' },
                            { id: 'cards', label: 'Flashcards', count: item.flashcards.length },
                          ]}
                          activeTab={detailTab}
                          onChange={setDetailTab}
                          size="sm"
                          fullWidthMobile={false}
                          variant="underline"
                          ariaLabel="Detalhes do tema"
                        />

                        {detailTab === 'modules' && (
                          <div className="flex flex-col gap-2.5">
                            {item.modules.map((mod) => (
                              <div
                                key={mod.id}
                                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl"
                                style={{ backgroundColor: 'var(--bg-track)' }}
                              >
                                <button
                                  onClick={() => handleToggleModule(item.id, mod.id)}
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <span
                                    className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                                    style={
                                      mod.done
                                        ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                                        : { borderColor: 'var(--border-strong)' }
                                    }
                                  >
                                    {mod.done && <Check size={10} strokeWidth={3} />}
                                  </span>
                                  <span
                                    className={`text-xs truncate ${mod.done ? 'line-through opacity-55' : 'font-medium'}`}
                                    style={{ color: 'var(--ink-primary)' }}
                                  >
                                    {mod.title}
                                  </span>
                                </button>
                                <button
                                  onClick={() => handleDeleteModule(item.id, mod.id)}
                                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                  style={{ color: 'var(--ink-muted)' }}
                                  aria-label="Remover módulo"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}

                            <div className="flex flex-wrap gap-2 pt-1">
                              <input
                                type="text"
                                value={newModuleText}
                                onChange={(e) => setNewModuleText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddModule(item.id);
                                  }
                                }}
                                placeholder="Novo módulo, capítulo ou habilidade..."
                                className="input-field text-xs py-2 flex-1 min-w-[160px]"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddModule(item.id)}
                                className="btn-secondary px-3.5 rounded-xl text-xs shrink-0 cursor-pointer"
                              >
                                Adicionar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleGenerateWithAi(item, 'modules')}
                                disabled={aiLoadingKey === `modules:${item.id}`}
                                className="btn-primary px-3.5 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                              >
                                {aiLoadingKey === `modules:${item.id}` ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <Sparkles size={13} />
                                )}
                                <span>{aiLoadingKey === `modules:${item.id}` ? 'Gerando...' : 'Gerar roteiro IA'}</span>
                              </button>
                            </div>

                            {aiFeedback && aiFeedback.itemId === item.id && (
                              <p
                                className="text-[11px] font-medium"
                                style={{
                                  color: aiFeedback.type === 'error' ? 'var(--status-danger)' : 'var(--status-positive)',
                                }}
                              >
                                {aiFeedback.text}
                              </p>
                            )}

                            {/* Quick manual study time logger */}
                            <div
                              className="mt-2 pt-3 border-t flex flex-wrap items-center gap-2"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <input
                                type="number"
                                min="1"
                                value={manualMinutesInput}
                                onChange={(e) => setManualMinutesInput(e.target.value)}
                                placeholder="Minutos"
                                className="input-field text-xs font-data py-1.5 w-24"
                              />
                              <input
                                type="text"
                                value={manualNoteInput}
                                onChange={(e) => setManualNoteInput(e.target.value)}
                                placeholder="Registrar tempo manual (opcional: resumo)"
                                className="input-field text-xs py-1.5 flex-1 min-w-[160px]"
                              />
                              <button
                                type="button"
                                onClick={() => handleLogManualSession(item)}
                                className="btn-primary px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                              >
                                Registrar
                              </button>
                            </div>
                          </div>
                        )}

                        {detailTab === 'resources' && (
                          <div className="flex flex-col gap-2.5">
                            {item.resources.map((res) => (
                              <div
                                key={res.id}
                                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl"
                                style={{ backgroundColor: 'var(--bg-track)' }}
                              >
                                <button
                                  onClick={() => handleToggleResource(item.id, res.id)}
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <span
                                    className="w-4 h-4 rounded flex items-center justify-center shrink-0 border"
                                    style={
                                      res.done
                                        ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                                        : { borderColor: 'var(--border-strong)' }
                                    }
                                  >
                                    {res.done && <Check size={10} strokeWidth={3} />}
                                  </span>
                                  <div className="min-w-0">
                                    <p
                                      className={`text-xs truncate ${res.done ? 'line-through opacity-55' : 'font-medium'}`}
                                      style={{ color: 'var(--ink-primary)' }}
                                    >
                                      {res.title}
                                    </p>
                                    <p className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                                      {RESOURCE_LABELS[res.type]}
                                    </p>
                                  </div>
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  {res.url && (
                                    <a
                                      href={res.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/10"
                                      style={{ color: 'var(--ink-secondary)' }}
                                      title="Abrir link"
                                    >
                                      <ExternalLink size={12} />
                                    </a>
                                  )}
                                  <button
                                    onClick={() => handleDeleteResource(item.id, res.id)}
                                    className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    style={{ color: 'var(--ink-muted)' }}
                                    aria-label="Remover recurso"
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                              </div>
                            ))}

                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                              <input
                                type="text"
                                value={newResTitle}
                                onChange={(e) => setNewResTitle(e.target.value)}
                                placeholder="Título do livro, curso ou vídeo"
                                className="input-field text-xs py-2 sm:col-span-5"
                              />
                              <select
                                value={newResType}
                                onChange={(e) => setNewResType(e.target.value as ResourceType)}
                                className="input-field text-xs py-2 sm:col-span-2"
                              >
                                <option value="curso">Curso</option>
                                <option value="livro">Livro</option>
                                <option value="video">Vídeo</option>
                                <option value="artigo">Artigo</option>
                                <option value="pratica">Prática</option>
                              </select>
                              <input
                                type="text"
                                value={newResUrl}
                                onChange={(e) => setNewResUrl(e.target.value)}
                                placeholder="Link (opcional)"
                                className="input-field text-xs py-2 sm:col-span-3"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddResource(item.id)}
                                className="btn-secondary py-2 px-3 rounded-xl text-xs sm:col-span-2 cursor-pointer"
                              >
                                Salvar
                              </button>
                            </div>
                          </div>
                        )}

                        {detailTab === 'notes' && (
                          <div className="flex flex-col gap-2">
                            <textarea
                              value={item.notes || ''}
                              onChange={(e) => handleUpdateNotes(item.id, e.target.value)}
                              placeholder="Escreva resumos, conceitos principais, dúvidas e exemplos práticos..."
                              className="input-field text-xs h-36 resize-y leading-relaxed"
                            />
                            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              Anotações salvas automaticamente.
                            </span>
                          </div>
                        )}

                        {detailTab === 'cards' && (
                          <div className="flex flex-col gap-3">
                            {item.flashcards.map((fc) => (
                              <div
                                key={fc.id}
                                className="p-3 rounded-xl flex items-start justify-between gap-3"
                                style={{ backgroundColor: 'var(--bg-track)' }}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                                    {fc.question}
                                  </p>
                                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                                    {fc.answer}
                                  </p>
                                  <p className="text-[10px] mt-1 font-data" style={{ color: 'var(--ink-muted)' }}>
                                    {fc.reviews || 0} revisões · {fc.mastered ? 'Dominado' : 'Em revisão'}
                                  </p>
                                </div>
                                <button
                                  onClick={() => handleDeleteFlashcard(item.id, fc.id)}
                                  className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                                  style={{ color: 'var(--ink-muted)' }}
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ))}

                            <div className="flex flex-col gap-2 pt-1">
                              <input
                                type="text"
                                value={newCardQ}
                                onChange={(e) => setNewCardQ(e.target.value)}
                                placeholder="Pergunta / conceito..."
                                className="input-field text-xs py-2"
                              />
                              <textarea
                                value={newCardA}
                                onChange={(e) => setNewCardA(e.target.value)}
                                placeholder="Resposta resumida para memorização ativa..."
                                className="input-field text-xs h-16 resize-none"
                              />
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleAddFlashcard(item.id)}
                                  className="btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer"
                                >
                                  Adicionar flashcard
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleGenerateWithAi(item, 'flashcards')}
                                  disabled={aiLoadingKey === `flashcards:${item.id}`}
                                  className="btn-primary py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                >
                                  {aiLoadingKey === `flashcards:${item.id}` ? (
                                    <Loader2 size={13} className="animate-spin" />
                                  ) : (
                                    <Sparkles size={13} />
                                  )}
                                  <span>{aiLoadingKey === `flashcards:${item.id}` ? 'Gerando...' : 'Gerar flashcards IA'}</span>
                                </button>
                              </div>
                              {aiFeedback && aiFeedback.itemId === item.id && (
                                <p
                                  className="text-[11px] font-medium"
                                  style={{
                                    color: aiFeedback.type === 'error' ? 'var(--status-danger)' : 'var(--status-positive)',
                                  }}
                                >
                                  {aiFeedback.text}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {view === 'queue' && (
        <section className="silver-surface p-5 sm:p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Fila de curiosidades e próximos estudos
              </h3>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Tudo o que você quer aprender no futuro, ordenado por prioridade
              </p>
            </div>
            <button onClick={() => openCreateModal('quero_aprender')} className="btn-secondary px-3 py-1.5 rounded-lg text-xs cursor-pointer">
              + Adicionar
            </button>
          </div>

          {queueItems.length === 0 ? (
            <p className="text-xs py-6 text-center" style={{ color: 'var(--ink-muted)' }}>
              Sua fila de próximos aprendizados está vazia.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {queueItems.map((qItem) => (
                <div
                  key={qItem.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                      {qItem.title}
                    </h4>
                    <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {qItem.category} · {LEVEL_LABELS[qItem.level]} · Prioridade {qItem.priority} · Meta {qItem.targetHours}h
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      handleSetStatus(qItem.id, 'em_estudo');
                      setView('topics');
                    }}
                    className="btn-primary px-3.5 py-1.5 rounded-lg text-xs cursor-pointer"
                  >
                    Começar agora
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {view === 'review' && (
        <section className="flex flex-col gap-4 max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={reviewTopicFilter}
              onChange={(e) => {
                setReviewTopicFilter(e.target.value);
                setReviewIndex(0);
                setShowAnswer(false);
              }}
              className="input-field text-xs py-2 w-auto"
            >
              <option value="all">Todos os temas ({reviewDeck.length})</option>
              {items
                .filter((i) => i.flashcards.length > 0)
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title} ({i.flashcards.length})
                  </option>
                ))}
            </select>
            {reviewDeck.length > 0 && (
              <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                Carta {(reviewIndex % reviewDeck.length) + 1} de {reviewDeck.length}
              </span>
            )}
          </div>

          {!currentReview ? (
            <div className="silver-surface p-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              Crie flashcards dentro de qualquer tema para praticar memorização ativa aqui.
            </div>
          ) : (
            <div className="silver-surface p-6 sm:p-8 flex flex-col gap-6 min-h-[240px] justify-between">
              <div>
                <p className="text-[11px] font-medium mb-2" style={{ color: 'var(--ink-muted)' }}>
                  {currentReview.itemTitle} · {currentReview.card.reviews || 0} revisões
                </p>
                <h3 className="font-display text-xl font-semibold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                  {currentReview.card.question}
                </h3>

                {showAnswer && (
                  <div
                    className="mt-5 pt-5 border-t text-sm leading-relaxed"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--ink-secondary)' }}
                  >
                    {currentReview.card.answer}
                  </div>
                )}
              </div>

              {!showAnswer ? (
                <button
                  onClick={() => setShowAnswer(true)}
                  className="btn-primary py-3 px-5 rounded-xl text-sm cursor-pointer"
                >
                  Mostrar resposta
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => handleReviewCard(currentReview.itemId, currentReview.card.id, false)}
                    className="btn-secondary py-2.5 px-4 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>Rever depois</span>
                  </button>
                  <button
                    onClick={() => handleReviewCard(currentReview.itemId, currentReview.card.id, true)}
                    className="btn-primary py-2.5 px-4 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check size={13} />
                    <span>Lembrei</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {view === 'history' && (
        <div className="flex flex-col gap-5">
          {/* 7-day study bar strip */}
          <section className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Últimos 7 dias de estudo
              </h3>
              <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                {formatHoursFromMinutes(last7DaysStudy.reduce((s, d) => s + d.minutes, 0))} na semana
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
              {last7DaysStudy.map((d) => {
                const hPct = Math.max(6, Math.round((d.minutes / maxDayMin) * 100));
                return (
                  <div key={d.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="font-data text-[10px]" style={{ color: 'var(--ink-muted)' }}>
                      {d.minutes > 0 ? `${d.minutes}m` : ''}
                    </span>
                    <div className="w-full max-w-[32px] rounded-t-md silver-track flex-1 flex items-end overflow-hidden">
                      <div
                        className="w-full rounded-t-md transition-all duration-300"
                        style={{
                          height: `${d.minutes > 0 ? hPct : 4}%`,
                          background: d.minutes > 0 ? 'var(--silver-metal-bar)' : 'transparent',
                        }}
                      />
                    </div>
                    <span className="font-data text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="silver-surface overflow-hidden">
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Sessões registradas
              </h3>
              <span className="font-data text-xs" style={{ color: 'var(--ink-muted)' }}>
                {sessions.length}
              </span>
            </div>
            {sessions.length === 0 ? (
              <p className="p-8 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
                Inicie o cronômetro ou registre minutos manualmente em um tema para ver seu histórico aqui.
              </p>
            ) : (
              <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                        {s.itemTitle}
                      </p>
                      <p className="text-xs truncate" style={{ color: 'var(--ink-muted)' }}>
                        <span className="font-data">{formatDatePT(s.date)}</span>
                        {s.note ? ` · ${s.note}` : ''}
                      </p>
                    </div>
                    <span className="font-data text-sm font-semibold shrink-0" style={{ color: 'var(--ink-primary)' }}>
                      {formatHoursFromMinutes(s.minutes)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Modal Criar / Editar Tema */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-md w-full p-6 flex flex-col gap-4 text-left max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                {editingId ? 'Editar tema de aprendizado' : 'Novo tema para aprender'}
              </h4>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveTopic} className="flex flex-col gap-3.5">
              <input
                type="text"
                placeholder="O que você quer aprender? (ex: Python, Violão, Design)"
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                className="input-field text-sm"
                autoFocus
                required
              />

              <div className="grid grid-cols-2 gap-2.5">
                <select value={fCategory} onChange={(e) => setFCategory(e.target.value)} className="input-field text-sm">
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select value={fLevel} onChange={(e) => setFLevel(e.target.value as LearningLevel)} className="input-field text-sm">
                  <option value="iniciante">Iniciante</option>
                  <option value="intermediario">Intermediário</option>
                  <option value="avancado">Avançado</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <select value={fStatus} onChange={(e) => setFStatus(e.target.value as LearningStatus)} className="input-field text-sm">
                  <option value="em_estudo">Em estudo</option>
                  <option value="quero_aprender">Quero aprender</option>
                  <option value="pausado">Pausado</option>
                  <option value="dominado">Dominado</option>
                </select>
                <select value={fPriority} onChange={(e) => setFPriority(e.target.value as any)} className="input-field text-sm">
                  <option value="alta">Prioridade alta</option>
                  <option value="media">Prioridade média</option>
                  <option value="baixa">Prioridade baixa</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Meta (horas)</label>
                  <input
                    type="number"
                    min="1"
                    value={fTargetHours}
                    onChange={(e) => setFTargetHours(e.target.value)}
                    className="input-field text-xs font-data py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Prazo</label>
                  <input
                    type="date"
                    value={fTargetDate}
                    onChange={(e) => setFTargetDate(e.target.value)}
                    className="input-field text-xs font-data py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Lembrete</label>
                  <input
                    type="time"
                    value={fReminderTime}
                    onChange={(e) => setFReminderTime(e.target.value)}
                    className="input-field text-xs font-data py-2"
                    title="Horário para tocar notificação diária"
                  />
                </div>
              </div>

              <textarea
                placeholder="Por que você quer aprender isso e onde quer chegar?"
                value={fWhy}
                onChange={(e) => setFWhy(e.target.value)}
                className="input-field text-xs h-20 resize-none"
              />

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 btn-secondary py-2.5 px-4 rounded-xl text-sm cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="flex-1 btn-primary py-2.5 px-4 rounded-xl text-sm cursor-pointer">
                  {editingId ? 'Salvar alterações' : 'Criar tema'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
