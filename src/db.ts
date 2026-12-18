import { openDB, deleteDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { AllData, Fixture, FixtureType, MetaKey, Position, Production } from './types';

const DB_NAME = 'lichtplan';

interface Schema extends DBSchema {
  productions: { key: string; value: Production };
  positions: { key: string; value: Position; indexes: { productionId: string } };
  fixtures: { key: string; value: Fixture; indexes: { productionId: string; positionId: string; typeId: string } };
  types: { key: string; value: FixtureType };
  meta: { key: MetaKey; value: number };
}

let dbPromise: Promise<IDBPDatabase<Schema>> | null = null;

function db(): Promise<IDBPDatabase<Schema>> {
  dbPromise ??= (async () => {
    const d = await openDB<Schema>(DB_NAME, 1, {
      upgrade(u) {
        u.createObjectStore('productions', { keyPath: 'id' });
        u.createObjectStore('positions', { keyPath: 'id' }).createIndex('productionId', 'productionId');
        const f = u.createObjectStore('fixtures', { keyPath: 'id' });
        f.createIndex('productionId', 'productionId');
        f.createIndex('positionId', 'positionId');
        f.createIndex('typeId', 'typeId');
        u.createObjectStore('types', { keyPath: 'id' });
        u.createObjectStore('meta');
      },
    });
    if ((await d.get('meta', 'firstUseAt')) === undefined) await d.put('meta', Date.now(), 'firstUseAt');
    return d;
  })();
  return dbPromise;
}

const touch = async () => { await (await db()).put('meta', Date.now(), 'lastChangeAt'); };
const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

// Produktionen
export async function listProductions(): Promise<Production[]> {
  return (await (await db()).getAll('productions')).sort((a, b) => b.createdAt - a.createdAt);
}
export async function getProduction(id: string) { return (await db()).get('productions', id); }
export async function putProduction(p: Production) { await (await db()).put('productions', p); await touch(); }
export async function deleteProduction(id: string) {
  const d = await db();
  const tx = d.transaction(['productions', 'positions', 'fixtures'], 'readwrite');
  for (const k of await tx.objectStore('positions').index('productionId').getAllKeys(id)) await tx.objectStore('positions').delete(k);
  for (const k of await tx.objectStore('fixtures').index('productionId').getAllKeys(id)) await tx.objectStore('fixtures').delete(k);
  await tx.objectStore('productions').delete(id);
  await tx.done; await touch();
}

// Positionen
export async function listPositions(productionId: string): Promise<Position[]> {
  return (await (await db()).getAllFromIndex('positions', 'productionId', productionId)).sort(byOrder);
}
export async function putPosition(p: Position) { await (await db()).put('positions', p); await touch(); }
export async function putPositions(ps: Position[]) {
  const tx = (await db()).transaction('positions', 'readwrite');
  for (const p of ps) await tx.store.put(p);
  await tx.done; await touch();
}
export async function deletePosition(id: string) {
  const tx = (await db()).transaction(['positions', 'fixtures'], 'readwrite');
  for (const k of await tx.objectStore('fixtures').index('positionId').getAllKeys(id)) await tx.objectStore('fixtures').delete(k);
  await tx.objectStore('positions').delete(id);
  await tx.done; await touch();
}

// Geräte
export async function listFixtures(productionId: string): Promise<Fixture[]> {
  return (await db()).getAllFromIndex('fixtures', 'productionId', productionId);
}
export async function getFixture(id: string) { return (await db()).get('fixtures', id); }
export async function putFixtures(fs: Fixture[]) {
  if (fs.length === 0) return;
  const tx = (await db()).transaction('fixtures', 'readwrite');
  for (const f of fs) await tx.store.put(f);
  await tx.done; await touch();
}
export async function deleteFixture(id: string) { await (await db()).delete('fixtures', id); await touch(); }

// Gerätetypen
export async function listTypes(): Promise<FixtureType[]> {
  return (await (await db()).getAll('types')).sort((a, b) => a.name.localeCompare(b.name, 'de'));
}
export async function putType(t: FixtureType) { await (await db()).put('types', t); await touch(); }
export async function deleteType(id: string) {
  const tx = (await db()).transaction(['types', 'fixtures'], 'readwrite');
  const fixtures = tx.objectStore('fixtures');
  for (const f of await fixtures.index('typeId').getAll(id)) await fixtures.put({ ...f, typeId: null });
  await tx.objectStore('types').delete(id);
  await tx.done; await touch();
}

// Meta
export async function getMeta(k: MetaKey): Promise<number | null> { return (await (await db()).get('meta', k)) ?? null; }
export async function setMeta(k: MetaKey, v: number) { await (await db()).put('meta', v, k); }

// Gesamt
export async function exportAll(): Promise<AllData> {
  const d = await db();
  return {
    productions: await d.getAll('productions'), positions: await d.getAll('positions'),
    fixtures: await d.getAll('fixtures'), types: await d.getAll('types'),
  };
}
export async function replaceAll(data: AllData) {
  const tx = (await db()).transaction(['productions', 'positions', 'fixtures', 'types'], 'readwrite');
  for (const s of ['productions', 'positions', 'fixtures', 'types'] as const) await tx.objectStore(s).clear();
  for (const p of data.productions) await tx.objectStore('productions').put(p);
  for (const p of data.positions) await tx.objectStore('positions').put(p);
  for (const f of data.fixtures) await tx.objectStore('fixtures').put(f);
  for (const t of data.types) await tx.objectStore('types').put(t);
  await tx.done;
}

export async function _resetForTests() {
  if (dbPromise) (await dbPromise).close();
  dbPromise = null;
  await deleteDB(DB_NAME);
}

/** Kopiert eine Produktion mit Positionen und Geräten (neue ids, alle Haken offen). */
export async function duplicateProduction(id: string, newId: () => string): Promise<Production | undefined> {
  const p = await getProduction(id);
  if (!p) return undefined;
  const copy: Production = { ...p, id: newId(), name: `${p.name} (Kopie)`, createdAt: Date.now() };
  const posMap = new Map<string, string>();
  const positions = (await listPositions(id)).map((x) => {
    const nid = newId(); posMap.set(x.id, nid);
    return { ...x, id: nid, productionId: copy.id };
  });
  const fixtures = (await listFixtures(id))
    .filter((f) => posMap.has(f.positionId))
    .map((f) => ({ ...f, id: newId(), productionId: copy.id, positionId: posMap.get(f.positionId)!, focused: false }));
  const tx = (await db()).transaction(['productions', 'positions', 'fixtures'], 'readwrite');
  await tx.objectStore('productions').put(copy);
  for (const x of positions) await tx.objectStore('positions').put(x);
  for (const f of fixtures) await tx.objectStore('fixtures').put(f);
  await tx.done; await touch();
  return copy;
}
