import { useState } from 'preact/hooks';
import * as db from '../db';
import type { Production } from '../types';
import { parseBackup, serializeBackup } from '../logic/backup';
import { toCsv } from '../logic/csv';
import { href } from '../router';
import { Topbar, useLoad } from '../ui';

type SaveResult = 'ok' | 'cancelled' | 'failed';

/** Teilt (iPhone) oder lädt eine Datei herunter. */
async function saveFile(name: string, content: string, type: string): Promise<SaveResult> {
  const file = new File([content], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'ok'; }
    catch (e) { return (e as Error).name === 'AbortError' ? 'cancelled' : 'failed'; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'ok';
}

const safeName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'lichtplan';

async function load() {
  const persisted = (await navigator.storage?.persisted?.().catch(() => false)) ?? false;
  const backupJson = await serializeBackup(await db.exportAll());
  return { productions: await db.listProductions(), lastBackupAt: await db.getMeta('lastBackupAt'), persisted, backupJson };
}

export function Data() {
  const [data, reload] = useLoad(load, []);
  const [msg, setMsg] = useState<{ text: string; error?: boolean }>();

  const backup = async () => {
    // Fertig vorbereitete Sicherung nutzen, damit Teilen noch in der Tipp-Geste startet (Safari)
    const json = data?.backupJson ?? await serializeBackup(await db.exportAll());
    const day = new Date().toISOString().slice(0, 10);
    const r = await saveFile(`lichtplan-sicherung-${day}.json`, json, 'application/json');
    if (r === 'ok') {
      await db.setMeta('lastBackupAt', Date.now());
      setMsg({ text: 'Sicherung gespeichert.' }); reload();
    } else if (r === 'failed') {
      setMsg({ text: 'Sicherung wurde nicht gespeichert. Bitte noch einmal tippen.', error: true }); reload();
    }
  };

  const restore = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      if (!confirm('Alle aktuellen Daten werden ersetzt. Fortfahren?')) return;
      await db.replaceAll(parsed);
      setMsg({ text: `Wiederhergestellt: ${parsed.productions.length} Produktionen.` }); reload();
    } catch (err) {
      setMsg({ text: (err as Error).message, error: true });
    } finally {
      input.value = '';
    }
  };

  const csv = async (p: Production) => {
    const [positions, fixtures, types] = await Promise.all([db.listPositions(p.id), db.listFixtures(p.id), db.listTypes()]);
    await saveFile(`${safeName(p.name)}.csv`, toCsv(positions, fixtures, types), 'text/csv');
  };

  return (
    <div class="screen">
      <Topbar title="Daten" back={href({ name: 'productions' })} />
      {msg && <p class={msg.error ? 'error' : 'muted'} role="status">{msg.text}</p>}

      <section class="card stack">
        <h2>Sicherung</h2>
        <p class="small muted">
          Die Daten liegen nur auf diesem Gerät. Speichere regelmäßig eine Sicherung, z. B. in iCloud Drive.<br />
          Letzte Sicherung: {data?.lastBackupAt ? new Date(data.lastBackupAt).toLocaleString('de-DE') : 'noch nie'}
          {data && !data.persisted && <><br />Hinweis: Der Browser hat dauerhaften Speicher nicht garantiert. Installiere die App auf dem Home-Bildschirm.</>}
        </p>
        <button class="primary" style={{ width: '100%' }} onClick={backup}>Sicherung speichern</button>
        <label class="btn" style={{ width: '100%' }}>
          <input type="file" accept="application/json,.json" aria-label="Sicherung wiederherstellen" style={{ display: 'none' }} onChange={restore} />
          Sicherung wiederherstellen…
        </label>
      </section>

      <section class="card stack" style={{ marginTop: 12 }}>
        <h2>CSV-Export</h2>
        {data?.productions.length === 0 && <p class="small muted">Keine Produktionen.</p>}
        {data?.productions.map((p) => (
          <div key={p.id} class="row"><span class="grow">{p.name}</span><button onClick={() => csv(p)}>CSV</button></div>
        ))}
      </section>

      <section class="card" style={{ marginTop: 12 }}>
        <h2>Auf dem iPhone installieren</h2>
        <p class="small muted">In Safari über Teilen → „Zum Home-Bildschirm“ hinzufügen. Danach startet Lichtplan wie eine App und funktioniert auch ohne Netz.</p>
      </section>
    </div>
  );
}
