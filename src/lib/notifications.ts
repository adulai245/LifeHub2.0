import { getTodayStr, diffDaysBetween, computeElapsedBreakdown, ABSTINENCE_MILESTONES } from './dateCounters';

export type NotificationType =
  | 'habito'
  | 'tarefa'
  | 'financas'
  | 'meta'
  | 'vicio'
  | 'estudo'
  | 'lembrete'
  | 'resumo'
  | 'sistema';

export type NotificationSoundMode = 'ring' | 'habits' | 'learning' | 'finance' | 'chime' | 'silent';

export interface NotificationSoundProfiles {
  habits: NotificationSoundMode;
  learning: NotificationSoundMode;
  finance: NotificationSoundMode;
  default: NotificationSoundMode;
}

export const SOUND_MODE_LABELS: Record<NotificationSoundMode, string> = {
  ring: 'Alarme forte (3 pulsos)',
  habits: 'Pulso energético (Hábitos)',
  learning: 'Sino de foco (Estudos)',
  finance: 'Tilintar metálico (Finanças)',
  chime: 'Toque suave',
  silent: 'Silencioso',
};

export interface NotificationSettings {
  enabled: boolean;
  browserPush: boolean;
  soundEnabled: boolean;
  soundMode: NotificationSoundMode;
  soundProfiles: NotificationSoundProfiles;
  vibrateEnabled: boolean;
  habits: boolean;
  tasks: boolean;
  tasksTime: string;
  finance: boolean;
  financeTime: string;
  goals: boolean;
  goalsTime: string;
  vicios: boolean;
  learning: boolean;
  morningBrief: boolean;
  morningTime: string;
  eveningReview: boolean;
  eveningTime: string;
}

export interface CustomReminder {
  id: string;
  title: string;
  time: string; // HH:mm
  days: 'daily' | 'weekdays' | 'weekends';
  targetTab: string;
  enabled: boolean;
}

export interface NotificationEntry {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  createdAt: string; // ISO
  read: boolean;
  targetTab?: string;
  entityType?: 'habit' | 'task' | 'finance' | 'learning';
  entityId?: string;
}

interface SnoozedNotification {
  id: string;
  fireAtMs: number;
  payload: {
    title: string;
    body: string;
    type: NotificationType;
    targetTab?: string;
    entityType?: 'habit' | 'task' | 'finance' | 'learning';
    entityId?: string;
  };
}

const KEYS = {
  settings: 'lifehub_notification_settings',
  reminders: 'lifehub_custom_reminders',
  log: 'lifehub_notifications_log',
  sent: 'lifehub_notifications_sent_keys',
  snoozed: 'lifehub_notifications_snoozed',
};

export const DEFAULT_SOUND_PROFILES: NotificationSoundProfiles = {
  habits: 'habits',
  learning: 'learning',
  finance: 'finance',
  default: 'ring',
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  browserPush: true,
  soundEnabled: true,
  soundMode: 'ring',
  soundProfiles: { ...DEFAULT_SOUND_PROFILES },
  vibrateEnabled: true,
  habits: true,
  tasks: true,
  tasksTime: '09:00',
  finance: true,
  financeTime: '10:00',
  goals: true,
  goalsTime: '18:00',
  vicios: true,
  learning: true,
  morningBrief: true,
  morningTime: '08:00',
  eveningReview: true,
  eveningTime: '21:00',
};

// Shared AudioContext unlocked on first user gesture so mobile devices actually ring
let sharedAudioCtx: AudioContext | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockNotificationAudio() {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // ignore
  }
}

export function getNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    const parsed = JSON.parse(raw);
    const merged: NotificationSettings = {
      ...DEFAULT_NOTIFICATION_SETTINGS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
      soundProfiles: {
        ...DEFAULT_SOUND_PROFILES,
        ...(parsed?.soundProfiles && typeof parsed.soundProfiles === 'object' ? parsed.soundProfiles : {}),
      },
    };
    // Backwards compatibility if older boolean soundEnabled=false existed
    if (parsed && parsed.soundEnabled === false && !parsed.soundMode) {
      merged.soundMode = 'silent';
    }
    return merged;
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

export function saveNotificationSettings(next: NotificationSettings) {
  localStorage.setItem(KEYS.settings, JSON.stringify(next));
  window.dispatchEvent(new Event('lifehub_notifications_updated'));
  window.dispatchEvent(new Event('lifehub_data_changed'));
}

