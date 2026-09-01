import { delimiter, dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const path = [join(projectRoot, 'node_modules', '.bin'), process.env.PATH]
  .filter(Boolean)
  .join(delimiter);
const isWindows = process.platform === 'win32';
const executable = isWindows ? process.env.ComSpec || 'cmd.exe' : 'sam';
const args = isWindows
  ? ['/d', '/s', '/c', 'sam', ...process.argv.slice(2)]
  : process.argv.slice(2);

const result = spawnSync(executable, args, {
  cwd: projectRoot,
  env: { ...process.env, PATH: path },
  stdio: 'inherit',
});

if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;