import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';

export function Topbar(props: { title: string; back?: string; onBack?: (e: MouseEvent) => void; children?: ComponentChildren }) {
  return (
    <header class="topbar no-print">
      {props.back && <a class="btn ghost" href={props.back} aria-label="Zurück" onClick={props.onBack}>‹ Zurück</a>}
      <h1>{props.title}</h1>
      {props.children}
    </header>
  );
}

export function ProgressBar(props: { done: number; total: number }) {
  const pct = props.total ? Math.round((props.done / props.total) * 100) : 0;
  return <div class="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${pct}%` }} /></div>;
}

/** Lädt Daten asynchron; reload() lädt neu. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): [T | undefined, () => void] {
  const [data, setData] = useState<T>();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    load().then((d) => { if (alive) setData(d); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return [data, reload];
}

/** Zahl aus Eingabefeld, leer → null. */
export function parseNum(v: string): number | null {
  const t = v.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? Math.trunc(n) : null;
}
