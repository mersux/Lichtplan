import { describe, it, expect, beforeEach } from 'vitest';
import { serializeBackup, parseBackup, needsBackupReminder } from '../src/logic/backup';
import * as db from '../src/db';
import { prod, pos, fx } from './helpers/factories';

const DAY = 24 * 3600 * 1000;

describe('Backup', () => {
  beforeEach(async () => { await db._resetForTests(); });

  it('Roundtrip inkl. Foto', async () => {
    const p = prod(); const q = pos(p.id);
    const photo = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/jpeg' });
    const data = { productions: [p], positions: [q], fixtures: [fx({ productionId: p.id, positionId: q.id, photo, channel: 3 })], types: [{ id: 't', name: 'PAR', kind: 'PAR' as const }] };
    const back = parseBackup(await serializeBackup(data));
    expect(back.productions).toEqual([p]);
    expect(back.positions).toEqual([q]);
    expect(back.types).toEqual(data.types);
    expect(back.fixtures[0].channel).toBe(3);
    expect(back.fixtures[0].photo).toBeInstanceOf(Blob);
    expect(back.fixtures[0].photo!.size).toBe(4);
    expect(back.fixtures[0].photo!.type).toBe('image/jpeg');
  });

  it('lehnt ungültige Dateien ab', () => {
    const msg = 'Keine gültige Lichtplan-Sicherung';
    expect(() => parseBackup('kaputt')).toThrow(msg);
    expect(() => parseBackup('{}')).toThrow(msg);
    expect(() => parseBackup('null')).toThrow(msg);
    expect(() => parseBackup(JSON.stringify({ app: 'lichtplan', version: 2, productions: [], positions: [], fixtures: [], types: [] }))).toThrow(msg);
    expect(() => parseBackup(JSON.stringify({ app: 'lichtplan', version: 1, productions: [], positions: [], fixtures: [] }))).toThrow(msg);
  });

  it('kaputte Datei lässt vorhandene Daten unangetastet', async () => {
    const p = prod(); await db.putProduction(p);
    try { await db.replaceAll(parseBackup('kaputt')); } catch { /* erwartet */ }
    expect((await db.listProductions()).map((x) => x.id)).toEqual([p.id]);
  });
});

describe('needsBackupReminder', () => {
  const now = 100 * DAY;
  it('älter als 7 Tage und Änderung danach → ja', () => {
    expect(needsBackupReminder({ lastBackupAt: now - 8 * DAY, lastChangeAt: now - DAY, firstUseAt: 0 }, now)).toBe(true);
  });
  it('keine Änderung seit Backup → nein', () => {
    expect(needsBackupReminder({ lastBackupAt: now - 8 * DAY, lastChangeAt: now - 9 * DAY, firstUseAt: 0 }, now)).toBe(false);
  });
  it('Backup jünger als 7 Tage → nein', () => {
    expect(needsBackupReminder({ lastBackupAt: now - 3 * DAY, lastChangeAt: now - DAY, firstUseAt: 0 }, now)).toBe(false);
  });
  it('nie gesichert, erste Nutzung vor 8 Tagen, Änderung → ja', () => {
    expect(needsBackupReminder({ lastBackupAt: null, lastChangeAt: now - DAY, firstUseAt: now - 8 * DAY }, now)).toBe(true);
  });
  it('keine Änderungen überhaupt → nein', () => {
    expect(needsBackupReminder({ lastBackupAt: null, lastChangeAt: null, firstUseAt: now - 30 * DAY }, now)).toBe(false);
  });
});
