import { useEffect, useState } from 'preact/hooks';
import * as db from '../db';
import type { FixtureType, Position } from '../types';
import { bulkCreate } from '../logic/fixtures';
import { href, navigate } from '../router';
import { Topbar, parseNum, useBusy } from '../ui';

export function BulkCreate(props: { id: string; positionId?: string }) {
  const [positions, setPositions] = useState<Position[]>();
  const [types, setTypes] = useState<FixtureType[]>([]);
  const [f, setF] = useState({ positionId: props.positionId ?? '', count: '', typeId: '', color: '', startUnit: '', startChannel: '' });
  const [error, setError] = useState('');
  const [busy, guard] = useBusy();

  useEffect(() => {
    Promise.all([db.listPositions(props.id), db.listTypes()]).then(([ps, ts]) => {
      setPositions(ps); setTypes(ts);
      setF((x) => ({ ...x, positionId: x.positionId || ps[0]?.id || '' }));
    });
  }, [props.id]);

  const set = (k: keyof typeof f) => (e: Event) => setF({ ...f, [k]: (e.target as HTMLInputElement).value });

  const submit = guard(async (e: Event) => {
    e.preventDefault();
    if (!f.positionId) { setError('Bitte zuerst eine Position anlegen.'); return false; }
    const count = parseNum(f.count) ?? 0;
    const created = bulkCreate(await db.listFixtures(props.id), {
      productionId: props.id, positionId: f.positionId, count, typeId: f.typeId || null, color: f.color.trim(),
      startUnit: parseNum(f.startUnit), startChannel: parseNum(f.startChannel),
    });
    if (created.length === 0) { setError('Anzahl muss zwischen 1 und 100 liegen.'); return false; }
    await db.putFixtures(created);
    navigate({ name: 'production', id: props.id });
    return true;
  });

  return (
    <div class="screen">
      <Topbar title="Mehrere anlegen" back={href({ name: 'production', id: props.id })} />
      {positions && (
        <form class="stack" onSubmit={submit}>
          <label class="field"><span>Position</span>
            <select value={f.positionId} onChange={set('positionId')}>
              {positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label class="field"><span>Anzahl</span><input inputMode="numeric" pattern="[0-9]*" value={f.count} onInput={set('count')} /></label>
          <label class="field"><span>Typ</span>
            <select value={f.typeId} onChange={set('typeId')}>
              <option value="">–</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label class="field"><span>Filter</span><input value={f.color} onInput={set('color')} autoCapitalize="characters" /></label>
          <div class="grid2">
            <label class="field"><span>Start-Nummer</span><input inputMode="numeric" pattern="[0-9]*" value={f.startUnit} onInput={set('startUnit')} /></label>
            <label class="field"><span>Start-Kanal</span><input inputMode="numeric" pattern="[0-9]*" value={f.startChannel} onInput={set('startChannel')} /></label>
          </div>
          <p class="small muted">Nummer und Kanal zählen je Gerät um 1 weiter. Die Geräte werden ans Ende der Position gehängt.</p>
          {error && <p class="error">{error}</p>}
          <button type="submit" class="primary" style={{ width: '100%' }} disabled={busy}>Anlegen</button>
        </form>
      )}
    </div>
  );
}
