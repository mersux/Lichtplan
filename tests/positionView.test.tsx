import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/preact';
import { PositionView } from '../src/screens/PositionView';
import * as db from '../src/db';
import { prod, pos, fx } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

async function setup() {
  const p = prod({ name: 'Faust' }); await db.putProduction(p);
  const q = pos(p.id, { name: '1. Zug' }); await db.putPosition(q);
  await db.putType({ id: 't', name: 'Profiler 750', kind: 'Profiler' });
  const k12 = fx({ productionId: p.id, positionId: q.id, order: 0, unit: 1, channel: 12, typeId: 't', color: 'L201', focus: 'Sessel links' });
  const k13 = fx({ productionId: p.id, positionId: q.id, order: 1, unit: 2, channel: 13, focused: true });
  await db.putFixtures([k12, k13]);
  return { p, k12, k13 };
}

const row = (ch: number) => screen.getByText(`K ${ch}`).closest('.fx') as HTMLElement;

it('zeigt Geräte und hakt ab', async () => {
  const { p } = await setup();
  render(<PositionView id={p.id} />);
  expect(await screen.findByText('K 12')).toBeTruthy();
  expect(screen.getByText('Profiler 750')).toBeTruthy();
  expect(screen.getByText('Fokus: Sessel links')).toBeTruthy();
  expect(within(row(13)).getByText('Fokus: –')).toBeTruthy();
  expect(screen.getByText('1/2')).toBeTruthy();
  const btn = within(row(12)).getByRole('button', { name: 'gerichtet' });
  expect(btn.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(btn);
  await expect.poll(() => btn.getAttribute('aria-pressed')).toBe('true');
  await expect.poll(async () => (await db.listFixtures(p.id)).every((f) => f.focused)).toBe(true);
  expect(screen.getByText('2/2')).toBeTruthy();
});

it('Nur offene und Suche filtern', async () => {
  const { p } = await setup();
  render(<PositionView id={p.id} />);
  await screen.findByText('K 12');
  fireEvent.click(screen.getByLabelText('Nur offene'));
  await expect.poll(() => screen.queryByText('K 13')).toBeNull();
  expect(screen.getByText('K 12')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Nur offene'));
  fireEvent.input(screen.getByRole('searchbox'), { target: { value: '13' } });
  await expect.poll(() => screen.queryByText('K 12')).toBeNull();
  expect(screen.getByText('K 13')).toBeTruthy();
});

it('Alle Haken zurücksetzen mit Bestätigung', async () => {
  const { p } = await setup();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<PositionView id={p.id} />);
  await screen.findByText('K 12');
  fireEvent.click(screen.getByRole('button', { name: 'Alle Haken zurücksetzen' }));
  await expect.poll(async () => (await db.listFixtures(p.id)).some((f) => f.focused)).toBe(false);
  expect(window.confirm).toHaveBeenCalledWith('Alle Haken in „Faust“ zurücksetzen?');
});

it('ohne Positionen gibt es einen Hinweis', async () => {
  const p = prod(); await db.putProduction(p);
  render(<PositionView id={p.id} />);
  expect(await screen.findByText('Positionen anlegen')).toBeTruthy();
});
