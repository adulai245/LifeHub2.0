import React, { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';

interface JournalEntry {
  id: string;
  title: string;
  content: string;
  date: string;
  mood?: string;
  createdAt: number;
}

export default function PersonalJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_journal_entries');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const sync = () => {
      try {
        const saved = localStorage.getItem('lifehub_journal_entries');
        if (!saved) return;
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setEntries(parsed);
      } catch {
        // ignore
      }
    };
    window.addEventListener('lifehub_sync_completed', sync);
    return () => window.removeEventListener('lifehub_sync_completed', sync);
  }, []);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !content.trim()) return;

    const newE: JournalEntry = {
      id: 'jrn_' + Date.now(),
      title: title.trim() || 'Reflexão diária',
      content: content.trim(),
      date: new Date().toISOString().split('T')[0],
      createdAt: Date.now(),
    };

    const updated = [newE, ...entries];
    setEntries(updated);
    localStorage.setItem('lifehub_journal_entries', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
    setTitle('');
    setContent('');
    setIsAddOpen(false);
  };

  const handleDelete = (id: string) => {
    const updated = entries.filter((e) => e.id !== id);
    setEntries(updated);
    localStorage.setItem('lifehub_journal_entries', JSON.stringify(updated));
    window.dispatchEvent(new Event('lifehub_data_changed'));
  };

  return (
    <div className="flex flex-col gap-4 text-left">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
            Diário pessoal
          </h3>
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            Registre reflexões, aprendizados e gratidão
          </p>
        </div>
        <button
          onClick={() => setIsAddOpen(!isAddOpen)}
          className="btn-primary py-2 px-4 rounded-xl text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus size={14} />
          <span>Nova entrada</span>
        </button>
      </div>

      {isAddOpen && (
        <form onSubmit={handleSave} className="silver-surface p-5 flex flex-col gap-3">
          <input
            type="text"
            placeholder="Título ou tema do dia..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input-field text-sm"
          />
          <textarea
            placeholder="O que está na sua mente hoje?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="input-field text-sm h-28 resize-none leading-relaxed"
            required
          />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setIsAddOpen(false)} className="btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer">
              Salvar
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {entries.length === 0 ? (
          <div className="silver-surface p-8 text-center text-sm md:col-span-2" style={{ color: 'var(--ink-muted)' }}>
            Nenhuma reflexão registrada ainda.
          </div>
        ) : (
          entries.map((item) => (
            <article key={item.id} className="silver-surface p-5 flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>{item.title}</h4>
                <span className="font-data text-xs shrink-0" style={{ color: 'var(--ink-muted)' }}>{item.date}</span>
              </div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {item.content}
              </p>
              <div className="flex justify-end pt-1">
                <button
                  onClick={() => handleDelete(item.id)}
                  className="text-xs cursor-pointer hover:underline"
                  style={{ color: 'var(--ink-muted)' }}
                >
                  Excluir
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
