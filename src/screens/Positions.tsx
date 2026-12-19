import { useState } from 'preact/hooks';
import * as db from '../db';
import { newId, type Position } from '../types';
import { href } from '../router';
import { Topbar, useBusy, useLoad } from '../ui';

async function load(id: string) {
  const [production, positions, fixtures] = await Promise.all([db.getProduction(id), db.listPositions(id), db.listFixtures(id)]);
  const counts = new Map<string, number>();
  for (const f of fixtures) counts.set(f.positionId, (counts.get(f.positionId) ?? 0) + 1);
  return { production, positions, counts };
}

export function Positions(props: { id: string }) {
  const [data, reload] = useLoad(() => load(props.id), [props.id]);
  const [name, setName] = useState('');

  const [, guard] = useBusy();
  const add = guard(async (e: Event) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const existing = await db.listPositions(props.id);
    const order = existing.length ? existing[existing.length - 1].order + 1 : 0;
    await db.putPosition({ id: newId(), productionId: props.id, name: n, order });
    setName(''); reload();
  });
  const move = async (i: number, dir: -1 | 1) => {
    const a = data!.positions[i], b = data!.positions[i + dir];
    if (!b) return;
    await db.putPositions([{ ...a, order: b.order }, { ...b, order: a.order }]);
    reload();
  };
  const rename = async (p: Position) => {
    const n = prompt('Neuer Name', p.name)?.trim();
    if (n) { await db.putPosition({ ...p, name: n }); reload(); }
  };
  const remove = async (p: Position) => {
    const c = data!.counts.get(p.id) ?? 0;
    if (!confirm(`Position „${p.name}“ mit ${c} Geräten löschen?`)) return;
    await db.deletePosition(p.id); reload();
  };

  return (
    <div class="screen">
      <Topbar title={`Positionen · ${data?.production?.name ?? ''}`} back={href({ name: 'production', id: props.id })} />
      <ul class="list">
        {data?.positions.map((p, i) => (
          <li key={p.id} class="row" style={{ padding: '6px 0' }}>
            <div class="grow">
              <div>{p.name}</div>
              <div class="small muted">{data.counts.get(p.id) ?? 0} Geräte</div>
            </div>
            <button aria-label={`${p.name} nach oben`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button aria-label={`${p.name} nach unten`} disabled={i === data.positions.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button aria-label={`${p.name} umbenennen`} onClick={() => rename(p)}>✎</button>
            <button class="danger" aria-label={`${p.name} löschen`} onClick={() => remove(p)}>✕</button>
          </li>
        ))}
      </ul>
      {data && data.positions.length === 0 && <p class="muted">Lege die Positionen an, z. B. „1. Zug“, „Portal links“, „Saal-Brücke“.</p>}
      <form class="row" style={{ marginTop: 12 }} onSubmit={add}>
        <input class="grow" aria-label="Neue Position" placeholder="Neue Position" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <button type="submit" class="primary">Hinzufügen</button>
      </form>
    </div>
  );
}
