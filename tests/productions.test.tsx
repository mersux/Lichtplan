import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { Productions } from '../src/screens/Productions';
import { Positions } from '../src/screens/Positions';
import * as db from '../src/db';
import { prod, pos, fx } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); });
afterEach(cleanup);

describe('Produktionen', () => {
  it('legt eine Produktion an und zeigt sie mit Fortschritt', async () => {
    render(<Productions />);
    fireEvent.click(await screen.findByRole('button', { name: 'Neue Produktion' }));
    fireEvent.input(screen.getByLabelText('Name'), { target: { value: 'Faust' } });
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    expect(await screen.findByText('Faust')).toBeTruthy();
    expect(await screen.findByText('0/0 gerichtet')).toBeTruthy();
    expect((await db.listProductions()).map((p) => p.name)).toEqual(['Faust']);
  });

  it('zeigt den Fortschritt vorhandener Produktionen', async () => {
    const p = prod({ name: 'Hamlet' }); await db.putProduction(p);
    await db.putFixtures([fx({ productionId: p.id, focused: true }), fx({ productionId: p.id })]);
    render(<Productions />);
    expect(await screen.findByText('1/2 gerichtet')).toBeTruthy();
  });

  it('dupliziert eine Produktion mit Positionen und Geräten, Haken offen', async () => {
    const p = prod({ name: 'Hamlet' }); await db.putProduction(p);
    const q = pos(p.id); await db.putPosition(q);
    await db.putFixtures([fx({ productionId: p.id, positionId: q.id, focused: true, channel: 7 })]);
    render(<Productions />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hamlet duplizieren' }));
    expect(await screen.findByText('Hamlet (Kopie)')).toBeTruthy();
    const copy = (await db.listProductions()).find((x) => x.name === 'Hamlet (Kopie)')!;
    const [cpos] = await db.listPositions(copy.id);
    const [cfx] = await db.listFixtures(copy.id);
    expect(cpos.name).toBe('1. Zug');
    expect(cfx).toMatchObject({ positionId: cpos.id, channel: 7, focused: false });
    expect(await db.listFixtures(p.id)).toHaveLength(1);
  });
});

describe('Positionen', () => {
  it('fügt Positionen hinzu und sortiert sie um', async () => {
    const p = prod(); await db.putProduction(p);
    render(<Positions id={p.id} />);
    const input = await screen.findByLabelText('Neue Position');
    fireEvent.input(input, { target: { value: '1. Zug' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    await screen.findByText('1. Zug');
    fireEvent.input(input, { target: { value: 'Portal links' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    await screen.findByText('Portal links');
    fireEvent.click(screen.getByRole('button', { name: 'Portal links nach oben' }));
    await expect.poll(async () => (await db.listPositions(p.id)).map((x) => x.name)).toEqual(['Portal links', '1. Zug']);
  });
});
