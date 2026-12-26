import React, { useState, useEffect } from 'react';
import {
  Home,
  CheckCircle2,
  Target,
  Wallet,
  BarChart3,
  User,
  Sun,
  Moon,
  ListTodo,
  Bell,
  GraduationCap,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import DashboardScreen from './screens/DashboardScreen';
import HabitsScreen from './screens/HabitsScreen';
import FinanceScreen from './screens/FinanceScreen';
import ProfileScreen from './screens/ProfileScreen';
import TasksScreen from './screens/TasksScreen';
import GoalsScreen, { GoalsView } from './screens/GoalsScreen';
import ProgressScreen from './screens/ProgressScreen';
import LearningScreen from './screens/LearningScreen';
import NpiliScreen from './screens/NpiliScreen';
import TaskReminders from './components/TaskReminders';
import NotificationsCenter from './components/NotificationsCenter';
import GlobalSearchModal from './components/GlobalSearchModal';
import PinLockOverlay from './components/PinLockOverlay';
import YearSelector from './components/YearSelector';
import QuickAddFab from './components/QuickAddFab';
import { getUnreadCount } from './lib/notifications';
import { getCustomAvatar } from './lib/imageUpload';
import { hasPinLock } from './lib/privacy';
import { NPILI_AVATAR_URL, MOOD_META } from './lib/npili';
import { useAuth } from './context/AuthContext';
import { useNpili } from './context/NpiliContext';

type TabId = 'home' | 'habits' | 'goals' | 'finances' | 'learning' | 'npili' | 'progress' | 'tasks' | 'profile';

export default function App() {
  const { profile } = useAuth();
  const {
    unreadCount: npiliUnread,
    isSending: npiliSending,
    incomingBanner,
    dismissIncomingBanner,
    setIsChatOpen: setNpiliChatOpen,
  } = useNpili();
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [prevTab, setPrevTab] = useState<TabId>('home');
  const [goalsNav, setGoalsNav] = useState<{ view: GoalsView; seq: number }>({ view: 'goals', seq: 0 });
  const [customAvatar, setCustomAvatar] = useState<string>(() => getCustomAvatar());
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLocked, setIsLocked] = useState<boolean>(() => hasPinLock());
  const [unreadNotifications, setUnreadNotifications] = useState<number>(() => getUnreadCount());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('lifehub_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const syncUnread = () => setUnreadNotifications(getUnreadCount());
    const syncAvatar = () => setCustomAvatar(getCustomAvatar());
    const onOpenNotifications = () => setIsNotificationsOpen(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    const onCustomNavigate = (e: Event) => {
      const custom = e as CustomEvent<string>;
      if (custom.detail) handleNavigate(custom.detail);
    };
    window.addEventListener('lifehub_notifications_updated', syncUnread);
    window.addEventListener('lifehub_avatar_updated', syncAvatar);
    window.addEventListener('lifehub_sync_completed', syncAvatar);
    window.addEventListener('lifehub_open_notifications', onOpenNotifications);
    window.addEventListener('lifehub_navigate', onCustomNavigate);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('lifehub_notifications_updated', syncUnread);
      window.removeEventListener('lifehub_avatar_updated', syncAvatar);
      window.removeEventListener('lifehub_sync_completed', syncAvatar);
      window.removeEventListener('lifehub_open_notifications', onOpenNotifications);
      window.removeEventListener('lifehub_navigate', onCustomNavigate);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('lifehub_theme', theme);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', theme === 'dark' ? '#0D1619' : '#EDF2F3');
      }
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const avatarSrc = customAvatar || profile?.photoUrl || '';

  const handleNavigate = (tab: string) => {
    if (tab === 'mindset') {
      setGoalsNav((prev) => ({ view: 'mindset', seq: prev.seq + 1 }));
      setActiveTab('goals');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (tab === 'goals') {
      setGoalsNav((prev) => ({ view: 'goals', seq: prev.seq + 1 }));
      setActiveTab('goals');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (tab === 'npili' && activeTab !== 'npili') {
      setPrevTab(activeTab);
    }
    setActiveTab(tab as TabId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isNpiliFullScreen = activeTab === 'npili';

  useEffect(() => {
    setNpiliChatOpen(activeTab === 'npili');
  }, [activeTab, setNpiliChatOpen]);

  const primaryTabs: { id: TabId; icon: React.ComponentType<any>; label: string }[] = [
    { id: 'home', icon: Home, label: 'Início' },
    { id: 'habits', icon: CheckCircle2, label: 'Dia a Dia' },
    { id: 'goals', icon: Target, label: 'Vida' },
    { id: 'finances', icon: Wallet, label: 'Finanças' },
    { id: 'learning', icon: GraduationCap, label: 'Estudos' },
  ];

  const secondaryTabs: { id: TabId; icon: React.ComponentType<any>; label: string }[] = [
    { id: 'npili', icon: Sparkles, label: 'Npili' },
    { id: 'tasks', icon: ListTodo, label: 'Tarefas' },
    { id: 'progress', icon: BarChart3, label: 'Desempenho' },
    { id: 'profile', icon: User, label: 'Perfil' },
  ];

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
    >
      <TaskReminders onNavigate={handleNavigate} />
      <NotificationsCenter
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        onNavigate={handleNavigate}
      />
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={handleNavigate}
      />
      {isLocked && <PinLockOverlay onUnlock={() => setIsLocked(false)} />}

      {/* Floating WhatsApp-like Toast when Npili writes while user is on another screen */}
      <AnimatePresence>
        {incomingBanner && !isNpiliFullScreen && (
          <motion.div
            key={incomingBanner.id}
            initial={{ opacity: 0, y: -18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-3 left-3 right-3 sm:left-auto sm:right-6 sm:top-5 sm:w-[360px] z-50"
          >
            <div
              className="rounded-2xl border shadow-xl backdrop-blur-xl p-2.5 flex items-center gap-3"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-surface-elevated) 95%, transparent)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  dismissIncomingBanner();
                  handleNavigate('npili');
                }}
                className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
              >
                <img
                  src={NPILI_AVATAR_URL}
                  alt="Npili"
                  className="w-10 h-10 rounded-full object-cover shrink-0 border-2"
                  style={{ borderColor: (MOOD_META[incomingBanner.mood] || MOOD_META.serena).color }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                      Npili
                    </span>
                    <span className="text-[10px] font-medium shrink-0" style={{ color: (MOOD_META[incomingBanner.mood] || MOOD_META.serena).color }}>
                      agora
                    </span>
                  </div>
                  <p className="text-xs leading-snug line-clamp-2 mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {incomingBanner.text}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={dismissIncomingBanner}
                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Fechar aviso"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Left Sidebar */}
      <aside
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r px-5 py-6 justify-between"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-col gap-8">
          {/* Brand Wordmark */}
          <div className="flex items-center justify-between px-1">
            <button
              onClick={() => handleNavigate('home')}
              className="flex items-center gap-2 font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
              style={{ color: 'var(--ink-primary)' }}
            >
              <img
                src="/assets/aistudio/1798196070800_8ee67c23.jpg"
                alt="Logo LifeHub"
                className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shrink-0 border"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
              <span>LifeHub</span>
            </button>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsSearchOpen(true)}
                className="w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
                aria-label="Buscar"
                title="Busca global (Ctrl+K)"
              >
                <Search size={16} />
              </button>
              <button
                onClick={() => setIsNotificationsOpen(true)}
                className="relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
                aria-label="Notificações"
                title="Notificações e lembretes"
              >
                <Bell size={16} />
                {unreadNotifications > 0 && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full font-data text-[10px] font-bold flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }}
                  >
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>
              <button
                onClick={toggleTheme}
                className="w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--ink-secondary)',
                }}
                aria-label={theme === 'light' ? 'Ativar modo grafite' : 'Ativar modo prata'}
                title={theme === 'light' ? 'Modo Grafite' : 'Modo Prata'}
              >
                {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="flex flex-col gap-1" aria-label="Navegação principal">
            {primaryTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleNavigate(tab.id)}
                  className={`sidebar-nav-btn flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-left whitespace-nowrap cursor-pointer ${
                    isActive ? 'sidebar-nav-btn-active' : ''
                  }`}
                >
                  <Icon size={17} strokeWidth={isActive ? 2.25 : 1.75} className="shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Secondary Navigation */}
          <div className="pt-4 border-t flex flex-col gap-1" style={{ borderColor: 'var(--border-subtle)' }}>
            {secondaryTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleNavigate(tab.id)}
                  className={`sidebar-nav-btn flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-left whitespace-nowrap cursor-pointer ${
                    isActive ? 'sidebar-nav-btn-active' : ''
                  }`}
                >
                  {tab.id === 'npili' ? (
                    <img
                      src={NPILI_AVATAR_URL}
                      alt="Npili"
                      className="w-5 h-5 rounded-full object-cover shrink-0 border"
                      style={{ borderColor: isActive ? 'rgba(255,255,255,0.45)' : 'var(--border-subtle)' }}
                    />
                  ) : (
                    <Icon size={17} strokeWidth={isActive ? 2.25 : 1.75} className="shrink-0" />
                  )}
                  <span className="flex-1 truncate">{tab.label}</span>
                  {tab.id === 'npili' && npiliSending && !isActive && (
                    <span className="text-[10px] font-medium opacity-80 shrink-0">digitando...</span>
                  )}
                  {tab.id === 'npili' && npiliUnread > 0 && !isActive && (
                    <span
                      className="min-w-[18px] h-[18px] px-1 rounded-full font-data text-[10px] font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }}
                    >
                      {npiliUnread > 9 ? '9+' : npiliUnread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer: Active Year & User */}
        <div className="flex flex-col gap-4 pt-5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="px-1">
            <YearSelector />
          </div>
          <button
            onClick={() => handleNavigate('profile')}
            className="flex items-center gap-3 p-2.5 rounded-xl transition-colors text-left cursor-pointer hover:bg-black/5 dark:hover:bg-white/5"
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 overflow-hidden text-xs font-bold"
              style={{
                backgroundColor: 'var(--bg-track)',
                color: 'var(--ink-primary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={profile?.name || 'Perfil'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User size={16} />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                {profile?.name || 'Conta Local'}
              </p>
              <p className="text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                {profile?.email || 'Gerenciar conta'}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (Compact 48px, fits 320px+ with zero overflow; hidden during full-screen Npili chat) */}
      {!isNpiliFullScreen && (
        <header
          className="lg:hidden sticky top-0 z-30 h-12 sm:h-14 px-2.5 sm:px-4 flex items-center justify-between gap-1.5 sm:gap-3 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
        >
        <button
          onClick={() => handleNavigate('home')}
          className="flex items-center gap-1.5 sm:gap-2 font-display text-[15px] sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
          style={{ color: 'var(--ink-primary)' }}
        >
          <img
            src="/assets/aistudio/1798196070800_8ee67c23.jpg"
            alt="Logo LifeHub"
            className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-contain bg-white p-0.5 shrink-0 border"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          <span className="hidden min-[360px]:inline">LifeHub</span>
        </button>

        <YearSelector />

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={() => handleNavigate('npili')}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: npiliSending || npiliUnread > 0 ? '2px solid var(--accent-solid)' : '1px solid var(--border-subtle)',
            }}
            aria-label="Abrir Npili"
            title={npiliSending ? 'Npili digitando...' : 'Conversar com Npili'}
          >
            <img src={NPILI_AVATAR_URL} alt="Npili" className="w-full h-full rounded-full object-cover" />
            {npiliUnread > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full font-data text-[9px] font-bold flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }}
              >
                {npiliUnread > 9 ? '9+' : npiliUnread}
              </span>
            )}
          </button>
          <button
            onClick={() => setIsSearchOpen(true)}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
            aria-label="Buscar"
          >
            <Search size={14} />
          </button>
          <button
            onClick={() => setIsNotificationsOpen(true)}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
            aria-label="Notificações"
          >
            <Bell size={14} />
            {unreadNotifications > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[14px] h-3.5 px-1 rounded-full font-data text-[9px] font-bold flex items-center justify-center"
                style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }}
              >
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>
          <button
            onClick={toggleTheme}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
            aria-label={theme === 'light' ? 'Ativar modo Petróleo & Ouro' : 'Ativar modo Teal & Prata'}
          >
            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
          </button>
          <button
            onClick={() => handleNavigate('profile')}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center overflow-hidden"
            style={{
              backgroundColor: activeTab === 'profile' ? 'var(--accent-solid)' : 'var(--bg-surface)',
              color: activeTab === 'profile' ? 'var(--accent-ink)' : 'var(--ink-secondary)',
              border: '1px solid var(--border-subtle)',
            }}
            aria-label="Perfil"
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={profile?.name || 'Perfil'}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <User size={14} />
            )}
          </button>
        </div>
        </header>
      )}

      {/* Main Responsive Content Viewport */}
      <main
        className={
          isNpiliFullScreen
            ? 'flex-1 min-w-0 w-full p-0 lg:h-screen lg:overflow-hidden'
            : 'flex-1 min-w-0 w-full px-3 sm:px-6 lg:px-10 pt-3.5 sm:pt-5 pb-20 sm:pb-24 lg:py-8'
        }
      >
        <div
          key={activeTab}
          className={isNpiliFullScreen ? 'w-full h-full screen-enter' : 'w-full max-w-6xl mx-auto screen-enter'}
        >
          {activeTab === 'home' && <DashboardScreen onNavigate={handleNavigate} />}
          {activeTab === 'habits' && <HabitsScreen />}
          {activeTab === 'goals' && <GoalsScreen initialView={goalsNav.view} navSeq={goalsNav.seq} />}
          {activeTab === 'finances' && <FinanceScreen />}
          {activeTab === 'learning' && <LearningScreen />}
          {activeTab === 'npili' && <NpiliScreen onBack={() => handleNavigate(prevTab)} />}
          {activeTab === 'progress' && <ProgressScreen onBack={() => handleNavigate('home')} />}
          {activeTab === 'profile' && (
            <ProfileScreen theme={theme} toggleTheme={toggleTheme} onNavigate={handleNavigate} />
          )}
          {activeTab === 'tasks' && <TasksScreen onBack={() => handleNavigate('home')} />}
        </div>
      </main>

      {!isNpiliFullScreen && <QuickAddFab onNavigate={handleNavigate} />}

      {/* Mobile Floating Translucent Navigation Dock */}
      {!isNpiliFullScreen && (
        <nav
          className="lg:hidden fixed bottom-2 left-2 right-2 z-40 rounded-2xl border backdrop-blur-xl px-1 py-1 shadow-lg max-w-lg mx-auto"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface-elevated) 90%, transparent)',
            borderColor: 'var(--border-subtle)',
          }}
          aria-label="Navegação inferior"
        >
          <div className="grid grid-cols-5 items-center gap-0.5">
            {primaryTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => handleNavigate(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-0.5 rounded-xl min-h-[42px] transition-all duration-150 cursor-pointer ${
                    isActive ? 'sidebar-nav-btn-active' : ''
                  }`}
                  style={
                    isActive
                      ? undefined
                      : { color: 'var(--ink-muted)' }
                  }
                >
                  <Icon size={16} strokeWidth={isActive ? 2.25 : 1.75} />
                  <span className="text-[9.5px] font-semibold tracking-tight whitespace-nowrap leading-none">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
