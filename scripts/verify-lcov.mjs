import { access, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const repositoryRoot = path.resolve(path.dirname(scriptPath), '..');
const productionDirectories = ['apps/mobile/src', 'packages/domain/src'];

async function findProductionSourceFiles(rootDirectory, relativeDirectory) {
  const absoluteDirectory = path.join(rootDirectory, relativeDirectory);
  const entries = await readdir(absoluteDirectory, { withFileTypes: true });
  const sourceFiles = [];

  for (const entry of entries) {
    const relativePath = path.join(relativeDirectory, entry.name);
    if (entry.isDirectory()) {
      sourceFiles.push(...await findProductionSourceFiles(rootDirectory, relativePath));
    } else if (entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      sourceFiles.push(relativePath.split(path.sep).join('/'));
    }
  }

  return sourceFiles;
}

function resolveReportedPath(rootDirectory, sourcePath) {
  const absolutePath = path.isAbsolute(sourcePath)
    ? path.resolve(sourcePath)
    : path.resolve(rootDirectory, sourcePath);
  const relativePath = path.relative(rootDirectory, absolutePath).split(path.sep).join('/');

  if (relativePath.startsWith('../') || path.isAbsolute(relativePath)) {
    throw new Error(`LCOV source path is outside the repository: ${sourcePath}`);
  }

  return { absolutePath, relativePath };
}

export async function verifyLcovReport({
  rootDirectory = repositoryRoot,
  reportPath = path.join(rootDirectory, 'coverage', 'lcov.info'),
} = {}) {
  let report;
  try {
    report = await readFile(reportPath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('coverage/lcov.info is missing. Run npm run test:coverage before SonarQube Cloud analysis.');
    }
    throw error;
  }

  const reportedPaths = [...report.matchAll(/^SF:(.+)$/gm)].map(([, sourcePath]) => sourcePath);
  if (reportedPaths.length === 0) {
    throw new Error('coverage/lcov.info contains no source file entries.');
  }

  const resolvedPaths = reportedPaths.map((sourcePath) => resolveReportedPath(rootDirectory, sourcePath));
  for (const { absolutePath } of resolvedPaths) {
    try {
      await access(absolutePath);
    } catch {
      throw new Error(`LCOV source file does not exist in this checkout: ${absolutePath}`);
    }
  }

  const reportedSourceFiles = new Set(resolvedPaths.map(({ relativePath }) => relativePath));
  const expectedSourceFiles = (await Promise.all(
    productionDirectories.map((directory) => findProductionSourceFiles(rootDirectory, directory)),
  )).flat();
  if (expectedSourceFiles.length === 0) {
    throw new Error('No production TypeScript files were found in the configured workspaces.');
  }

  const missingSourceFiles = expectedSourceFiles.filter((sourceFile) => !reportedSourceFiles.has(sourceFile));
  if (missingSourceFiles.length > 0) {
    throw new Error(`coverage/lcov.info is missing production source files:\n${missingSourceFiles.join('\n')}`);
  }

  console.log(`Validated ${expectedSourceFiles.length} production source paths across both workspaces.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  await verifyLcovReport();
}