export function getCustomReminders(): CustomReminder[] {
  try {
    const raw = localStorage.getItem(KEYS.reminders);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomReminders(next: CustomReminder[]) {
  localStorage.setItem(KEYS.reminders, JSON.stringify(next));
  window.dispatchEvent(new Event('lifehub_notifications_updated'));
  window.dispatchEvent(new Event('lifehub_data_changed'));
}

export function getNotificationsLog(): NotificationEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.log);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveNotificationsLog(entries: NotificationEntry[]) {
  localStorage.setItem(KEYS.log, JSON.stringify(entries.slice(0, 60)));
  window.dispatchEvent(new Event('lifehub_notifications_updated'));
}

export function getUnreadCount(): number {
  return getNotificationsLog().filter((n) => !n.read).length;
}

export function markNotificationRead(id: string) {
  const next = getNotificationsLog().map((n) => (n.id === id ? { ...n, read: true } : n));
  saveNotificationsLog(next);
}

export function markAllNotificationsRead() {
  const next = getNotificationsLog().map((n) => ({ ...n, read: true }));
  saveNotificationsLog(next);
}

export function clearNotificationsLog() {
  saveNotificationsLog([]);
}

function getSnoozedQueue(): SnoozedNotification[] {
  try {
    const raw = localStorage.getItem(KEYS.snoozed);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSnoozedQueue(items: SnoozedNotification[]) {
  localStorage.setItem(KEYS.snoozed, JSON.stringify(items.slice(0, 30)));
}

export function snoozeNotification(entry: NotificationEntry, minutes = 10) {
  markNotificationRead(entry.id);
  const queue = getSnoozedQueue();
  queue.push({
    id: 'snz_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    fireAtMs: Date.now() + Math.max(1, minutes) * 60_000,
    payload: {
      title: entry.title,
      body: entry.body,
      type: entry.type,
      targetTab: entry.targetTab,
      entityType: entry.entityType,
      entityId: entry.entityId,
    },
  });
  saveSnoozedQueue(queue);
}

export function completeNotificationEntity(entry: NotificationEntry): boolean {
  const todayStr = getTodayStr();
  try {
    if (entry.entityType === 'habit' && entry.entityId) {
      const habits = safeParseArray('lifehub_habits');
      let changed = false;
      const updated = habits.map((h) => {
        if (String(h?.id) !== String(entry.entityId)) return h;
        const done = Array.isArray(h.datesCompleted) ? h.datesCompleted : [];
        if (done.includes(todayStr)) return h;
        changed = true;
        return { ...h, datesCompleted: [...done, todayStr] };
      });
      if (changed) {
        localStorage.setItem('lifehub_habits', JSON.stringify(updated));
        markNotificationRead(entry.id);
        window.dispatchEvent(new Event('lifehub_sync_completed'));
        window.dispatchEvent(new Event('lifehub_data_changed'));
        return true;
      }
    }

    if (entry.entityType === 'task' && entry.entityId) {
      const tasks = safeParseArray('lifehub_tasks');
      let changed = false;
      const updated = tasks.map((t) => {
        if (String(t?.id) !== String(entry.entityId)) return t;
        changed = true;
        return { ...t, status: 'concluida', dataConclusao: todayStr };
      });
      if (changed) {
        localStorage.setItem('lifehub_tasks', JSON.stringify(updated));
        markNotificationRead(entry.id);
        window.dispatchEvent(new Event('lifehub_sync_completed'));
        window.dispatchEvent(new Event('lifehub_data_changed'));
        return true;
      }
    }

    if (entry.entityType === 'finance' && entry.entityId) {
      const txs = safeParseArray('lifehub_finance_transactions');
      let changed = false;
      const updated = txs.map((tx) => {
        if (String(tx?.id) !== String(entry.entityId)) return tx;
        changed = true;
        return { ...tx, status: 'pago' };
      });
      if (changed) {
        localStorage.setItem('lifehub_finance_transactions', JSON.stringify(updated));
        markNotificationRead(entry.id);
        window.dispatchEvent(new Event('lifehub_sync_completed'));
        window.dispatchEvent(new Event('lifehub_data_changed'));
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

function getSentKeys(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(KEYS.sent);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function markKeySent(key: string) {
  const todayStr = getTodayStr();
  const existing = getSentKeys();
  const pruned: Record<string, boolean> = {};
  Object.keys(existing).forEach((k) => {
    if (k.startsWith(todayStr) || k.startsWith('milestone:')) {
      pruned[k] = true;
    }
  });
  pruned[key] = true;
  localStorage.setItem(KEYS.sent, JSON.stringify(pruned));
}

export function getBrowserPermissionStatus(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return Notification.permission;
  }
}

export function triggerDeviceVibration(pattern: number[] = [260, 110, 260, 110, 420]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // ignore
  }
}

export function getVibrationPatternForType(type: NotificationType): number[] {
  switch (type) {
    case 'habito':
      return [180, 70, 180];
    case 'estudo':
      return [140, 120, 320];
    case 'financas':
      return [90, 60, 90, 60, 220];
    default:
      return [260, 110, 260, 110, 420];
  }
}

export function getSoundModeForType(type: NotificationType, settings: NotificationSettings): NotificationSoundMode {
  if (!settings.soundEnabled || settings.soundMode === 'silent') return 'silent';
  const profiles = settings.soundProfiles || DEFAULT_SOUND_PROFILES;
  if (type === 'habito') return profiles.habits || 'habits';
  if (type === 'estudo') return profiles.learning || 'learning';
  if (type === 'financas') return profiles.finance || 'finance';
  return profiles.default || settings.soundMode || 'ring';
}

/**
 * Plays a distinct synthesized mobile ringtone per activity category via Web Audio API.
 */
export function playNotificationSound(mode: NotificationSoundMode = 'ring') {
  if (mode === 'silent') return;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  try {
    const start = ctx.currentTime + 0.02;

    const scheduleNote = (
      freq: number,
      offsetSec: number,
      durSec: number,
      type: OscillatorType = 'sine',
      peak = 0.24
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start + offsetSec);
      gain.gain.setValueAtTime(0.001, start + offsetSec);
      gain.gain.exponentialRampToValueAtTime(peak, start + offsetSec + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + offsetSec + durSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + offsetSec);
      osc.stop(start + offsetSec + durSec + 0.03);
    };

    if (mode === 'chime') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, start);
      osc.frequency.exponentialRampToValueAtTime(880, start + 0.16);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
      return;
    }

    if (mode === 'habits') {
      // Energetic rising arpeggio: C5 -> E5 -> G5 -> C6
      scheduleNote(523.25, 0.0, 0.16, 'triangle', 0.25);
      scheduleNote(659.25, 0.11, 0.16, 'triangle', 0.25);
      scheduleNote(783.99, 0.22, 0.18, 'triangle', 0.27);
      scheduleNote(1046.5, 0.34, 0.34, 'triangle', 0.3);
      return;
    }

    if (mode === 'learning') {
      // Calm crystalline focus chord: D5 + A5, then F#5 + D6
      scheduleNote(587.33, 0.0, 0.45, 'sine', 0.2);
      scheduleNote(880.0, 0.04, 0.45, 'sine', 0.14);
      scheduleNote(739.99, 0.32, 0.55, 'sine', 0.18);
      scheduleNote(1174.66, 0.36, 0.58, 'sine', 0.13);
      return;
    }

    if (mode === 'finance') {
      // Crisp metallic double ping (vault/coin feel): E6 -> B6, repeated
      scheduleNote(1318.51, 0.0, 0.16, 'sine', 0.2);
      scheduleNote(1975.53, 0.08, 0.28, 'sine', 0.16);
      scheduleNote(1318.51, 0.32, 0.16, 'sine', 0.2);
      scheduleNote(1975.53, 0.4, 0.32, 'sine', 0.18);
      return;
    }

    // 'ring' mode: distinct 3-pulse mobile alert tone (clearly audible)
    const pulses = [
      { t: 0, f1: 784, f2: 1046.5, dur: 0.22 },
      { t: 0.30, f1: 784, f2: 1046.5, dur: 0.22 },
      { t: 0.60, f1: 880, f2: 1174.66, dur: 0.34 },
    ];
    pulses.forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.f1, start + p.t);
      osc.frequency.setValueAtTime(p.f2, start + p.t + 0.09);
      gain.gain.setValueAtTime(0.001, start + p.t);
      gain.gain.exponentialRampToValueAtTime(0.32, start + p.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + p.t + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + p.t);
      osc.stop(start + p.t + p.dur + 0.02);
    });
  } catch {
    // ignore if browser blocks autoplay
  }
}

