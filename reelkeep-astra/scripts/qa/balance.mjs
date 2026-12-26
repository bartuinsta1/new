// Balance check in about a minute: bot runs split over the CPU's cores.
// Usage: node scripts/qa/balance.mjs [runs=120] [scenario ...]
// Scenarios: base (a fresh king), heir (with the testament of the king before), chain (five kings in a row)
import { build } from 'esbuild';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const out = join(tmpdir(), 'reelkeep-balance-bot.mjs');
if (isMainThread) {
  const [n = '120', ...rest] = process.argv.slice(2);
  const runs = Number(n), names = rest.length ? rest : ['base', 'heir'];
  await build({ entryPoints: [fileURLToPath(new URL('./balance-bot.ts', import.meta.url))], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
  const cores = Math.max(1, availableParallelism());
  for (const name of names) {
    const parts = await Promise.all(Array.from({ length: cores }, (_, c) => new Promise((ok, bad) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { name, seeds: Array.from({ length: runs }, (_, i) => i + 1).filter((i) => i % cores === c) } });
      w.on('message', ok); w.on('error', bad);
    })));
    const all = parts.flat();
    const won = all.filter((r) => r.won).length;
    const died = {};
    for (const r of all) if (!r.won) died[r.night] = (died[r.night] ?? 0) + 1;
    const avg = (k) => (all.reduce((a, r) => a + r[k], 0) / all.length).toFixed(1);
    console.log(`${name.padEnd(6)} ${all.length} runs · win ${(won / all.length * 100).toFixed(1)}% · nights ${avg('night')} · score ${avg('score')} · last stands ${avg('stand')} · avenged ${avg('avenged')} · deaths ${JSON.stringify(died)}`);
  }
} else {
  const { run } = await import(out);
  parentPort.postMessage(workerData.seeds.flatMap((seed) => run(workerData.name, seed)));
}
