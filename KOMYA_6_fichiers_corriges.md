===== FICHIER : src/hooks/useInstallPrompt.ts =====
import { useState, useEffect } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const useInstallPrompt = () => {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isIOSStandalone = (navigator as any).standalone === true;
    if (isIOSDevice && !isIOSStandalone) {
      setIsIOS(true);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setPromptEvent(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
    setPromptEvent(null);
  };

  return {
    canInstall: !!promptEvent,
    isInstalled,
    isIOS,
    installApp,
  };
};

===== FICHIER : src/components/InstallButton.tsx =====
import { useInstallPrompt } from '../hooks/useInstallPrompt';

export const InstallButton = () => {
  const { canInstall, isInstalled, isIOS, installApp } = useInstallPrompt();

  if (isInstalled || (!canInstall && !isIOS)) return null;

  if (isIOS) {
    return (
      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
        <p className="font-medium mb-1">Installer KOMYA sur iPhone</p>
        <p>
          Appuyez sur l'icône <strong>Partager</strong> (↗️) en bas de Safari,
          puis choisissez <strong>« Sur l'écran d'accueil »</strong>.
        </p>
      </div>
    );
  }

  return (
    <button
      onClick={installApp}
      className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition-colors"
    >
      Installer l'application
    </button>
  );
};
