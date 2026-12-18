import { newId, type Fixture, type FixtureType } from '../types';

const inc = (n: number | null) => (n === null ? null : n + 1);

export function sortedForPosition(all: Fixture[], positionId: string): Fixture[] {
  return all.filter((f) => f.positionId === positionId).sort((a, b) => a.order - b.order);
}

/** Kopie direkt hinter dem Original. Gibt Kopie + verschobene Nachbarn zurück. */
export function duplicateFixture(all: Fixture[], id: string): Fixture[] {
  const orig = all.find((f) => f.id === id);
  if (!orig) return [];
  const siblings = sortedForPosition(all, orig.positionId);
  const idx = siblings.findIndex((f) => f.id === id);
  const copy: Fixture = {
    ...orig, id: newId(), unit: inc(orig.unit), channel: inc(orig.channel),
    focus: '', note: '', photo: null, focused: false,
  };
  const reordered = [...siblings.slice(0, idx + 1), copy, ...siblings.slice(idx + 1)];
  return reordered
    .map((f, i) => (f === copy ? { ...f, order: i } : f.order === i ? null : { ...f, order: i }))
    .filter((f): f is Fixture => f !== null);
}

export interface BulkParams {
  productionId: string; positionId: string; count: number; typeId: string | null; color: string;
  startUnit: number | null; startChannel: number | null;
}

export function bulkCreate(all: Fixture[], p: BulkParams): Fixture[] {
  if (!Number.isInteger(p.count) || p.count < 1 || p.count > 100) return [];
  const siblings = sortedForPosition(all, p.positionId);
  const start = siblings.length ? siblings[siblings.length - 1].order + 1 : 0;
  return Array.from({ length: p.count }, (_, i) => ({
    id: newId(), productionId: p.productionId, positionId: p.positionId, order: start + i,
    unit: p.startUnit === null ? null : p.startUnit + i,
    channel: p.startChannel === null ? null : p.startChannel + i,
    typeId: p.typeId, color: p.color, focus: '', note: '', photo: null, focused: false,
  }));
}

export function moveFixture(all: Fixture[], id: string, dir: -1 | 1): Fixture[] {
  const f = all.find((x) => x.id === id);
  if (!f) return [];
  const siblings = sortedForPosition(all, f.positionId);
  const i = siblings.findIndex((x) => x.id === id);
  const other = siblings[i + dir];
  if (!other) return [];
  return [{ ...f, order: other.order }, { ...other, order: f.order }];
}

export function filterFixtures(all: Fixture[], types: FixtureType[], f: { query: string; onlyOpen: boolean }): Fixture[] {
  const q = f.query.trim().toLowerCase();
  const typeName = new Map(types.map((t) => [t.id, t.name.toLowerCase()]));
  return all.filter((x) => {
    if (f.onlyOpen && x.focused) return false;
    if (!q) return true;
    if (/^\d+$/.test(q)) { const n = Number(q); return x.channel === n || x.unit === n; }
    const hay = [x.typeId ? typeName.get(x.typeId) ?? '' : '', x.color, x.focus, x.note].join('\n').toLowerCase();
    return hay.includes(q);
  });
}

export function progress(all: Fixture[]): { done: number; total: number } {
  return { done: all.filter((f) => f.focused).length, total: all.length };
}

export function resetFocused(all: Fixture[]): Fixture[] {
  return all.filter((f) => f.focused).map((f) => ({ ...f, focused: false }));
}
