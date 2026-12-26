import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Link as LinkIcon,
  Trash2,
  X,
  Target,
  CheckCircle2,
  ChevronRight,
  Upload,
} from 'lucide-react';
import { Goal } from '../screens/GoalsScreen';
import { getActiveYear } from '../lib/storage';
import { readAndCompressImageFile } from '../lib/imageUpload';

export interface VisionBoardItem {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  category: string;
  quote?: string;
  linkedGoalId?: string;
  year?: number;
  completed?: boolean;
}

const DEFAULT_VISION_PRESETS: VisionBoardItem[] = [
  {
    id: 'vb_japao',
    title: 'Viagem dos Sonhos: Japão',
    subtitle: 'Tóquio, Quioto e Monte Fuji',
    imageUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=80',
    category: 'Viagens & Experiências',
    quote: 'Viajar expande a alma e consolida a visão de mundo.',
    year: 2026,
  },
  {
    id: 'vb_egito',
    title: 'Expedição às Pirâmides do Egito',
    subtitle: 'Cairo, Gizé e o Vale dos Reis',
    imageUrl: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?auto=format&fit=crop&w=1000&q=80',
    category: 'Viagens & Experiências',
    quote: 'O homem teme o tempo, mas o tempo teme as pirâmides.',
    year: 2026,
  },
  {
    id: 'vb_grecia',
    title: 'Mar Egeu & Ilhas Gregas',
    subtitle: 'Santorini, Creta e Atenas',
    imageUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1000&q=80',
    category: 'Viagens & Experiências',
    quote: 'Paz é a maior das riquezas conquistadas.',
    year: 2026,
  },
  {
    id: 'vb_shape',
    title: 'Físico Atlético & Vitalidade Máxima',
    subtitle: 'Consistência de treinos e alimentação limpa',
    imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1000&q=80',
    category: 'Saúde & Físico',
    quote: 'Nenhum homem tem o direito de ser um amador no treino físico. — Sócrates',
    year: 2026,
  },
  {
    id: 'vb_liberdade',
    title: 'Independência Financeira & Investimentos',
    subtitle: 'Construção de patrimônio e ativos sólidos',
    imageUrl: 'https://images.unsplash.com/photo-1559526324-4b87b5e36e44?auto=format&fit=crop&w=1000&q=80',
    category: 'Finanças & Carreira',
    quote: 'Liberdade é a capacidade de escolher como viver o próprio tempo.',
    year: 2026,
  },
  {
    id: 'vb_sabedoria',
    title: 'Biblioteca Pessoal & Mente Estoica',
    subtitle: 'Estudo diário, clareza racional e serenidade',
    imageUrl: 'https://images.unsplash.com/photo-1507842229452-921867c48f86?auto=format&fit=crop&w=1000&q=80',
    category: 'Intelecto & Filosofia',
    quote: 'A melhor vingança é não ser como o seu inimigo. — Marco Aurélio',
    year: 2026,
  },
];

interface VisionBoardProps {
  goals: Goal[];
  onOpenGoal?: (goal: Goal) => void;
}

