import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, Check, X, ArrowDownRight, Heart, AlertCircle, SlidersHorizontal, CheckCircle2 } from 'lucide-react';
import ModernTabs from './ModernTabs';

export interface ShoppingItem {
  id: string;
  title: string;
  estimatedPrice: number;
  segment: 'desejo' | 'necessario' | 'comprei';
  selectedInSimulator?: boolean;
  dateAdded?: string;
  dateBought?: string;
}

const DEFAULT_SHOPPING_ITEMS: ShoppingItem[] = [
  { id: 'sp_1', title: 'Câmera Mirrorless para Produção', estimatedPrice: 450000, segment: 'desejo', selectedInSimulator: true },
  { id: 'sp_2', title: 'Tênis de Corrida de Alta Performance', estimatedPrice: 85000, segment: 'desejo', selectedInSimulator: true },
  { id: 'sp_3', title: 'Suplementos Essenciais (Creatina & Whey)', estimatedPrice: 35000, segment: 'necessario', selectedInSimulator: true },
  { id: 'sp_4', title: 'Monitor Ergonômico de Produtividade', estimatedPrice: 180000, segment: 'comprei', dateBought: '2026-02-10' },
];

interface ShoppingListProps {
  currentBalance: number;
  onConvertToExpense?: (item: { title: string; amount: number }) => void;
}

