import React, { useState, useEffect } from 'react';
import {
  Bell,
  X,
  CheckCheck,
  Trash2,
  Plus,
  Volume2,
  VolumeX,
  Inbox,
  SlidersHorizontal,
  Clock,
  Send,
  Smartphone,
} from 'lucide-react';
import ModernTabs from './ModernTabs';
import {
  NotificationSettings,
  NotificationSoundMode,
  NotificationSoundProfiles,
  NotificationEntry,
  CustomReminder,
  SOUND_MODE_LABELS,
  getNotificationSettings,
  saveNotificationSettings,
  getCustomReminders,
  saveCustomReminders,
  getNotificationsLog,
  markNotificationRead,
  markAllNotificationsRead,
  clearNotificationsLog,
  getBrowserPermissionStatus,
  requestBrowserNotificationPermission,
  sendTestNotification,
  previewNotificationSound,
} from '../lib/notifications';

interface NotificationsCenterProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (tab: string) => void;
}

const TARGET_TAB_OPTIONS = [
  { id: 'home', label: 'Início' },
  { id: 'habits', label: 'Dia a Dia' },
  { id: 'tasks', label: 'Tarefas' },
  { id: 'learning', label: 'Aprendizado' },
  { id: 'goals', label: 'Vida / Metas' },
  { id: 'finances', label: 'Finanças' },
  { id: 'mindset', label: 'Mente' },
];

const DAYS_LABELS: Record<CustomReminder['days'], string> = {
  daily: 'Todos os dias',
  weekdays: 'Seg a Sex',
  weekends: 'Sáb e Dom',
};

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Agora';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m atrás`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h atrás`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function ToggleSwitch({ checked, onChange, ariaLabel }: { checked: boolean; onChange: (val: boolean) => void; ariaLabel: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className="w-10 h-5.5 rounded-full p-0.5 flex items-center transition-colors shrink-0 cursor-pointer"
      style={{
        backgroundColor: checked ? 'var(--accent-solid)' : 'var(--bg-track)',
        border: '1px solid var(--border-subtle)',
      }}
    >
      <span
        className="w-4 h-4 rounded-full transition-transform duration-150"
        style={{
          backgroundColor: checked ? 'var(--accent-ink)' : 'var(--ink-muted)',
          transform: checked ? 'translateX(17px)' : 'translateX(0)',
        }}
      />
    </button>
  );
}

