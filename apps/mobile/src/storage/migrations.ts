import type { Database } from './database';

// Append only. The array position + 1 is the durable SQLite user_version.
const migrations = [
  `CREATE TABLE profiles (
     id TEXT PRIMARY KEY NOT NULL,
     kind TEXT NOT NULL CHECK (kind IN ('local', 'account')),
     created_at TEXT NOT NULL,
     time_zone TEXT NOT NULL
   );
   CREATE UNIQUE INDEX one_local_profile ON profiles(kind) WHERE kind = 'local';`,
  `CREATE TABLE batches (
     profile_id TEXT NOT NULL REFERENCES profiles(id),
     id TEXT NOT NULL,
     version INTEGER NOT NULL CHECK (version >= 1),
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL,
     time_zone TEXT NOT NULL,
     snapshot TEXT NOT NULL,
     PRIMARY KEY (profile_id, id)
   );`,
  `CREATE TABLE checks (
     profile_id TEXT NOT NULL,
     id TEXT NOT NULL,
     batch_id TEXT NOT NULL,
     due_at TEXT NOT NULL,
     status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'cancelled')),
     PRIMARY KEY (profile_id, id),
     FOREIGN KEY (profile_id, batch_id) REFERENCES batches(profile_id, id)
   );`,
];

export async function migrate(db: Database): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (!row || row.user_version < 0 || row.user_version > migrations.length) {
    throw new Error('Unsupported database version');
  }

  for (const [index, sql] of migrations.entries()) {
    if (index < row.user_version) continue;
    await db.execAsync(sql);
    await db.execAsync(`PRAGMA user_version = ${index + 1}`);
  }
}
