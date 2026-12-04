import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_ROOT = path.join(ROOT, 'dist');

const TARGETS = [
  { name: 'chrome', overrideFile: 'manifest.chromium.json' },
  { name: 'edge', overrideFile: 'manifest.chromium.json' },
  { name: 'brave', overrideFile: 'manifest.chromium.json' },
  { name: 'opera', overrideFile: 'manifest.chromium.json' },
  { name: 'firefox', overrideFile: 'manifest.firefox.json' }
];

const COPY_DIRS = ['src', 'assets'];

async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

async function copyRecursive(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      await copyRecursive(srcPath, destPath);
    } else {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

async function validateBundle(targetDir, manifest) {
  const pathsToCheck = [
    ...Object.values(manifest.icons || {}),
    manifest.action?.default_popup,
    ...Object.values(manifest.action?.default_icon || {}),
    ...(manifest.background?.service_worker ? [manifest.background.service_worker] : []),
    ...(manifest.background?.scripts || []),
    ...(manifest.content_scripts || []).flatMap((cs) => [...(cs.css || []), ...(cs.js || [])])
  ].filter(Boolean);

  for (const relPath of pathsToCheck) {
    const fullPath = path.join(targetDir, relPath);
    await fs.access(fullPath);
  }
}

async function build() {
  const baseManifest = await readJson(path.join(ROOT, 'manifests', 'manifest.base.json'));
  await fs.rm(DIST_ROOT, { recursive: true, force: true });
  await fs.mkdir(DIST_ROOT, { recursive: true });

  const chromiumOverride = await readJson(path.join(ROOT, 'manifests', 'manifest.chromium.json'));
  const rootManifest = { ...baseManifest, ...chromiumOverride };
  await fs.writeFile(
    path.join(ROOT, 'manifest.json'),
    `${JSON.stringify(rootManifest, null, 2)}\n`,
    'utf8'
  );
  await validateBundle(ROOT, rootManifest);
  console.log('Built and validated root manifest.json');

  for (const target of TARGETS) {
    const override = await readJson(path.join(ROOT, 'manifests', target.overrideFile));
    const mergedManifest = { ...baseManifest, ...override };

    const targetDir = path.join(DIST_ROOT, target.name);
    await fs.mkdir(targetDir, { recursive: true });

    for (const dir of COPY_DIRS) {
      await copyRecursive(path.join(ROOT, dir), path.join(targetDir, dir));
    }

    await fs.writeFile(
      path.join(targetDir, 'manifest.json'),
      `${JSON.stringify(mergedManifest, null, 2)}\n`,
      'utf8'
    );

    await validateBundle(targetDir, mergedManifest);
    console.log(`Built and validated dist/${target.name}`);
  }
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exitCode = 1;
});
