// Builds the editor into ../admin, which the CMS serves at /admin and /admin-assets/.
// Vite writes to the system temp folder first; rsync then updates ../admin in place,
// so this iCloud Drive checkout never sees folders deleted or renamed (which would
// leave "… 2" copies behind).
import { build } from 'vite';
import { chmodSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = fileURLToPath(new URL('../../admin/', import.meta.url));
const staging = mkdtempSync(join(tmpdir(), 'ad4k-admin-'));

// World-readable files and folders, like the rest of the webspace (644 / 755).
function normaliseModes(folder) {
  chmodSync(folder, 0o755);
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) normaliseModes(path);
    else chmodSync(path, 0o644);
  }
}

try {
  await build({ root, logLevel: 'warn', build: { outDir: staging, emptyOutDir: true } });
  normaliseModes(staging);
  execFileSync('rsync', ['--recursive', '--checksum', '--delete', '--perms', '--exclude', '.DS_Store', `${staging}/`, output], { stdio: 'inherit' });
  console.log(`Editor built into ${output}`);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
