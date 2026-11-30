import { useEffect, useState } from 'react';

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export default function InstallPrompt() {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [hidden, setHidden] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  if (standalone || hidden) return null;

  return (
    <div className="card">
      <b>📲 Installer KOMYA sur ton téléphone</b>
      <p><small>Pour ouvrir KOMYA comme une vraie application, depuis ton écran d'accueil.</small></p>
      {evt ? (
        <p><button onClick={() => void evt.prompt().then(() => setEvt(null))}>Installer l'application</button></p>
      ) : ios ? (
        <p><small>Sur iPhone : touchez le bouton Partager puis « Sur l'écran d'accueil ».</small></p>
      ) : (
        <p><small>Sur Android : ouvre le menu ⋮ de Chrome (en haut à droite) puis touchez « Installer l'application » ou « Ajouter à l'écran d'accueil ».</small></p>
      )}
      <button className="secondary" onClick={() => setHidden(true)}>Plus tard</button>
    </div>
  );
}
