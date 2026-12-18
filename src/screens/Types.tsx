import { useState } from 'preact/hooks';
import * as db from '../db';
import { FIXTURE_KINDS, newId, type FixtureKind, type FixtureType } from '../types';
import { href } from '../router';
import { Topbar, useLoad } from '../ui';

export function Types() {
  const [types, reload] = useLoad(db.listTypes, []);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<FixtureKind>('PAR');

  const add = async (e: Event) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    await db.putType({ id: newId(), name: n, kind });
    setName(''); reload();
  };
  const rename = async (t: FixtureType) => {
    const n = prompt('Neuer Name', t.name)?.trim();
    if (n) { await db.putType({ ...t, name: n }); reload(); }
  };
  const remove = async (t: FixtureType) => {
    if (!confirm(`Typ „${t.name}“ löschen? Geräte behalten ihre Daten, Typ wird „–“.`)) return;
    await db.deleteType(t.id); reload();
  };

  return (
    <div class="screen">
      <Topbar title="Gerätetypen" back={href({ name: 'productions' })} />
      <ul class="list">
        {types?.map((t) => (
          <li key={t.id} class="row" style={{ padding: '6px 0' }}>
            <div class="grow"><div>{t.name}</div><div class="small muted">{t.kind}</div></div>
            <button aria-label={`${t.name} umbenennen`} onClick={() => rename(t)}>✎</button>
            <button class="danger" aria-label={`${t.name} löschen`} onClick={() => remove(t)}>✕</button>
          </li>
        ))}
      </ul>
      {types && types.length === 0 && <p class="muted">Lege deine Gerätetypen einmal an, z. B. „Profiler 750“ oder „PAR LED RGBW“.</p>}
      <form class="card stack" style={{ marginTop: 12 }} onSubmit={add}>
        <label class="field"><span>Name des Typs</span><input value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
        <label class="field"><span>Art</span>
          <select value={kind} onChange={(e) => setKind((e.target as HTMLSelectElement).value as FixtureKind)}>
            {FIXTURE_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
        </label>
        <button type="submit" class="primary">Typ hinzufügen</button>
      </form>
    </div>
  );
}
