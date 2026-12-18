import * as db from '../db';
import { sortedForPosition } from '../logic/fixtures';
import { href } from '../router';
import { useLoad } from '../ui';

async function load(id: string) {
  const [production, positions, fixtures, types] = await Promise.all([db.getProduction(id), db.listPositions(id), db.listFixtures(id), db.listTypes()]);
  return { production, positions, fixtures, typeName: new Map(types.map((t) => [t.id, t.name])) };
}

export function Print(props: { id: string }) {
  const [data] = useLoad(() => load(props.id), [props.id]);
  if (!data) return <div class="print-page" />;
  return (
    <div class="print-page" style={{ padding: 16 }}>
      <div class="row no-print" style={{ marginBottom: 12 }}>
        <a class="btn" href={href({ name: 'production', id: props.id })}>‹ Zurück</a>
        <button class="primary" onClick={() => window.print()}>Drucken</button>
      </div>
      <h1>{data.production?.name}</h1>
      <p>{[data.production?.venue, data.production?.date && new Date(data.production.date).toLocaleDateString('de-DE')].filter(Boolean).join(' · ')}</p>
      {data.positions.map((p) => (
        <section key={p.id}>
          <h2>{p.name}</h2>
          <table>
            <thead><tr><th>Nr</th><th>Kanal</th><th>Typ</th><th>Filter</th><th>Fokus</th><th>Notiz</th><th>✓</th></tr></thead>
            <tbody>
              {sortedForPosition(data.fixtures, p.id).map((f) => (
                <tr key={f.id}>
                  <td>{f.unit ?? ''}</td><td>{f.channel ?? ''}</td>
                  <td>{(f.typeId && data.typeName.get(f.typeId)) || ''}</td>
                  <td>{f.color}</td><td style={{ whiteSpace: 'pre-wrap' }}>{f.focus}</td><td>{f.note}</td>
                  <td>{f.focused ? '☑' : '☐'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
