import { useEffect, useState } from 'preact/hooks';

export type Route =
  | { name: 'productions' }
  | { name: 'production'; id: string }
  | { name: 'positions'; id: string }
  | { name: 'fixture'; id: string; fixtureId: string; positionId?: string }
  | { name: 'bulk'; id: string; positionId?: string }
  | { name: 'types' }
  | { name: 'data' }
  | { name: 'print'; id: string };

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '');
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  const pos = params.get('pos') ?? undefined;
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);

  if (parts.length === 1 && parts[0] === 'types') return { name: 'types' };
  if (parts.length === 1 && parts[0] === 'data') return { name: 'data' };
  if (parts[0] === 'p' && parts[1]) {
    const id = parts[1];
    if (parts.length === 2) return { name: 'production', id };
    if (parts.length === 3 && parts[2] === 'positions') return { name: 'positions', id };
    if (parts.length === 3 && parts[2] === 'print') return { name: 'print', id };
    if (parts.length === 3 && parts[2] === 'bulk') return pos ? { name: 'bulk', id, positionId: pos } : { name: 'bulk', id };
    if (parts.length === 4 && parts[2] === 'f') {
      return pos
        ? { name: 'fixture', id, fixtureId: parts[3], positionId: pos }
        : { name: 'fixture', id, fixtureId: parts[3] };
    }
  }
  return { name: 'productions' };
}

const e = encodeURIComponent;

export function href(r: Route): string {
  switch (r.name) {
    case 'productions': return '#/';
    case 'types': return '#/types';
    case 'data': return '#/data';
    case 'production': return `#/p/${e(r.id)}`;
    case 'positions': return `#/p/${e(r.id)}/positions`;
    case 'print': return `#/p/${e(r.id)}/print`;
    case 'bulk': return `#/p/${e(r.id)}/bulk${r.positionId ? `?pos=${e(r.positionId)}` : ''}`;
    case 'fixture': return `#/p/${e(r.id)}/f/${e(r.fixtureId)}${r.positionId ? `?pos=${e(r.positionId)}` : ''}`;
  }
}

export function navigate(r: Route): void {
  location.hash = href(r);
}

const scrollKey = (hash: string) => `scroll:${hash || '#/'}`;

/** Gemerkte Scrollposition für einen Hash (oder null). */
export function savedScroll(hash: string): number | null {
  const v = sessionStorage.getItem(scrollKey(hash));
  return v === null ? null : Number(v);
}

/** Stellt die gemerkte Scrollposition des aktuellen Hashs wieder her. */
export function restoreScroll(): void {
  const y = savedScroll(location.hash);
  if (y !== null) window.scrollTo(0, y);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const on = (e: HashChangeEvent) => {
      try { sessionStorage.setItem(scrollKey(new URL(e.oldURL).hash), String(window.scrollY)); } catch { /* egal */ }
      setRoute(parseRoute(location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
