import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, getDocs, deleteDoc, query, where } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { resetAllData, seedAbsoluteEverything } from '../lib/storage';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  syncDataToCloud: () => Promise<void>;
  clearAllUserData: (deleteFromCloud?: boolean) => Promise<void>;
  deleteCloudItem: (collectionName: string, id: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateProfileName: (newName: string) => Promise<void>;
}

export interface UserProfile {
  email: string;
  name: string;
  photoUrl: string;
  currency: string;
  financeLimit: number;
  createdAt: number;
  lastLogin: number;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

// Primary top-level collections
const LOCAL_KEYS = {
  habits: 'lifehub_habits',
  tasks: 'lifehub_tasks',
  finances: 'lifehub_finance_transactions',
  financeLimit: 'lifehub_finance_limit',
  vicios: 'lifehub_vicios',
  goals: 'lifehub_goals',
};

// All additional module keys synced to /users/{uid}/app_state/{stateKey}
const APP_STATE_KEYS: { key: string; storageKey: string; isRawString?: boolean }[] = [
  { key: 'learning_items', storageKey: 'lifehub_learning_items' },
  { key: 'learning_sessions', storageKey: 'lifehub_learning_sessions' },
  { key: 'vision_board', storageKey: 'lifehub_vision_board' },
  { key: 'bucket_list', storageKey: 'lifehub_bucket_list' },
  { key: 'journal_entries', storageKey: 'lifehub_journal_entries' },
  { key: 'monthly_reflections', storageKey: 'lifehub_monthly_reflections' },
  { key: 'weekly_reviews', storageKey: 'lifehub_weekly_reviews' },
  { key: 'commitment_manifesto', storageKey: 'lifehub_commitment_manifesto', isRawString: true },
  { key: 'routine_blocks', storageKey: 'lifehub_routine_blocks' },
  { key: 'weekly_plan', storageKey: 'lifehub_weekly_plan_v2' },
  { key: 'shopping_list', storageKey: 'lifehub_shopping_list' },
  { key: 'debts', storageKey: 'lifehub_debts' },
  { key: 'npili_operational_memory', storageKey: 'lifehub_npili_operational_memory' },
  { key: 'npili_messages', storageKey: 'lifehub_npili_messages' },
  { key: 'monthly_budget', storageKey: 'lifehub_monthly_budget', isRawString: true },
  { key: 'focus_sessions', storageKey: 'lifehub_focus_sessions' },
  { key: 'notification_settings', storageKey: 'lifehub_notification_settings' },
  { key: 'custom_reminders', storageKey: 'lifehub_custom_reminders' },
  { key: 'active_year', storageKey: 'lifehub_active_year', isRawString: true },
  { key: 'available_years', storageKey: 'lifehub_available_years' },
];

const MAX_CLOUD_STRING = 880_000;
const CLOUD_MEDIA_PREFIX = 'cloudmedia:';

function safeMediaId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item';
}

function getMimeFromDataUrl(dataUrl: string): string {
  const match = dataUrl.match(/^data:([^;]+);base64,/);
  return (match?.[1] || 'image/jpeg').slice(0, 64);
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: any;
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
    },
    operationType,
    path
  };
  console.warn('Firestore Operation Handled:', JSON.stringify(errInfo));
  return errInfo;
}

