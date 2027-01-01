import { createLocalProfile, type LocalProfile, type Runtime } from '@fermentation-station/domain';

import type { Database } from './database';
import { migrate } from './migrations';

export interface Notebook {
  readonly profile: LocalProfile;
  getBatchSnapshot(id: string): Promise<{ version: number; snapshot: string } | null>;
  close(): Promise<void>;
}

async function ensureLocalProfile(db: Database, runtime: Runtime): Promise<LocalProfile> {
  const existing = await db.getFirstAsync<LocalProfile>(
    `SELECT id, created_at AS createdAt, time_zone AS timeZone FROM profiles WHERE kind = 'local'`,
  );
  if (existing) return existing;

  const profile = createLocalProfile(runtime);
  await db.runAsync(
    "INSERT INTO profiles (id, kind, created_at, time_zone) VALUES (?, 'local', ?, ?)",
    profile.id,
    profile.createdAt,
    profile.timeZone,
  );
  return profile;
}

export async function openNotebook(db: Database, runtime: Runtime): Promise<Notebook> {
  try {
    await db.execAsync('PRAGMA foreign_keys = ON');
    await db.execAsync('BEGIN IMMEDIATE');
    let profile: LocalProfile;
    try {
      await migrate(db);
      profile = await ensureLocalProfile(db, runtime);
      await db.execAsync('COMMIT');
    } catch (error) {
      await db.execAsync('ROLLBACK');
      throw error;
    }

    return {
      profile,
      getBatchSnapshot: (id) =>
        db.getFirstAsync<{ version: number; snapshot: string }>(
          'SELECT version, snapshot FROM batches WHERE profile_id = ? AND id = ?',
          profile.id,
          id,
        ),
      close: () => db.closeAsync(),
    };
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}
