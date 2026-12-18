import type { Fixture, Position, Production } from '../../src/types';

let n = 0;
export const id = (p = 'id') => `${p}${++n}`;

export function prod(partial: Partial<Production> = {}): Production {
  return { id: id('prod'), name: 'Faust', venue: '', date: '', note: '', createdAt: Date.now(), ...partial };
}
export function pos(productionId: string, partial: Partial<Position> = {}): Position {
  return { id: id('pos'), productionId, name: '1. Zug', order: 0, ...partial };
}
export function fx(partial: Partial<Fixture> = {}): Fixture {
  return {
    id: id('fx'), productionId: 'prod', positionId: 'pos', order: 0,
    unit: null, channel: null, typeId: null, color: '', focus: '', note: '', photo: null, focused: false,
    ...partial,
  };
}
