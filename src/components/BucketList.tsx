import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Check, Trash2, X } from 'lucide-react';

export interface BucketItem {
  id: string;
  title: string;
  category: string;
  targetYear?: number;
  completed: boolean;
  dateCompleted?: string;
}

const DEFAULT_BUCKET_ITEMS: BucketItem[] = [
  { id: 'bk_1', title: 'Assistir a uma aurora boreal ao vivo', category: 'Viagens', completed: false },
  { id: 'bk_2', title: 'Conhecer as Pirâmides de Gizé no Egito', category: 'Viagens', completed: false },
  { id: 'bk_3', title: 'Escrever e publicar um livro autoral', category: 'Legado', completed: false },
  { id: 'bk_4', title: 'Alcançar independência financeira', category: 'Finanças', completed: false },
  { id: 'bk_5', title: 'Aprender a tocar um instrumento com maestria', category: 'Habilidade', completed: false },
  { id: 'bk_6', title: 'Saltar de paraquedas', category: 'Aventura', completed: false },
];

export default function BucketList() {
  const [items, setItems] = useState<BucketItem[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_bucket_list');
      return saved ? JSON.parse(saved) : DEFAULT_BUCKET_ITEMS;
    } catch {
      return DEFAULT_BUCKET_ITEMS;
    }
  });

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Viagens');
  const [newYear, setNewYear] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_bucket_list');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setItems(parsed);
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  useEffect(() => {
    if ((window as any)._isCloudSyncing) return;
    localStorage.setItem('lifehub_bucket_list', JSON.stringify(items));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  }, [items]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newItem: BucketItem = {
      id: 'bk_' + Date.now(),
      title: newTitle.trim(),
      category: newCategory,
      targetYear: newYear ? parseInt(newYear, 10) : undefined,
      completed: false,
    };

    setItems((prev) => [newItem, ...prev]);
    setNewTitle('');
    setNewYear('');
    setShowAddForm(false);
  };

  const handleToggle = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nextState = !item.completed;
          return {
            ...item,
            completed: nextState,
            dateCompleted: nextState ? new Date().toISOString().split('T')[0] : undefined,
          };
        }
        return item;
      })
    );
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const categories = useMemo(() => {
    return ['all', ...Array.from(new Set(items.map((i) => i.category)))];
  }, [items]);

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'all') return items;
    return items.filter((i) => i.category === categoryFilter);
  }, [items, categoryFilter]);

  const completedCount = items.filter((i) => i.completed).length;
  const pct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-5 text-left">
      {/* Header Summary Card */}
      <div className="silver-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 flex-1">
          <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
            Lista de experiências e marcos de vida
          </p>
          <h2 className="font-display text-xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Bucket List
          </h2>
          <div className="flex items-center gap-3 mt-1 max-w-sm">
            <div className="flex-1 h-1.5 rounded-full overflow-hidden silver-track">
              <div className="h-full rounded-full silver-bar transition-all duration-300" style={{ width: `${pct}%` }} />
            </div>
            <span className="font-data text-xs font-semibold shrink-0" style={{ color: 'var(--ink-secondary)' }}>
              {completedCount}/{items.length} ({pct}%)
            </span>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          {showAddForm ? <X size={15} /> : <Plus size={15} />}
          <span>{showAddForm ? 'Fechar' : 'Novo desejo'}</span>
        </button>
      </div>

      {/* Add Form */}
      {showAddForm && (
        <form onSubmit={handleAddItem} className="silver-surface p-5 flex flex-col gap-3.5">
          <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Adicionar marco de vida
          </h4>
          <input
            type="text"
            placeholder="Ex: Escalar os Alpes Suíços, conhecer o Japão..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="input-field text-sm"
            autoFocus
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="input-field text-sm"
            >
              <option value="Viagens">Viagens</option>
              <option value="Aventura">Aventura</option>
              <option value="Legado">Carreira & Legado</option>
              <option value="Finanças">Finanças</option>
              <option value="Habilidade">Habilidade</option>
              <option value="Espiritual">Espiritual</option>
            </select>
            <input
              type="number"
              placeholder="Ano alvo (opcional)"
              value={newYear}
              onChange={(e) => setNewYear(e.target.value)}
              className="input-field text-sm font-data"
              min="2024"
              max="2080"
            />
          </div>
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="flex-1 btn-secondary py-2.5 rounded-xl text-xs cursor-pointer"
            >
              Cancelar
            </button>
            <button type="submit" className="flex-1 btn-primary py-2.5 rounded-xl text-xs cursor-pointer">
              Salvar na lista
            </button>
          </div>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-all border cursor-pointer"
            style={
              categoryFilter === cat
                ? {
                    backgroundColor: 'var(--accent-solid)',
                    color: 'var(--accent-ink)',
                    borderColor: 'var(--accent-solid)',
                  }
                : {
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--ink-secondary)',
                    borderColor: 'var(--border-subtle)',
                  }
            }
          >
            {cat === 'all' ? 'Todos' : cat}
          </button>
        ))}
      </div>

      {/* Items List */}
      <div className="silver-surface p-2 sm:p-3 flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filteredItems.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: 'var(--ink-muted)' }}>
            Nenhum item nesta categoria.
          </p>
        ) : (
          filteredItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleToggle(item.id)}
              className="flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-xl cursor-pointer transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02] min-h-[54px]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span
                  className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors"
                  style={
                    item.completed
                      ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                      : { borderColor: 'var(--border-strong)' }
                  }
                >
                  {item.completed && <Check size={13} strokeWidth={3} />}
                </span>
                <div className="min-w-0">
                  <p
                    className={`text-sm truncate ${item.completed ? 'line-through opacity-50' : 'font-medium'}`}
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {item.title}
                  </p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
                    {item.category}
                    {item.targetYear ? ` · Meta ${item.targetYear}` : ''}
                    {item.completed && item.dateCompleted ? ` · Concluído em ${item.dateCompleted}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={(e) => handleDelete(item.id, e)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Excluir item"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