export function previewNotificationSound(mode: NotificationSoundMode) {
  unlockNotificationAudio();
  playNotificationSound(mode);
  if (mode !== 'silent') {
    const map: Partial<Record<NotificationSoundMode, number[]>> = {
      habits: [180, 70, 180],
      learning: [140, 120, 320],
      finance: [90, 60, 90, 60, 220],
    };
    triggerDeviceVibration(map[mode] || [200, 90, 200]);
  }
}

export function playNotificationChime() {
  playNotificationSound('chime');
}

async function showNativeSystemNotification(entry: NotificationEntry, vibrate: boolean, silent: boolean) {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') {
    return;
  }

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body: entry.body,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag: entry.id,
    silent,
    renotify: true,
    requireInteraction: true,
    data: { targetTab: entry.targetTab || 'home' },
    ...(vibrate ? { vibrate: [260, 110, 260, 110, 420] } : {}),
  };

  // Prefer Service Worker notification so Android/mobile OS rings & vibrates natively
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(entry.title, options);
        return;
      }
    }
  } catch {
    // fall through to window Notification
  }

  try {
    const n = new Notification(entry.title, options);
    n.onclick = () => {
      window.focus();
      if (entry.targetTab) {
        window.dispatchEvent(new CustomEvent('lifehub_navigate', { detail: entry.targetTab }));
      }
      n.close();
    };
  } catch {
    // Some WebViews block new Notification(); in-app toast + audio + vibrate still run
  }
}

