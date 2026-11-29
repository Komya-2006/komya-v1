import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { frError } from '../lib/errors';
import Avatar from './Avatar';

type Status = { id: string; body: string; created_at: string; expires_at: string; author_id: string; profiles: { display_name: string; avatar_url?: string | null } | null };
const MAX_ACTIFS = 5;

export default function Statuses({ userId }: { userId: string }) {
  const [list, setList] = useState<Status[]>([]);
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('statuses')
      .select('id,body,created_at,expires_at,author_id,profiles(display_name,avatar_url)')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false }).limit(60);
    if (err) { setError(frError(err)); return; }
    setList((data ?? []) as unknown as Status[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(e: FormEvent) {
    e.preventDefault(); setError('');
    const { error: err } = await supabase.from('statuses').insert({
      author_id: userId, body: draft.trim(), expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    });
    if (err) setError(frError(err)); else { setDraft(''); void load(); }
  }
  async function remove(id: string) {
    const { error: err } = await supabase.from('statuses').delete().eq('id', id);
    if (err) setError(frError(err)); else void load();
  }

  const parAuteur = new Map<string, Status[]>();
  for (const s of list) { const arr = parAuteur.get(s.author_id) ?? []; arr.push(s); parAuteur.set(s.author_id, arr); }
  const mine = list.filter(s => s.author_id === userId).length;

  return (
    <div className="card">
      <b>Statuts</b> <small>disparaissent après 24 h</small>
      {error && <p className="error" role="alert">{error}</p>}
      {[...parAuteur.entries()].map(([aid, sts]) => (
        <div key={aid} style={{ margin: '6px 0' }}>
          <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 0' }}>
            <Avatar name={sts[0].profiles?.display_name ?? 'M'} url={sts[0].profiles?.avatar_url} size={28} />
            <b>{sts[0].profiles?.display_name ?? 'Membre'}</b>{' '}
            <button className="secondary" onClick={() => setOpen(open === aid ? null : aid)}>{open === aid ? 'Masquer' : `Voir (${sts.length})`}</button>
            {aid === userId && <button className="secondary" onClick={() => void remove(sts[0].id)}>✕</button>}
          </p>
          {open === aid && sts.map(s => (
            <p key={s.id} style={{ whiteSpace: 'pre-wrap', margin: '4px 0 4px 36px' }}>
              {s.body} <small>jusqu'à {new Date(s.expires_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>
              {aid === userId && sts.length > 1 && <button className="secondary" onClick={() => void remove(s.id)}>✕</button>}
            </p>
          ))}
        </div>
      ))}
      {list.length === 0 && !error && <small>Aucun statut actif. Lance le tien !</small>}
      {mine < MAX_ACTIFS ? (
        <form onSubmit={e => void publish(e)}>
          <input aria-label="Ton statut" placeholder="Ton statut du jour (24 h, 5 max)" maxLength={500} value={draft} onChange={e => setDraft(e.target.value)} />
          <button disabled={!draft.trim()}>Publier le statut</button>
        </form>
      ) : <small>Tu as déjà {MAX_ACTIFS} statuts actifs : ils disparaîtront d'eux-mêmes après 24 h.</small>}
    </div>
  );
}
