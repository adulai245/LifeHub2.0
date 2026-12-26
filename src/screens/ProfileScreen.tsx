import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronRight,
  LogOut,
  Moon,
  Sun,
  User as UserIcon,
  Trash2,
  Database,
  TrendingUp,
  RotateCcw,
  AlertTriangle,
  Check,
  X,
  Bell,
  GraduationCap,
  Camera,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Copy,
} from 'lucide-react';
import { useAuth, isEmbeddedWebView } from '../context/AuthContext';
import { resetAllData } from '../lib/storage';
import { readAndCompressImageFile, getCustomAvatar, setCustomAvatar } from '../lib/imageUpload';
import {
  isValuesHidden,
  setValuesHidden,
  hasPinLock,
  setPinLock,
  removePinLock,
} from '../lib/privacy';

export default function ProfileScreen({
  theme,
  toggleTheme,
  onNavigate,
}: {
  theme: string;
  toggleTheme: () => void;
  onNavigate?: (tab: string) => void;
}) {
  const {
    user,
    profile,
    isSyncing,
    lastSyncedAt,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resetPassword,
    logout,
    clearAllUserData,
    deleteAccount,
    updateProfileName,
  } = useAuth();
  const [isEditingName, setIsEditingName] = useState(false);
  const [newNameInput, setNewNameInput] = useState(profile?.name || '');
  const [showResetModal, setShowResetModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [resetSuccessToast, setResetSuccessToast] = useState(false);
  const [customAvatar, setCustomAvatarState] = useState<string>(() => getCustomAvatar());
  const [avatarError, setAvatarError] = useState<string>('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string>('');
  const [loginSuccess, setLoginSuccess] = useState<string>('');
  const [copiedAppUrl, setCopiedAppUrl] = useState(false);
  const inEmbeddedWebView = isEmbeddedWebView();

  // Privacy settings
  const [hideValues, setHideValuesState] = useState<boolean>(isValuesHidden);
  const [pinEnabled, setPinEnabledState] = useState<boolean>(hasPinLock);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSaving, setPinSaving] = useState(false);

  useEffect(() => {
    const syncAvatar = () => setCustomAvatarState(getCustomAvatar());
    const syncPrivacy = () => {
      setHideValuesState(isValuesHidden());
      setPinEnabledState(hasPinLock());
    };
    window.addEventListener('lifehub_avatar_updated', syncAvatar);
    window.addEventListener('lifehub_sync_completed', syncAvatar);
    window.addEventListener('lifehub_privacy_changed', syncPrivacy);
    return () => {
      window.removeEventListener('lifehub_avatar_updated', syncAvatar);
      window.removeEventListener('lifehub_sync_completed', syncAvatar);
      window.removeEventListener('lifehub_privacy_changed', syncPrivacy);
    };
  }, []);

  useEffect(() => {
    if (user) {
      setLoginError('');
      setLoginSuccess('');
      setAuthPassword('');
    }
  }, [user]);

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    setLoginError('');
    setLoginSuccess('');
    setIsLoggingIn(true);
    try {
      if (authMode === 'login') {
        await loginWithEmail(authEmail, authPassword);
      } else {
        await registerWithEmail(authName, authEmail, authPassword);
      }
      setAuthPassword('');
    } catch (err: any) {
      setLoginError(
        typeof err?.message === 'string' && err.message.trim()
          ? err.message
          : 'Não foi possível concluir o acesso. Tente novamente.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handlePasswordReset = async () => {
    if (isLoggingIn) return;
    setLoginError('');
    setLoginSuccess('');
    setIsLoggingIn(true);
    try {
      await resetPassword(authEmail);
      setLoginSuccess('Enviamos um link de redefinição para o seu e-mail.');
    } catch (err: any) {
      setLoginError(
        typeof err?.message === 'string' && err.message.trim()
          ? err.message
          : 'Não foi possível enviar o e-mail de redefinição.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isLoggingIn) return;
    setLoginError('');
    setLoginSuccess('');
    setIsLoggingIn(true);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      const msg = typeof err?.message === 'string' && err.message.trim()
        ? err.message
        : 'Não foi possível entrar com Google. Use e-mail e senha acima.';
      setLoginError(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCopyAppUrl = async () => {
    const url = window.location.origin;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedAppUrl(true);
      setTimeout(() => setCopiedAppUrl(false), 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedAppUrl(true);
        setTimeout(() => setCopiedAppUrl(false), 2500);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const handleToggleHideValues = () => {
    const next = !hideValues;
    setValuesHidden(next);
    setHideValuesState(next);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('Digite exatamente 4 números.');
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError('Os dois códigos não coincidem.');
      return;
    }
    setPinSaving(true);
    try {
      const ok = await setPinLock(pinInput);
      if (!ok) {
        setPinError('Não foi possível salvar o PIN.');
        return;
      }
      setPinEnabledState(true);
      setPinInput('');
      setPinConfirm('');
      setShowPinModal(false);
    } finally {
      setPinSaving(false);
    }
  };

  const handleDisablePin = () => {
    removePinLock();
    setPinEnabledState(false);
    setPinInput('');
    setPinConfirm('');
    setPinError('');
    setShowPinModal(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError('');
    setIsUploadingAvatar(true);
    try {
      const dataUrl = await readAndCompressImageFile(file, {
        maxWidth: 512,
        maxHeight: 512,
        quality: 0.85,
      });
      setCustomAvatar(dataUrl);
      setCustomAvatarState(dataUrl);
    } catch (err: any) {
      setAvatarError(err?.message || 'Não foi possível carregar a imagem.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = () => {
    setCustomAvatar('');
    setCustomAvatarState('');
    setAvatarError('');
  };

  const activeAvatar = customAvatar || profile?.photoUrl || '';

  const handleConfirmReset = async () => {
    setIsResetting(true);
    try {
      if (clearAllUserData) {
        await clearAllUserData(true);
      } else {
        resetAllData();
      }
      setShowResetModal(false);
      setResetSuccessToast(true);
      setTimeout(() => setResetSuccessToast(false), 4000);
    } catch (err) {
      console.error('Erro ao resetar dados:', err);
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 text-left max-w-3xl">
      {resetSuccessToast && (
        <div
          className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-semibold"
          style={{ backgroundColor: 'var(--accent-solid)', color: 'var(--accent-ink)' }}
        >
          <Check size={16} />
          <span>Todos os dados foram zerados com sucesso.</span>
        </div>
      )}

      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
          Perfil
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
          Conta, aparência e gerenciamento de dados
        </p>
      </header>

      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarUpload}
        className="hidden"
        aria-label="Selecionar foto de perfil do celular"
      />

      {user && profile ? (
        <section className="silver-surface p-6 flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={isUploadingAvatar}
              className="relative w-20 h-20 rounded-full flex items-center justify-center overflow-hidden cursor-pointer group"
              style={{
                backgroundColor: 'var(--bg-track)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
              aria-label="Trocar foto de perfil"
              title="Trocar foto de perfil"
            >
              {activeAvatar ? (
                <img src={activeAvatar} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <UserIcon size={28} />
              )}
              <span
                className="absolute inset-x-0 bottom-0 h-7 flex items-center justify-center bg-black/55 text-white transition-opacity"
                aria-hidden="true"
              >
                <Camera size={13} />
              </span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="text-[11px] font-medium underline cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {isUploadingAvatar ? 'Salvando...' : 'Trocar foto'}
              </button>
              {customAvatar && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="text-[11px] font-medium underline cursor-pointer"
                  style={{ color: 'var(--status-danger)' }}
                >
                  Remover
                </button>
              )}
            </div>
            {avatarError && (
              <p className="text-[11px] max-w-[160px]" style={{ color: 'var(--status-danger)' }}>
                {avatarError}
              </p>
            )}
          </div>

          <div className="flex flex-col flex-1 min-w-0 w-full gap-1.5">
            <div className="flex items-center justify-center sm:justify-start gap-2.5 flex-wrap">
              {isEditingName ? (
                <div className="flex items-center gap-2 w-full max-w-xs">
                  <input
                    type="text"
                    value={newNameInput}
                    onChange={(e) => setNewNameInput(e.target.value)}
                    className="input-field text-sm py-1.5 px-3"
                    autoFocus
                  />
                  <button
                    onClick={async () => {
                      if (newNameInput.trim() && updateProfileName) {
                        await updateProfileName(newNameInput);
                        setIsEditingName(false);
                      }
                    }}
                    className="btn-primary p-2 rounded-lg cursor-pointer"
                    title="Salvar"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    onClick={() => {
                      setIsEditingName(false);
                      setNewNameInput(profile.name);
                    }}
                    className="btn-secondary p-2 rounded-lg cursor-pointer"
                    title="Cancelar"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="font-display text-xl font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                    {profile.name}
                  </h2>
                  <button
                    onClick={() => {
                      setNewNameInput(profile.name);
                      setIsEditingName(true);
                    }}
                    className="text-xs font-medium underline cursor-pointer"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    Editar nome
                  </button>
                </>
              )}
            </div>

            <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
              {profile.email}
            </p>
            <p className="text-xs pt-1" style={{ color: 'var(--ink-muted)' }}>
              {isSyncing
                ? 'Salvando progresso automaticamente na nuvem...'
                : lastSyncedAt
                  ? `Salvo automaticamente às ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
                  : 'Sincronizado na nuvem'}{' '}
              · Membro desde{' '}
              <span className="font-data">
                {Number.isFinite(new Date(profile.createdAt).getFullYear())
                  ? new Date(profile.createdAt).getFullYear()
                  : new Date().getFullYear()}
              </span>
            </p>
          </div>
        </section>
      ) : (
        <section className="silver-surface p-6 sm:p-8 flex flex-col items-center text-center gap-4">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={isUploadingAvatar}
              className="relative w-20 h-20 rounded-full flex items-center justify-center overflow-hidden cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-track)',
                border: '1px solid var(--border-strong)',
                color: 'var(--ink-primary)',
              }}
              aria-label="Escolher foto de perfil"
              title="Escolher foto do celular"
            >
              {activeAvatar ? (
                <img src={activeAvatar} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <Database size={24} />
              )}
              <span
                className="absolute inset-x-0 bottom-0 h-7 flex items-center justify-center bg-black/55 text-white"
                aria-hidden="true"
              >
                <Camera size={13} />
              </span>
            </button>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="text-xs font-medium underline cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
              >
                {isUploadingAvatar ? 'Salvando...' : activeAvatar ? 'Trocar foto do celular' : 'Enviar foto do celular'}
              </button>
              {customAvatar && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="text-xs font-medium underline cursor-pointer"
                  style={{ color: 'var(--status-danger)' }}
                >
                  Remover
                </button>
              )}
            </div>
            {avatarError && (
              <p className="text-xs" style={{ color: 'var(--status-danger)' }}>
                {avatarError}
              </p>
            )}
          </div>
          <div className="max-w-md">
            <h2 className="font-display text-lg sm:text-xl font-semibold mb-1" style={{ color: 'var(--ink-primary)' }}>
              {authMode === 'login' ? 'Entre na sua conta' : 'Crie sua conta'}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Seu login fica salvo neste aparelho e todo o seu progresso é guardado automaticamente na nuvem.
            </p>
          </div>

          <div className="w-full max-w-sm space-y-3">
            {/* Mode switch */}
            <div
              className="grid grid-cols-2 p-1 rounded-xl"
              style={{
                backgroundColor: 'var(--bg-track)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setLoginError('');
                  setLoginSuccess('');
                }}
                className="py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                style={
                  authMode === 'login'
                    ? {
                        backgroundColor: 'var(--bg-surface-elevated)',
                        color: 'var(--ink-primary)',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                      }
                    : { color: 'var(--ink-muted)' }
                }
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setLoginError('');
                  setLoginSuccess('');
                }}
                className="py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                style={
                  authMode === 'register'
                    ? {
                        backgroundColor: 'var(--bg-surface-elevated)',
                        color: 'var(--ink-primary)',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                      }
                    : { color: 'var(--ink-muted)' }
                }
              >
                Criar conta
              </button>
            </div>

            {/* Email & Password Form (works natively in WebIntoApp/WebView and browsers) */}
            <form onSubmit={handleEmailAuthSubmit} className="space-y-2.5 text-left">
              {authMode === 'register' && (
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--ink-secondary)' }}>
                    Nome
                  </label>
                  <input
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    placeholder="Seu nome"
                    autoComplete="name"
                    required
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--ink-secondary)' }}>
                  E-mail
                </label>
                <input
                  type="email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  inputMode="email"
                  required
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                    Senha
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      onClick={handlePasswordReset}
                      disabled={isLoggingIn}
                      className="text-[11px] font-medium underline cursor-pointer"
                      style={{ color: 'var(--ink-muted)' }}
                    >
                      Esqueci a senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showAuthPassword ? 'text' : 'password'}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder={authMode === 'register' ? 'Mínimo 6 caracteres' : 'Sua senha'}
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    minLength={6}
                    required
                    className="w-full px-3 py-2.5 pr-10 rounded-xl text-sm outline-none"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 cursor-pointer"
                    style={{ color: 'var(--ink-muted)' }}
                    aria-label={showAuthPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showAuthPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="btn-primary w-full py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isLoggingIn
                  ? 'Conectando...'
                  : authMode === 'login'
                    ? 'Entrar com e-mail'
                    : 'Criar conta e salvar progresso'}
              </button>
            </form>

            {loginSuccess && (
              <p
                role="status"
                className="text-xs leading-relaxed text-center px-3 py-2 rounded-lg w-full"
                style={{
                  color: 'var(--status-success, #1E5A60)',
                  backgroundColor: 'color-mix(in srgb, var(--status-success, #1E5A60) 12%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--status-success, #1E5A60) 28%, transparent)',
                }}
              >
                {loginSuccess}
              </p>
            )}

            {loginError && (
              <p
                role="alert"
                className="text-xs leading-relaxed text-center px-3 py-2 rounded-lg w-full"
                style={{
                  color: 'var(--status-danger)',
                  backgroundColor: 'color-mix(in srgb, var(--status-danger) 10%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--status-danger) 25%, transparent)',
                }}
              >
                {loginError}
              </p>
            )}

            <div className="flex items-center gap-2.5 py-0.5">
              <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
              <span className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                ou
              </span>
              <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isLoggingIn}
              className="btn-secondary w-full py-2.5 px-4 rounded-xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span>Entrar com Google</span>
            </button>

            {inEmbeddedWebView && (
              <div
                className="w-full rounded-xl p-2.5 text-left space-y-1.5"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--accent-gold, #B99A4E) 12%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--accent-gold, #B99A4E) 30%, transparent)',
                }}
              >
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
                  No app <strong>WebIntoApp</strong>, use <strong>e-mail e senha</strong> acima — o Google bloqueia login em WebView. Se preferir Google, abra no Chrome.
                </p>
                <button
                  type="button"
                  onClick={handleCopyAppUrl}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg cursor-pointer"
                  style={{
                    color: 'var(--ink-primary)',
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {copiedAppUrl ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedAppUrl ? 'Link copiado!' : 'Copiar link do app'}</span>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Settings */}
      <section className="silver-surface overflow-hidden divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={toggleTheme}
          className="w-full p-4 sm:p-5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3.5">
            {theme === 'light' ? (
              <Sun size={18} style={{ color: 'var(--ink-secondary)' }} />
            ) : (
              <Moon size={18} style={{ color: 'var(--ink-secondary)' }} />
            )}
            <div className="text-left">
              <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                Aparência {theme === 'light' ? 'Teal & Prata' : 'Petróleo & Ouro'}
              </p>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Alternar entre superfície clara e escura
              </p>
            </div>
          </div>
          <div
            className="w-11 h-6 rounded-full flex items-center p-0.5 transition-colors"
            style={{ backgroundColor: theme === 'dark' ? 'var(--accent-solid)' : 'var(--bg-track)' }}
          >
            <div
              className="w-5 h-5 rounded-full transition-transform"
              style={{
                backgroundColor: theme === 'dark' ? 'var(--accent-ink)' : '#FFFFFF',
                transform: theme === 'dark' ? 'translateX(20px)' : 'translateX(0)',
              }}
            />
          </div>
        </button>

        <button
          onClick={() => window.dispatchEvent(new Event('lifehub_open_notifications'))}
          className="w-full p-4 sm:p-5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3.5">
            <Bell size={18} style={{ color: 'var(--ink-secondary)' }} />
            <div className="text-left">
              <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                Notificações e lembretes
              </p>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Ativar alertas automáticos por atividade e horários
              </p>
            </div>
          </div>
          <ChevronRight size={18} style={{ color: 'var(--ink-muted)' }} />
        </button>

        <button
          type="button"
          onClick={handleToggleHideValues}
          className="w-full p-4 sm:p-5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3.5">
            {hideValues ? (
              <EyeOff size={18} style={{ color: 'var(--ink-secondary)' }} />
            ) : (
              <Eye size={18} style={{ color: 'var(--ink-secondary)' }} />
            )}
            <div className="text-left">
              <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                Ocultar valores financeiros
              </p>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                Mascarar saldos e lançamentos na tela inicial, busca e finanças
              </p>
            </div>
          </div>
          <div
            className="w-11 h-6 rounded-full flex items-center p-0.5 transition-colors shrink-0"
            style={{ backgroundColor: hideValues ? 'var(--accent-solid)' : 'var(--bg-track)' }}
          >
            <div
              className="w-5 h-5 rounded-full transition-transform"
              style={{
                backgroundColor: hideValues ? 'var(--accent-ink)' : '#FFFFFF',
                transform: hideValues ? 'translateX(20px)' : 'translateX(0)',
              }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setPinInput('');
            setPinConfirm('');
            setPinError('');
            setShowPinModal(true);
          }}
          className="w-full p-4 sm:p-5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3.5">
            {pinEnabled ? (
              <Lock size={18} style={{ color: 'var(--ink-secondary)' }} />
            ) : (
              <Unlock size={18} style={{ color: 'var(--ink-secondary)' }} />
            )}
            <div className="text-left">
              <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                Bloqueio por PIN (4 dígitos)
              </p>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {pinEnabled
                  ? 'Ativado · protege o acesso ao abrir o aplicativo'
                  : 'Desativado · toque para definir um código local'}
              </p>
            </div>
          </div>
          <span className="text-xs font-medium shrink-0" style={{ color: 'var(--ink-secondary)' }}>
            {pinEnabled ? 'Ativado' : 'Configurar'}
          </span>
        </button>

        {onNavigate && (
          <button
            onClick={() => onNavigate('learning')}
            className="w-full p-4 sm:p-5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3.5">
              <GraduationCap size={18} style={{ color: 'var(--ink-secondary)' }} />
              <div className="text-left">
                <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                  Aprendizado e estudos
                </p>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Caderno de novos temas, módulos e flashcards
                </p>
              </div>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--ink-muted)' }} />
          </button>
        )}

        {onNavigate && (
          <button
            onClick={() => onNavigate('progress')}
            className="w-full p-4 sm:p-5 flex items-center justify-between hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3.5">
              <TrendingUp size={18} style={{ color: 'var(--ink-secondary)' }} />
              <div className="text-left">
                <p className="text-sm font-medium" style={{ color: 'var(--ink-primary)' }}>
                  Desempenho e estatísticas
                </p>
                <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Gráficos detalhados de evolução e XP
                </p>
              </div>
            </div>
            <ChevronRight size={18} style={{ color: 'var(--ink-muted)' }} />
          </button>
        )}
      </section>

      {/* Data Management */}
      <section className="silver-surface p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="max-w-md">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Zerar todos os dados
            </h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Remove hábitos, tarefas, metas e registros financeiros para recomeçar do zero.
            </p>
          </div>
          <button
            onClick={() => setShowResetModal(true)}
            className="btn-secondary py-2 px-4 rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer"
            style={{ color: 'var(--status-danger)' }}
          >
            <RotateCcw size={14} />
            <span>Zerar dados</span>
          </button>
        </div>
      </section>

      {user && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            onClick={logout}
            className="btn-secondary py-2.5 px-5 rounded-xl text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut size={15} />
            <span>Sair da conta</span>
          </button>

          <button
            onClick={() => setShowDeleteAccountModal(true)}
            className="text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:underline"
            style={{ color: 'var(--status-danger)' }}
          >
            <Trash2 size={14} />
            <span>Excluir conta</span>
          </button>
        </div>
      )}

      {/* Modal Zerar Tudo */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5" style={{ color: 'var(--status-danger)' }}>
                <AlertTriangle size={18} />
                <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  Zerar todos os dados?
                </h3>
              </div>
              <button
                onClick={() => setShowResetModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Esta ação apaga hábitos, tarefas, metas, finanças e pontuação de XP para reiniciar do zero.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setShowResetModal(false)}
                className="flex-1 btn-secondary py-2.5 px-4 rounded-xl text-xs cursor-pointer"
                disabled={isResetting}
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmReset}
                disabled={isResetting}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: '#B91C1C' }}
              >
                {isResetting ? 'Limpando...' : 'Sim, zerar tudo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Excluir Conta */}
      {showDeleteAccountModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <div className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
              Excluir conta definitivamente?
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Todos os seus dados e perfil na nuvem serão apagados permanentemente.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setShowDeleteAccountModal(false)}
                className="flex-1 btn-secondary py-2.5 px-4 rounded-xl text-xs cursor-pointer"
                disabled={isDeletingAccount}
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  setIsDeletingAccount(true);
                  try {
                    await deleteAccount();
                    setShowDeleteAccountModal(false);
                  } catch (err) {
                    console.error('Erro ao excluir conta:', err);
                  } finally {
                    setIsDeletingAccount(false);
                  }
                }}
                disabled={isDeletingAccount}
                className="flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: '#B91C1C' }}
              >
                {isDeletingAccount ? 'Excluindo...' : 'Excluir conta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal PIN de Privacidade */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm">
          <form onSubmit={handleSavePin} className="glass-modal max-w-sm w-full p-6 flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lock size={18} style={{ color: 'var(--ink-primary)' }} />
                <h3 className="text-base font-semibold" style={{ color: 'var(--ink-primary)' }}>
                  {pinEnabled ? 'Alterar ou remover PIN' : 'Configurar PIN de 4 dígitos'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                style={{ color: 'var(--ink-muted)' }}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              O código é salvo apenas como hash protegido neste dispositivo e será solicitado sempre que o app abrir.
            </p>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  Novo PIN (4 números)
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="input-field font-data tracking-[0.4em] text-center text-base py-2.5"
                  autoFocus
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
                  Confirmar PIN
                </span>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  value={pinConfirm}
                  onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="input-field font-data tracking-[0.4em] text-center text-base py-2.5"
                />
              </label>

              {pinError && (
                <p className="text-xs font-medium" style={{ color: 'var(--status-danger)' }}>
                  {pinError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="submit"
                disabled={pinSaving}
                className="btn-primary w-full py-2.5 px-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {pinSaving ? 'Salvando...' : pinEnabled ? 'Atualizar PIN' : 'Ativar bloqueio por PIN'}
              </button>
              {pinEnabled && (
                <button
                  type="button"
                  onClick={handleDisablePin}
                  className="btn-secondary w-full py-2.5 px-4 rounded-xl text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--status-danger)' }}
                >
                  Desativar bloqueio por PIN
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
