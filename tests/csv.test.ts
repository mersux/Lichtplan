import { it, expect } from 'vitest';
import { toCsv } from '../src/logic/csv';
import { fx } from './helpers/factories';
import type { Position } from '../src/types';

const p2: Position = { id: 'b', productionId: 'prod', name: 'Portal; links', order: 1 };
const p1: Position = { id: 'a', productionId: 'prod', name: '1. Zug', order: 0 };
const types = [{ id: 't', name: 'Profiler 750', kind: 'Profiler' as const }];

it('BOM, Kopfzeile, Reihenfolge, Quoting, leere Felder', () => {
  const csv = toCsv([p2, p1], [
    fx({ positionId: 'b', order: 0, unit: 1, channel: 5 }),
    fx({ positionId: 'a', order: 1, unit: 2, channel: null, typeId: 'unbekannt' }),
    fx({ positionId: 'a', order: 0, unit: 1, channel: 12, typeId: 't', color: 'L201', focus: 'Tür "hinten"; Kopf\nhöhe', focused: true, note: 'Ä' }),
  ], types);
  expect(csv.startsWith('\uFEFFPosition;Nr;Kanal;Typ;Filter;Fokus;Gerichtet;Notiz\r\n')).toBe(true);
  const body = csv.slice(1).split('\r\n');
  expect(body[1]).toBe('1. Zug;1;12;Profiler 750;L201;"Tür ""hinten""; Kopf\nhöhe";ja;Ä');
  expect(body[2]).toBe('1. Zug;2;;;;;nein;');
  expect(body[3]).toBe('"Portal; links";1;5;;;;nein;');
});
