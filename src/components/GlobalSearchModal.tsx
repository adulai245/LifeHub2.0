import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  X,
  CheckCircle2,
  ListTodo,
  Target,
  Wallet,
  GraduationCap,
  BookOpen,
  Bookmark,
  LayoutGrid,
  ArrowUpRight,
} from 'lucide-react';
import { isValuesHidden, formatMoney } from '../lib/privacy';

interface SearchResult {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  targetTab: string;
  icon: React.ComponentType<any>;
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
}

function readArr(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function GlobalSearchModal({ isOpen, onClose, onNavigate }: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [activeType, setActiveType] = useState<string>('all');
  const [hideValues, setHideValues] = useState<boolean>(isValuesHidden);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onPriv = () => setHideValues(isValuesHidden());
    window.addEventListener('lifehub_privacy_changed', onPriv);
    return () => window.removeEventListener('lifehub_privacy_changed', onPriv);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveType('all');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  const allItems = useMemo<SearchResult[]>(() => {
    if (!isOpen) return [];
    const results: SearchResult[] = [];

    readArr('lifehub_habits').forEach((h) => {
      if (!h?.name) return;
      results.push({
        id: `h_${h.id}`,
        type: 'Hábito',
        title: String(h.name),
        subtitle: h.time ? `Horário ${h.time}` : 'Diário',
        targetTab: 'habits',
        icon: CheckCircle2,
      });
    });

    readArr('lifehub_tasks').forEach((t) => {
      const title = t?.titulo || t?.title;
      if (!title) return;
      results.push({
        id: `t_${t.id}`,
        type: 'Tarefa',
        title: String(title),
        subtitle: `${t.status === 'concluida' ? 'Concluída' : 'Pendente'} · ${t.data || t.dueDate || ''}`,
        targetTab: 'tasks',
        icon: ListTodo,
      });
    });

    readArr('lifehub_goals').forEach((g) => {
      const title = g?.titulo || g?.title;
      if (!title) return;
      const pct = Math.min(100, Math.round(((Number(g.progressoAtual) || 0) / Math.max(1, Number(g.metaTotal) || 100)) * 100));
      results.push({
        id: `g_${g.id}`,
        type: 'Meta',
        title: String(title),
        subtitle: `${pct}% concluída · Prazo ${g.prazo || ''}`,
        targetTab: 'goals',
        icon: Target,
      });
    });

    readArr('lifehub_finance_transactions').forEach((tx) => {
      const desc = tx?.description || tx?.category || 'Lançamento';
      results.push({
        id: `f_${tx.id}`,
        type: 'Finanças',
        title: String(desc),
        subtitle: `${tx.type === 'receita' ? '+' : '−'} ${formatMoney(Number(tx.amount) || 0, hideValues)} · ${tx.category || ''} · ${tx.date || ''}`,
        targetTab: 'finances',
        icon: Wallet,
      });
    });

    readArr('lifehub_learning_items').forEach((item) => {
      if (!item?.title) return;
      results.push({
        id: `l_${item.id}`,
        type: 'Estudo',
        title: String(item.title),
        subtitle: `${item.category || ''} · ${(item.modules || []).length} módulos · ${(item.flashcards || []).length} flashcards`,
        targetTab: 'learning',
        icon: GraduationCap,
      });
      if (Array.isArray(item.flashcards)) {
        item.flashcards.forEach((fc: any) => {
          if (!fc?.question) return;
          results.push({
            id: `fc_${item.id}_${fc.id}`,
            type: 'Flashcard',
            title: String(fc.question),
            subtitle: `${item.title} — ${String(fc.answer || '').slice(0, 70)}`,
            targetTab: 'learning',
            icon: GraduationCap,
          });
        });
      }
    });

    readArr('lifehub_journal_entries').forEach((j) => {
      if (!j?.title && !j?.content) return;
      results.push({
        id: `j_${j.id}`,
        type: 'Diário',
        title: String(j.title || 'Nota diária'),
        subtitle: `${j.date || ''} · ${String(j.content || '').slice(0, 65)}`,
        targetTab: 'habits',
        icon: BookOpen,
      });
    });

    readArr('lifehub_bucket_list').forEach((b) => {
      if (!b?.title) return;
      results.push({
        id: `b_${b.id}`,
        type: 'Desejo',
        title: String(b.title),
        subtitle: b.category || 'Lista de desejos',
        targetTab: 'goals',
        icon: Bookmark,
      });
    });

    readArr('lifehub_vision_board').forEach((v) => {
      if (!v?.title) return;
      results.push({
        id: `v_${v.id}`,
        type: 'Visão',
        title: String(v.title),
        subtitle: v.category || 'Quadro de Visão',
        targetTab: 'goals',
        icon: LayoutGrid,
      });
    });

    return results;
  }, [isOpen, hideValues]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems
      .filter((item) => {
        if (activeType !== 'all' && item.type !== activeType) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q)
        );
      })
      .slice(0, 35);
  }, [allItems, query, activeType]);

  const typeFilters = ['all', 'Hábito', 'Tarefa', 'Meta', 'Finanças', 'Estudo', 'Flashcard', 'Diário'];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-4 bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-modal w-full max-w-xl max-h-[78vh] flex flex-col overflow-hidden rounded-2xl text-left shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 py-3.5 border-b flex items-center gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search size={18} style={{ color: 'var(--ink-muted)' }} className="shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar hábitos, tarefas, gastos, estudos, notas..."
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: 'var(--ink-primary)' }}
          />
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
            style={{ color: 'var(--ink-muted)' }}
            aria-label="Fechar busca"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className="px-4 py-2.5 border-b flex gap-1.5 overflow-x-auto no-scrollbar"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {typeFilters.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveType(t)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors"
              style={
                activeType === t
                  ? { backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                  : { backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }
              }
            >
              {t === 'all' ? 'Tudo' : t}
            </button>
          ))}
        </div>

        <div className="p-2 overflow-y-auto flex-1 divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {filtered.length === 0 ? (
            <p className="text-sm text-center py-10" style={{ color: 'var(--ink-muted)' }}>
              Nenhum resultado encontrado para “{query}”.
            </p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.targetTab);
                    onClose();
                  }}
                  className="w-full p-3 flex items-center justify-between gap-3 rounded-xl text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }}
                    >
                      <Icon size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                        {item.title}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                        {item.type}{item.subtitle ? ` · ${item.subtitle}` : ''}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight size={14} style={{ color: 'var(--ink-muted)' }} className="shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
