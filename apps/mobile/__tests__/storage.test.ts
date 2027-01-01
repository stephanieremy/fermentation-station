import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { Database } from '../src/storage/database';
import { openNotebook } from '../src/storage/openNotebook';
import { withLocalCalendarDate } from '@fermentation-station/domain';

const localId = 'c0dd8c2c-c062-43d6-a082-1f54f8160207';
const runtime = {
  newId: () => localId,
  now: () => new Date('2026-03-29T03:30:00+02:00'),
  timeZone: () => 'Europe/Paris',
};

let folder: string;
let file: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'notebook-'));
  file = join(folder, 'test.db');
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

// Same SQL and on-disk transactions as mobile, with Node's SQLite driver.
function connect(): Database {
  const db = new DatabaseSync(file);
  return {
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, ...args) => db.prepare(sql).run(...args),
    getFirstAsync: async <T>(sql: string, ...args: (number | string)[]) =>
      (db.prepare(sql).get(...args) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, ...args: (number | string)[]) =>
      db.prepare(sql).all(...args) as T[],
    closeAsync: async () => db.close(),
  };
}

test('creates a single stable local identity offline and persists the UTC instant and zone', async () => {
  const first = await openNotebook(connect(), runtime);
  expect(first.profile).toEqual({
    id: localId,
    timeZone: 'Europe/Paris',
    createdAt: '2026-03-29T01:30:00.000Z',
  });
  await first.close();
  const second = await openNotebook(connect(), { ...runtime, newId: () => 'unexpected' });
  expect(second.profile).toEqual(first.profile);
  await second.close();
});

test('isolates snapshots even when two profiles have the same batch ID', async () => {
  const db = connect();
  const notebook = await openNotebook(db, runtime);
  await db.runAsync(
    "INSERT INTO profiles VALUES (?, 'account', ?, ?)",
    'other',
    notebook.profile.createdAt,
    'UTC',
  );
  const insert = 'INSERT INTO batches VALUES (?, ?, 1, ?, ?, ?, ?)';
  const { createdAt } = notebook.profile;
  await db.runAsync(insert, 'other', 'same', createdAt, createdAt, 'UTC', '{"name":"private"}');
  expect(await notebook.getBatchSnapshot('same')).toBeNull();
  await db.runAsync(
    insert,
    localId,
    'same',
    createdAt,
    createdAt,
    'Europe/Paris',
    '{"name":"local"}',
  );
  await notebook.close();
  const reopened = await openNotebook(connect(), runtime);
  expect(await reopened.getBatchSnapshot('same')).toEqual({
    version: 1,
    snapshot: '{"name":"local"}',
  });
  await reopened.close();
});

test('rolls back interrupted DDL and retries an older populated database without losing data', async () => {
  const db = connect();
  await db.execAsync(`
    CREATE TABLE profiles (id TEXT PRIMARY KEY NOT NULL, kind TEXT NOT NULL,
      created_at TEXT NOT NULL, time_zone TEXT NOT NULL);
    CREATE UNIQUE INDEX one_local_profile ON profiles(kind) WHERE kind = 'local';
    INSERT INTO profiles VALUES ('existing', 'local', '2026-01-01T10:00:00.000Z', 'Europe/Zurich');
    PRAGMA user_version = 1;
  `);
  const exec = db.execAsync;
  db.execAsync = async (sql) => {
    await exec(sql);
    if (sql.includes('CREATE TABLE batches')) throw new Error('interrupted');
  };
  await expect(openNotebook(db, runtime)).rejects.toThrow('interrupted');
  const retry = connect();
  expect(await retry.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 1 });
  expect(
    await retry.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 'batches'"),
  ).toBeNull();
  const notebook = await openNotebook(retry, runtime);
  expect(notebook.profile).toEqual({
    id: 'existing',
    createdAt: '2026-01-01T10:00:00.000Z',
    timeZone: 'Europe/Zurich',
  });
  expect(await retry.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 3 });
  await notebook.close();
});

