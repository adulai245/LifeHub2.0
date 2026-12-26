import React, { useState, useEffect } from 'react';
import {
  Plus,
  X,
  Check,
  CheckCircle2,
  ListTodo,
  Wallet,
  GraduationCap,
  BookOpen,
} from 'lucide-react';
import { PERSONAL_DEVELOPMENT_CATEGORIES } from '../lib/categories';
import { useTodayStr } from '../lib/dateCounters';

type QuickMode = 'habit' | 'task' | 'finance' | 'learning' | 'journal';

interface QuickAddFabProps {
  onNavigate: (tab: string) => void;
}

const MODE_CONFIG: { id: QuickMode; label: string; icon: React.ComponentType<any>; targetTab: string }[] = [
  { id: 'task', label: 'Tarefa', icon: ListTodo, targetTab: 'tasks' },
  { id: 'habit', label: 'Hábito', icon: CheckCircle2, targetTab: 'habits' },
  { id: 'finance', label: 'Finanças', icon: Wallet, targetTab: 'finances' },
  { id: 'learning', label: 'Estudo', icon: GraduationCap, targetTab: 'learning' },
  { id: 'journal', label: 'Nota', icon: BookOpen, targetTab: 'habits' },
];

const FINANCE_CATS = ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Compras', 'Salário', 'Freelance', 'Geral'];
const LEARNING_CATS = ['Tecnologia', 'Idiomas', 'Finanças', 'Negócios', 'Saúde', 'Criatividade', 'Ciência', 'Outro'];

