import { useEffect, useMemo, useState } from 'preact/hooks';
import * as db from '../db';
import { newId, type Fixture, type FixtureType, type Position } from '../types';
import { duplicateFixture, moveFixture, sortedForPosition } from '../logic/fixtures';
import { shrinkPhoto } from '../logic/photo';
import { href, navigate } from '../router';
import { Topbar, parseNum, useBusy } from '../ui';

interface Form { positionId: string; unit: string; channel: string; typeId: string; color: string; focus: string; note: string; focused: boolean; photo: Blob | null }
interface Loaded { positions: Position[]; fixtures: Fixture[]; types: FixtureType[]; existing?: Fixture }

const str = (n: number | null) => (n === null ? '' : String(n));
const NEW_TYPE = '__new__';

export function FixtureEdit(props: { id: string; fixtureId: string; positionId?: string }) {
  const isNew = props.fixtureId === 'new';
  const [data, setData] = useState<Loaded>();
  const [form, setForm] = useState<Form>();
  const [initial, setInitial] = useState<Form>();
  const [error, setError] = useState('');
  const [busy, guard] = useBusy();

  useEffect(() => {
    (async () => {
      const [positions, fixtures, types] = await Promise.all([db.listPositions(props.id), db.listFixtures(props.id), db.listTypes()]);
      const existing = isNew ? undefined : fixtures.find((f) => f.id === props.fixtureId);
      let f: Form;
      if (existing) {
        f = { positionId: existing.positionId, unit: str(existing.unit), channel: str(existing.channel), typeId: existing.typeId ?? '',
          color: existing.color, focus: existing.focus, note: existing.note, focused: existing.focused, photo: existing.photo };
      } else {
        const positionId = props.positionId ?? positions[0]?.id ?? '';
        const siblings = sortedForPosition(fixtures, positionId);
        const last = siblings[siblings.length - 1];
        const inc = (n: number | null | undefined) => (n == null ? '' : String(n + 1));
        f = { positionId, unit: inc(last?.unit), channel: inc(last?.channel), typeId: last?.typeId ?? '',
          color: last?.color ?? '', focus: '', note: '', focused: false, photo: null };
      }
      setData({ positions, fixtures, types, existing });
      setForm(f);
      setInitial(f);
    })();
  }, [props.id, props.fixtureId, props.positionId]);

  const photoUrl = useMemo(() => (form?.photo ? URL.createObjectURL(form.photo) : null), [form?.photo]);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

  if (!data || !form) return <div class="screen" />;
  if (!isNew && !data.existing) return <div class="screen"><Topbar title="Gerät nicht gefunden" back={href({ name: 'production', id: props.id })} /></div>;
  const back = href({ name: 'production', id: props.id });
  const dirty = !!initial && (Object.keys(form) as (keyof Form)[]).some((k) => form[k] !== initial[k]);
  const onBack = (e: MouseEvent) => {
    if (dirty && !confirm('Ungespeicherte Änderungen verwerfen?')) e.preventDefault();
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const onInput = (k: 'unit' | 'channel' | 'color' | 'focus' | 'note') => (e: Event) => set(k, (e.target as HTMLInputElement).value);

  /** Speichert und gibt das gespeicherte Gerät zurück. */
  const persist = async (): Promise<Fixture | null> => {
    if (!form.positionId) { setError('Bitte zuerst eine Position anlegen.'); return null; }
    const ex = data.existing;
    const moved = !ex || ex.positionId !== form.positionId;
    const siblings = sortedForPosition(data.fixtures.filter((f) => f.id !== ex?.id), form.positionId);
    const order = moved ? (siblings.length ? siblings[siblings.length - 1].order + 1 : 0) : ex!.order;
    const f: Fixture = {
      id: ex?.id ?? newId(), productionId: props.id, positionId: form.positionId, order,
      unit: parseNum(form.unit), channel: parseNum(form.channel), typeId: form.typeId || null,
      color: form.color.trim(), focus: form.focus.trim(), note: form.note.trim(), focused: form.focused, photo: form.photo,
    };
    await db.putFixtures([f]);
    return f;
  };

  const save = guard(async (e: Event) => {
    e.preventDefault();
    if (!(await persist())) return false;
    navigate({ name: 'production', id: props.id });
    return true;
  });

  const duplicate = guard(async () => {
    const f = await persist();
    if (!f) return false;
    const all = [...data.fixtures.filter((x) => x.id !== f.id), f];
    const changed = duplicateFixture(all, f.id);
    await db.putFixtures(changed);
    const known = new Set(all.map((x) => x.id));
    const copy = changed.find((x) => !known.has(x.id))!;
    navigate({ name: 'fixture', id: props.id, fixtureId: copy.id });
    return true;
  });

  const move = guard(async (dir: -1 | 1) => {
    const f = await persist();
    if (!f) return false;
    const all = [...data.fixtures.filter((x) => x.id !== f.id), f];
    const changed = moveFixture(all, f.id, dir);
    await db.putFixtures(changed);
    const byId = new Map(changed.map((x) => [x.id, x]));
    setData({ ...data, existing: byId.get(f.id) ?? f, fixtures: all.map((x) => byId.get(x.id) ?? x) });
    setInitial(form);
  });

  const remove = guard(async () => {
    if (!data.existing || !confirm('Dieses Gerät löschen?')) return false;
    await db.deleteFixture(data.existing.id);
    navigate({ name: 'production', id: props.id });
    return true;
  });

  const onType = async (e: Event) => {
    const v = (e.target as HTMLSelectElement).value;
    if (v !== NEW_TYPE) return set('typeId', v);
    const name = prompt('Name des neuen Gerätetyps (z. B. „Profiler 750“)')?.trim();
    if (!name) { (e.target as HTMLSelectElement).value = form.typeId; return; }
    const t: FixtureType = { id: newId(), name, kind: 'Sonstiges' };
    await db.putType(t);
    setData({ ...data, types: [...data.types, t].sort((a, b) => a.name.localeCompare(b.name, 'de')) });
    set('typeId', t.id);
  };

  const onPhoto = async (e: Event) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try { set('photo', await shrinkPhoto(file)); } catch { setError('Foto konnte nicht geladen werden.'); }
  };

  const siblings = data.existing ? sortedForPosition(data.fixtures, data.existing.positionId) : [];
  const idx = siblings.findIndex((f) => f.id === data.existing?.id);

  return (
    <div class="screen">
      <Topbar title={isNew ? 'Neues Gerät' : 'Gerät'} back={back} onBack={onBack} />
      <form class="stack" onSubmit={save}>
        {data.positions.length === 0 && (
          <p class="error">Noch keine Positionen. <a href={href({ name: 'positions', id: props.id })}>Positionen anlegen</a></p>
        )}
        <label class="field"><span>Position</span>
          <select value={form.positionId} onChange={(e) => set('positionId', (e.target as HTMLSelectElement).value)}>
            {data.positions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div class="grid2">
          <label class="field"><span>Nummer</span><input inputMode="numeric" pattern="[0-9]*" value={form.unit} onInput={onInput('unit')} /></label>
          <label class="field"><span>Kanal</span><input inputMode="numeric" pattern="[0-9]*" value={form.channel} onInput={onInput('channel')} /></label>
        </div>
        <label class="field"><span>Typ</span>
          <select value={form.typeId} onChange={onType}>
            <option value="">–</option>
            {data.types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value={NEW_TYPE}>+ Neuer Typ…</option>
          </select>
        </label>
        <label class="field"><span>Filter</span><input value={form.color} onInput={onInput('color')} autoCapitalize="characters" /></label>
        <label class="field"><span>Fokus</span><textarea value={form.focus} onInput={onInput('focus')} /></label>
        <label class="field"><span>Notiz</span><textarea value={form.note} onInput={onInput('note')} /></label>
        <label class="toggle"><input type="checkbox" checked={form.focused} onChange={() => set('focused', !form.focused)} />gerichtet</label>
        <div class="field">
          <span class="small muted">Foto</span>
          {photoUrl && <img class="photo-preview" src={photoUrl} alt="Foto des Geräts" />}
          <div class="row" style={{ marginTop: 6 }}>
            <label class="btn"><input type="file" accept="image/*" capture="environment" style={{ display: 'none' }} onChange={onPhoto} />{form.photo ? 'Foto ersetzen' : 'Foto aufnehmen'}</label>
            {form.photo && <button type="button" onClick={() => set('photo', null)}>Foto entfernen</button>}
          </div>
        </div>
        {error && <p class="error">{error}</p>}
        <button type="submit" class="primary" style={{ width: '100%' }} disabled={busy}>Speichern</button>
        <div class="row" style={{ flexWrap: 'wrap' }}>
          <button type="button" disabled={busy} onClick={duplicate}>Duplizieren</button>
          {!isNew && <>
            <button type="button" aria-label="Nach oben" disabled={busy || idx <= 0} onClick={() => move(-1)}>↑</button>
            <button type="button" aria-label="Nach unten" disabled={busy || idx < 0 || idx >= siblings.length - 1} onClick={() => move(1)}>↓</button>
            <span class="grow" />
            <button type="button" class="danger" disabled={busy} onClick={remove}>Löschen</button>
          </>}
        </div>
      </form>
    </div>
  );
}
