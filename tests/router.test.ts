import { describe, it, expect } from 'vitest';
import { parseRoute, href, type Route } from '../src/router';

describe('router', () => {
  it('parst bekannte Routen', () => {
    expect(parseRoute('')).toEqual({ name: 'productions' });
    expect(parseRoute('#/')).toEqual({ name: 'productions' });
    expect(parseRoute('#/p/abc')).toEqual({ name: 'production', id: 'abc' });
    expect(parseRoute('#/p/abc/positions')).toEqual({ name: 'positions', id: 'abc' });
    expect(parseRoute('#/p/abc/f/new?pos=x')).toEqual({ name: 'fixture', id: 'abc', fixtureId: 'new', positionId: 'x' });
    expect(parseRoute('#/p/abc/f/f1')).toEqual({ name: 'fixture', id: 'abc', fixtureId: 'f1' });
    expect(parseRoute('#/data')).toEqual({ name: 'data' });
  });
  it('fällt bei Unbekanntem auf Produktionen zurück', () => {
    expect(parseRoute('#/quatsch')).toEqual({ name: 'productions' });
  });
  it('href ist die Umkehrung von parseRoute', () => {
    const routes: Route[] = [
      { name: 'productions' }, { name: 'types' }, { name: 'data' },
      { name: 'production', id: 'a' }, { name: 'positions', id: 'a' },
      { name: 'bulk', id: 'a', positionId: 'b' }, { name: 'bulk', id: 'a' },
      { name: 'print', id: 'a' }, { name: 'fixture', id: 'a', fixtureId: 'new', positionId: 'p' },
    ];
    for (const r of routes) expect(parseRoute(href(r))).toEqual(r);
  });
});
