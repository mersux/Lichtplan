import type { AllData, Fixture } from '../types';

const INVALID = 'Keine gültige Lichtplan-Sicherung';
const WEEK = 7 * 24 * 3600 * 1000;

async function blobToDataUrl(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`;
}

function dataUrlToBlob(url: string): Blob {
  const m = /^data:([^;,]*);base64,(.*)$/s.exec(url);
  if (!m) throw new Error(INVALID);
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

export async function serializeBackup(data: AllData): Promise<string> {
  const fixtures = await Promise.all(
    data.fixtures.map(async (f) => ({ ...f, photo: f.photo ? await blobToDataUrl(f.photo) : null })),
  );
  return JSON.stringify({ app: 'lichtplan', version: 1, createdAt: Date.now(), ...data, fixtures });
}

export function parseBackup(json: string): AllData {
  let o: unknown;
  try { o = JSON.parse(json); } catch { throw new Error(INVALID); }
  if (!o || typeof o !== 'object') throw new Error(INVALID);
  const r = o as Record<string, unknown>;
  if (r.app !== 'lichtplan' || r.version !== 1) throw new Error(INVALID);
  for (const k of ['productions', 'positions', 'fixtures', 'types']) if (!Array.isArray(r[k])) throw new Error(INVALID);
  const fixtures = (r.fixtures as (Omit<Fixture, 'photo'> & { photo: string | null })[]).map((f) => ({
    ...f, photo: typeof f.photo === 'string' ? dataUrlToBlob(f.photo) : null,
  }));
  return {
    productions: r.productions as AllData['productions'],
    positions: r.positions as AllData['positions'],
    types: r.types as AllData['types'],
    fixtures,
  };
}

export function needsBackupReminder(
  m: { lastBackupAt: number | null; lastChangeAt: number | null; firstUseAt: number | null }, now: number,
): boolean {
  const since = m.lastBackupAt ?? m.firstUseAt;
  if (since === null || m.lastChangeAt === null) return false;
  return m.lastChangeAt > since && now - since > WEEK;
}
