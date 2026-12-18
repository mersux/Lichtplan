export type FixtureKind = 'PAR' | 'Profiler' | 'Fresnel' | 'PC' | 'Moving Head' | 'Sonstiges';
export const FIXTURE_KINDS: FixtureKind[] = ['PAR', 'Profiler', 'Fresnel', 'PC', 'Moving Head', 'Sonstiges'];

export interface Production { id: string; name: string; venue: string; date: string; note: string; createdAt: number }
export interface Position { id: string; productionId: string; name: string; order: number }
export interface FixtureType { id: string; name: string; kind: FixtureKind }
export interface Fixture {
  id: string; productionId: string; positionId: string; order: number;
  unit: number | null; channel: number | null; typeId: string | null;
  color: string; focus: string; note: string; photo: Blob | null; focused: boolean;
}
export type MetaKey = 'lastBackupAt' | 'lastChangeAt' | 'firstUseAt';

export interface AllData { productions: Production[]; positions: Position[]; fixtures: Fixture[]; types: FixtureType[] }

export const newId = (): string => crypto.randomUUID();
