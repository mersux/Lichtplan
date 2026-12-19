import { it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { FixtureEdit } from '../src/screens/FixtureEdit';
import { BulkCreate } from '../src/screens/BulkCreate';
import { Productions } from '../src/screens/Productions';
import * as db from '../src/db';
import { prod, pos } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); location.hash = ''; });
afterEach(cleanup);

const settle = () => new Promise((r) => setTimeout(r, 200));

it('doppeltes Tippen auf Speichern legt ein neues Gerät nur einmal an', async () => {
  const p = prod(); await db.putProduction(p);
  const q = pos(p.id); await db.putPosition(q);
  render(<FixtureEdit id={p.id} fixtureId="new" positionId={q.id} />);
  const btn = await screen.findByRole('button', { name: 'Speichern' });
  fireEvent.click(btn); fireEvent.click(btn);
  await settle();
  expect(await db.listFixtures(p.id)).toHaveLength(1);
});

it('doppeltes Tippen auf Anlegen bei Mehrere anlegen legt nur einmal an', async () => {
  const p = prod(); await db.putProduction(p);
  const q = pos(p.id); await db.putPosition(q);
  render(<BulkCreate id={p.id} positionId={q.id} />);
  fireEvent.input(await screen.findByLabelText('Anzahl'), { target: { value: '3' } });
  const btn = screen.getByRole('button', { name: 'Anlegen' });
  fireEvent.click(btn); fireEvent.click(btn);
  await settle();
  expect(await db.listFixtures(p.id)).toHaveLength(3);
});

it('doppeltes Tippen auf Duplizieren kopiert eine Produktion nur einmal', async () => {
  await db.putProduction(prod({ name: 'Hamlet' }));
  render(<Productions />);
  const btn = await screen.findByRole('button', { name: 'Hamlet duplizieren' });
  fireEvent.click(btn); fireEvent.click(btn);
  await settle();
  expect(await db.listProductions()).toHaveLength(2);
});