function readArray(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function QuickAddFab({ onNavigate }: QuickAddFabProps) {
  const todayStr = useTodayStr();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<QuickMode>('task');
  const [toast, setToast] = useState<{ message: string; targetTab: string } | null>(null);

  // Common / mode fields
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('08:00');
  const [date, setDate] = useState(todayStr);
  const [category, setCategory] = useState('produtividade_foco');
  const [priority, setPriority] = useState<'baixa' | 'media' | 'alta'>('media');
  const [txType, setTxType] = useState<'despesa' | 'receita'>('despesa');
  const [amount, setAmount] = useState('');
  const [finCat, setFinCat] = useState('Alimentação');
  const [learnCat, setLearnCat] = useState('Tecnologia');
  const [learnReminder, setLearnReminder] = useState('');
  const [journalContent, setJournalContent] = useState('');

  useEffect(() => {
    setDate(todayStr);
  }, [todayStr]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const resetFields = () => {
    setTitle('');
    setAmount('');
    setJournalContent('');
    setLearnReminder('');
    setDate(todayStr);
  };

  const handleOpen = () => {
    resetFields();
    setIsOpen(true);
  };

  const emitUpdates = () => {
    window.dispatchEvent(new Event('lifehub_sync_completed'));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'habit') {
      if (!title.trim()) return;
      const list = readArray('lifehub_habits');
      list.unshift({
        id: 'hb_' + Date.now(),
        name: title.trim(),
        frequency: 'diário',
        time: time || '08:00',
        categoria: category,
        startDate: todayStr,
        datesCompleted: [],
        datesFailed: [],
        streak: 0,
        currentStreak: 0,
        bestStreak: 0,
      });
      localStorage.setItem('lifehub_habits', JSON.stringify(list));
      emitUpdates();
      setToast({ message: 'Hábito adicionado', targetTab: 'habits' });
    } else if (mode === 'task') {
      if (!title.trim()) return;
      const list = readArray('lifehub_tasks');
      list.unshift({
        id: 'tsk_' + Date.now(),
        titulo: title.trim(),
        data: date || todayStr,
        prioridade: priority,
        status: 'pendente',
        categoria: category,
      });
      localStorage.setItem('lifehub_tasks', JSON.stringify(list));
      emitUpdates();
      setToast({ message: 'Tarefa adicionada', targetTab: 'tasks' });
    } else if (mode === 'finance') {
      const numericAmount = Number(String(amount).replace(',', '.'));
      if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;
      const list = readArray('lifehub_finance_transactions');
      list.unshift({
        id: 'tx_' + Date.now(),
        type: txType,
        amount: numericAmount,
        description: title.trim() || finCat,
        category: finCat,
        date: date || todayStr,
        account: 'Principal',
        paymentMethod: 'pix',
        status: 'pago',
        createdAt: Date.now(),
      });
      localStorage.setItem('lifehub_finance_transactions', JSON.stringify(list));
      emitUpdates();
      setToast({ message: txType === 'receita' ? 'Receita registrada' : 'Despesa registrada', targetTab: 'finances' });
    } else if (mode === 'learning') {
      if (!title.trim()) return;
      const list = readArray('lifehub_learning_items');
      list.unshift({
        id: 'lrn_' + Date.now(),
        title: title.trim(),
        category: learnCat,
        level: 'iniciante',
        status: 'em_estudo',
        priority: 'media',
        targetHours: 10,
        reminderTime: learnReminder || undefined,
        modules: [],
        resources: [],
        flashcards: [],
        createdAt: todayStr,
      });
      localStorage.setItem('lifehub_learning_items', JSON.stringify(list));
      emitUpdates();
      setToast({ message: 'Tema de estudo criado', targetTab: 'learning' });
    } else if (mode === 'journal') {
      if (!title.trim() && !journalContent.trim()) return;
      const list = readArray('lifehub_journal_entries');
      list.unshift({
        id: 'jrn_' + Date.now(),
        title: title.trim() || 'Nota rápida',
        content: journalContent.trim(),
        date: todayStr,
        createdAt: Date.now(),
      });
      localStorage.setItem('lifehub_journal_entries', JSON.stringify(list));
      emitUpdates();
      setToast({ message: 'Nota salva no diário', targetTab: 'habits' });
    }

    setIsOpen(false);
    resetFields();
  };

  const activeConfig = MODE_CONFIG.find((m) => m.id === mode) || MODE_CONFIG[0];

  return (
    <>
      {/* Confirmation Toast */}
      {toast && (
        <div
          className="fixed top-16 lg:top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-3 text-xs font-semibold"
          style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }}
        >
          <Check size={14} />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => {
              onNavigate(toast.targetTab);
              setToast(null);
            }}
            className="underline opacity-90 hover:opacity-100 cursor-pointer"
          >
            Abrir
          </button>
        </div>
      )}

      {/* Floating Action Button */}
      <button
        type="button"
        onClick={handleOpen}
        className="fixed bottom-[66px] right-3 lg:bottom-7 lg:right-7 z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full shadow-xl flex items-center justify-center transition-transform active:scale-95 hover:scale-105 cursor-pointer"
        style={{
          backgroundColor: 'var(--accent-solid)',
          color: 'var(--accent-ink)',
          border: '1px solid color-mix(in srgb, var(--accent-ink) 18%, transparent)',
        }}
        aria-label="Adição rápida"
        title="Adicionar rapidamente"
      >
        <Plus size={20} strokeWidth={2.4} />
      </button>

      {/* Bottom Sheet / Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/45 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="glass-modal w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-4 sm:p-5 flex flex-col gap-3 sm:gap-4 text-left max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Adição rápida
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  Registre em segundos sem sair da tela atual
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            {/* Mode Selector */}
            <div className="grid grid-cols-5 gap-1.5">
              {MODE_CONFIG.map((item) => {
                const Icon = item.icon;
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className="flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl border text-[10px] font-semibold transition-all cursor-pointer"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-solid)',
                            color: 'var(--accent-ink)',
                            borderColor: 'var(--accent-solid)',
                          }
                        : {
                            backgroundColor: 'var(--bg-track)',
                            color: 'var(--ink-secondary)',
                            borderColor: 'transparent',
                          }
                    }
                  >
                    <Icon size={16} />
                    <span className="truncate max-w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Compact Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              {mode === 'finance' && (
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-track)' }}>
                  {(['despesa', 'receita'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTxType(t);
                        setFinCat(t === 'receita' ? 'Salário' : 'Alimentação');
                      }}
                      className="py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                      style={
                        txType === t
                          ? { backgroundColor: 'var(--bg-surface)', color: 'var(--ink-primary)' }
                          : { color: 'var(--ink-muted)' }
                      }
                    >
                      {t === 'despesa' ? 'Despesa' : 'Receita'}
                    </button>
                  ))}
                </div>
              )}

              {mode === 'finance' && (
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  placeholder="Valor (ex: 45,90)"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="input-field text-sm font-data"
                  autoFocus
                  required
                />
              )}

              <input
                type="text"
                placeholder={
                  mode === 'habit'
                    ? 'Nome do hábito...'
                    : mode === 'task'
                      ? 'O que precisa ser feito?'
                      : mode === 'finance'
                        ? 'Descrição (opcional)'
                        : mode === 'learning'
                          ? 'O que você quer aprender?'
                          : 'Título da nota (opcional)'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input-field text-sm"
                autoFocus={mode !== 'finance'}
                required={mode !== 'finance' && mode !== 'journal'}
              />

              {mode === 'habit' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="input-field text-xs font-data"
                    aria-label="Horário do hábito"
                  />
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="input-field text-xs"
                  >
                    {PERSONAL_DEVELOPMENT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortName || c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {mode === 'task' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="input-field text-xs font-data"
                  />
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as 'baixa' | 'media' | 'alta')}
                    className="input-field text-xs"
                  >
                    <option value="alta">Prioridade alta</option>
                    <option value="media">Prioridade média</option>
                    <option value="baixa">Prioridade baixa</option>
                  </select>
                </div>
              )}

              {mode === 'finance' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={finCat}
                    onChange={(e) => setFinCat(e.target.value)}
                    className="input-field text-xs"
                  >
                    {FINANCE_CATS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="input-field text-xs font-data"
                  />
                </div>
              )}

              {mode === 'learning' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={learnCat}
                    onChange={(e) => setLearnCat(e.target.value)}
                    className="input-field text-xs"
                  >
                    {LEARNING_CATS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={learnReminder}
                    onChange={(e) => setLearnReminder(e.target.value)}
                    className="input-field text-xs font-data"
                    aria-label="Horário do lembrete de estudo"
                    title="Lembrete diário opcional"
                  />
                </div>
              )}

              {mode === 'journal' && (
                <textarea
                  value={journalContent}
                  onChange={(e) => setJournalContent(e.target.value)}
                  placeholder="Escreva uma ideia, aprendizado ou reflexão rápida..."
                  rows={3}
                  className="input-field text-sm resize-none"
                  required
                />
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="flex-1 btn-secondary py-2.5 px-4 rounded-xl text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 btn-primary py-2.5 px-4 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Salvar {activeConfig.label.toLowerCase()}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
