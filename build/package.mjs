import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_ROOT = path.join(ROOT, 'dist');
const PACKAGES_ROOT = path.join(ROOT, 'packages');

const TARGETS = ['chrome', 'edge', 'brave', 'opera', 'firefox'];

async function createZipFromDir(sourceDir, outZipPath) {
  if (process.platform === 'win32') {
    await execFileAsync('pwsh', [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path '${sourceDir}\\*' -DestinationPath '${outZipPath}' -Force`
    ]);
    return;
  }
  await execFileAsync('zip', ['-r', '-q', outZipPath, '.'], { cwd: sourceDir });
}

async function verifyZipSingleManifest(zipPath) {
  if (process.platform !== 'win32') return;
  const { stdout } = await execFileAsync('python', [
    '-c',
    `import zipfile, sys; z = zipfile.ZipFile(sys.argv[1]); names = [n for n in z.namelist() if n.endswith('manifest.json')]; print('\\n'.join(names)); assert names == ['manifest.json'], f'Unexpected manifests: {names}'`,
    zipPath
  ]);
  return stdout.trim();
}

async function packageAll() {
  await fs.rm(PACKAGES_ROOT, { recursive: true, force: true });
  await fs.mkdir(PACKAGES_ROOT, { recursive: true });

  for (const target of TARGETS) {
    const sourceDir = path.join(DIST_ROOT, target);
    await fs.access(path.join(sourceDir, 'manifest.json'));
    const outZip = path.join(PACKAGES_ROOT, `just-ux-enhancer-${target}.zip`);
    await createZipFromDir(sourceDir, outZip);
    await verifyZipSingleManifest(outZip);
    console.log(`Packaged packages/just-ux-enhancer-${target}.zip (single manifest.json verified)`);
  }
}

packageAll().catch((err) => {
  console.error('Packaging failed:', err);
  process.exitCode = 1;
});