export default function NotificationsCenter({ isOpen, onClose, onNavigate }: NotificationsCenterProps) {
  const [tab, setTab] = useState<'inbox' | 'rules' | 'custom'>('rules');
  const [settings, setSettings] = useState<NotificationSettings>(getNotificationSettings);
  const [log, setLog] = useState<NotificationEntry[]>(getNotificationsLog);
  const [reminders, setReminders] = useState<CustomReminder[]>(getCustomReminders);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(getBrowserPermissionStatus);

  // New custom reminder form
  const [remTitle, setRemTitle] = useState('');
  const [remTime, setRemTime] = useState('08:30');
  const [remDays, setRemDays] = useState<CustomReminder['days']>('daily');
  const [remTarget, setRemTarget] = useState('home');

  useEffect(() => {
    const sync = () => {
      setSettings(getNotificationSettings());
      setLog(getNotificationsLog());
      setReminders(getCustomReminders());
      setPermission(getBrowserPermissionStatus());
    };
    sync();
    window.addEventListener('lifehub_notifications_updated', sync);
    return () => window.removeEventListener('lifehub_notifications_updated', sync);
  }, [isOpen]);

  if (!isOpen) return null;

  const unreadCount = log.filter((n) => !n.read).length;

  const updateSetting = <K extends keyof NotificationSettings>(key: K, value: NotificationSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    saveNotificationSettings(next);
  };

  const updateSoundProfile = (key: keyof NotificationSoundProfiles, mode: NotificationSoundMode) => {
    const nextProfiles = { ...settings.soundProfiles, [key]: mode };
    const next = { ...settings, soundProfiles: nextProfiles };
    setSettings(next);
    saveNotificationSettings(next);
    if (mode !== 'silent') {
      previewNotificationSound(mode);
    }
  };

  const handleEnableAll = async (enabled: boolean) => {
    if (enabled && permission === 'default') {
      const res = await requestBrowserNotificationPermission();
      setPermission(res);
    }
    updateSetting('enabled', enabled);
  };

  const handleRequestPermission = async () => {
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    if (res === 'granted') {
      updateSetting('browserPush', true);
    }
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || !remTime) return;
    const newRem: CustomReminder = {
      id: 'rm_' + Date.now(),
      title: remTitle.trim(),
      time: remTime,
      days: remDays,
      targetTab: remTarget,
      enabled: true,
    };
    const next = [newRem, ...reminders];
    setReminders(next);
    saveCustomReminders(next);
    setRemTitle('');
  };

  const handleToggleReminder = (id: string) => {
    const next = reminders.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    setReminders(next);
    saveCustomReminders(next);
  };

  const handleDeleteReminder = (id: string) => {
    const next = reminders.filter((r) => r.id !== id);
    setReminders(next);
    saveCustomReminders(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-modal w-full sm:max-w-lg max-h-[88vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-primary)' }}
            >
              <Bell size={16} />
            </div>
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                Notificações
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {settings.enabled ? 'Ativadas para as atividades selecionadas' : 'Desativadas no momento'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            style={{ color: 'var(--ink-muted)' }}
            aria-label="Fechar notificações"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modern Tabs */}
        <div className="px-5 pt-4">
          <ModernTabs
            tabs={[
              { id: 'rules', label: 'Atividades', icon: SlidersHorizontal },
              { id: 'custom', label: 'Lembretes', icon: Clock, count: reminders.length },
              { id: 'inbox', label: 'Alertas', icon: Inbox, count: unreadCount > 0 ? unreadCount : undefined },
            ]}
            activeTab={tab}
            onChange={setTab}
            size="sm"
            ariaLabel="Seções de notificações"
          />
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto custom-scrollbar flex-1 flex flex-col gap-4">
          {tab === 'rules' && (
            <>
              {/* Master Switch */}
              <div
                className="p-4 rounded-xl border flex items-center justify-between gap-3"
                style={{ backgroundColor: 'var(--bg-track)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    Ativar sistema de notificações
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    Dispara alertas no app e no dispositivo conforme cada atividade
                  </p>
                </div>
                <ToggleSwitch
                  checked={settings.enabled}
                  onChange={handleEnableAll}
                  ariaLabel="Ativar sistema de notificações"
                />
              </div>

              {/* Sound Mode + Per-Activity Ringtones + Vibration + Browser Permission + Test */}
              <div className="flex flex-col gap-3 p-3.5 rounded-xl border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                    {settings.soundEnabled && settings.soundMode !== 'silent' ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    <span>Som das notificações</span>
                  </div>
                  <ToggleSwitch
                    checked={settings.soundEnabled && settings.soundMode !== 'silent'}
                    onChange={(enabled) => {
                      const next: NotificationSettings = {
                        ...settings,
                        soundEnabled: enabled,
                        soundMode: enabled ? (settings.soundMode === 'silent' ? 'ring' : settings.soundMode) : 'silent',
                      };
                      setSettings(next);
                      saveNotificationSettings(next);
                    }}
                    ariaLabel="Ativar som das notificações"
                  />
                </div>

                {settings.soundEnabled && settings.soundMode !== 'silent' && (
                  <div
                    className="flex flex-col gap-2 pt-2 border-t"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <p className="text-[11px] font-medium" style={{ color: 'var(--ink-muted)' }}>
                      Toque diferente por atividade
                    </p>
                    {(
                      [
                        { key: 'habits', label: 'Hábitos' },
                        { key: 'learning', label: 'Estudos' },
                        { key: 'finance', label: 'Finanças' },
                        { key: 'default', label: 'Tarefas / Geral' },
                      ] as { key: keyof NotificationSoundProfiles; label: string }[]
                    ).map((row) => {
                      const value = settings.soundProfiles?.[row.key] || 'ring';
                      return (
                        <div key={row.key} className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                            {row.label}
                          </span>
                          <div className="flex items-center gap-1.5 min-w-0">
                            <select
                              value={value}
                              onChange={(e) => updateSoundProfile(row.key, e.target.value as NotificationSoundMode)}
                              className="input-field text-[11px] py-1 px-2 max-w-[175px]"
                              aria-label={`Toque para ${row.label}`}
                            >
                              {(Object.keys(SOUND_MODE_LABELS) as NotificationSoundMode[]).map((m) => (
                                <option key={m} value={m}>
                                  {SOUND_MODE_LABELS[m]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => previewNotificationSound(value)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                              style={{ backgroundColor: 'var(--bg-track)', color: 'var(--ink-secondary)' }}
                              aria-label={`Ouvir toque de ${row.label}`}
                              title="Ouvir toque"
                            >
                              <Volume2 size={13} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    <Smartphone size={14} />
                    <span>Vibrar dispositivo</span>
                  </div>
                  <ToggleSwitch
                    checked={settings.vibrateEnabled}
                    onChange={(v) => updateSetting('vibrateEnabled', v)}
                    ariaLabel="Vibrar dispositivo"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  {permission === 'default' ? (
                    <button
                      type="button"
                      onClick={handleRequestPermission}
                      className="btn-secondary px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                    >
                      Permitir no sistema
                    </button>
                  ) : (
                    <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {permission === 'granted' ? 'Sistema autorizado para tocar' : 'Alerta ativo no app'}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => sendTestNotification()}
                    className="btn-primary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send size={12} />
                    <span>Testar toque</span>
                  </button>
                </div>
              </div>

              {permission === 'denied' && (
                <p className="text-[11px]" style={{ color: 'var(--status-warning)' }}>
                  As notificações do sistema estão bloqueadas nas configurações do site; som, vibração e alerta interno continuam ativos com o app aberto.
                </p>
              )}

              {/* Activity Rules List */}
              <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {/* Habits */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Hábitos diários</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>No horário de cada hábito pendente</p>
                  </div>
                  <ToggleSwitch checked={settings.habits} onChange={(v) => updateSetting('habits', v)} ariaLabel="Notificar hábitos" />
                </div>

                {/* Tasks */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Tarefas e atrasos</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Alerta tarefas do dia ou vencidas</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="time"
                      value={settings.tasksTime}
                      onChange={(e) => updateSetting('tasksTime', e.target.value)}
                      className="input-field text-xs font-data py-1 px-2 w-[88px]"
                      aria-label="Horário de aviso de tarefas"
                    />
                    <ToggleSwitch checked={settings.tasks} onChange={(v) => updateSetting('tasks', v)} ariaLabel="Notificar tarefas" />
                  </div>
                </div>

                {/* Finance */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Finanças pendentes</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Lembra contas e recebimentos pendentes</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="time"
                      value={settings.financeTime}
                      onChange={(e) => updateSetting('financeTime', e.target.value)}
                      className="input-field text-xs font-data py-1 px-2 w-[88px]"
                      aria-label="Horário de aviso de finanças"
                    />
                    <ToggleSwitch checked={settings.finance} onChange={(v) => updateSetting('finance', v)} ariaLabel="Notificar finanças" />
                  </div>
                </div>

                {/* Goals */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Prazos de metas</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Avisa 7 dias antes do vencimento</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="time"
                      value={settings.goalsTime}
                      onChange={(e) => updateSetting('goalsTime', e.target.value)}
                      className="input-field text-xs font-data py-1 px-2 w-[88px]"
                      aria-label="Horário de aviso de metas"
                    />
                    <ToggleSwitch checked={settings.goals} onChange={(v) => updateSetting('goals', v)} ariaLabel="Notificar metas" />
                  </div>
                </div>

                {/* Vicios milestones */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Marcos de abstinência</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Comemora 24h, 3d, 7d, 30d e além</p>
                  </div>
                  <ToggleSwitch checked={settings.vicios} onChange={(v) => updateSetting('vicios', v)} ariaLabel="Notificar marcos de vícios" />
                </div>

                {/* Learning reminders */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Sessões de aprendizado</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Toca no horário configurado em cada estudo</p>
                  </div>
                  <ToggleSwitch checked={settings.learning} onChange={(v) => updateSetting('learning', v)} ariaLabel="Notificar estudos" />
                </div>

                {/* Morning brief */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Resumo da manhã</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Visão geral dos hábitos e tarefas</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="time"
                      value={settings.morningTime}
                      onChange={(e) => updateSetting('morningTime', e.target.value)}
                      className="input-field text-xs font-data py-1 px-2 w-[88px]"
                      aria-label="Horário do resumo matinal"
                    />
                    <ToggleSwitch checked={settings.morningBrief} onChange={(v) => updateSetting('morningBrief', v)} ariaLabel="Ativar resumo da manhã" />
                  </div>
                </div>

                {/* Evening review */}
                <div className="py-3 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>Revisão noturna</p>
                    <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Lembra o que falta para fechar o dia</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="time"
                      value={settings.eveningTime}
                      onChange={(e) => updateSetting('eveningTime', e.target.value)}
                      className="input-field text-xs font-data py-1 px-2 w-[88px]"
                      aria-label="Horário da revisão noturna"
                    />
                    <ToggleSwitch checked={settings.eveningReview} onChange={(v) => updateSetting('eveningReview', v)} ariaLabel="Ativar revisão noturna" />
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === 'custom' && (
            <>
              <form onSubmit={handleAddReminder} className="flex flex-col gap-2.5 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <input
                  type="text"
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="Ex: Treinar, tomar suplemento, revisar gastos..."
                  className="input-field text-xs"
                  required
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="time"
                    value={remTime}
                    onChange={(e) => setRemTime(e.target.value)}
                    className="input-field text-xs font-data py-2"
                    required
                  />
                  <select
                    value={remDays}
                    onChange={(e) => setRemDays(e.target.value as CustomReminder['days'])}
                    className="input-field text-xs py-2"
                  >
                    <option value="daily">Diário</option>
                    <option value="weekdays">Seg–Sex</option>
                    <option value="weekends">Fim sem.</option>
                  </select>
                  <select
                    value={remTarget}
                    onChange={(e) => setRemTarget(e.target.value)}
                    className="input-field text-xs py-2"
                  >
                    {TARGET_TAB_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn-primary py-2 px-4 rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <Plus size={14} />
                  <span>Adicionar lembrete</span>
                </button>
              </form>

              {reminders.length === 0 ? (
                <p className="text-xs text-center py-6" style={{ color: 'var(--ink-muted)' }}>
                  Nenhum lembrete personalizado criado ainda.
                </p>
              ) : (
                <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {reminders.map((rem) => (
                    <div
                      key={rem.id}
                      className="py-3 flex items-center justify-between gap-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                          {rem.title}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                          <span className="font-data font-medium">{rem.time}</span> · {DAYS_LABELS[rem.days]}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <ToggleSwitch
                          checked={rem.enabled}
                          onChange={() => handleToggleReminder(rem.id)}
                          ariaLabel={`Ativar lembrete ${rem.title}`}
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteReminder(rem.id)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          style={{ color: 'var(--ink-muted)' }}
                          aria-label="Excluir lembrete"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'inbox' && (
            <>
              {log.length > 0 && (
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1 font-medium hover:underline cursor-pointer"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    <CheckCheck size={13} />
                    <span>Marcar todas como lidas</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearNotificationsLog}
                    className="text-xs hover:underline cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                  >
                    Limpar histórico
                  </button>
                </div>
              )}

              {log.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center gap-3">
                  <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                    Nenhum alerta disparado ainda. Ative as notificações na aba Atividades ou envie um teste.
                  </p>
                  <button
                    type="button"
                    onClick={() => sendTestNotification()}
                    className="btn-secondary py-2 px-4 rounded-xl text-xs cursor-pointer"
                  >
                    Enviar notificação de teste
                  </button>
                </div>
              ) : (
                <div className="flex flex-col divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {log.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        markNotificationRead(item.id);
                        if (item.targetTab && onNavigate) {
                          onNavigate(item.targetTab);
                          onClose();
                        }
                      }}
                      className="py-3 px-2 -mx-2 rounded-xl flex items-start justify-between gap-3 text-left hover:bg-black/[0.03] dark:hover:bg-white/[0.03] cursor-pointer"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        opacity: item.read ? 0.65 : 1,
                      }}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold" style={{ color: 'var(--ink-primary)' }}>
                          {item.title}
                        </p>
                        <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                          {item.body}
                        </p>
                      </div>
                      <span className="font-data text-[10px] shrink-0 pt-0.5" style={{ color: 'var(--ink-muted)' }}>
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
