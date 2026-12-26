import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useTodayStr } from '../lib/dateCounters';
import {
  NpiliMood,
  NpiliMessage,
  NpiliOperationalMemory,
  MOOD_META,
  loadNpiliMessages,
  saveNpiliMessages,
  loadOperationalMemory,
  saveOperationalMemory,
  buildLifeHubContextSummary,
} from '../lib/npili';
import { triggerCompletionHaptic } from '../lib/haptics';

const UNREAD_KEY = 'lifehub_npili_unread_count';
const LAST_PROACTIVE_KEY = 'lifehub_npili_last_proactive_at';

function readNumberStorage(key: string): number {
  try {
    const val = Number(localStorage.getItem(key) || '0');
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function getLatestMood(msgs: NpiliMessage[]): NpiliMood {
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].role === 'npili' && msgs[i].mood && MOOD_META[msgs[i].mood as string]) {
      return msgs[i].mood as NpiliMood;
    }
  }
  return 'serena';
}

function getRandomIdleMs(): number {
  // Between 5 and 11 minutes for unpredictable, natural spontaneous check-ins
  return (5 + Math.random() * 6) * 60_000;
}

export interface IncomingNpiliBanner {
  id: string;
  text: string;
  mood: NpiliMood;
}

interface NpiliContextType {
  messages: NpiliMessage[];
  opMemory: NpiliOperationalMemory;
  currentMood: NpiliMood;
  isSending: boolean;
  errorMsg: string;
  unreadCount: number;
  incomingBanner: IncomingNpiliBanner | null;
  isChatOpen: boolean;
  setIsChatOpen: (open: boolean) => void;
  sendMessage: (text: string) => Promise<void>;
  dismissIncomingBanner: () => void;
  clearUnread: () => void;
}

const NpiliContext = createContext<NpiliContextType | null>(null);

