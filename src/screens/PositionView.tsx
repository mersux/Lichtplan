import { useEffect, useMemo, useState } from 'preact/hooks';
import * as db from '../db';
import type { Fixture, FixtureType, Position, Production } from '../types';
import { filterFixtures, progress, resetFocused, sortedForPosition } from '../logic/fixtures';
import { href, restoreScroll } from '../router';
import { ProgressBar, Topbar } from '../ui';

interface Data { production?: Production; positions: Position[]; fixtures: Fixture[]; types: FixtureType[] }

export function PositionView(props: { id: string }) {
  const [data, setData] = useState<Data>();
  const [query, setQuery] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([db.getProduction(props.id), db.listPositions(props.id), db.listFixtures(props.id), db.listTypes()])
      .then(([production, positions, fixtures, types]) => {
        if (!alive) return;
        setData({ production, positions, fixtures, types });
        requestAnimationFrame(() => { if (alive) restoreScroll(); });
      });
    return () => { alive = false; };
  }, [props.id]);

  const typeName = useMemo(() => new Map(data?.types.map((t) => [t.id, t.name])), [data?.types]);
  const visible = useMemo(
    () => (data ? filterFixtures(data.fixtures, data.types, { query, onlyOpen }) : []),
    [data, query, onlyOpen],
  );

  if (!data) return <div class="screen" />;
  if (!data.production) return <div class="screen"><Topbar title="Nicht gefunden" back={href({ name: 'productions' })} /></div>;
  const production = data.production;

  const update = async (changed: Fixture[]) => {
    const byId = new Map(changed.map((f) => [f.id, f]));
    setData((d) => d && { ...d, fixtures: d.fixtures.map((f) => byId.get(f.id) ?? f) });
    await db.putFixtures(changed);
  };
  const toggle = (f: Fixture) => update([{ ...f, focused: !f.focused }]);
  const resetAll = () => {
    if (confirm(`Alle Haken in „${production.name}“ zurücksetzen?`)) void update(resetFocused(data.fixtures));
  };

  const total = progress(data.fixtures);
  const filtering = query.trim() !== '' || onlyOpen;

  return (
    <div class="screen">
      <Topbar title={production.name} back={href({ name: 'productions' })}>
        <span class="small muted">{total.done}/{total.total} gerichtet</span>
      </Topbar>
      <ProgressBar {...total} />
      <div class="searchrow" style={{ marginTop: 10 }}>
        <input type="search" inputMode="search" placeholder="Kanal, Nr. oder Text" value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
        <label class="toggle small"><input type="checkbox" checked={onlyOpen} onChange={() => setOnlyOpen(!onlyOpen)} />Nur offene</label>
      </div>
      <div class="toolbar no-print">
        <a class="btn ghost" href={href({ name: 'positions', id: production.id })}>Positionen</a>
        <a class="btn ghost" href={href({ name: 'bulk', id: production.id })}>Mehrere anlegen</a>
        <a class="btn ghost" href={href({ name: 'print', id: production.id })}>Drucken</a>
        <button class="ghost" onClick={resetAll}>Alle Haken zurücksetzen</button>
      </div>

      {data.positions.length === 0 && (
        <p class="muted">Noch keine Positionen. <a href={href({ name: 'positions', id: production.id })}>Positionen anlegen</a></p>
      )}

      {data.positions.map((pos) => {
        const all = sortedForPosition(data.fixtures, pos.id);
        const shown = sortedForPosition(visible, pos.id);
        if (filtering && shown.length === 0) return null;
        const pr = progress(all);
        return (
          <section key={pos.id}>
            <div class="section-head"><h2>{pos.name}</h2><span class="small muted">{pr.done}/{pr.total}</span></div>
            {shown.map((f) => (
              <div key={f.id} class={`fx${f.focused ? ' done' : ''}`}>
                <a class="fx-main" href={href({ name: 'fixture', id: production.id, fixtureId: f.id })}>
                  <div class="fx-line">
                    <span class="fx-unit">#{f.unit ?? '–'}</span>
                    <span class="fx-ch">K {f.channel ?? '–'}</span>
                    <span class="fx-type">{(f.typeId && typeName.get(f.typeId)) || '–'}</span>
                    <span class="fx-color">{f.color || '–'}</span>
                  </div>
                  <div class="fx-focus">{`Fokus: ${f.focus || '–'}`}</div>
                </a>
                <button class="check" aria-label="gerichtet" aria-pressed={f.focused ? 'true' : 'false'} onClick={() => toggle(f)}>✓</button>
              </div>
            ))}
            {!filtering && (
              <a class="btn ghost no-print" href={href({ name: 'fixture', id: production.id, fixtureId: 'new', positionId: pos.id })}>+ Gerät</a>
            )}
          </section>
        );
      })}
      {filtering && visible.length === 0 && <p class="muted">Keine Treffer.</p>}
    </div>
  );
}
