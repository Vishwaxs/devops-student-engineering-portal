import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = dirname(__dirname);

// 1. Validate server and test syntax
execFileSync(process.execPath, ['--check', join(appRoot, 'src', 'server.js')], { stdio: 'inherit' });
execFileSync(process.execPath, ['--check', join(appRoot, 'tests', 'app.test.js')], { stdio: 'inherit' });

// 2. Verify required static & package files exist
for (const rel of ['package.json', 'package-lock.json', 'src/public/style.css']) {
  const full = join(appRoot, rel);
  if (!existsSync(full)) {
    throw new Error(`Required build input missing: ${rel}`);
  }
}

// 3. Emit build manifest artifact into dist/
const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'));
const distDir = join(appRoot, 'dist');
mkdirSync(distDir, { recursive: true });

const buildInfo = {
  app: pkg.name,
  version: pkg.version,
  deploySource: process.env.DEPLOY_SOURCE || 'local',
  buildNumber: process.env.BUILD_NUMBER || 'local',
  gitCommit: process.env.GIT_COMMIT || 'local',
  nodeVersion: process.version,
  builtAt: new Date().toISOString(),
};

writeFileSync(join(distDir, 'build-info.json'), JSON.stringify(buildInfo, null, 2) + '\n', 'utf8');
console.log('Build succeeded -> dist/build-info.json:', JSON.stringify(buildInfo));

