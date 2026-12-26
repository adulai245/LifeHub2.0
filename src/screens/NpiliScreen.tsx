import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Maximize2, Minimize2, Send, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  NPILI_AVATAR_URL,
  NPILI_INITIAL_GREETING,
  MOOD_META,
} from '../lib/npili';
import { useNpili } from '../context/NpiliContext';

const STARTER_PROMPTS = [
  'Como tô indo hoje?',
  'Como tão minhas finanças e dívidas?',
  'O que tá pendente nos meus hábitos e tarefas?',
  'Só passando pra falar contigo',
];

interface NpiliScreenProps {
  onBack?: () => void;
}

export default function NpiliScreen({ onBack }: NpiliScreenProps) {
  const { messages, currentMood, isSending, errorMsg, sendMessage, clearUnread } = useNpili();
  const [input, setInput] = useState('');
  const [photoPreviewOpen, setPhotoPreviewOpen] = useState(false);
  const [desktopFullscreen, setDesktopFullscreen] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    clearUnread();
  }, [clearUnread, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isSending]);

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  const moodInfo = MOOD_META[currentMood] || MOOD_META.serena;

  const handleSend = async (presetText?: string) => {
    const text = (presetText ?? input).trim();
    if (!text || isSending) return;
    if (!presetText) {
      setInput('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    }
    await sendMessage(text);
  };

  return (
    <div
      className={`fixed inset-0 z-40 w-full h-[100dvh] flex flex-col overflow-hidden text-left ${
        desktopFullscreen ? 'lg:fixed lg:inset-0 lg:z-50' : 'lg:static lg:inset-auto lg:z-auto lg:h-screen'
      }`}
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Full-Screen Presence Header */}
      <header
        className="w-full border-b shrink-0 pt-[env(safe-area-inset-top)]"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="max-w-4xl mx-auto w-full px-2.5 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="lg:hidden min-w-[44px] min-h-[44px] -ml-1 rounded-xl flex items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 shrink-0 cursor-pointer"
                style={{ color: 'var(--ink-primary)' }}
                aria-label="Voltar ao LifeHub"
              >
                <ArrowLeft size={20} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setPhotoPreviewOpen(true)}
              className="relative w-11 h-11 rounded-full shrink-0 cursor-pointer group"
              aria-label="Ver foto da Npili"
            >
              <span
                className="absolute -inset-1 rounded-full npili-orb-breathe pointer-events-none"
                style={{
                  background: `radial-gradient(circle, ${moodInfo.glow} 0%, transparent 70%)`,
                }}
                aria-hidden="true"
              />
              <img
                src={NPILI_AVATAR_URL}
                alt="Npili"
                className="relative w-full h-full rounded-full object-cover shadow-sm transition-transform duration-200 group-hover:scale-[1.03]"
                style={{ border: `2px solid ${moodInfo.color}` }}
              />
              <span
                className="absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 transition-colors duration-300"
                style={{
                  backgroundColor: isSending ? '#D4B66A' : '#22C55E',
                  borderColor: 'var(--bg-surface)',
                }}
                aria-hidden="true"
              />
            </button>

            <div className="min-w-0">
              <h1
                className="font-display text-base sm:text-lg font-semibold tracking-tight leading-tight truncate"
                style={{ color: 'var(--ink-primary)' }}
              >
                Npili
              </h1>
              <p
                className="text-xs font-medium truncate transition-colors duration-300"
                style={{ color: isSending ? 'var(--accent-gold-strong, #8D6E2A)' : moodInfo.color }}
              >
                {isSending ? 'digitando...' : `online · ${moodInfo.label}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setDesktopFullscreen((prev) => !prev)}
              className="hidden lg:flex min-w-[40px] min-h-[40px] rounded-xl items-center justify-center transition-colors hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--ink-muted)' }}
              title={desktopFullscreen ? 'Mostrar barra lateral' : 'Expandir tela cheia'}
              aria-label={desktopFullscreen ? 'Mostrar barra lateral' : 'Expandir tela cheia'}
            >
              {desktopFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Full-Height Chat Stream */}
      <div
        className="flex-1 min-h-0 overflow-y-auto custom-scrollbar"
        style={{
          background:
            'radial-gradient(circle at top right, color-mix(in srgb, var(--accent-solid) 6%, transparent), transparent 55%)',
        }}
      >
        <div className="max-w-4xl mx-auto w-full px-3 sm:px-6 py-4 sm:py-6 flex flex-col">
          {messages.length === 0 && (
            <>
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-end gap-2 justify-start"
              >
                <img
                  src={NPILI_AVATAR_URL}
                  alt="Npili"
                  className="w-7 h-7 rounded-full object-cover shrink-0 border mb-0.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                />
                <div
                  className="max-w-[85%] sm:max-w-[72%] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[14px] sm:text-[15px] leading-relaxed shadow-xs"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    color: 'var(--ink-primary)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <p>{NPILI_INITIAL_GREETING}</p>
                </div>
              </motion.div>

              <div className="flex flex-wrap gap-2 pl-9 pt-2.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(prompt)}
                    disabled={isSending}
                    className="text-xs sm:text-[13px] px-3.5 py-2 min-h-[40px] rounded-xl border transition-all hover:bg-black/[0.03] dark:hover:bg-white/[0.04] active:scale-[0.98] cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              const prevSameRole = idx > 0 && messages[idx - 1].role === msg.role;
              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'} ${
                    idx === 0 ? '' : prevSameRole ? 'mt-1' : 'mt-3'
                  }`}
                >
                  {!isUser && (
                    <div className="w-7 shrink-0">
                      {!prevSameRole && (
                        <img
                          src={NPILI_AVATAR_URL}
                          alt="Npili"
                          className="w-7 h-7 rounded-full object-cover border mb-0.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                      )}
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[72%] px-3.5 py-2 text-[14px] sm:text-[15px] leading-relaxed whitespace-pre-wrap shadow-xs ${
                      isUser ? 'rounded-2xl rounded-br-md' : 'rounded-2xl rounded-bl-md'
                    }`}
                    style={
                      isUser
                        ? {
                            background: 'var(--silver-chrome)',
                            color: 'var(--accent-ink)',
                          }
                        : {
                            backgroundColor: 'var(--bg-surface-elevated)',
                            color: 'var(--ink-primary)',
                            border: '1px solid var(--border-subtle)',
                          }
                    }
                  >
                    <p>{msg.text}</p>
                    <div className="flex items-center justify-end mt-0.5">
                      <span
                        className="text-[10px] font-data"
                        style={{
                          color: isUser
                            ? 'color-mix(in srgb, var(--accent-ink) 72%, transparent)'
                            : 'var(--ink-muted)',
                        }}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {isSending && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex items-end gap-2 justify-start ${
                messages[messages.length - 1]?.role === 'npili' ? 'mt-1' : 'mt-3'
              }`}
            >
              <div className="w-7 shrink-0">
                {messages[messages.length - 1]?.role !== 'npili' && (
                  <img
                    src={NPILI_AVATAR_URL}
                    alt="Npili"
                    className="w-7 h-7 rounded-full object-cover border mb-0.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  />
                )}
              </div>
              <div
                className="px-4 py-3 rounded-2xl rounded-bl-md flex items-center gap-1.5"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
                aria-label="Npili está digitando"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ backgroundColor: moodInfo.color, animationDelay: '0ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ backgroundColor: moodInfo.color, animationDelay: '140ms' }}
                />
                <span
                  className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ backgroundColor: moodInfo.color, animationDelay: '280ms' }}
                />
              </div>
            </motion.div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="text-xs leading-relaxed px-3 py-2 rounded-xl ml-9 mt-2 max-w-[82%]"
              style={{
                color: 'var(--status-danger)',
                backgroundColor: 'color-mix(in srgb, var(--status-danger) 10%, transparent)',
                border: '1px solid color-mix(in srgb, var(--status-danger) 25%, transparent)',
              }}
            >
              {errorMsg}
            </p>
          )}

          <div ref={endRef} />
        </div>
      </div>

      {/* Pinned Bottom Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="w-full border-t shrink-0 pb-[env(safe-area-inset-bottom)]"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
        }}
      >
        <div className="max-w-4xl mx-auto w-full p-2.5 sm:px-5 sm:py-3 flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              adjustTextareaHeight();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Mensagem para Npili..."
            rows={1}
            className="input-field text-sm sm:text-[15px] py-2.5 resize-none max-h-[132px] flex-1"
            disabled={isSending}
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="btn-primary min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            aria-label="Enviar mensagem"
          >
            <Send size={17} />
          </button>
        </div>
      </form>

      {/* Portrait Lightbox */}
      <AnimatePresence>
        {photoPreviewOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPhotoPreviewOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.92, opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-xs w-full rounded-2xl overflow-hidden shadow-2xl border"
              style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface-elevated)' }}
            >
              <button
                type="button"
                onClick={() => setPhotoPreviewOpen(false)}
                className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center cursor-pointer"
                aria-label="Fechar foto"
              >
                <X size={16} />
              </button>
              <img src={NPILI_AVATAR_URL} alt="Npili" className="w-full aspect-square object-cover" />
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="font-display font-semibold text-base" style={{ color: 'var(--ink-primary)' }}>
                  Npili
                </span>
                <span className="text-xs font-medium" style={{ color: moodInfo.color }}>
                  {moodInfo.label}
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