export function isEmbeddedWebView(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // Android WebView (used by wrappers like WebIntoApp)
  const isAndroidWV =
    /\bwv\b/i.test(ua) ||
    (/Android/i.test(ua) && /Version\/[\d.]+/i.test(ua) && /Chrome\//i.test(ua) && !/EdgA|OPR|SamsungBrowser/i.test(ua));
  // iOS in-app WebView (WKWebView / UIWebView without Safari token)
  const isIOSWV = /(iPhone|iPod|iPad)/i.test(ua) && !/Safari/i.test(ua);
  return isAndroidWV || isIOSWV;
}

function hasExistingLocalProgress(): boolean {
  try {
    const keys = [
      LOCAL_KEYS.habits,
      LOCAL_KEYS.tasks,
      LOCAL_KEYS.finances,
      LOCAL_KEYS.vicios,
      LOCAL_KEYS.goals,
      'lifehub_debts',
      'lifehub_learning_items',
      'lifehub_journal_entries',
      'lifehub_vision_board',
    ];
    for (const k of keys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return true;
    }
  } catch {
    return false;
  }
  return false;
}

function mapEmailAuthError(error: any): Error & { code?: string } {
  const code = typeof error?.code === 'string' ? error.code : '';
  let message: string;
  switch (code) {
    case 'auth/invalid-email':
      message = 'Digite um endereço de e-mail válido.';
      break;
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      message = 'E-mail ou senha incorretos.';
      break;
    case 'auth/email-already-in-use':
      message = 'Este e-mail já está cadastrado. Use a aba "Entrar".';
      break;
    case 'auth/weak-password':
      message = 'A senha precisa ter pelo menos 6 caracteres.';
      break;
    case 'auth/missing-password':
      message = 'Digite sua senha.';
      break;
    case 'auth/too-many-requests':
      message = 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
      break;
    case 'auth/network-request-failed':
      message = 'Sem conexão com a internet no momento. Verifique sua rede e tente novamente.';
      break;
    case 'auth/operation-not-allowed':
      message =
        'O login por e-mail/senha ainda não está ativado no Firebase. Ative em Authentication → Sign-in method → E-mail/senha.';
      break;
    default:
      message = code
        ? `Não foi possível autenticar (${code}). Tente novamente.`
        : 'Não foi possível autenticar. Tente novamente.';
  }
  const wrapped = new Error(message) as Error & { code?: string };
  wrapped.code = code;
  return wrapped;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const lastSyncedRef = useRef<Map<string, string>>(new Map());
  const userRef = useRef<User | null>(null);
  const profileRef = useRef<UserProfile | null>(null);
  const cloudReadyRef = useRef<boolean>(false);
  const syncingRef = useRef<boolean>(false);
  const pendingSyncRef = useRef<boolean>(false);
  const pendingDisplayNameRef = useRef<string>('');

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged(async (u) => {
      userRef.current = u;
      setUser(u);
      cloudReadyRef.current = false;
      if (u) {
        await loadOrInitProfile(u);
        const hadCloudData = await syncCloudToLocal(u.uid); // Download cloud data first
        cloudReadyRef.current = true;
        if (!hadCloudData) {
          // Brand new account: immediately upload current local progress (or seed) to the cloud
          await syncDataToCloud(u);
        } else {
          setLastSyncedAt(Date.now());
        }
      } else {
        setProfile(null);
        profileRef.current = null;
        setLastSyncedAt(null);
        lastSyncedRef.current.clear();
        pendingSyncRef.current = false;
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  // Intercept data changes for auto-sync with debounce + immediate flush when app goes to background
  useEffect(() => {
    if (!user) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const flushPendingSync = () => {
      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }
      if (pendingSyncRef.current && cloudReadyRef.current) {
        syncDataToCloud();
      }
    };

    const handleLocalSync = () => {
      if ((window as any)._isCloudSyncing) return;
      pendingSyncRef.current = true;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        if (cloudReadyRef.current) {
          syncDataToCloud();
        }
      }, 900);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingSync();
      }
    };

    window.addEventListener('lifehub_data_changed', handleLocalSync);
    window.addEventListener('online', flushPendingSync);
    window.addEventListener('pagehide', flushPendingSync);
    window.addEventListener('beforeunload', flushPendingSync);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('lifehub_data_changed', handleLocalSync);
      window.removeEventListener('online', flushPendingSync);
      window.removeEventListener('pagehide', flushPendingSync);
      window.removeEventListener('beforeunload', flushPendingSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user]);

  const loadOrInitProfile = async (u: User) => {
    try {
      const docRef = doc(db, 'users', u.uid);
      const docSnap = await getDoc(docRef);
      const now = Date.now();
      const pendingName = pendingDisplayNameRef.current.trim();

      if (docSnap.exists()) {
        const p = docSnap.data() as UserProfile;
        p.lastLogin = now;
        const patch: Partial<UserProfile> = { lastLogin: now };
        if (pendingName && (!p.name || p.name === 'Novo Usuário')) {
          p.name = pendingName;
          patch.name = pendingName;
        }
        await setDoc(docRef, patch, { merge: true });
        setProfile(p);
        profileRef.current = p;
      } else {
        const fallbackName = pendingName || u.displayName || (u.email ? u.email.split('@')[0] : 'Novo Usuário');
        const newProfile: UserProfile = {
          email: u.email || '',
          name: fallbackName,
          photoUrl: u.photoURL || '',
          currency: 'XOF',
          financeLimit: Number(localStorage.getItem(LOCAL_KEYS.financeLimit)) || 300000,
          createdAt: now,
          lastLogin: now,
        };
        await setDoc(docRef, newProfile);
        setProfile(newProfile);
        profileRef.current = newProfile;
        // Preserve existing local progress; seed samples only if user has no local data yet
        if (!hasExistingLocalProgress()) {
          seedAbsoluteEverything();
        }
      }
      pendingDisplayNameRef.current = '';
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, 'users');
    }
  };

  const updateProfileName = async (newName: string) => {
    if (!user || !profile) return;
    try {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const updated = { ...profile, name: trimmed };
      const docRef = doc(db, 'users', user.uid);
      await setDoc(docRef, { name: trimmed }, { merge: true });
      setProfile(updated);
      window.dispatchEvent(new Event('lifehub_data_changed'));
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'users');
      throw e;
    }
  };

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const inWebView = isEmbeddedWebView();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      const code = typeof error?.code === 'string' ? error.code : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      console.error('Error logging in with Google', error);
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      let message: string;
      if (code === 'auth/unauthorized-domain') {
        message = host
          ? `O domínio "${host}" ainda não está autorizado no Firebase Auth. Adicione-o em Authentication > Settings > Authorized domains.`
          : 'Este domínio não está autorizado no Firebase Auth. Adicione o endereço do Vercel em Authorized domains.';
      } else if (inWebView) {
        message =
          'O Google bloqueia login dentro de apps WebView (como os gerados pelo WebIntoApp). Abra este link no Chrome e instale o app direto pelo navegador ("Adicionar à tela inicial") para entrar com Google normalmente.';
      } else {
        switch (code) {
          case 'auth/popup-blocked':
            message = 'O navegador bloqueou a janela de login. Permita pop-ups para este site ou abra o LifeHub no Chrome.';
            break;
          case 'auth/operation-not-supported-in-this-environment':
            message = 'Este modo de aplicativo bloqueia login por pop-up. Abra o LifeHub diretamente no Chrome ou Safari para entrar com Google.';
            break;
          case 'auth/network-request-failed':
            message = 'Sem conexão com a internet no momento. Verifique sua rede e tente novamente.';
            break;
          case 'auth/operation-not-allowed':
            message = 'O login com Google não está ativado nas configurações do Firebase Authentication.';
            break;
          default:
            message = code
              ? `Não foi possível entrar com Google (${code}). Tente abrir o LifeHub diretamente no Chrome.`
              : 'Não foi possível entrar com Google. Tente abrir o LifeHub diretamente no Chrome.';
        }
      }
      const wrapped = new Error(message) as Error & { code?: string };
      wrapped.code = code;
      throw wrapped;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail) throw new Error('Digite seu e-mail.');
    if (!password) throw new Error('Digite sua senha.');
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (error: any) {
      console.error('Error logging in with email', error?.code || error);
      throw mapEmailAuthError(error);
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const cleanName = name.trim().slice(0, 80);
    const cleanEmail = email.trim();
    if (!cleanName) throw new Error('Digite seu nome.');
    if (!cleanEmail) throw new Error('Digite seu e-mail.');
    if (password.length < 6) throw new Error('A senha precisa ter pelo menos 6 caracteres.');
    pendingDisplayNameRef.current = cleanName;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
      const docRef = doc(db, 'users', cred.user.uid);
      await setDoc(docRef, { name: cleanName, email: cleanEmail }, { merge: true }).catch(() => {});
      setProfile((prev) => (prev ? { ...prev, name: cleanName, email: cleanEmail } : prev));
    } catch (error: any) {
      pendingDisplayNameRef.current = '';
      console.error('Error registering with email', error?.code || error);
      throw mapEmailAuthError(error);
    }
  };

  const resetPassword = async (email: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail) throw new Error('Digite seu e-mail para receber o link de redefinição.');
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (error: any) {
      console.error('Error sending password reset email', error?.code || error);
      throw mapEmailAuthError(error);
    }
  };

  const logout = async () => {
    cloudReadyRef.current = false;
    pendingSyncRef.current = false;
    await signOut(auth);
  };

  const deleteCloudItem = async (col: string, id: string) => {
    if (!user) return;
    try {
      const docId = `${user.uid}_${String(id)}`;
      const ref = doc(db, col, docId);
      await deleteDoc(ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `${col}/${docId}`));
    } catch (err) {
      console.error(`Erro ao apagar ${col}/${id} na nuvem:`, err);
    }
  };

  const syncDataToCloud = async (explicitUser?: User) => {
    const targetUser = explicitUser || userRef.current;
    if (!targetUser || !cloudReadyRef.current) return;
    if (syncingRef.current) {
      pendingSyncRef.current = true;
      return;
    }
    syncingRef.current = true;
    pendingSyncRef.current = false;
    setIsSyncing(true);
    try {
      const uid = targetUser.uid;
      // 1. Sync & Reconcile habits
      const habits = JSON.parse(localStorage.getItem(LOCAL_KEYS.habits) || '[]');
      const habitLocalIds = new Set(habits.map((h: any) => `${uid}_${String(h.id)}`));
      
      const habitsSnap = await getDocs(query(collection(db, 'habits'), where('userId', '==', uid)))
        .catch(e => { handleFirestoreError(e, OperationType.GET, 'habits'); return { docs: [] } as any; });
      for (const d of habitsSnap.docs) {
        if (!habitLocalIds.has(d.id)) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `habits/${d.id}`));
        }
      }
      for (const h of habits) {
        if (!h.startDate) { h.startDate = '2023-01-01'; } // backwards compatibility
        const cleanId = String(h.id);
        const docId = `${uid}_${cleanId}`;
        const ref = doc(db, 'habits', docId);
        await setDoc(ref, { ...h, id: cleanId, userId: uid, updatedAt: Date.now() }, { merge: true })
          .catch(e => handleFirestoreError(e, OperationType.WRITE, `habits/${docId}`));
      }

      // 2. Sync & Reconcile tasks
      const tasks = JSON.parse(localStorage.getItem(LOCAL_KEYS.tasks) || '[]');
      const taskLocalIds = new Set(tasks.map((t: any) => `${uid}_${String(t.id)}`));
      const tasksSnap = await getDocs(query(collection(db, 'tasks'), where('userId', '==', uid)))
        .catch(e => { handleFirestoreError(e, OperationType.GET, 'tasks'); return { docs: [] } as any; });
      for (const d of tasksSnap.docs) {
        if (!taskLocalIds.has(d.id)) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `tasks/${d.id}`));
        }
      }
      for (const t of tasks) {
        const cleanId = String(t.id);
        const docId = `${uid}_${cleanId}`;
        const ref = doc(db, 'tasks', docId);
        await setDoc(ref, { ...t, id: cleanId, userId: uid, updatedAt: Date.now() }, { merge: true })
          .catch(e => handleFirestoreError(e, OperationType.WRITE, `tasks/${docId}`));
      }

      // 3. Sync & Reconcile finances
      const finances = JSON.parse(localStorage.getItem(LOCAL_KEYS.finances) || '[]');
      const finLocalIds = new Set(finances.map((f: any) => `${uid}_${String(f.id)}`));
      const finSnap = await getDocs(query(collection(db, 'finance_transactions'), where('userId', '==', uid)))
        .catch(e => { handleFirestoreError(e, OperationType.GET, 'finance_transactions'); return { docs: [] } as any; });
      for (const d of finSnap.docs) {
        if (!finLocalIds.has(d.id)) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `finance_transactions/${d.id}`));
        }
      }
      for (const f of finances) {
        const cleanId = String(f.id);
        const docId = `${uid}_${cleanId}`;
        const ref = doc(db, 'finance_transactions', docId);
        await setDoc(ref, { ...f, id: cleanId, userId: uid, updatedAt: Date.now() }, { merge: true })
          .catch(e => handleFirestoreError(e, OperationType.WRITE, `finance_transactions/${docId}`));
      }

      // 4. Sync & Reconcile vicios
      const vicios = JSON.parse(localStorage.getItem(LOCAL_KEYS.vicios) || '[]');
      const vicLocalIds = new Set(vicios.map((v: any) => `${uid}_${String(v.id)}`));
      const vicSnap = await getDocs(query(collection(db, 'vicios'), where('userId', '==', uid)))
        .catch(e => { handleFirestoreError(e, OperationType.GET, 'vicios'); return { docs: [] } as any; });
      for (const d of vicSnap.docs) {
        if (!vicLocalIds.has(d.id)) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `vicios/${d.id}`));
        }
      }
      for (const v of vicios) {
        const cleanId = String(v.id);
        const docId = `${uid}_${cleanId}`;
        const ref = doc(db, 'vicios', docId);
        await setDoc(ref, { ...v, id: cleanId, userId: uid, updatedAt: Date.now() }, { merge: true })
          .catch(e => handleFirestoreError(e, OperationType.WRITE, `vicios/${docId}`));
      }

      // 5. Sync & Reconcile goals
      const goals = JSON.parse(localStorage.getItem(LOCAL_KEYS.goals) || '[]');
      const goalLocalIds = new Set(goals.map((g: any) => `${uid}_${String(g.id)}`));
      const goalSnap = await getDocs(query(collection(db, 'goals'), where('userId', '==', uid)))
        .catch(e => { handleFirestoreError(e, OperationType.GET, 'goals'); return { docs: [] } as any; });
      for (const d of goalSnap.docs) {
        if (!goalLocalIds.has(d.id)) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `goals/${d.id}`));
        }
      }
      for (const g of goals) {
        const cleanId = String(g.id);
        const docId = `${uid}_${cleanId}`;
        const ref = doc(db, 'goals', docId);
        const sanitizedGoal = {
          id: cleanId,
          userId: uid,
          titulo: String(g.titulo || g.title || 'Objetivo'),
          descricao: g.descricao ? String(g.descricao) : '',
          area: g.area ? String(g.area) : (g.category ? String(g.category) : 'saude_fisico'),
          prazo: String(g.prazo || g.targetDate || '2026-12-31'),
          prioridade: ['baixa', 'media', 'alta'].includes(g.prioridade) ? g.prioridade : 'media',
          tipoProgresso: ['milestones', 'manual', 'tarefas', 'financeiro', 'habitos'].includes(g.tipoProgresso) ? g.tipoProgresso : 'milestones',
          progressoAtual: Number.isFinite(Number(g.progressoAtual)) ? Number(g.progressoAtual) : (Number.isFinite(Number(g.progress)) ? Number(g.progress) : 0),
          metaTotal: Number.isFinite(Number(g.metaTotal)) && Number(g.metaTotal) > 0 ? Number(g.metaTotal) : 100,
          milestones: Array.isArray(g.milestones) ? g.milestones.map((m: any, idx: number) => ({
            id: String(m.id || `ms_${Date.now()}_${idx}`),
            titulo: String(m.titulo ?? m.title ?? ''),
            concluida: Boolean(m.concluida ?? m.completed),
            naoCumprida: Boolean(m.naoCumprida),
          })) : [],
          status: g.status ? String(g.status) : 'em_progresso',
          updatedAt: Date.now()
        };
        await setDoc(ref, sanitizedGoal, { merge: true })
          .catch(e => handleFirestoreError(e, OperationType.WRITE, `goals/${docId}`));
      }

      // 6. Sync custom avatar to /users/{uid}/media/avatar
      const customAvatar = localStorage.getItem('lifehub_custom_avatar') || '';
      const avatarCacheKey = `media:avatar`;
      if (lastSyncedRef.current.get(avatarCacheKey) !== customAvatar) {
        const avatarRef = doc(db, 'users', uid, 'media', 'avatar');
        if (customAvatar && customAvatar.startsWith('data:image/') && customAvatar.length <= MAX_CLOUD_STRING) {
          await setDoc(avatarRef, {
            userId: uid,
            id: 'avatar',
            dataUrl: customAvatar,
            mimeType: getMimeFromDataUrl(customAvatar),
            updatedAt: Date.now(),
          }).catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${uid}/media/avatar`));
          lastSyncedRef.current.set(avatarCacheKey, customAvatar);
        } else if (!customAvatar && lastSyncedRef.current.has(avatarCacheKey)) {
          await deleteDoc(avatarRef).catch(e => handleFirestoreError(e, OperationType.DELETE, `users/${uid}/media/avatar`));
          lastSyncedRef.current.set(avatarCacheKey, '');
        }
      }

      // 7. Sync all module app_state documents (extracting Vision Board data URLs into /media)
      const activeVbMediaIds = new Set<string>();
      for (const spec of APP_STATE_KEYS) {
        const raw = localStorage.getItem(spec.storageKey);
        if (raw === null) continue;

        let payload = raw;
        if (spec.key === 'vision_board') {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const sanitizedItems = [];
              for (const item of parsed) {
                const imgUrl = String(item?.imageUrl || '');
                if (imgUrl.startsWith('data:image/') && imgUrl.length <= MAX_CLOUD_STRING) {
                  const mediaId = safeMediaId(`vb_${String(item?.id || Date.now())}`);
                  activeVbMediaIds.add(mediaId);
                  const mediaCacheKey = `media:${mediaId}`;
                  if (lastSyncedRef.current.get(mediaCacheKey) !== imgUrl) {
                    const mediaRef = doc(db, 'users', uid, 'media', mediaId);
                    await setDoc(mediaRef, {
                      userId: uid,
                      id: mediaId,
                      dataUrl: imgUrl,
                      mimeType: getMimeFromDataUrl(imgUrl),
                      updatedAt: Date.now(),
                    }).catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${uid}/media/${mediaId}`));
                    lastSyncedRef.current.set(mediaCacheKey, imgUrl);
                  }
                  sanitizedItems.push({ ...item, imageUrl: `${CLOUD_MEDIA_PREFIX}${mediaId}` });
                } else {
                  sanitizedItems.push(item);
                }
              }
              payload = JSON.stringify(sanitizedItems);
            }
          } catch {
            // keep raw if JSON parse fails
          }
        }

        if (payload.length > MAX_CLOUD_STRING) continue;
        const stateCacheKey = `state:${spec.key}`;
        if (lastSyncedRef.current.get(stateCacheKey) === payload) continue;

        const stateRef = doc(db, 'users', uid, 'app_state', spec.key);
        await setDoc(stateRef, {
          userId: uid,
          key: spec.key,
          payload,
          updatedAt: Date.now(),
        }).catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${uid}/app_state/${spec.key}`));
        lastSyncedRef.current.set(stateCacheKey, payload);
      }

      // Prune deleted Vision Board photos from cloud media (only if vision_board was read)
      if (localStorage.getItem('lifehub_vision_board') !== null) {
        const vbCachedKeys = (Array.from(lastSyncedRef.current.keys()) as string[]).filter((k) => k.startsWith('media:vb_'));
        for (const k of vbCachedKeys) {
          const mediaId = k.slice('media:'.length);
          if (!activeVbMediaIds.has(mediaId)) {
            await deleteDoc(doc(db, 'users', uid, 'media', mediaId))
              .catch(e => handleFirestoreError(e, OperationType.DELETE, `users/${uid}/media/${mediaId}`));
            lastSyncedRef.current.delete(k);
          }
        }
      }

      // Sync profile info if limit changed
      const activeProfile = profileRef.current;
      const limit = Number(localStorage.getItem(LOCAL_KEYS.financeLimit)) || 0;
      if (activeProfile && activeProfile.financeLimit !== limit) {
        const pref = doc(db, 'users', uid);
        await setDoc(pref, { financeLimit: limit }, { merge: true }).catch(e => handleFirestoreError(e, OperationType.WRITE, `users/${uid}`));
        setProfile({ ...activeProfile, financeLimit: limit });
      }
      setLastSyncedAt(Date.now());
    } catch (e) {
      console.error('Error starting sync', e);
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
      if (pendingSyncRef.current && cloudReadyRef.current && userRef.current) {
        syncDataToCloud(userRef.current);
      }
    }
  };

  const syncCloudToLocal = async (uid: string): Promise<boolean> => {
    let hadCloudData = false;
    try {
      (window as any)._isCloudSyncing = true;
      // Habits
      const habitsSnap = await getDocs(query(collection(db, 'habits'), where('userId', '==', uid)));
      const habitsMap = new Map();
      habitsSnap.docs.forEach(d => {
        const data = d.data();
        habitsMap.set(String(data.id), { ...data, id: String(data.id) });
      });
      const habits = Array.from(habitsMap.values());
      if (habits.length > 0) {
        hadCloudData = true;
        localStorage.setItem(LOCAL_KEYS.habits, JSON.stringify(habits));
      }

      // Tasks
      const tasksSnap = await getDocs(query(collection(db, 'tasks'), where('userId', '==', uid)));
      const tasksMap = new Map();
      tasksSnap.docs.forEach(d => {
        const data = d.data();
        tasksMap.set(String(data.id), { ...data, id: String(data.id) });
      });
      const tasks = Array.from(tasksMap.values());
      if (tasks.length > 0) {
        hadCloudData = true;
        localStorage.setItem(LOCAL_KEYS.tasks, JSON.stringify(tasks));
      }

      // Finances
      const finSnap = await getDocs(query(collection(db, 'finance_transactions'), where('userId', '==', uid)));
      const finMap = new Map();
      finSnap.docs.forEach(d => {
        const data = d.data();
        finMap.set(String(data.id), { ...data, id: String(data.id) });
      });
      const finances = Array.from(finMap.values());
      if (finances.length > 0) {
        hadCloudData = true;
        localStorage.setItem(LOCAL_KEYS.finances, JSON.stringify(finances));
      }

      // Vicios
      const vicSnap = await getDocs(query(collection(db, 'vicios'), where('userId', '==', uid)));
      const vicMap = new Map();
      vicSnap.docs.forEach(d => {
        const data = d.data();
        vicMap.set(String(data.id), { ...data, id: String(data.id) });
      });
      const vicios = Array.from(vicMap.values());
      if (vicios.length > 0) {
        hadCloudData = true;
        localStorage.setItem(LOCAL_KEYS.vicios, JSON.stringify(vicios));
      }

      // Goals
      const goalSnap = await getDocs(query(collection(db, 'goals'), where('userId', '==', uid)));
      const goalMap = new Map();
      goalSnap.docs.forEach(d => {
        const data = d.data();
        goalMap.set(String(data.id), { ...data, id: String(data.id) });
      });
      const goals = Array.from(goalMap.values());
      if (goals.length > 0) {
        hadCloudData = true;
        localStorage.setItem(LOCAL_KEYS.goals, JSON.stringify(goals));
      }

      // Pull compressed media (avatar + vision board photos)
      const mediaMap = new Map<string, string>();
      const mediaSnap = await getDocs(collection(db, 'users', uid, 'media'))
        .catch(e => { handleFirestoreError(e, OperationType.GET, `users/${uid}/media`); return { docs: [] } as any; });
      if (mediaSnap.docs.length > 0) hadCloudData = true;
      for (const d of mediaSnap.docs) {
        const data = d.data();
        if (data?.id && typeof data?.dataUrl === 'string') {
          mediaMap.set(String(data.id), data.dataUrl);
          lastSyncedRef.current.set(`media:${String(data.id)}`, data.dataUrl);
        }
      }
      if (mediaMap.has('avatar')) {
        localStorage.setItem('lifehub_custom_avatar', mediaMap.get('avatar') || '');
        window.dispatchEvent(new Event('lifehub_avatar_updated'));
      }

      // Pull all module app_state docs
      const stateSnap = await getDocs(collection(db, 'users', uid, 'app_state'))
        .catch(e => { handleFirestoreError(e, OperationType.GET, `users/${uid}/app_state`); return { docs: [] } as any; });
      if (stateSnap.docs.length > 0) hadCloudData = true;
      const specByKey = new Map(APP_STATE_KEYS.map((s) => [s.key, s]));
      for (const d of stateSnap.docs) {
        const data = d.data();
        const key = String(data?.key || d.id);
        const spec = specByKey.get(key);
        if (!spec || typeof data?.payload !== 'string') continue;
        lastSyncedRef.current.set(`state:${key}`, data.payload);

        if (key === 'vision_board') {
          try {
            const items = JSON.parse(data.payload);
            if (Array.isArray(items)) {
              const restored = items.map((item: any) => {
                const url = String(item?.imageUrl || '');
                if (url.startsWith(CLOUD_MEDIA_PREFIX)) {
                  const mediaId = url.slice(CLOUD_MEDIA_PREFIX.length);
                  return { ...item, imageUrl: mediaMap.get(mediaId) || '' };
                }
                return item;
              });
              localStorage.setItem(spec.storageKey, JSON.stringify(restored));
              continue;
            }
          } catch {
            // fall through
          }
        }

        localStorage.setItem(spec.storageKey, data.payload);
      }

      // Notify notifications center in case settings/reminders updated
      window.dispatchEvent(new Event('lifehub_notifications_updated'));
    } catch (err) {
      console.log('Error syncing cloud to local: ', err);
    } finally {
      (window as any)._isCloudSyncing = false;
      window.dispatchEvent(new Event('lifehub_sync_completed')); // So all screens can reload
    }
    return hadCloudData;
  };

  const clearAllUserData = async (deleteFromCloud = true) => {
    // 1. Zera dados locais
    resetAllData();
    lastSyncedRef.current.clear();

    // 2. Se o usuário estiver autenticado na nuvem, limpa também os documentos no Firestore
    if (deleteFromCloud && user) {
      try {
        const collections = ['habits', 'tasks', 'finance_transactions', 'vicios', 'goals'];
        for (const col of collections) {
          const snap = await getDocs(query(collection(db, col), where('userId', '==', user.uid)))
            .catch(e => { handleFirestoreError(e, OperationType.GET, col); return { docs: [] } as any; });
          for (const d of snap.docs) {
            await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `${col}/${d.id}`));
          }
        }
        const stateSnap = await getDocs(collection(db, 'users', user.uid, 'app_state'))
          .catch(e => { handleFirestoreError(e, OperationType.GET, `users/${user.uid}/app_state`); return { docs: [] } as any; });
        for (const d of stateSnap.docs) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}/app_state/${d.id}`));
        }
        const mediaSnap = await getDocs(collection(db, 'users', user.uid, 'media'))
          .catch(e => { handleFirestoreError(e, OperationType.GET, `users/${user.uid}/media`); return { docs: [] } as any; });
        for (const d of mediaSnap.docs) {
          await deleteDoc(d.ref).catch(e => handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}/media/${d.id}`));
        }
      } catch (err) {
        console.error('Erro ao limpar documentos na nuvem:', err);
      }
    }

    // Dispara eventos para todas as telas re-renderizarem
    window.dispatchEvent(new Event('lifehub_sync_completed'));
  };

  const deleteAccount = async () => {
    if (!user) return;
    try {
       // Delete user profile doc
       await deleteDoc(doc(db, 'users', user.uid)).catch(e => handleFirestoreError(e, OperationType.DELETE, `users/${user.uid}`));
       // Clear local data and cloud collections
       await clearAllUserData(true);
       await user.delete();
       setProfile(null);
       setUser(null);
    } catch (e) {
       console.error("Error deleting account", e);
       throw e;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isSyncing,
        lastSyncedAt,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resetPassword,
        logout,
        syncDataToCloud,
        clearAllUserData,
        deleteCloudItem,
        deleteAccount,
        updateProfileName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
