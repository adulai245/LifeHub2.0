import React, { useState, useEffect } from 'react';
import { Calendar, ChevronDown, Check, Plus } from 'lucide-react';
import { getActiveYear, setActiveYear, getAvailableYears, saveAvailableYears } from '../lib/storage';

export default function YearSelector() {
  const [currentYear, setCurrentYear] = useState<number>(getActiveYear);
  const [years, setYears] = useState<number[]>(getAvailableYears);
  const [isOpen, setIsOpen] = useState(false);
  const [customYearInput, setCustomYearInput] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const handleYearChange = () => setCurrentYear(getActiveYear());
    const handleYearsUpdate = () => setYears(getAvailableYears());

    window.addEventListener('lifehub_year_changed', handleYearChange);
    window.addEventListener('lifehub_years_updated', handleYearsUpdate);
    window.addEventListener('lifehub_data_changed', handleYearChange);

    return () => {
      window.removeEventListener('lifehub_year_changed', handleYearChange);
      window.removeEventListener('lifehub_years_updated', handleYearsUpdate);
      window.removeEventListener('lifehub_data_changed', handleYearChange);
    };
  }, []);

  const handleSelectYear = (year: number) => {
    setCurrentYear(year);
    setActiveYear(year);
    setIsOpen(false);
  };

  const handleAddYear = () => {
    const y = parseInt(customYearInput.trim(), 10);
    if (!y || isNaN(y)) {
      setErrorMessage('Digite um ano válido.');
      return;
    }
    if (y < 2020 || y > 2040) {
      setErrorMessage('O ano deve estar entre 2020 e 2040.');
      return;
    }
    if (years.includes(y)) {
      setErrorMessage(`O ano ${y} já existe.`);
      return;
    }

    const updated = [...years, y].sort((a, b) => a - b);
    saveAvailableYears(updated);
    setYears(updated);
    handleSelectYear(y);
    setCustomYearInput('');
    setErrorMessage('');
    setShowAddModal(false);
  };

  return (
    <div className="relative inline-block text-left z-40">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--ink-primary)',
        }}
      >
        <Calendar size={12} className="hidden sm:block" style={{ color: 'var(--ink-muted)' }} />
        <span className="font-data font-semibold">{currentYear}</span>
        <ChevronDown
          size={12}
          className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
          style={{ color: 'var(--ink-muted)' }}
        />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div
            className="absolute left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0 mt-2 w-44 rounded-xl p-1.5 z-50 shadow-xl"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              boxShadow: 'var(--shadow-modal)',
            }}
          >
            <div className="flex flex-col gap-0.5 max-h-48 overflow-y-auto">
              {years.map((year) => {
                const isSelected = year === currentYear;
                return (
                  <button
                    key={year}
                    onClick={() => handleSelectYear(year)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors w-full cursor-pointer"
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--accent-solid)',
                            color: 'var(--accent-ink)',
                          }
                        : {
                            color: 'var(--ink-secondary)',
                          }
                    }
                  >
                    <span className="font-data">Ciclo {year}</span>
                    {isSelected && <Check size={13} />}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => {
                setIsOpen(false);
                setShowAddModal(true);
              }}
              className="w-full mt-1 pt-2 border-t flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <Plus size={13} />
              <span>Novo ano</span>
            </button>
          </div>
        </>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-xs w-full p-5 flex flex-col gap-4 text-left">
            <h4 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Adicionar novo ano
            </h4>
            {errorMessage && (
              <p className="text-xs font-medium" style={{ color: 'var(--status-danger)' }}>
                {errorMessage}
              </p>
            )}
            <input
              type="number"
              placeholder="Ex: 2027"
              value={customYearInput}
              onChange={(e) => setCustomYearInput(e.target.value)}
              className="input-field text-sm font-data text-center"
              min="2020"
              max="2040"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleAddYear}
                className="flex-1 btn-primary py-2 px-4 rounded-xl text-xs cursor-pointer"
              >
                Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
