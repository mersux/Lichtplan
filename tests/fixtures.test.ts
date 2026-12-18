import { describe, it, expect } from 'vitest';
import {
  duplicateFixture, bulkCreate, moveFixture, sortedForPosition, filterFixtures, progress, resetFocused,
} from '../src/logic/fixtures';
import type { FixtureType } from '../src/types';
import { fx } from './helpers/factories';

const types: FixtureType[] = [{ id: 't1', name: 'Profiler 750', kind: 'Profiler' }];

describe('duplicateFixture', () => {
  it('zählt Nummer und Kanal weiter und setzt die Kopie direkt hinter das Original', () => {
    const orig = fx({ order: 0, unit: 3, channel: 12, color: 'L201', focus: 'x', note: 'n', focused: true, typeId: 't1' });
    const next = fx({ order: 1 });
    const other = fx({ order: 0, positionId: 'anders' });
    const out = duplicateFixture([orig, next, other], orig.id);
    const copy = out.find((f) => f.id !== orig.id && f.id !== next.id)!;
    expect(copy).toMatchObject({
      unit: 4, channel: 13, color: 'L201', typeId: 't1', positionId: 'pos',
      focus: '', note: '', photo: null, focused: false, order: 1,
    });
    expect(out.find((f) => f.id === next.id)!.order).toBe(2);
    expect(out.some((f) => f.id === other.id)).toBe(false);
    expect(out.some((f) => f.id === orig.id)).toBe(false);
  });
  it('lässt leere Nummer und leeren Kanal leer', () => {
    const orig = fx({ unit: null, channel: null });
    const [copy] = duplicateFixture([orig], orig.id);
    expect(copy.unit).toBeNull();
    expect(copy.channel).toBeNull();
  });
  it('unbekannte id → leer', () => { expect(duplicateFixture([fx()], 'nix')).toEqual([]); });
});

describe('bulkCreate', () => {
  const base = { productionId: 'prod', positionId: 'pos', typeId: 't1', color: 'L106' };
  it('hängt Geräte ans Ende und zählt den Kanal hoch', () => {
    const existing = [fx({ order: 0 }), fx({ order: 1 })];
    const out = bulkCreate(existing, { ...base, count: 3, startUnit: null, startChannel: 11 });
    expect(out.map((f) => f.channel)).toEqual([11, 12, 13]);
    expect(out.map((f) => f.unit)).toEqual([null, null, null]);
    expect(out.map((f) => f.order)).toEqual([2, 3, 4]);
    expect(out.every((f) => f.color === 'L106' && f.typeId === 't1' && !f.focused)).toBe(true);
    expect(new Set(out.map((f) => f.id)).size).toBe(3);
  });
  it('zählt die Nummer hoch', () => {
    expect(bulkCreate([], { ...base, count: 2, startUnit: 7, startChannel: null }).map((f) => f.unit)).toEqual([7, 8]);
  });
  it('ungültige Anzahl → leer', () => {
    expect(bulkCreate([], { ...base, count: 0, startUnit: null, startChannel: null })).toEqual([]);
    expect(bulkCreate([], { ...base, count: 101, startUnit: null, startChannel: null })).toEqual([]);
    expect(bulkCreate([], { ...base, count: NaN, startUnit: null, startChannel: null })).toEqual([]);
  });
});

describe('moveFixture', () => {
  const a = fx({ order: 0 }), b = fx({ order: 1 }), c = fx({ order: 0, positionId: 'x' });
  it('tauscht mit dem Nachbarn derselben Position', () => {
    const out = moveFixture([a, b, c], b.id, -1);
    expect(out.find((f) => f.id === a.id)!.order).toBe(1);
    expect(out.find((f) => f.id === b.id)!.order).toBe(0);
    expect(out).toHaveLength(2);
  });
  it('am Rand passiert nichts', () => {
    expect(moveFixture([a, b, c], a.id, -1)).toEqual([]);
    expect(moveFixture([a, b, c], b.id, 1)).toEqual([]);
  });
});

it('sortedForPosition filtert und sortiert', () => {
  const a = fx({ order: 2 }), b = fx({ order: 0 }), c = fx({ positionId: 'x' });
  expect(sortedForPosition([a, b, c], 'pos').map((f) => f.id)).toEqual([b.id, a.id]);
});

describe('filterFixtures', () => {
  const k12 = fx({ channel: 12, typeId: 't1' });
  const u12 = fx({ unit: 12, channel: 1 });
  const k120 = fx({ channel: 120 });
  const sessel = fx({ focus: 'Sessel links', focused: true });
  const all = [k12, u12, k120, sessel];
  it('leere Suche → alles', () => { expect(filterFixtures(all, types, { query: '  ', onlyOpen: false })).toHaveLength(4); });
  it('Zahl findet Kanal oder Nummer exakt', () => {
    expect(filterFixtures(all, types, { query: '12', onlyOpen: false }).map((f) => f.id)).toEqual([k12.id, u12.id]);
  });
  it('Text sucht in Fokus, Typ, Filter, Notiz ohne Groß/Klein', () => {
    expect(filterFixtures(all, types, { query: 'sessel', onlyOpen: false })).toEqual([sessel]);
    expect(filterFixtures(all, types, { query: 'PROFILER', onlyOpen: false })).toEqual([k12]);
  });
  it('nur offene blendet gerichtete aus', () => {
    expect(filterFixtures(all, types, { query: '', onlyOpen: true })).not.toContain(sessel);
  });
});

it('progress zählt gerichtete', () => {
  expect(progress([fx({ focused: true }), fx(), fx()])).toEqual({ done: 1, total: 3 });
  expect(progress([])).toEqual({ done: 0, total: 0 });
});

it('resetFocused gibt nur vorher gerichtete zurück, alle offen', () => {
  const a = fx({ focused: true }), b = fx();
  const out = resetFocused([a, b]);
  expect(out.map((f) => f.id)).toEqual([a.id]);
  expect(out[0].focused).toBe(false);
});