export function fireNotification(
  payload: {
    title: string;
    body: string;
    type: NotificationType;
    targetTab?: string;
    entityType?: 'habit' | 'task' | 'finance' | 'learning';
    entityId?: string;
  },
  options?: { forceSound?: boolean; forceBrowser?: boolean; forceVibrate?: boolean }
): NotificationEntry {
  const settings = getNotificationSettings();
  const entry: NotificationEntry = {
    id: 'ntf_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    title: payload.title,
    body: payload.body,
    type: payload.type,
    createdAt: new Date().toISOString(),
    read: false,
    targetTab: payload.targetTab,
    entityType: payload.entityType,
    entityId: payload.entityId,
  };

  const log = getNotificationsLog();
  saveNotificationsLog([entry, ...log]);

  // In-app toast event
  window.dispatchEvent(new CustomEvent('lifehub_notification_fired', { detail: entry }));

  // Sound (distinct profile per activity type: habits, learning, finance, default)
  const resolvedMode = getSoundModeForType(payload.type, settings);
  const effectiveSoundMode: NotificationSoundMode = options?.forceSound
    ? resolvedMode === 'silent'
      ? 'ring'
      : resolvedMode
    : resolvedMode;

  if (effectiveSoundMode !== 'silent') {
    playNotificationSound(effectiveSoundMode);
  }

  // Mobile vibration (distinct pattern per activity type)
  const shouldVibrate = options?.forceVibrate ?? settings.vibrateEnabled;
  if (shouldVibrate) {
    triggerDeviceVibration(getVibrationPatternForType(payload.type));
  }

  // Native OS / Service Worker notification with sound & vibration
  const shouldBrowser = options?.forceBrowser ?? settings.browserPush;
  if (shouldBrowser) {
    void showNativeSystemNotification(entry, shouldVibrate, effectiveSoundMode === 'silent');
  }

  return entry;
}

export function sendTestNotification() {
  unlockNotificationAudio();
  return fireNotification(
    {
      title: 'Teste de toque e vibração',
      body: 'Seus alertas de atividades estão configurados com som e vibração no dispositivo.',
      type: 'sistema',
      targetTab: 'home',
    },
    { forceSound: true, forceBrowser: true, forceVibrate: true }
  );
}

function isTimeReached(targetHHMM: string, now: Date): boolean {
  if (!targetHHMM || !/^\d{2}:\d{2}$/.test(targetHHMM)) return false;
  const [hh, mm] = targetHHMM.split(':').map(Number);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = hh * 60 + mm;
  return nowMinutes >= targetMinutes && nowMinutes < targetMinutes + 60;
}

