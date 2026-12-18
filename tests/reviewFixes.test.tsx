import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { PositionView } from '../src/screens/PositionView';
import { FixtureEdit } from '../src/screens/FixtureEdit';
import { Data } from '../src/screens/Data';
import { useRoute } from '../src/router';
import * as db from '../src/db';
import { prod, pos, fx } from './helpers/factories';

beforeEach(async () => { await db._resetForTests(); sessionStorage.clear(); location.hash = ''; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('Scrollposition der Hauptansicht wird beim Verlassen gemerkt und nach dem Laden wiederhergestellt', async () => {
  const p = prod(); await db.putProduction(p);
  const q = pos(p.id); await db.putPosition(q);
  await db.putFixtures([fx({ productionId: p.id, positionId: q.id, channel: 1 })]);
  function Probe() { useRoute(); return null; }
  render(<Probe />);
  Object.defineProperty(window, 'scrollY', { value: 640, configurable: true });
  const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  window.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: `http://x/#/p/${p.id}`, newURL: `http://x/#/p/${p.id}/f/a` }));
  cleanup();
  location.hash = `#/p/${p.id}`;
  render(<PositionView id={p.id} />);
  await screen.findByText('K 1');
  await expect.poll(() => scrollSpy.mock.calls.some((c) => c[0] === 0 && c[1] === 640)).toBe(true);
});

async function fixtureSetup() {
  const p = prod(); await db.putProduction(p);
  const q = pos(p.id); await db.putPosition(q);
  const f = fx({ productionId: p.id, positionId: q.id, channel: 5 }); await db.putFixtures([f]);
  location.hash = `#/p/${p.id}/f/${f.id}`;
  return { p, f };
}

it('Zurück mit ungespeicherten Änderungen fragt nach und bleibt bei Nein', async () => {
  const { f } = await fixtureSetup();
  const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<FixtureEdit id={f.productionId} fixtureId={f.id} />);
  await expect.poll(() => (screen.getByLabelText('Kanal') as HTMLInputElement).value).toBe('5');
  fireEvent.input(screen.getByLabelText('Fokus'), { target: { value: 'Sessel' } });
  const back = screen.getByRole('link', { name: 'Zurück' });
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  back.dispatchEvent(ev);
  expect(confirmSpy).toHaveBeenCalledWith('Ungespeicherte Änderungen verwerfen?');
  expect(ev.defaultPrevented).toBe(true);
});

it('Zurück ohne Änderungen fragt nicht', async () => {
  const { f } = await fixtureSetup();
  const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<FixtureEdit id={f.productionId} fixtureId={f.id} />);
  await expect.poll(() => (screen.getByLabelText('Kanal') as HTMLInputElement).value).toBe('5');
  const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
  screen.getByRole('link', { name: 'Zurück' }).dispatchEvent(ev);
  expect(confirmSpy).not.toHaveBeenCalled();
});

it('fehlgeschlagenes Teilen gilt nicht als Sicherung', async () => {
  await db.putProduction(prod({ name: 'Faust' }));
  const err = Object.assign(new Error('gesture'), { name: 'NotAllowedError' });
  Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
  Object.defineProperty(navigator, 'share', { value: () => Promise.reject(err), configurable: true });
  try {
    render(<Data />);
    await screen.findByText('Faust');
    fireEvent.click(screen.getByRole('button', { name: 'Sicherung speichern' }));
    expect(await screen.findByText(/Sicherung wurde nicht gespeichert/)).toBeTruthy();
    expect(await db.getMeta('lastBackupAt')).toBeNull();
  } finally {
    delete (navigator as unknown as Record<string, unknown>).canShare;
    delete (navigator as unknown as Record<string, unknown>).share;
  }
});
