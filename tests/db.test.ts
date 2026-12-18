import { describe, it, expect, beforeEach } from 'vitest';
import * as db from '../src/db';
import { prod, pos, fx } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); });

describe('db', () => {
  it('deletePosition löscht die Geräte der Position mit', async () => {
    const p = prod(); await db.putProduction(p);
    const a = pos(p.id, { order: 0 }), b = pos(p.id, { order: 1 });
    await db.putPosition(a); await db.putPosition(b);
    await db.putFixtures([
      fx({ productionId: p.id, positionId: a.id }), fx({ productionId: p.id, positionId: a.id, order: 1 }),
      fx({ productionId: p.id, positionId: b.id }), fx({ productionId: p.id, positionId: b.id, order: 1 }),
    ]);
    await db.deletePosition(a.id);
    const rest = await db.listFixtures(p.id);
    expect(rest).toHaveLength(2);
    expect(rest.every((f) => f.positionId === b.id)).toBe(true);
    expect((await db.listPositions(p.id)).map((x) => x.id)).toEqual([b.id]);
  });

  it('deleteProduction löscht Positionen und Geräte', async () => {
    const p = prod(); await db.putProduction(p);
    const a = pos(p.id); await db.putPosition(a);
    await db.putFixtures([fx({ productionId: p.id, positionId: a.id })]);
    await db.deleteProduction(p.id);
    expect(await db.listProductions()).toEqual([]);
    expect(await db.listPositions(p.id)).toEqual([]);
    expect(await db.listFixtures(p.id)).toEqual([]);
  });

  it('deleteType setzt typeId der Geräte auf null, Geräte bleiben', async () => {
    await db.putType({ id: 't1', name: 'Profiler 750', kind: 'Profiler' });
    const f = fx({ typeId: 't1' }); await db.putFixtures([f]);
    await db.deleteType('t1');
    expect((await db.getFixture(f.id))?.typeId).toBeNull();
    expect(await db.listTypes()).toEqual([]);
  });

  it('Schreiben setzt lastChangeAt', async () => {
    expect(await db.getMeta('lastChangeAt')).toBeNull();
    await db.putProduction(prod());
    expect(typeof (await db.getMeta('lastChangeAt'))).toBe('number');
  });

  it('firstUseAt wird beim ersten Öffnen gesetzt', async () => {
    expect(typeof (await db.getMeta('firstUseAt'))).toBe('number');
  });

  it('listPositions sortiert nach order, listProductions neueste zuerst', async () => {
    const old = prod({ createdAt: 1 }), neu = prod({ createdAt: 2 });
    await db.putProduction(old); await db.putProduction(neu);
    expect((await db.listProductions()).map((p) => p.id)).toEqual([neu.id, old.id]);
    const b = pos(old.id, { order: 1 }), a = pos(old.id, { order: 0 });
    await db.putPosition(b); await db.putPosition(a);
    expect((await db.listPositions(old.id)).map((p) => p.id)).toEqual([a.id, b.id]);
  });

  it('replaceAll ersetzt alle Daten', async () => {
    const alt = prod(); await db.putProduction(alt);
    const neu = prod({ name: 'Hamlet' });
    await db.replaceAll({ productions: [neu], positions: [], fixtures: [], types: [] });
    expect((await db.listProductions()).map((p) => p.name)).toEqual(['Hamlet']);
  });

  it('exportAll liefert alle Daten', async () => {
    const p = prod(); await db.putProduction(p);
    await db.putType({ id: 't', name: 'PAR', kind: 'PAR' });
    const all = await db.exportAll();
    expect(all.productions).toHaveLength(1);
    expect(all.types).toHaveLength(1);
  });
});