function safeParseArray(key: string): any[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function checkAndTriggerNotifications() {
  // 0. Always deliver snoozed alerts when their timer expires
  const nowMsGlobal = Date.now();
  const snoozedQueue = getSnoozedQueue();
  if (snoozedQueue.length > 0) {
    const dueSnoozed = snoozedQueue.filter((s) => s.fireAtMs <= nowMsGlobal);
    if (dueSnoozed.length > 0) {
      const remaining = snoozedQueue.filter((s) => s.fireAtMs > nowMsGlobal);
      saveSnoozedQueue(remaining);
      dueSnoozed.forEach((item) => fireNotification(item.payload));
    }
  }

  const settings = getNotificationSettings();
  if (!settings.enabled) return;

  const now = new Date();
  const todayStr = getTodayStr(now);
  const sent = getSentKeys();
  const dayOfWeek = now.getDay();

  // 1. Habits at their scheduled time
  if (settings.habits) {
    const habits = safeParseArray('lifehub_habits');
    habits.forEach((h) => {
      if (!h?.id || !h?.time) return;
      const doneToday = Array.isArray(h.datesCompleted) && h.datesCompleted.includes(todayStr);
      if (doneToday) return;
      const sentKey = `${todayStr}:habit:${h.id}`;
      if (sent[sentKey]) return;
      if (isTimeReached(h.time, now)) {
        markKeySent(sentKey);
        fireNotification({
          title: `Hora do hábito: ${h.name}`,
          body: `Agendado para ${h.time}. Conclua para manter sua sequência.`,
          type: 'habito',
          targetTab: 'habits',
          entityType: 'habit',
          entityId: String(h.id),
        });
      }
    });
  }

  // 2. Tasks due today or overdue
  if (settings.tasks && isTimeReached(settings.tasksTime, now)) {
    const sentKey = `${todayStr}:tasks_due`;
    if (!sent[sentKey]) {
      const tasks = safeParseArray('lifehub_tasks');
      const openTasks = tasks.filter((t) => t?.status !== 'concluida');
      const overdue = openTasks.filter((t) => t?.dueDate && t.dueDate < todayStr);
      const dueToday = openTasks.filter((t) => t?.dueDate && t.dueDate === todayStr);
      if (overdue.length > 0 || dueToday.length > 0) {
        markKeySent(sentKey);
        const parts: string[] = [];
        if (dueToday.length > 0) parts.push(`${dueToday.length} para hoje`);
        if (overdue.length > 0) parts.push(`${overdue.length} atrasada${overdue.length > 1 ? 's' : ''}`);
        const actionable = [...overdue, ...dueToday];
        const singleTask = actionable.length === 1 && actionable[0]?.id ? actionable[0] : null;
        fireNotification({
          title: 'Lembrete de tarefas',
          body: `Você tem ${parts.join(' e ')}.`,
          type: 'tarefa',
          targetTab: 'tasks',
          ...(singleTask ? { entityType: 'task' as const, entityId: String(singleTask.id) } : {}),
        });
      }
    }
  }

  // 3. Pending finance transactions due today or overdue
  if (settings.finance && isTimeReached(settings.financeTime, now)) {
    const sentKey = `${todayStr}:finance_pending`;
    if (!sent[sentKey]) {
      const txs = safeParseArray('lifehub_finance_transactions');
      const pending = txs.filter((t) => t?.status === 'pendente' && t?.date && t.date <= todayStr);
      if (pending.length > 0) {
        const expSum = pending
          .filter((t) => t.type === 'despesa')
          .reduce((s, t) => s + (Number.isFinite(Number(t.amount)) ? Number(t.amount) : 0), 0);
        markKeySent(sentKey);
        const singleTx = pending.length === 1 && pending[0]?.id ? pending[0] : null;
        fireNotification({
          title: `${pending.length} ${pending.length === 1 ? 'lançamento pendente' : 'lançamentos pendentes'}`,
          body:
            expSum > 0
              ? `Total de despesas a confirmar: ${expSum.toLocaleString('pt-BR')}.`
              : 'Confira suas receitas e despesas pendentes na aba Finanças.',
          type: 'financas',
          targetTab: 'finances',
          ...(singleTx ? { entityType: 'finance' as const, entityId: String(singleTx.id) } : {}),
        });
      }
    }
  }

  // 4. Goals nearing deadline (within 7 days)
  if (settings.goals && isTimeReached(settings.goalsTime, now)) {
    const sentKey = `${todayStr}:goals_deadline`;
    if (!sent[sentKey]) {
      const goals = safeParseArray('lifehub_goals');
      const upcoming = goals.filter((g) => {
        const prog = Number(g?.progressoAtual) || 0;
        const meta = Number(g?.metaTotal) || 100;
        if (prog >= meta || !g?.prazo) return false;
        if (g.prazo < todayStr) return false;
        const daysLeft = diffDaysBetween(todayStr, g.prazo);
        return daysLeft <= 7;
      });
      if (upcoming.length > 0) {
        markKeySent(sentKey);
        fireNotification({
          title: 'Meta próxima do prazo',
          body:
            upcoming.length === 1
              ? `“${upcoming[0].titulo}” vence em breve.`
              : `${upcoming.length} metas vencem nos próximos 7 dias.`,
          type: 'meta',
          targetTab: 'goals',
        });
      }
    }
  }

  // 5. Abstinence milestones reached
  if (settings.vicios) {
    const vicios = safeParseArray('lifehub_vicios');
    const nowMs = now.getTime();
    vicios.forEach((v) => {
      if (!v?.id) return;
      const startRef = v.startedAt || v.lastRelapseDate || v.startDate;
      if (!startRef) return;
      const elapsed = computeElapsedBreakdown(startRef, nowMs);
      const reached = [...ABSTINENCE_MILESTONES].reverse().find((m) => elapsed.exactDays >= m.days);
      if (!reached) return;
      const sentKey = `milestone:${v.id}:${reached.days}:${String(startRef).slice(0, 10)}`;
      if (sent[sentKey]) return;
      markKeySent(sentKey);
      fireNotification({
        title: `Marco alcançado: ${reached.title}`,
        body: `Você completou ${reached.label} firme em “${v.name}”.`,
        type: 'vicio',
        targetTab: 'habits',
      });
    });
  }

  // 6. Learning topics scheduled reminders
  if (settings.learning) {
    const learningItems = safeParseArray('lifehub_learning_items');
    learningItems.forEach((item) => {
      if (!item?.id || item?.status !== 'em_estudo' || !item?.reminderTime) return;
      const sentKey = `${todayStr}:learning:${item.id}`;
      if (sent[sentKey]) return;
      if (isTimeReached(item.reminderTime, now)) {
        markKeySent(sentKey);
        fireNotification({
          title: `Hora de estudar: ${item.title}`,
          body: `Lembrete diário às ${item.reminderTime}. Reserve alguns minutos para avançar um tópico.`,
          type: 'estudo',
          targetTab: 'learning',
        });
      }
    });
  }

  // 7. Morning briefing
  if (settings.morningBrief && isTimeReached(settings.morningTime, now)) {
    const sentKey = `${todayStr}:morning_brief`;
    if (!sent[sentKey]) {
      const habits = safeParseArray('lifehub_habits');
      const tasks = safeParseArray('lifehub_tasks').filter((t) => t?.status !== 'concluida');
      markKeySent(sentKey);
      fireNotification({
        title: 'Resumo da manhã',
        body: `${habits.length} hábitos planejados e ${tasks.length} tarefas em aberto para hoje.`,
        type: 'resumo',
        targetTab: 'home',
      });
    }
  }

  // 8. Evening check-in
  if (settings.eveningReview && isTimeReached(settings.eveningTime, now)) {
    const sentKey = `${todayStr}:evening_review`;
    if (!sent[sentKey]) {
      const habits = safeParseArray('lifehub_habits');
      const pendingHabits = habits.filter((h) => !(Array.isArray(h.datesCompleted) && h.datesCompleted.includes(todayStr))).length;
      markKeySent(sentKey);
      fireNotification({
        title: 'Revisão do dia',
        body:
          pendingHabits === 0
            ? 'Todos os hábitos de hoje foram concluídos. Excelente consistência.'
            : `Faltam ${pendingHabits} ${pendingHabits === 1 ? 'hábito' : 'hábitos'} para fechar o dia.`,
        type: 'resumo',
        targetTab: 'habits',
      });
    }
  }

  // 9. Custom activity reminders
  const reminders = getCustomReminders();
  reminders.forEach((rem) => {
    if (!rem.enabled || !rem.time) return;
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    if (rem.days === 'weekdays' && !isWeekday) return;
    if (rem.days === 'weekends' && isWeekday) return;
    const sentKey = `${todayStr}:custom:${rem.id}`;
    if (sent[sentKey]) return;
    if (isTimeReached(rem.time, now)) {
      markKeySent(sentKey);
      fireNotification({
        title: rem.title,
        body: `Lembrete programado para ${rem.time}.`,
        type: 'lembrete',
        targetTab: rem.targetTab || 'home',
      });
    }
  });
}
