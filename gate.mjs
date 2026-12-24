// npm run gate [-- id id ...]: runs the quality gate in test/gate.mjs for all games, or the ones named, and prints a short summary.
import { spawnSync } from 'node:child_process'
const r = spawnSync('node', ['--test', '--test-concurrency=1', '--test-reporter=spec', 'test/gate.mjs'], { stdio: 'inherit', env: { ...process.env, GATE: process.argv.slice(2).join(',') } })
process.exit(r.status ?? 1)