export default function ShoppingListSegmented({ currentBalance, onConvertToExpense }: ShoppingListProps) {
  const [items, setItems] = useState<ShoppingItem[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_shopping_list');
      return saved ? JSON.parse(saved) : DEFAULT_SHOPPING_ITEMS;
    } catch {
      return DEFAULT_SHOPPING_ITEMS;
    }
  });

  const [activeSegment, setActiveSegment] = useState<'desejo' | 'necessario' | 'simulador' | 'comprei'>('desejo');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [segment, setSegment] = useState<'desejo' | 'necessario'>('desejo');

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_shopping_list');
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
    localStorage.setItem('lifehub_shopping_list', JSON.stringify(items));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  }, [items]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const numPrice = Number(price);
    if (!title.trim() || !Number.isFinite(numPrice) || numPrice < 0) return;

    const newItem: ShoppingItem = {
      id: 'sp_' + Date.now(),
      title: title.trim(),
      estimatedPrice: numPrice,
      segment,
      selectedInSimulator: true,
      dateAdded: new Date().toISOString().split('T')[0],
    };

    setItems((prev) => [newItem, ...prev]);
    setTitle('');
    setPrice('');
    setIsAddOpen(false);
  };

  const handleToggleBought = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const isBought = item.segment === 'comprei';
          return {
            ...item,
            segment: isBought ? 'desejo' : 'comprei',
            dateBought: !isBought ? new Date().toISOString().split('T')[0] : undefined,
          };
        }
        return item;
      })
    );
  };

  const handleToggleSimulator = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selectedInSimulator: !item.selectedInSimulator } : item))
    );
  };

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const simulatorItems = useMemo(() => items.filter((i) => i.segment !== 'comprei'), [items]);

  const totalSimulatorSelected = useMemo(() => {
    return simulatorItems
      .filter((i) => i.selectedInSimulator)
      .reduce((acc, curr) => acc + (Number.isFinite(Number(curr.estimatedPrice)) ? Number(curr.estimatedPrice) : 0), 0);
  }, [simulatorItems]);

  const safeBalance = Number.isFinite(Number(currentBalance)) ? Number(currentBalance) : 0;
  const remainingBalance = safeBalance - totalSimulatorSelected;

  const filteredItems = useMemo(() => {
    if (activeSegment === 'simulador') return simulatorItems;
    return items.filter((i) => i.segment === activeSegment);
  }, [items, activeSegment, simulatorItems]);

  return (
    <div className="flex flex-col gap-5 text-left">
      {/* Header + Simulator Summary */}
      <section className="silver-surface p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
              Simulador de aquisições
            </p>
            <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Lista de compras planejada
            </h3>
          </div>
          <button
            onClick={() => setIsAddOpen(!isAddOpen)}
            className="btn-primary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isAddOpen ? <X size={14} /> : <Plus size={14} />}
            <span>{isAddOpen ? 'Fechar' : 'Novo item'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Saldo disponível</span>
            <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-primary)' }}>
              {safeBalance.toLocaleString('pt-BR')}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Total simulado</span>
            <span className="font-data text-lg font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              − {totalSimulatorSelected.toLocaleString('pt-BR')}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Saldo após compras</span>
            <span
              className="font-data text-lg font-semibold"
              style={{ color: remainingBalance >= 0 ? 'var(--status-positive)' : 'var(--status-danger)' }}
            >
              {remainingBalance.toLocaleString('pt-BR')}
            </span>
          </div>
        </div>
      </section>

      {/* Add Form */}
      {isAddOpen && (
        <form onSubmit={handleAddItem} className="silver-surface p-5 flex flex-col gap-3.5">
          <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Adicionar item à lista
          </h4>
          <input
            type="text"
            placeholder="Nome do item (ex: Tênis, monitor, livro)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input-field text-sm"
            autoFocus
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="number"
              placeholder="Valor estimado"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="input-field text-sm font-data"
              step="any"
              min="0"
              required
            />
            <select
              value={segment}
              onChange={(e) => setSegment(e.target.value as any)}
              className="input-field text-sm"
            >
              <option value="desejo">Lista de desejos</option>
              <option value="necessario">Necessário</option>
            </select>
          </div>
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="flex-1 btn-secondary py-2.5 rounded-xl text-xs cursor-pointer"
            >
              Cancelar
            </button>
            <button type="submit" className="flex-1 btn-primary py-2.5 rounded-xl text-xs cursor-pointer">
              Salvar item
            </button>
          </div>
        </form>
      )}

      <ModernTabs
        tabs={[
          { id: 'desejo', label: 'Desejos', icon: Heart, count: items.filter((i) => i.segment === 'desejo').length },
          { id: 'necessario', label: 'Necessários', icon: AlertCircle, count: items.filter((i) => i.segment === 'necessario').length },
          { id: 'simulador', label: 'Simulador', icon: SlidersHorizontal, count: simulatorItems.length },
          { id: 'comprei', label: 'Comprados', icon: CheckCircle2, count: items.filter((i) => i.segment === 'comprei').length },
        ]}
        activeTab={activeSegment}
        onChange={setActiveSegment}
        size="sm"
        ariaLabel="Segmentos da lista de compras"
      />

      {/* Items List */}
      <div className="silver-surface p-2 sm:p-3 flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {filteredItems.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: 'var(--ink-muted)' }}>
            Nenhum item neste segmento.
          </p>
        ) : (
          filteredItems.map((item) => {
            const isBought = item.segment === 'comprei';
            const checked = activeSegment === 'simulador' ? Boolean(item.selectedInSimulator) : isBought;
            const safePrice = Number.isFinite(Number(item.estimatedPrice)) ? Number(item.estimatedPrice) : 0;

            return (
              <div
                key={item.id}
                className="px-3.5 py-3.5 flex items-center justify-between gap-3 rounded-xl hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  onClick={() => (activeSegment === 'simulador' ? handleToggleSimulator(item.id) : handleToggleBought(item.id))}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors"
                    style={
                      checked
                        ? { backgroundColor: 'var(--accent-solid)', borderColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }
                        : { borderColor: 'var(--border-strong)' }
                    }
                  >
                    {checked && <Check size={12} strokeWidth={3} />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={`text-sm truncate ${isBought ? 'line-through opacity-50' : 'font-medium'}`}
                      style={{ color: 'var(--ink-primary)' }}
                    >
                      {item.title}
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                      {item.segment === 'desejo' ? 'Desejo' : item.segment === 'necessario' ? 'Necessário' : 'Comprado'}
                      {item.dateBought ? ` · ${item.dateBought}` : ''}
                    </p>
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-data text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    {safePrice.toLocaleString('pt-BR')}
                  </span>
                  {onConvertToExpense && !isBought && (
                    <button
                      onClick={() => {
                        onConvertToExpense({ title: item.title, amount: safePrice });
                        handleToggleBought(item.id);
                      }}
                      className="btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="Marcar como comprado e lançar como despesa"
                    >
                      <ArrowDownRight size={12} />
                      <span className="hidden sm:inline">Lançar</span>
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                    aria-label="Excluir item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