export default function VisionBoard({ goals, onOpenGoal }: VisionBoardProps) {
  const [items, setItems] = useState<VisionBoardItem[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_vision_board');
      return saved ? JSON.parse(saved) : DEFAULT_VISION_PRESETS;
    } catch {
      return DEFAULT_VISION_PRESETS;
    }
  });

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedItem, setSelectedItem] = useState<VisionBoardItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form states
  const [fTitle, setFTitle] = useState('');
  const [fSubtitle, setFSubtitle] = useState('');
  const [fImageUrl, setFImageUrl] = useState('');
  const [imageSource, setImageSource] = useState<'upload' | 'url'>('upload');
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [fCategory, setFCategory] = useState('Viagens & Experiências');
  const [fQuote, setFQuote] = useState('');
  const [fLinkedGoalId, setFLinkedGoalId] = useState('');
  const [formError, setFormError] = useState('');

  const createFileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);

  const [currentYear, setCurrentYear] = useState<number>(getActiveYear);

  useEffect(() => {
    const handleYearChange = () => {
      setCurrentYear(getActiveYear());
    };
    window.addEventListener('lifehub_year_changed', handleYearChange);
    return () => window.removeEventListener('lifehub_year_changed', handleYearChange);
  }, []);

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_vision_board');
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
    localStorage.setItem('lifehub_vision_board', JSON.stringify(items));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  }, [items]);

  // Items of the active year cycle (or items with no year for backwards compatibility)
  const activeYearItems = useMemo(() => {
    return items.filter((i) => !i.year || i.year === currentYear);
  }, [items, currentYear]);

  const categories = useMemo(() => {
    const set = new Set(activeYearItems.map((i) => i.category));
    return ['all', ...Array.from(set)];
  }, [activeYearItems]);

  const filteredItems = useMemo(() => {
    if (activeCategory === 'all') return activeYearItems;
    return activeYearItems.filter((i) => i.category === activeCategory);
  }, [activeYearItems, activeCategory]);

  const handleOpenAddModal = () => {
    setFTitle('');
    setFSubtitle('');
    setFImageUrl('');
    setImageSource('upload');
    setFCategory('Viagens & Experiências');
    setFQuote('');
    setFLinkedGoalId(goals.length > 0 ? goals[0].id : '');
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleCreateFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setIsProcessingImage(true);
    try {
      const dataUrl = await readAndCompressImageFile(file, { maxWidth: 1000, maxHeight: 1000, quality: 0.78 });
      setFImageUrl(dataUrl);
    } catch (err: any) {
      setFormError(err?.message || 'Erro ao carregar a imagem.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleReplaceSelectedItemImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedItem) return;
    try {
      const dataUrl = await readAndCompressImageFile(file, { maxWidth: 1000, maxHeight: 1000, quality: 0.78 });
      setItems((prev) => prev.map((it) => (it.id === selectedItem.id ? { ...it, imageUrl: dataUrl } : it)));
      setSelectedItem((prev) => (prev ? { ...prev, imageUrl: dataUrl } : null));
    } catch {
      // ignore invalid file silently in quick replace
    }
  };

  const handleSaveItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) {
      setFormError('Informe um título para este sonho ou conquista.');
      return;
    }
    if (!fImageUrl.trim()) {
      setFormError('Escolha uma imagem do celular ou informe um link.');
      return;
    }

    const newItem: VisionBoardItem = {
      id: 'vb_' + Date.now(),
      title: fTitle.trim(),
      subtitle: fSubtitle.trim() || undefined,
      imageUrl: fImageUrl.trim(),
      category: fCategory,
      quote: fQuote.trim() || undefined,
      linkedGoalId: fLinkedGoalId || undefined,
      year: currentYear,
    };

    setItems((prev) => [newItem, ...prev]);
    setIsAddModalOpen(false);
  };

  const handleDeleteItem = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (selectedItem?.id === id) setSelectedItem(null);
  };

  const getLinkedGoal = (goalId?: string): Goal | undefined => {
    if (!goalId) return undefined;
    return goals.find((g) => g.id === goalId);
  };

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300">
      {/* Vision Board Header Banner */}
      <div className="silver-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--ink-muted)' }}>
            Quadro de visão · Ciclo {currentYear}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Projete sua realidade
          </h2>
          <p className="text-xs sm:text-sm mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Imagens dos seus objetivos vinculadas diretamente ao progresso real no LifeHub.
          </p>
        </div>
        <button
          onClick={handleOpenAddModal}
          className="btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus size={15} />
          <span>Adicionar sonho</span>
        </button>
      </div>

      {/* Categories Filter */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-all border cursor-pointer"
            style={
              activeCategory === cat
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

      {/* Grid of Vision Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item) => {
          const linkedGoal = getLinkedGoal(item.linkedGoalId);
          const percent = linkedGoal
            ? Math.min(100, Math.max(0, Math.round(((Number(linkedGoal.progressoAtual) || 0) / Math.max(Number(linkedGoal.metaTotal) || 1, 1)) * 100)))
            : null;

          return (
            <div
              key={item.id}
              onClick={() => setSelectedItem(item)}
              className="group relative rounded-2xl overflow-hidden cursor-pointer border transition-all flex flex-col h-64 active:scale-[0.99]"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: '#161920' }}
            >
              {/* Background Image */}
              <img
                src={item.imageUrl}
                alt={item.title}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 brightness-[0.8]"
                loading="lazy"
                referrerPolicy="no-referrer"
              />

              {/* Gradient Scrim */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/25 pointer-events-none" />

              {/* Top Metadata */}
              <div className="relative z-10 p-3.5 flex justify-between items-center gap-2 text-white">
                <span className="text-[11px] font-medium text-zinc-200 truncate">
                  {item.category}
                </span>

                {linkedGoal && (
                  <span className="font-data text-[11px] font-semibold text-white flex items-center gap-1 shrink-0">
                    <LinkIcon size={11} />
                    {percent}%
                  </span>
                )}
              </div>

              {/* Bottom Content */}
              <div className="mt-auto relative z-10 p-4 flex flex-col gap-1 text-left">
                <h3 className="text-base font-semibold text-white leading-snug line-clamp-2">
                  {item.title}
                </h3>
                {item.subtitle && (
                  <p className="text-xs text-zinc-200/90 line-clamp-1">
                    {item.subtitle}
                  </p>
                )}

                {item.quote && (
                  <p className="text-[11px] italic text-zinc-300/90 line-clamp-1 mt-0.5">
                    "{item.quote}"
                  </p>
                )}

                {/* Linked Goal Mini Progress Bar */}
                {linkedGoal && (
                  <div className="mt-2 pt-2 border-t border-white/15 flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[11px] text-white/90 gap-2">
                      <span className="truncate flex items-center gap-1">
                        <Target size={11} className="shrink-0" />
                        {linkedGoal.titulo}
                      </span>
                      <span className="font-data font-semibold shrink-0">{percent}%</span>
                    </div>
                    <div className="w-full h-1 bg-white/25 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-white rounded-full transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal de Detalhes do Sonho / Item Selecionado */}
      {selectedItem && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="glass-modal max-w-md w-full overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header Image */}
            <div className="relative h-48 sm:h-52 w-full shrink-0">
              <img
                src={selectedItem.imageUrl}
                alt={selectedItem.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/25" />

              <button
                onClick={() => setSelectedItem(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center hover:bg-black/75 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X size={17} />
              </button>

              <button
                type="button"
                onClick={() => replaceFileInputRef.current?.click()}
                className="absolute top-3 left-3 px-2.5 py-1.5 rounded-lg bg-black/55 text-white text-[11px] font-medium inline-flex items-center gap-1.5 hover:bg-black/75 transition-colors cursor-pointer"
                title="Trocar foto pelo celular"
              >
                <Upload size={12} />
                <span>Trocar foto</span>
              </button>
              <input
                ref={replaceFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleReplaceSelectedItemImage}
                className="hidden"
              />

              <div className="absolute bottom-3 left-4 right-4 text-left">
                <span className="text-[11px] font-medium text-zinc-200">
                  {selectedItem.category}
                </span>
                <h3 className="text-xl font-semibold text-white mt-0.5 leading-tight">
                  {selectedItem.title}
                </h3>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 flex flex-col gap-4 overflow-y-auto text-left">
              {selectedItem.subtitle && (
                <p className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  {selectedItem.subtitle}
                </p>
              )}

              {selectedItem.quote && (
                <div
                  className="p-3 rounded-xl border text-xs italic"
                  style={{
                    backgroundColor: 'var(--bg-track)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  "{selectedItem.quote}"
                </div>
              )}

              {/* Status do Vínculo com Objetivo Real */}
              <div
                className="p-4 rounded-xl border flex flex-col gap-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex justify-between items-center">
                  <span
                    className="text-xs font-semibold flex items-center gap-1.5"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    <Target size={14} />
                    Objetivo vinculado
                  </span>
                </div>

                {(() => {
                  const goal = getLinkedGoal(selectedItem.linkedGoalId);
                  if (goal) {
                    const percent = Math.min(100, Math.max(0, Math.round(((Number(goal.progressoAtual) || 0) / Math.max(Number(goal.metaTotal) || 1, 1)) * 100)));
                    return (
                      <div className="flex flex-col gap-2.5">
                        <div className="flex justify-between items-center gap-2 text-xs">
                          <span className="font-semibold text-sm truncate" style={{ color: 'var(--ink-primary)' }}>{goal.titulo}</span>
                          <span className="font-data font-semibold shrink-0" style={{ color: 'var(--ink-primary)' }}>{percent}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full overflow-hidden silver-track">
                          <div
                            className="h-full rounded-full silver-bar transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </div>

                        {/* Milestones */}
                        {goal.milestones && goal.milestones.length > 0 && (
                          <div className="mt-1 flex flex-col gap-1">
                            <span className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                              Etapas práticas:
                            </span>
                            {goal.milestones.slice(0, 3).map((ms, idx) => (
                              <div
                                key={ms.id || idx}
                                className="flex items-center gap-2 text-xs p-2 rounded-lg"
                                style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
                              >
                                {ms.concluida ? (
                                  <CheckCircle2 size={13} style={{ color: 'var(--status-success)' }} className="shrink-0" />
                                ) : (
                                  <div className="w-3 h-3 rounded-full border shrink-0" style={{ borderColor: 'var(--border-strong)' }} />
                                )}
                                <span className={`truncate ${ms.concluida ? 'line-through opacity-55' : 'font-medium'}`}>
                                  {ms.titulo}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        <button
                          onClick={() => {
                            if (onOpenGoal) onOpenGoal(goal);
                            setSelectedItem(null);
                          }}
                          className="btn-primary w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                        >
                          <span>Abrir objetivo</span>
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="flex flex-col gap-2 py-1">
                      <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        Ainda não vinculado a um objetivo do seu plano.
                      </p>
                      {goals.length > 0 && (
                        <select
                          onChange={(e) => {
                            const newId = e.target.value;
                            setItems((prev) =>
                              prev.map((it) => (it.id === selectedItem.id ? { ...it, linkedGoalId: newId } : it))
                            );
                            setSelectedItem((prev) => (prev ? { ...prev, linkedGoalId: newId } : null));
                          }}
                          className="input-field text-xs py-2"
                          defaultValue=""
                        >
                          <option value="" disabled>Vincular a um objetivo...</option>
                          {goals.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.titulo}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  onClick={() => handleDeleteItem(selectedItem.id)}
                  className="text-xs font-medium flex items-center gap-1.5 p-1 hover:underline cursor-pointer"
                  style={{ color: 'var(--status-danger)' }}
                >
                  <Trash2 size={14} />
                  Remover do quadro
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Adicionar Novo Sonho ao Vision Board */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="glass-modal max-w-md w-full p-5 flex flex-col gap-4 max-h-[90vh] overflow-y-auto text-left">
            <div className="flex justify-between items-center pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>Novo sonho no quadro</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>

            {formError && (
              <div
                className="p-3 rounded-xl border text-xs font-medium"
                style={{
                  borderColor: 'var(--status-danger)',
                  color: 'var(--status-danger)',
                  backgroundColor: 'var(--bg-track)',
                }}
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveItem} className="flex flex-col gap-3.5">
              <div>
                <label className="text-xs font-medium block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Título *
                </label>
                <input
                  type="text"
                  placeholder="Ex: Viagem para o Japão, Casa própria"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  className="input-field text-xs"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-medium block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Subtítulo
                </label>
                <input
                  type="text"
                  placeholder="Ex: Explorar Tóquio e Quioto"
                  value={fSubtitle}
                  onChange={(e) => setFSubtitle(e.target.value)}
                  className="input-field text-xs"
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    Imagem *
                  </label>
                  <div className="flex gap-1 p-0.5 rounded-lg" style={{ backgroundColor: 'var(--bg-track)' }}>
                    <button
                      type="button"
                      onClick={() => setImageSource('upload')}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                      style={
                        imageSource === 'upload'
                          ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--ink-primary)' }
                          : { color: 'var(--ink-muted)' }
                      }
                    >
                      Celular / Galeria
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageSource('url')}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium cursor-pointer"
                      style={
                        imageSource === 'url'
                          ? { backgroundColor: 'var(--bg-surface-elevated)', color: 'var(--ink-primary)' }
                          : { color: 'var(--ink-muted)' }
                      }
                    >
                      Link
                    </button>
                  </div>
                </div>

                {imageSource === 'upload' ? (
                  <div className="flex flex-col gap-2">
                    <input
                      ref={createFileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleCreateFileSelected}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => createFileInputRef.current?.click()}
                      className="w-full py-5 px-4 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1.5 text-xs transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-input)',
                        color: 'var(--ink-secondary)',
                      }}
                    >
                      <Upload size={18} style={{ color: 'var(--ink-primary)' }} />
                      <span className="font-medium">
                        {isProcessingImage
                          ? 'Processando imagem...'
                          : fImageUrl
                            ? 'Trocar imagem do celular'
                            : 'Escolher foto da galeria ou câmera'}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                        JPG, PNG ou WebP · ajustada automaticamente
                      </span>
                    </button>
                  </div>
                ) : (
                  <input
                    type="url"
                    placeholder="https://exemplo.com/imagem.jpg"
                    value={fImageUrl.startsWith('data:') ? '' : fImageUrl}
                    onChange={(e) => setFImageUrl(e.target.value)}
                    className="input-field text-xs"
                  />
                )}

                {fImageUrl && (
                  <div className="relative h-32 w-full rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border-subtle)' }}>
                    <img
                      src={fImageUrl}
                      alt="Prévia da imagem"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      type="button"
                      onClick={() => setFImageUrl('')}
                      className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/60 text-white flex items-center justify-center cursor-pointer"
                      title="Remover imagem"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-medium block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                    Categoria
                  </label>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value)}
                    className="input-field text-xs"
                  >
                    <option value="Viagens & Experiências">Viagens & Experiências</option>
                    <option value="Saúde & Físico">Saúde & Físico</option>
                    <option value="Finanças & Carreira">Finanças & Carreira</option>
                    <option value="Intelecto & Filosofia">Intelecto & Filosofia</option>
                    <option value="Vida & Família">Vida & Família</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-medium block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                    Vincular objetivo
                  </label>
                  <select
                    value={fLinkedGoalId}
                    onChange={(e) => setFLinkedGoalId(e.target.value)}
                    className="input-field text-xs"
                  >
                    <option value="">Nenhum</option>
                    {goals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.titulo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-medium block mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  Frase / afirmação
                </label>
                <input
                  type="text"
                  placeholder="Ex: A disciplina é a ponte entre metas e conquistas."
                  value={fQuote}
                  onChange={(e) => setFQuote(e.target.value)}
                  className="input-field text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="btn-secondary flex-1 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Adicionar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
