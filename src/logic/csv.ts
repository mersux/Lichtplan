import type { Fixture, FixtureType, Position } from '../types';
import { sortedForPosition } from './fixtures';

const HEADER = ['Position', 'Nr', 'Kanal', 'Typ', 'Filter', 'Fokus', 'Gerichtet', 'Notiz'];

function cell(v: string | number | null): string {
  const s = v === null ? '' : String(v);
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(positions: Position[], fixtures: Fixture[], types: FixtureType[]): string {
  const typeName = new Map(types.map((t) => [t.id, t.name]));
  const rows = [HEADER.join(';')];
  for (const p of [...positions].sort((a, b) => a.order - b.order)) {
    for (const f of sortedForPosition(fixtures, p.id)) {
      rows.push([
        p.name, f.unit, f.channel, f.typeId ? typeName.get(f.typeId) ?? '' : '',
        f.color, f.focus, f.focused ? 'ja' : 'nein', f.note,
      ].map(cell).join(';'));
    }
  }
  return '\uFEFF' + rows.join('\r\n') + '\r\n';
}
