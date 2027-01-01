import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const reportPath = path.join(repositoryRoot, 'coverage', 'lcov.info');
let report;
try {
  report = await readFile(reportPath, 'utf8');
} catch (error) {
  if (error.code === 'ENOENT') {
    throw new Error('coverage/lcov.info is missing. Run npm run test:coverage before SonarQube Cloud analysis.');
  }
  throw error;
}
const sourceFiles = [...report.matchAll(/^SF:(.+)$/gm)].map(([, sourcePath]) => sourcePath);

if (sourceFiles.length === 0) {
  throw new Error('coverage/lcov.info contains no source file entries.');
}

const workspaces = ['apps/mobile/src/', 'packages/domain/src/'];
for (const workspace of workspaces) {
  if (!sourceFiles.some((sourcePath) => sourcePath.replaceAll('\\', '/').includes(workspace))) {
    throw new Error(`coverage/lcov.info contains no source paths from ${workspace}`);
  }
}

const resolvedSourceFiles = sourceFiles.map((sourcePath) => {
  const absolutePath = path.isAbsolute(sourcePath)
    ? sourcePath
    : path.resolve(repositoryRoot, sourcePath);
  return { sourcePath, absolutePath };
});

const invalidSourceFiles = [];
for (const { sourcePath, absolutePath } of resolvedSourceFiles) {
  if (!absolutePath.startsWith(`${repositoryRoot}${path.sep}`)) {
    invalidSourceFiles.push(sourcePath);
    continue;
  }

  try {
    await access(absolutePath);
  } catch {
    invalidSourceFiles.push(sourcePath);
  }
}

if (invalidSourceFiles.length > 0) {
  throw new Error(`coverage/lcov.info contains missing or out-of-repository source paths:\n${invalidSourceFiles.join('\n')}`);
}

console.log(`Validated ${sourceFiles.length} LCOV source paths across both workspaces.`);
