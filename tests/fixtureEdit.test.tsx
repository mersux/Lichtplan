import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { FixtureEdit } from '../src/screens/FixtureEdit';
import { BulkCreate } from '../src/screens/BulkCreate';
import { Types } from '../src/screens/Types';
import * as db from '../src/db';
import { prod, pos, fx } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); location.hash = ''; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function setup() {
  const p = prod(); await db.putProduction(p);
  const q = pos(p.id); await db.putPosition(q);
  const last = fx({ productionId: p.id, positionId: q.id, order: 0, unit: 4, channel: 20, color: 'L201' });
  await db.putFixtures([last]);
  return { p, q, last };
}
const val = (label: string) => (screen.getByLabelText(label) as HTMLInputElement).value;

it('neues Gerät wird aus dem letzten der Position vorbelegt', async () => {
  const { p, q } = await setup();
  render(<FixtureEdit id={p.id} fixtureId="new" positionId={q.id} />);
  await expect.poll(() => val('Kanal')).toBe('21');
  expect(val('Nummer')).toBe('5');
  expect(val('Filter')).toBe('L201');
  fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await expect.poll(async () => (await db.listFixtures(p.id)).length).toBe(2);
  const created = (await db.listFixtures(p.id)).find((f) => f.channel === 21)!;
  expect(created.order).toBe(1);
  await expect.poll(() => location.hash).toBe(`#/p/${p.id}`);
});

it('leerer Kanal wird als null gespeichert', async () => {
  const { p, last } = await setup();
  render(<FixtureEdit id={p.id} fixtureId={last.id} />);
  await expect.poll(() => val('Kanal')).toBe('20');
  fireEvent.input(screen.getByLabelText('Kanal'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
  await expect.poll(async () => (await db.getFixture(last.id))?.channel).toBeNull();
});

it('Duplizieren legt Kopie direkt dahinter an und öffnet sie', async () => {
  const { p, q, last } = await setup();
  await db.putFixtures([fx({ productionId: p.id, positionId: q.id, order: 1, channel: 99 })]);
  render(<FixtureEdit id={p.id} fixtureId={last.id} />);
  await expect.poll(() => val('Kanal')).toBe('20');
  fireEvent.click(screen.getByRole('button', { name: 'Duplizieren' }));
  await expect.poll(async () => (await db.listFixtures(p.id)).length).toBe(3);
  const all = (await db.listFixtures(p.id)).sort((a, b) => a.order - b.order);
  expect(all.map((f) => f.channel)).toEqual([20, 21, 99]);
  await expect.poll(() => location.hash).toBe(`#/p/${p.id}/f/${all[1].id}`);
});

it('Mehrere anlegen', async () => {
  const { p, q } = await setup();
  render(<BulkCreate id={p.id} positionId={q.id} />);
  await screen.findByLabelText('Anzahl');
  fireEvent.input(screen.getByLabelText('Anzahl'), { target: { value: '3' } });
  fireEvent.input(screen.getByLabelText('Start-Kanal'), { target: { value: '11' } });
  fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
  await expect.poll(async () => (await db.listFixtures(p.id)).length).toBe(4);
  const chans = (await db.listFixtures(p.id)).map((f) => f.channel).sort((a, b) => a! - b!);
  expect(chans).toEqual([11, 12, 13, 20]);
});

it('Gerätetyp anlegen und löschen', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<Types />);
  fireEvent.input(await screen.findByLabelText('Name des Typs'), { target: { value: 'Fresnel 1kW' } });
  fireEvent.change(screen.getByLabelText('Art'), { target: { value: 'Fresnel' } });
  fireEvent.click(screen.getByRole('button', { name: 'Typ hinzufügen' }));
  expect(await screen.findByText('Fresnel 1kW')).toBeTruthy();
  expect((await db.listTypes())[0]).toMatchObject({ name: 'Fresnel 1kW', kind: 'Fresnel' });
  fireEvent.click(screen.getByRole('button', { name: 'Fresnel 1kW löschen' }));
  await expect.poll(async () => (await db.listTypes()).length).toBe(0);
});