test('rejects a future schema without downgrading it', async () => {
  const db = connect();
  await db.execAsync('PRAGMA user_version = 100');
  await expect(openNotebook(db, runtime)).rejects.toThrow('Unsupported database version');
  const reopened = connect();
  expect(await reopened.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 100 });
  await reopened.closeAsync();
});

test('an invalid zone leaves a fresh install retryable', async () => {
  await expect(
    openNotebook(connect(), { ...runtime, timeZone: () => 'invalid' }),
  ).rejects.toThrow();
  const db = connect();
  expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 0 });
  const notebook = await openNotebook(db, runtime);
  expect(notebook.profile.id).toBe(localId);
  await notebook.close();
});

test('saves a trimmed batch and its optional initial check atomically and reopens offline', async () => {
  const notebook = await openNotebook(connect(), runtime);
  const id = await notebook.createBatch({
    name: '  Kombucha gingembre  ',
    type: 'kombucha',
    startedAt: new Date('2026-12-01T10:00:00.000Z'),
    checkAt: new Date('2026-12-03T17:30:00.000Z'),
  });
  const saved = await notebook.getBatchSnapshot(id);
  expect(saved).toMatchObject({ version: 1 });
  expect(JSON.parse(saved!.snapshot)).toMatchObject({
    name: 'Kombucha gingembre',
    startedAt: '2026-12-01T10:00:00.000Z',
  });
  await notebook.close();
  const reopened = await openNotebook(connect(), runtime);
  expect(await reopened.listBatches()).toHaveLength(1);
  const reopenedBatch = await reopened.getBatchSnapshot(id);
  expect(JSON.parse(reopenedBatch!.snapshot).startedAt).toBe('2026-12-01T10:00:00.000Z');
  const db = connect();
  expect(await db.getAllAsync('SELECT id, due_at AS dueAt FROM checks WHERE profile_id = ? AND batch_id = ?', reopened.profile.id, id))
    .toEqual([{ id: localId, dueAt: '2026-12-03T17:30:00.000Z' }]);
  await db.closeAsync();
  await reopened.close();
});

test('reopens a batch created without a reminder with zero pending checks', async () => {
  const notebook = await openNotebook(connect(), runtime);
  const id = await notebook.createBatch({ name: 'Kéfir', type: 'kefir', startedAt: new Date('2026-12-03T10:00:00.000Z') });
  await notebook.close();
  const reopened = await openNotebook(connect(), runtime);
  expect(JSON.parse((await reopened.getBatchSnapshot(id))!.snapshot).startedAt).toBe('2026-12-03T10:00:00.000Z');
  const db = connect();
  expect(await db.getAllAsync('SELECT id FROM checks WHERE profile_id = ? AND batch_id = ?', reopened.profile.id, id)).toEqual([]);
  await db.closeAsync();
  await reopened.close();
});

test('changing the start calendar date preserves its local time of day', () => {
  const updated = withLocalCalendarDate(
    new Date(2026, 11, 1, 10, 15, 30),
    new Date(2026, 11, 3, 0, 0, 0),
  );
  expect(updated.getFullYear()).toBe(2026);
  expect(updated.getMonth()).toBe(11);
  expect(updated.getDate()).toBe(3);
  expect(updated.getHours()).toBe(10);
  expect(updated.getMinutes()).toBe(15);
  expect(updated.getSeconds()).toBe(30);
});

test('rolls back a failed initial check and can retry without a partial batch', async () => {
  const db = connect();
  const notebook = await openNotebook(db, runtime);
  const run = db.runAsync;
  db.runAsync = async (sql, ...args) => {
    if (sql.includes('INSERT INTO checks')) throw new Error('disk full');
    return run(sql, ...args);
  };
  await expect(notebook.createBatch({ name: 'Levain', type: 'sourdough', startedAt: runtime.now(), checkAt: runtime.now() })).rejects.toThrow('disk full');
  db.runAsync = run;
  expect(await notebook.listBatches()).toHaveLength(0);
  await notebook.createBatch({ name: 'Levain', type: 'sourdough', startedAt: runtime.now() });
  expect(await notebook.listBatches()).toHaveLength(1);
  await notebook.close();
});
