import { useState } from 'preact/hooks';
import * as db from '../db';
import { newId, type Production } from '../types';
import { progress } from '../logic/fixtures';
import { needsBackupReminder } from '../logic/backup';
import { href } from '../router';
import { ProgressBar, Topbar, useBusy, useLoad } from '../ui';

async function load() {
  const productions = await db.listProductions();
  const stats = await Promise.all(productions.map(async (p) => progress(await db.listFixtures(p.id))));
  const reminder = needsBackupReminder({
    lastBackupAt: await db.getMeta('lastBackupAt'),
    lastChangeAt: await db.getMeta('lastChangeAt'),
    firstUseAt: await db.getMeta('firstUseAt'),
  }, Date.now());
  return { productions, stats, reminder };
}

const empty = (): Production => ({ id: newId(), name: '', venue: '', date: '', note: '', createdAt: Date.now() });

export function Productions() {
  const [data, reload] = useLoad(load, []);
  const [editing, setEditing] = useState<{ p: Production; isNew: boolean } | null>(null);

  const [busy, guard] = useBusy();
  const save = guard(async (p: Production) => { await db.putProduction(p); setEditing(null); reload(); });
  const remove = guard(async (p: Production) => {
    if (!confirm(`Produktion „${p.name}“ mit allen Positionen und Geräten löschen?`)) return;
    await db.deleteProduction(p.id); reload();
  });
  const duplicate = guard(async (p: Production) => { await db.duplicateProduction(p.id, newId); reload(); });

  return (
    <div class="screen">
      <Topbar title="Lichtpläne">
        <a class="btn ghost" href={href({ name: 'types' })}>Gerätetypen</a>
        <a class="btn ghost" href={href({ name: 'data' })}>Daten</a>
      </Topbar>
      {data?.reminder && (
        <div class="banner">Letzte Sicherung ist über eine Woche her. <a href={href({ name: 'data' })}>Jetzt sichern</a></div>
      )}
      {editing ? (
        <ProductionForm initial={editing.p} isNew={editing.isNew} onSave={save} onCancel={() => setEditing(null)} />
      ) : (
        <button class="primary" style={{ width: '100%', margin: '8px 0' }} onClick={() => setEditing({ p: empty(), isNew: true })}>Neue Produktion</button>
      )}
      {data && data.productions.length === 0 && !editing && <p class="muted">Noch keine Produktionen.</p>}
      <ul class="list">
        {data?.productions.map((p, i) => (
          <li key={p.id} style={{ padding: '10px 0' }}>
            <a href={href({ name: 'production', id: p.id })} style={{ color: 'inherit', textDecoration: 'none', display: 'block' }}>
              <h2>{p.name}</h2>
              {(p.venue || p.date) && <div class="muted small">{[p.venue, p.date && new Date(p.date).toLocaleDateString('de-DE')].filter(Boolean).join(' · ')}</div>}
              <div class="row" style={{ marginTop: 6 }}>
                <div class="grow"><ProgressBar {...data.stats[i]} /></div>
                <span class="small muted">{data.stats[i].done}/{data.stats[i].total} gerichtet</span>
              </div>
            </a>
            <div class="row" style={{ marginTop: 4 }}>
              <button class="ghost" aria-label={`${p.name} bearbeiten`} onClick={() => setEditing({ p, isNew: false })}>Bearbeiten</button>
              <button class="ghost" aria-label={`${p.name} duplizieren`} disabled={busy} onClick={() => duplicate(p)}>Duplizieren</button>
              <button class="ghost danger" aria-label={`${p.name} löschen`} disabled={busy} onClick={() => remove(p)}>Löschen</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProductionForm(props: { initial: Production; isNew: boolean; onSave: (p: Production) => void; onCancel: () => void }) {
  const [p, setP] = useState(props.initial);
  const set = (k: keyof Production) => (e: Event) => setP({ ...p, [k]: (e.target as HTMLInputElement).value });
  return (
    <form class="card stack" style={{ margin: '8px 0' }} onSubmit={(e) => { e.preventDefault(); if (p.name.trim()) props.onSave({ ...p, name: p.name.trim() }); }}>
      <label class="field"><span>Name</span><input value={p.name} onInput={set('name')} required autoFocus /></label>
      <label class="field"><span>Spielstätte</span><input value={p.venue} onInput={set('venue')} /></label>
      <label class="field"><span>Datum</span><input type="date" value={p.date} onInput={set('date')} /></label>
      <label class="field"><span>Notiz</span><textarea value={p.note} onInput={set('note')} /></label>
      <div class="row">
        <button type="submit" class="primary grow">{props.isNew ? 'Anlegen' : 'Speichern'}</button>
        <button type="button" onClick={props.onCancel}>Abbrechen</button>
      </div>
    </form>
  );
}
