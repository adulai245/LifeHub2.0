import React, { useState } from 'react';
import { Lock, Delete } from 'lucide-react';
import { verifyPin } from '../lib/privacy';

interface PinLockOverlayProps {
  onUnlock: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export default function PinLockOverlay({ onUnlock }: PinLockOverlayProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 4) return;
    setError(false);
    const next = pin + digit;
    setPin(next);

    if (next.length === 4) {
      setChecking(true);
      const ok = await verifyPin(next);
      setChecking(false);
      if (ok) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const handleDelete = () => {
    if (checking) return;
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-xl"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 96%, transparent)' }}
    >
      <div className="silver-surface max-w-xs w-full p-7 flex flex-col items-center gap-6 shadow-2xl">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center"
          style={{ background: 'var(--silver-chrome)', color: 'var(--accent-ink)' }}
        >
          <Lock size={22} />
        </div>

        <div className="text-center">
          <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--ink-primary)' }}>
            LifeHub bloqueado
          </h2>
          <p className="text-xs mt-1" style={{ color: error ? 'var(--status-danger)' : 'var(--ink-muted)' }}>
            {error ? 'PIN incorreto. Tente novamente.' : 'Digite seu PIN de 4 dígitos para continuar'}
          </p>
        </div>

        {/* Dots */}
        <div className="flex items-center gap-3.5" aria-label={`Dígitos inseridos: ${pin.length} de 4`}>
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={`dot-${idx}`}
              className="w-3.5 h-3.5 rounded-full border transition-all"
              style={
                idx < pin.length
                  ? {
                      backgroundColor: error ? 'var(--status-danger)' : 'var(--accent-solid)',
                      borderColor: error ? 'var(--status-danger)' : 'var(--accent-solid)',
                      transform: 'scale(1.1)',
                    }
                  : { borderColor: 'var(--border-strong)', backgroundColor: 'transparent' }
              }
            />
          ))}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 w-full">
          {KEYS.map((k, idx) => {
            if (k === '') return <div key={`spacer-${idx}`} />;
            if (k === 'del') {
              return (
                <button
                  key="action-del"
                  type="button"
                  onClick={handleDelete}
                  className="h-14 rounded-2xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  style={{ color: 'var(--ink-secondary)' }}
                  aria-label="Apagar dígito"
                >
                  <Delete size={20} />
                </button>
              );
            }
            return (
              <button
                key={`digit-${k}`}
                type="button"
                onClick={() => handleDigit(k)}
                className="h-14 rounded-2xl font-data text-lg font-semibold border transition-all active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-track)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
