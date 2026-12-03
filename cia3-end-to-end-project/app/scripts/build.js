import { execFileSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = dirname(__dirname);

const jsFilesToValidate = [
  'src/server.js',
  'src/utils.js',
  'src/views.js',
  'webhook-receiver.js',
  'scripts/build.js',
];

if (existsSync(join(appRoot, 'tests', 'app.test.js'))) {
  jsFilesToValidate.push('tests/app.test.js');
}

for (const relPath of jsFilesToValidate) {
  execFileSync(process.execPath, ['--check', join(appRoot, relPath)], { stdio: 'inherit' });
}

const requiredFiles = [
  'package.json',
  'package-lock.json',
  'src/server.js',
  'src/public/style.css',
  'webhook-receiver.js',
];

for (const relPath of requiredFiles) {
  const fullPath = join(appRoot, relPath);
  if (!existsSync(fullPath)) {
    throw new Error(`Required build input missing: ${relPath}`);
  }
}

const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'));
const distDir = join(appRoot, 'dist');
mkdirSync(distDir, { recursive: true });

const buildInfo = {
  app: pkg.name,
  version: process.env.APP_VERSION || pkg.version,
  deploySource: process.env.DEPLOY_SOURCE || 'local',
  buildNumber: process.env.BUILD_NUMBER || 'local',
  gitCommit: process.env.GIT_COMMIT || 'local',
  nodeVersion: process.version,
  builtAt: new Date().toISOString(),
};

writeFileSync(join(distDir, 'build-info.json'), `${JSON.stringify(buildInfo, null, 2)}\n`, 'utf8');
console.log('Build succeeded -> dist/build-info.json:', JSON.stringify(buildInfo));
