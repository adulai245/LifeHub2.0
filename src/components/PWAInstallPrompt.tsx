import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, CheckCircle, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallPrompt: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // If already installed in standalone mode or dismissed by user this session, hide
  if (isInstalled || dismissed) {
    return null;
  }

  // If installable via Chromium / Android / Desktop prompt
  if (isInstallable) {
    return (
      <div className="mx-auto w-full max-w-md px-4 sm:px-5 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
        <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-950/80 via-slate-900/90 to-sky-950/80 border border-indigo-500/30 backdrop-blur-md shadow-xl flex items-center justify-between gap-3 text-left">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
              <Smartphone size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-xs font-black text-white truncate">Instalar o LifeHub</h4>
              <p className="text-[10px] text-slate-300 opacity-80 truncate">
                Usar em tela cheia como aplicativo nativo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={install}
              className="px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 active:scale-95 text-white font-extrabold text-[11px] flex items-center gap-1.5 transition-all shadow-md shadow-indigo-950/40"
            >
              <Download size={13} />
              <span>Instalar</span>
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="w-7 h-7 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
              title="Dispensar aviso"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <div className="mx-auto w-full max-w-md px-4 sm:px-5 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-950/80 via-slate-900/90 to-slate-950 border border-indigo-500/30 backdrop-blur-md shadow-xl flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shrink-0">
                <Smartphone size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-black text-white truncate">Instalar no iPhone</h4>
                <p className="text-[10px] text-slate-300 opacity-80 truncate">
                  Toque para fixar na Tela de Início
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => setShowIOSModal(true)}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30 border border-indigo-500/30 font-bold text-[11px] flex items-center gap-1 transition-colors"
              >
                <span>Como Instalar</span>
              </button>
              <button
                onClick={() => setDismissed(true)}
                className="w-7 h-7 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                title="Dispensar aviso"
              >
                <X size={13} />
              </button>
            </div>
          </div>
        </div>

        {/* Modal de Instruções iOS */}
        {showIOSModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
            <div className="glass-card max-w-xs w-full p-5 flex flex-col gap-4 border border-white/10 shadow-2xl text-left">
              <div className="flex justify-between items-center border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                    <Smartphone size={16} />
                  </div>
                  <h4 className="text-sm font-black text-white">Instalar no iOS (Safari)</h4>
                </div>
                <button
                  onClick={() => setShowIOSModal(false)}
                  className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex flex-col gap-3 text-xs text-slate-200">
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                    1
                  </div>
                  <p className="leading-relaxed">
                    Toque no botão de <strong>Compartilhar</strong> <Share size={13} className="inline mx-1 text-sky-400" /> na barra inferior do Safari.
                  </p>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                    2
                  </div>
                  <p className="leading-relaxed">
                    Role para baixo e selecione <strong>"Adicionar à Tela de Início"</strong> <PlusSquare size={13} className="inline mx-1 text-sky-400" />.
                  </p>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                    3
                  </div>
                  <p className="leading-relaxed">
                    Toque em <strong>Adicionar</strong> no canto superior direito para concluir.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowIOSModal(false)}
                className="w-full btn-primary py-2.5 rounded-xl text-xs font-bold mt-1"
              >
                Entendi, Pronto!
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
