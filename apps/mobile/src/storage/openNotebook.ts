import { createBatchDraft, createLocalProfile, type FermentType, type LocalProfile, type Runtime } from '@fermentation-station/domain';

import type { Database } from './database';
import { migrate } from './migrations';

export interface Notebook {
  readonly profile: LocalProfile;
  getBatchSnapshot(id: string): Promise<{ version: number; snapshot: string } | null>;
  createBatch(input: { name: string; type: FermentType; startedAt: Date; checkAt?: Date }): Promise<string>;
  listBatches(): Promise<{ id: string; snapshot: string }[]>;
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
      createBatch: async ({ name, type, startedAt, checkAt }) => {
        const batch = createBatchDraft({ name, type, startedAt, runtime });
        if (checkAt && Number.isNaN(checkAt.getTime())) throw new Error('check.date.invalid');
        await db.execAsync('BEGIN IMMEDIATE');
        try {
          await db.runAsync(
            'INSERT INTO batches (profile_id, id, version, created_at, updated_at, time_zone, snapshot) VALUES (?, ?, 1, ?, ?, ?, ?)',
            profile.id, batch.id, runtime.now().toISOString(), runtime.now().toISOString(), batch.timeZone,
            JSON.stringify({ ...batch, activeStage: batch.templateSnapshot.stages[0]?.key }),
          );
          if (checkAt) {
            await db.runAsync(
              "INSERT INTO checks (profile_id, id, batch_id, due_at, status) VALUES (?, ?, ?, ?, 'pending')",
              profile.id, runtime.newId(), batch.id, checkAt.toISOString(),
            );
          }
          await db.execAsync('COMMIT');
          return batch.id;
        } catch (error) {
          await db.execAsync('ROLLBACK');
          throw error;
        }
      },
      listBatches: () => db.getAllAsync<{ id: string; snapshot: string }>(
        'SELECT id, snapshot FROM batches WHERE profile_id = ? ORDER BY created_at DESC', profile.id,
      ),
      close: () => db.closeAsync(),
    };
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}