export const NpiliProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile } = useAuth();
  const todayStr = useTodayStr();

  const [messages, setMessages] = useState<NpiliMessage[]>(loadNpiliMessages);
  const [opMemory, setOpMemory] = useState<NpiliOperationalMemory>(loadOperationalMemory);
  const [currentMood, setCurrentMood] = useState<NpiliMood>(() => getLatestMood(loadNpiliMessages()));
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isChatOpen, setIsChatOpenState] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(() => readNumberStorage(UNREAD_KEY));
  const [incomingBanner, setIncomingBanner] = useState<IncomingNpiliBanner | null>(null);

  // Refs to ensure background bursts & proactive timers never read stale state
  const messagesRef = useRef(messages);
  const opMemoryRef = useRef(opMemory);
  const isChatOpenRef = useRef(isChatOpen);
  const unreadCountRef = useRef(unreadCount);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const sessionStartRef = useRef(Date.now());
  const nextProactiveGapRef = useRef(getRandomIdleMs());
  const proactiveTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const profileNameRef = useRef(profile?.name);
  const todayStrRef = useRef(todayStr);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    opMemoryRef.current = opMemory;
  }, [opMemory]);

  useEffect(() => {
    profileNameRef.current = profile?.name;
  }, [profile?.name]);

  useEffect(() => {
    todayStrRef.current = todayStr;
  }, [todayStr]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (proactiveTimerRef.current) window.clearTimeout(proactiveTimerRef.current);
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const persistUnread = useCallback((next: number) => {
    const safe = Math.max(0, next);
    unreadCountRef.current = safe;
    if (mountedRef.current) setUnreadCount(safe);
    try {
      localStorage.setItem(UNREAD_KEY, String(safe));
    } catch {
      // ignore
    }
  }, []);

  const clearUnread = useCallback(() => {
    persistUnread(0);
    if (mountedRef.current) setIncomingBanner(null);
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
  }, [persistUnread]);

  const setIsChatOpen = useCallback(
    (open: boolean) => {
      isChatOpenRef.current = open;
      if (mountedRef.current) setIsChatOpenState(open);
      if (open) {
        clearUnread();
      }
    },
    [clearUnread]
  );

  const dismissIncomingBanner = useCallback(() => {
    if (mountedRef.current) setIncomingBanner(null);
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const syncAll = () => {
      if (inFlightRef.current) return;
      const msgs = loadNpiliMessages();
      messagesRef.current = msgs;
      const mem = loadOperationalMemory();
      opMemoryRef.current = mem;
      if (mountedRef.current) {
        setMessages(msgs);
        setOpMemory(mem);
        setCurrentMood(getLatestMood(msgs));
      }
    };
    window.addEventListener('lifehub_sync_completed', syncAll);
    return () => window.removeEventListener('lifehub_sync_completed', syncAll);
  }, []);

  const showToastForBubble = useCallback((bubble: NpiliMessage, mood: NpiliMood) => {
    if (!mountedRef.current || isChatOpenRef.current) return;
    setIncomingBanner({ id: bubble.id, text: bubble.text, mood });
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setIncomingBanner(null);
    }, 6500);
  }, []);

  const deliverBurst = useCallback(
    async (
      baseHistory: NpiliMessage[],
      burstTexts: string[],
      replyMood: NpiliMood,
      nextOpMem?: any
    ) => {
      if (nextOpMem && typeof nextOpMem === 'object') {
        const prev = opMemoryRef.current;
        const evolved: NpiliOperationalMemory = {
          estadoAtual:
            typeof nextOpMem.estadoAtual === 'string' && nextOpMem.estadoAtual.trim()
              ? nextOpMem.estadoAtual.trim()
              : prev.estadoAtual,
          fatosEstaveis: Array.isArray(nextOpMem.fatosEstaveis)
            ? nextOpMem.fatosEstaveis
            : prev.fatosEstaveis,
          padroesESubtexto: Array.isArray(nextOpMem.padroesESubtexto)
            ? nextOpMem.padroesESubtexto
            : prev.padroesESubtexto,
          diarioNpili: Array.isArray(nextOpMem.diarioNpili)
            ? nextOpMem.diarioNpili
            : prev.diarioNpili,
          updatedAt: Date.now(),
        };
        opMemoryRef.current = evolved;
        saveOperationalMemory(evolved);
        if (mountedRef.current) setOpMemory(evolved);
      }

      if (mountedRef.current) setCurrentMood(replyMood);

      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      let running = [...baseHistory];
      const baseTs = Date.now();
      for (let i = 0; i < burstTexts.length; i++) {
        if (i > 0 && !reduceMotion && mountedRef.current) {
          const delayMs = Math.min(820, Math.max(380, burstTexts[i].length * 15));
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        const bubble: NpiliMessage = {
          id: `nm_${baseTs}_n_${i}`,
          role: 'npili',
          text: burstTexts[i],
          mood: replyMood,
          createdAt: Date.now(),
        };
        running = [...running, bubble];
        messagesRef.current = running;
        saveNpiliMessages(running);

        if (mountedRef.current) {
          setMessages(running);
          if (!isChatOpenRef.current) {
            persistUnread(unreadCountRef.current + 1);
            showToastForBubble(bubble, replyMood);
          }
          if (i === 0) triggerCompletionHaptic('task');
        }
      }
    },
    [persistUnread, showToastForBubble]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || inFlightRef.current) return;

      inFlightRef.current = true;
      if (mountedRef.current) {
        setIsSending(true);
        setErrorMsg('');
      }

      const historySnapshot = messagesRef.current.slice(-36).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const userMsg: NpiliMessage = {
        id: `nm_${Date.now()}_u`,
        role: 'user',
        text,
        createdAt: Date.now(),
      };

      const nextHistory = [...messagesRef.current, userMsg];
      messagesRef.current = nextHistory;
      saveNpiliMessages(nextHistory);
      if (mountedRef.current) setMessages(nextHistory);

      try {
        const res = await fetch('/api/ai/npili', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historySnapshot,
            operationalMemory: opMemoryRef.current,
            lifeContext: buildLifeHubContextSummary(todayStrRef.current, profileNameRef.current),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Caiu tudo aqui por um segundo. Manda de novo.');
        }

        const replyMood: NpiliMood =
          data?.mood && MOOD_META[data.mood] ? (data.mood as NpiliMood) : 'serena';

        const rawBurst: string[] = Array.isArray(data?.messages)
          ? data.messages.map((m: unknown) => String(m || '').trim()).filter(Boolean)
          : String(data?.reply || '')
              .split(/\n{2,}/)
              .map((m) => m.trim())
              .filter(Boolean);

        const burstTexts =
          rawBurst.length > 0
            ? rawBurst.slice(0, 5)
            : [String(data?.reply || '').trim()].filter(Boolean);

        if (burstTexts.length > 0) {
          await deliverBurst(messagesRef.current, burstTexts, replyMood, data?.operationalMemory);
        }
      } catch (err: any) {
        if (mountedRef.current) {
          setErrorMsg(
            typeof err?.message === 'string' && err.message.trim()
              ? err.message
              : 'Caiu tudo aqui. Tenta mandar de novo.'
          );
        }
      } finally {
        inFlightRef.current = false;
        nextProactiveGapRef.current = getRandomIdleMs();
        if (mountedRef.current) setIsSending(false);
      }
    },
    [deliverBurst]
  );

  const triggerProactiveOutreach = useCallback(async () => {
    if (inFlightRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (unreadCountRef.current >= 3) return;

    inFlightRef.current = true;
    try {
      localStorage.setItem(LAST_PROACTIVE_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    if (mountedRef.current) {
      setIsSending(true);
      setErrorMsg('');
    }

    try {
      const localTime = new Date().toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const res = await fetch('/api/ai/npili', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proactive: true,
          localTime,
          history: messagesRef.current.slice(-36).map((m) => ({ role: m.role, text: m.text })),
          operationalMemory: opMemoryRef.current,
          lifeContext: buildLifeHubContextSummary(todayStrRef.current, profileNameRef.current),
        }),
      });

      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));

      const replyMood: NpiliMood =
        data?.mood && MOOD_META[data.mood] ? (data.mood as NpiliMood) : 'curiosa';

      const rawBurst: string[] = Array.isArray(data?.messages)
        ? data.messages.map((m: unknown) => String(m || '').trim()).filter(Boolean)
        : String(data?.reply || '')
            .split(/\n{2,}/)
            .map((m) => m.trim())
            .filter(Boolean);

      const burstTexts = rawBurst.slice(0, 3);
      if (burstTexts.length > 0) {
        await deliverBurst(messagesRef.current, burstTexts, replyMood, data?.operationalMemory);
      }
    } catch {
      // Silent fail for spontaneous background outreach — never show error banners unexpectedly
    } finally {
      inFlightRef.current = false;
      nextProactiveGapRef.current = getRandomIdleMs();
      if (mountedRef.current) setIsSending(false);
    }
  }, [deliverBurst]);

  // Spontaneous ("do nada") background scheduler
  useEffect(() => {
    const evaluateSpontaneous = (delayAfterResumeMs = 0) => {
      if (proactiveTimerRef.current) {
        window.clearTimeout(proactiveTimerRef.current);
        proactiveTimerRef.current = null;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (inFlightRef.current || unreadCountRef.current >= 3) return;

      const now = Date.now();
      // Give initial app startup & cloud sync 20 seconds before considering any spontaneous check-in
      if (now - sessionStartRef.current < 20_000) return;

      const lastProactiveAt = readNumberStorage(LAST_PROACTIVE_KEY);
      if (now - lastProactiveAt < 5 * 60_000) return;

      const list = messagesRef.current;
      const lastMsgAt = list.length > 0 ? list[list.length - 1].createdAt : 0;
      const requiredGap = list.length === 0 ? 150_000 : nextProactiveGapRef.current;
      const refTime = lastMsgAt || sessionStartRef.current;

      if (now - refTime >= requiredGap) {
        if (delayAfterResumeMs > 0) {
          proactiveTimerRef.current = window.setTimeout(() => {
            triggerProactiveOutreach();
          }, delayAfterResumeMs);
        } else {
          triggerProactiveOutreach();
        }
      }
    };

    const intervalId = window.setInterval(() => evaluateSpontaneous(0), 30_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        const naturalDelay = 8_000 + Math.floor(Math.random() * 12_000);
        evaluateSpontaneous(naturalDelay);
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [triggerProactiveOutreach]);

  return (
    <NpiliContext.Provider
      value={{
        messages,
        opMemory,
        currentMood,
        isSending,
        errorMsg,
        unreadCount,
        incomingBanner,
        isChatOpen,
        setIsChatOpen,
        sendMessage,
        dismissIncomingBanner,
        clearUnread,
      }}
    >
      {children}
    </NpiliContext.Provider>
  );
};

export function useNpili(): NpiliContextType {
  const ctx = useContext(NpiliContext);
  if (!ctx) {
    throw new Error('useNpili must be used inside NpiliProvider');
  }
  return ctx;
}
