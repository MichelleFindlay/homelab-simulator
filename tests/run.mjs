// node tests/run.mjs        runs everything, spread over a few processes
// node tests/run.mjs 2/4    runs one quarter
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SHARDS = 8;

if (process.argv[2]) {
  const { runAll } = await import('./suite.js');
  const { failed } = await runAll((name, error) => console.log(error ? `FAIL  ${name}\n      ${error.message}` : `ok    ${name}`), process.argv[2].split('/').map(Number));
  process.exitCode = failed ? 1 : 0;
} else {
  const self = fileURLToPath(import.meta.url);
  const results = await Promise.all(Array.from({ length: SHARDS }, (_, i) => new Promise((resolve) => {
    const child = spawn(process.execPath, [self, `${i + 1}/${SHARDS}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    child.on('close', (code) => resolve({ out, code }));
  })));
  const text = results.map((r) => r.out).join('');
  process.stdout.write(text);
  const passed = (text.match(/^ok /gm) ?? []).length;
  const failed = (text.match(/^FAIL /gm) ?? []).length;
  console.log(`\n${passed} of ${passed + failed} passed`);
  process.exitCode = results.some((r) => r.code !== 0) ? 1 : 0;
}
