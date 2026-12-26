import React, { useEffect, useState } from 'react';
import { Bell, X, ArrowRight, Check, AlarmClock } from 'lucide-react';
import {
  checkAndTriggerNotifications,
  NotificationEntry,
  markNotificationRead,
  unlockNotificationAudio,
  snoozeNotification,
  completeNotificationEntity,
} from '../lib/notifications';

interface TaskRemindersProps {
  onNavigate?: (tab: string) => void;
}

export default function TaskReminders({ onNavigate }: TaskRemindersProps) {
  const [activeToast, setActiveToast] = useState<NotificationEntry | null>(null);
  const [actionMsg, setActionMsg] = useState<string>('');

  useEffect(() => {
    checkAndTriggerNotifications();
    const interval = window.setInterval(checkAndTriggerNotifications, 15_000);

    const onTrigger = () => checkAndTriggerNotifications();
    const onFired = (e: Event) => {
      const custom = e as CustomEvent<NotificationEntry>;
      if (custom.detail) {
        setActionMsg('');
        setActiveToast(custom.detail);
      }
    };

    const handleUnlock = () => {
      unlockNotificationAudio();
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('click', handleUnlock);
    };

    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true });
    window.addEventListener('click', handleUnlock, { passive: true });
    window.addEventListener('focus', onTrigger);
    window.addEventListener('lifehub_data_changed', onTrigger);
    window.addEventListener('lifehub_notifications_updated', onTrigger);
    window.addEventListener('lifehub_notification_fired', onFired);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.removeEventListener('click', handleUnlock);
      window.removeEventListener('focus', onTrigger);
      window.removeEventListener('lifehub_data_changed', onTrigger);
      window.removeEventListener('lifehub_notifications_updated', onTrigger);
      window.removeEventListener('lifehub_notification_fired', onFired);
    };
  }, []);

  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => setActiveToast(null), 12_000);
    return () => window.clearTimeout(timer);
  }, [activeToast]);

  if (!activeToast) return null;

  const canCompleteInline =
    Boolean(activeToast.entityId) &&
    (activeToast.entityType === 'habit' ||
      activeToast.entityType === 'task' ||
      activeToast.entityType === 'finance');

  const handleOpen = () => {
    markNotificationRead(activeToast.id);
    if (onNavigate && activeToast.targetTab) {
      onNavigate(activeToast.targetTab);
    }
    setActiveToast(null);
  };

  const handleSnooze = () => {
    snoozeNotification(activeToast, 10);
    setActionMsg('Adiado por 10 minutos.');
    setTimeout(() => {
      setActiveToast(null);
      setActionMsg('');
    }, 900);
  };

  const handleComplete = () => {
    const ok = completeNotificationEntity(activeToast);
    setActionMsg(ok ? 'Concluído!' : 'Já estava concluído.');
    setTimeout(() => {
      setActiveToast(null);
      setActionMsg('');
    }, 900);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 right-4 z-[60] max-w-sm w-[calc(100vw-2rem)] glass-modal p-4 flex items-start gap-3 shadow-2xl"
      style={{ borderColor: 'var(--border-strong)' }}
    >
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--silver-chrome)', color: 'var(--accent-ink)' }}
      >
        <Bell size={16} />
      </div>

      <div className="min-w-0 flex-1 text-left">
        <p className="text-xs font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
          {activeToast.title}
        </p>
        <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--ink-secondary)' }}>
          {actionMsg || activeToast.body}
        </p>

        {!actionMsg && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {canCompleteInline && (
              <button
                type="button"
                onClick={handleComplete}
                className="btn-primary px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Check size={11} strokeWidth={2.5} />
                <span>Concluir agora</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSnooze}
              className="btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <AlarmClock size={11} />
              <span>Adiar 10 min</span>
            </button>
            {activeToast.targetTab && onNavigate && (
              <button
                type="button"
                onClick={handleOpen}
                className="px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
                style={{ color: 'var(--ink-primary)' }}
              >
                <span>Abrir</span>
                <ArrowRight size={11} />
              </button>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setActiveToast(null)}
        className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0 cursor-pointer"
        style={{ color: 'var(--ink-muted)' }}
        aria-label="Fechar notificação"
      >
        <X size={14} />
      </button>
    </div>
  );
}
