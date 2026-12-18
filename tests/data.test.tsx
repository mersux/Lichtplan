import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { Data } from '../src/screens/Data';
import { Print } from '../src/screens/Print';
import * as db from '../src/db';
import { serializeBackup } from '../src/logic/backup';
import { prod, pos, fx } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const pickFile = (content: string) => {
  const input = screen.getByLabelText('Sicherung wiederherstellen') as HTMLInputElement;
  const file = new File([content], 'x.json', { type: 'application/json' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  fireEvent.change(input);
};

it('kaputte Sicherung: Meldung, Daten bleiben, keine Rückfrage', async () => {
  const p = prod({ name: 'Faust' }); await db.putProduction(p);
  const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<Data />);
  await screen.findByText('Faust');
  pickFile('kaputt');
  expect(await screen.findByText('Keine gültige Lichtplan-Sicherung')).toBeTruthy();
  expect(confirmSpy).not.toHaveBeenCalled();
  expect((await db.listProductions()).map((x) => x.name)).toEqual(['Faust']);
});

it('gültige Sicherung ersetzt nach Bestätigung alle Daten', async () => {
  await db.putProduction(prod({ name: 'Alt' }));
  const json = await serializeBackup({ productions: [prod({ name: 'Neu' })], positions: [], fixtures: [], types: [] });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<Data />);
  await screen.findByText('Alt');
  pickFile(json);
  await expect.poll(async () => (await db.listProductions()).map((x) => x.name)).toEqual(['Neu']);
  expect(window.confirm).toHaveBeenCalledWith('Alle aktuellen Daten werden ersetzt. Fortfahren?');
});

it('Druckansicht listet Geräte nach Position', async () => {
  const p = prod({ name: 'Faust' }); await db.putProduction(p);
  const q = pos(p.id, { name: '1. Zug' }); await db.putPosition(q);
  await db.putFixtures([fx({ productionId: p.id, positionId: q.id, channel: 12, color: 'L201', focus: 'Sessel', focused: true })]);
  render(<Print id={p.id} />);
  expect(await screen.findByText('1. Zug')).toBeTruthy();
  expect(screen.getByText('L201')).toBeTruthy();
  expect(screen.getByText('Sessel')).toBeTruthy();
  expect(screen.getByText('☑')).toBeTruthy();
});
