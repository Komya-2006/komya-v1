===== FICHIER : src/App.tsx =====
```tsx
import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { callFn } from './lib/functions';
import { logoFull } from './logos';
import AuthScreen from './components/AuthScreen';
import Feed from './components/Feed';
import Reseau from './components/Reseau';
import Challenges from './components/Challenges';
import Resources from './components/Resources';
import Messages from './components/Messages';
import Notifications from './components/Notifications';
import Admin from './components/Admin';
import ProfileForm from './components/ProfileForm';
import PostComposer from './components/PostComposer';
import Legal from './components/Legal';
import Share from './components/Share';
import InstallPrompt from './components/InstallPrompt';
import Onboarding from './components/Onboarding';

type Tab = 'home' | 'network' | 'publier' | 'challenges' | 'resources' | 'messages' | 'notifications' | 'profile' | 'legal' | 'admin';
const TABS: [Tab, string, string][] = [['home', '🏠', 'Accueil'], ['network', '👥', 'Réseau'], ['publier', '➕', 'Publier'], ['challenges', '🎯', 'Défis'], ['resources', '📚', 'Ressources']];

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [tab, setTab] = useState<Tab>('home');
  const [roles, setRoles] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const [resourceId, setResourceId] = useState<string | null>(null);
  const [startOn, setStartOn] = useState<'provider' | null>(null);
  const [resourcesVisited, setResourcesVisited] = useState(false);
  const uid = session?.user.id;

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const refreshUnread = useCallback(async () => {
    if (!uid) return;
    const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null);
    setUnread(count ?? 0);
  }, [uid]);

  useEffect(() => {
    if (!uid) { setRoles([]); setUnread(0); return; }
    void supabase.from('user_roles').select('role').eq('user_id', uid).then(({ data }) => setRoles((data ?? []).map(r => r.role as string)));
    void refreshUnread();
    const ch = supabase.channel(`notif-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => void refreshUnread())
      .subscribe();
    void supabase.rpc('komya_mark_delivered');
    const inbox = supabase.channel(`inbox-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => { if ((payload.new as { sender_id?: string }).sender_id !== uid) void supabase.rpc('komya_mark_delivered'); })
      .subscribe();
    return () => { void supabase.removeChannel(ch); void supabase.removeChannel(inbox); };
  }, [uid, refreshUnread]);

  const clearResource = useCallback(() => { setResourceId(null); setStartOn(null); }, []);
  const openResource = useCallback((id: string) => { setResourceId(id); setTab('resources'); }, []);

  async function deleteAccount() {
    if (!window.confirm('Supprimer définitivement ton compte KOMYA ? Tes publications, commentaires et participations seront perdus. Cette action est irréversible.')) return;
    if (!window.confirm('Dernière confirmation : tu ne pourras plus te connecter avec cet e-mail. Supprimer ?')) return;
    const m = await callFn('delete-account', {});
    if (m) { window.alert('Suppression impossible pour le moment : ' + m); return; }
    await supabase.auth.signOut();
  }

  if (!ready) return <main className="auth"><p>Chargement…</p></main>;
  if (!session || recovery || !uid) return <AuthScreen recovery={recovery} onDone={() => setRecovery(false)} />;

  const staff = roles.length > 0;
  return (
    <>
      <header>
        <img src={logoFull} alt="KOMYA" className="logo" />
        <nav>
          <button className="secondary" aria-label="Messages" onClick={() => setTab('messages')}>💬</button>
          <button className="secondary" aria-label="Notifications" onClick={() => setTab('notifications')}>🔔{unread > 0 ? ` ${unread}` : ''}</button>
          {staff && <button className="secondary" aria-label="Administration" onClick={() => setTab('admin')}>⚙️</button>}
          <button className="secondary" aria-label="Profil" onClick={() => setTab('profile')}>👤</button>
        </nav>
      </header>
      <main className="main">
        <InstallPrompt />
        {tab === 'home' && (
          <>
            <Onboarding userId={uid} resourcesVisited={resourcesVisited} go={(t) => setTab(t as Tab)} />
            <Feed userId={uid} staff={staff} />
          </>
        )}
        {tab === 'network' && <Reseau userId={uid} onOpenResource={openResource} />}
        {tab === 'publier' && (
          <>
            <h2>Publier</h2>
            <PostComposer userId={uid} networkId={null} onPosted={() => { setTab('home'); }} />
            <p><small>Ta publication apparaîtra sur l'accueil. Pour publier dans un réseau, ouvre d'abord ce réseau.</small></p>
          </>
        )}
        {tab === 'challenges' && <Challenges userId={uid} />}
        {tab === 'resources' && <div><Resources userId={uid} initialResource={resourceId} startOn={startOn} onClearInitial={clearResource} /></div>}
        {tab === 'messages' && <Messages userId={uid} />}
        {tab === 'notifications' && <Notifications userId={uid} onChange={() => void refreshUnread()} />}
        {tab === 'admin' && staff && <Admin isAdmin={roles.includes('admin')} />}
        {tab === 'legal' && <Legal />}
        {tab === 'profile' && (
          <>
            <ProfileForm userId={uid} />
            <div className="card">
              <b>🏪 Espace prestataire</b>
              <p><small>Publie tes formations, outils ou services, et suis les accès, les avis et les signalements.</small></p>
              <button onClick={() => { setStartOn('provider'); setTab('resources'); }}>Ouvrir mon espace prestataire</button>
            </div>
            <Share userId={uid} />
            <button className="secondary" onClick={() => setTab('legal')}>Confidentialité et conditions d'utilisation</button>
            <button className="secondary" onClick={() => void supabase.auth.signOut()}>Se déconnecter</button>
            <button className="secondary" onClick={() => void deleteAccount()}>Supprimer mon compte</button>
          </>
        )}
      </main>
      <div className="tabbar">
        {TABS.map(([k, icon, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
            <span style={{ fontSize: 20, display: 'block' }}>{icon}</span>{label}
          </button>
        ))}
      </div>
    </>
  );
}
```

===== FICHIER : src/components/Onboarding.tsx =====
```tsx
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const DISMISS_KEY = 'komya_onboarding_dismissed';

export default function Onboarding({ userId, resourcesVisited, go }: { userId: string; resourcesVisited: boolean; go: (tab: 'profile' | 'publier' | 'challenges' | 'resources') => void }) {
  const [loaded, setLoaded] = useState(false);
  const [profileDone, setProfileDone] = useState(false);
  const [postDone, setPostDone] = useState(false);
  const [challengeDone, setChallengeDone] = useState(false);
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1');

  useEffect(() => {
    let ok = true;
    (async () => {
      const [p, posts, parts] = await Promise.all([
        supabase.from('profiles').select('country,city,sector').eq('id', userId).maybeSingle(),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', userId).is('deleted_at', null),
        supabase.from('challenge_participants').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      ]);
      if (!ok) return;
      const pr = (p.data ?? {}) as Record<string, unknown>;
      setProfileDone(Boolean(pr.country && pr.city && pr.sector));
      setPostDone((posts.count ?? 0) > 0);
      setChallengeDone((parts.count ?? 0) > 0);
      setLoaded(true);
    })();
    return () => { ok = false; };
  }, [userId, resourcesVisited]);

  if (!loaded || dismissed) return null;

  const steps: { done: boolean; label: string; hint: string; tab?: 'profile' | 'publier' | 'challenges' | 'resources' }[] = [
    { done: profileDone, label: 'Complète ton profil', hint: "Pays, ville et secteur d'activité : pour que la communauté te connaisse.", tab: 'profile' },
    { done: postDone, label: 'Publie ta première contribution', hint: "Une question, une expérience ou une réussite : commence les échanges.", tab: 'publier' },
    { done: challengeDone, label: 'Rejoins un défi', hint: "Un défi pratique, c'est le meilleur moyen de faire progresser ton activité.", tab: 'challenges' },
    { done: resourcesVisited, label: 'Consulte une ressource', hint: 'Des guides concrets pour gérer, vendre et organiser ton entreprise.', tab: 'resources' },
  ];

  const doneCount = steps.filter(s => s.done).length;
  if (doneCount === steps.length) return null;

  return (
    <div className="card">
      <b>🚀 Bienvenue sur KOMYA ({doneCount}/{steps.length})</b>
      <p><small>Ensemble, faisons progresser nos entreprises. Voici tes premiers pas :</small></p>
      {steps.map(s => (
        <div key={s.label} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '8px 0' }}>
          <span aria-hidden>{s.done ? '✅' : '⬜'}</span>
          <div style={{ flex: 1 }}>
            <b style={{ textDecoration: s.done ? 'line-through' : undefined }}>{s.label}</b>
            {!s.done && <p style={{ margin: '2px 0' }}><small>{s.hint}</small></p>}
          </div>
          {!s.done && s.tab && <button className="secondary" onClick={() => go(s.tab!)}>Y aller</button>}
        </div>
      ))}
      <button className="secondary" onClick={() => { localStorage.setItem(DISMISS_KEY, '1'); setDismissed(true); }}>Masquer cette liste</button>
    </div>
  );
}
```

===== FICHIER : src/components/InstallPrompt.tsx =====
```tsx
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
```

===== FICHIER : src/components/AuthScreen.tsx =====
```tsx
import type { FormEvent } from 'react';
import { useState } from 'react';
import { logoIcon } from '../logos';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type Mode = 'login' | 'signup' | 'forgot';

export default function AuthScreen({ recovery, onDone }: { recovery: boolean; onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(''); setMsg(''); setBusy(true);
    try {
      if (recovery) {
        if (password.length < 8) throw new Error('8 caractères minimum.');
        const { error: err } = await supabase.auth.updateUser({ password });
        if (err) throw err;
        setMsg('Mot de passe mis à jour.'); onDone();
      } else if (mode === 'forgot') {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        if (err) throw err;
        setMsg('Si ce compte existe, un e-mail de réinitialisation a été envoyé.');
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Mot de passe : 8 caractères minimum.');
        const { data, error: err } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: window.location.origin },
        });
        if (err) throw err;
        if (data.session) {
          setMsg('Bienvenue sur KOMYA ! Ton compte est prêt.');
        } else {
          setMsg('Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse.');
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
    } catch (err) {
      setError(frError(err));
    } finally { setBusy(false); }
  }

  return (
    <main className="auth">
      <form className="card" onSubmit={e => void submit(e)}>
        <img src={logoIcon} alt="KOMYA" width={72} height={72} />
        <small>CONNECTER · PARTAGER · DÉVELOPPER</small>
        <h1>{recovery ? 'Nouveau mot de passe' : 'Bienvenue sur KOMYA'}</h1>
        {!recovery && mode === 'signup' && (
          <input aria-label="Ton nom" placeholder="Ton nom" required maxLength={80} value={name} onChange={e => setName(e.target.value)} />
        )}
        {!recovery && (
          <input aria-label="Adresse e-mail" placeholder="Adresse e-mail" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
        )}
        {mode !== 'forgot' && (
          <input aria-label="Mot de passe" placeholder="Mot de passe (8 caractères minimum)" type="password" required value={password} onChange={e => setPassword(e.target.value)} />
        )}
        <button disabled={busy}>
          {recovery ? 'Enregistrer' : mode === 'login' ? 'Se connecter' : mode === 'signup' ? 'Créer mon compte' : 'Envoyer le lien'}
        </button>
        {!recovery && (
          <>
            {mode !== 'login' && <button type="button" className="secondary" onClick={() => setMode('login')}>J'ai déjà un compte</button>}
            {mode !== 'signup' && <button type="button" className="secondary" onClick={() => setMode('signup')}>Créer un compte</button>}
            {mode === 'login' && <button type="button" className="secondary" onClick={() => setMode('forgot')}>Mot de passe oublié</button>}
          </>
        )}
        {msg && <p role="status">{msg}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  );
}
```

===== FICHIER : src/components/Notifications.tsx =====
```tsx
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';

type N = { id: string; title: string; body: string | null; kind: string; created_at: string; read_at: string | null };

const PICTOS: Record<string, string> = {
  comment: '💬', reply: '💬', reaction: '👍', like: '👍',
  challenge: '🎯', challenge_new: '🎯', challenge_completed: '🏁',
  announcement: '📢', pin: '📌', network: '👥', message: '✉️',
  live: '🔴', system: '📢',
};

export default function Notifications({ userId, onChange }: { userId: string; onChange: () => void }) {
  const [list, setList] = useState<N[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('notifications').select('id,title,body,kind,created_at,read_at')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(50);
    if (err) setError(frError(err)); else setList((data ?? []) as N[]);
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function markRead(id?: string) {
    let q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', userId).is('read_at', null);
    if (id) q = q.eq('id', id);
    const { error: err } = await q;
    if (err) setError(frError(err)); else { void load(); onChange(); }
  }

  return (
    <>
      <h2>Notifications</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {list.some(n => !n.read_at) && <button className="secondary" onClick={() => void markRead()}>Tout marquer comme lu</button>}
      {list.length === 0 && <p>Aucune notification.</p>}
      {list.map(n => (
        <div className="card" key={n.id} style={n.read_at ? { opacity: 0.6 } : undefined}>
          <b>{PICTOS[n.kind] ?? '🔔'} {n.title}</b>
          {n.body && <p>{n.body}</p>}
          <small>{new Date(n.created_at).toLocaleString('fr-FR')}</small>{' '}
          {!n.read_at && <button className="secondary" onClick={() => void markRead(n.id)}>Marquer comme lue</button>}
        </div>
      ))}
    </>
  );
}
```

===== FICHIER : src/lib/image.ts =====
```ts
export const MAX_FILE = 1572864; // 1,5 Mo
export const MAX_POST = 3000;
export const MAX_FILES = 4;
export const MAX_LINKS = 3;
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
export const extOf = (n: string) => (n.split('.').pop() ?? '').toLowerCase();
export const mimeOf = (n: string) => MIME[extOf(n)];
export const prettySize = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); resolve(im); };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Cette image ne peut pas être lue. Utilise une photo JPG ou PNG.')); };
    im.src = url;
  });
}
const toBlob = (c: HTMLCanvasElement, q: number): Promise<Blob | null> => new Promise(r => c.toBlob(r, 'image/jpeg', q));

// Réduit automatiquement la photo (faible résolution) pour limiter le stockage.
export async function compressImage(file: File): Promise<File> {
  const img = await loadImage(file);
  let maxDim = 1280, q = 0.72;
  for (let i = 0; i < 5; i++) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cette image ne peut pas être traitée sur ton appareil.');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    const blob = await toBlob(canvas, q);
    if (blob && blob.size <= MAX_FILE) return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    maxDim = Math.round(maxDim * 0.75); q = Math.max(0.4, q - 0.1);
  }
  throw new Error('Cette image est trop lourde même après réduction. Choisis-en une autre.');
}

// Photo de profil : carré recadré au centre, 512 px, léger.
export async function compressAvatar(file: File): Promise<File> {
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = Math.round((img.naturalWidth - side) / 2), sy = Math.round((img.naturalHeight - side) / 2);
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cette image ne peut pas être traitée sur ton appareil.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 512, 512); ctx.drawImage(img, sx, sy, side, side, 0, 0, 512, 512);
  const blob = await toBlob(canvas, 0.8);
  if (!blob) throw new Error('Cette image ne peut pas être traitée sur ton appareil.');
  return new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
}

export const compressSquare = compressAvatar;
```
