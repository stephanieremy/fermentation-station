import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { verifyLcovReport } from './verify-lcov.mjs';

async function createFixture(t) {
  const rootDirectory = await mkdtemp(path.join(os.tmpdir(), 'fermentation-lcov-'));
  t.after(() => rm(rootDirectory, { recursive: true, force: true }));
  await mkdir(path.join(rootDirectory, 'apps/mobile/src'), { recursive: true });
  await mkdir(path.join(rootDirectory, 'packages/domain/src'), { recursive: true });
  await writeFile(path.join(rootDirectory, 'apps/mobile/src/screen.tsx'), 'export const Screen = () => null;\n');
  await writeFile(path.join(rootDirectory, 'packages/domain/src/model.ts'), 'export type Model = string;\n');

  return { rootDirectory, reportPath: path.join(rootDirectory, 'coverage/lcov.info') };
}

test('accepts LCOV that lists every production source file from both workspaces', async (t) => {
  const fixture = await createFixture(t);
  await mkdir(path.dirname(fixture.reportPath), { recursive: true });
  await writeFile(
    fixture.reportPath,
    [
      'SF:apps/mobile/src/screen.tsx',
      'DA:1,1',
      'end_of_record',
      'SF:packages/domain/src/model.ts',
      'DA:1,1',
      'end_of_record',
    ].join('\n'),
  );

  await assert.doesNotReject(verifyLcovReport(fixture));
});

test('rejects LCOV when one expected production source file is missing', async (t) => {
  const fixture = await createFixture(t);
  await mkdir(path.dirname(fixture.reportPath), { recursive: true });
  await writeFile(fixture.reportPath, 'SF:apps/mobile/src/screen.tsx\nDA:1,1\nend_of_record\n');

  await assert.rejects(
    verifyLcovReport(fixture),
    /packages\/domain\/src\/model\.ts/,
  );
});
