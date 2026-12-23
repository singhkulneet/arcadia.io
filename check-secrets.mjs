// Looks for keys and passwords in git. `node check-secrets.mjs` checks every commit; with --outgoing, only unpushed ones.
// Runs before every push. It never prints what it found, only where.
import { execFileSync } from 'node:child_process'
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 30 })
const RULES = [
  ['GitHub key', /github_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{30,}|\bgh[pousr]_[A-Za-z0-9]{36,}/],
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['AWS key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['Google key', /\bAIza[\w-]{35}\b/],
  ['Slack token', /\bxox[abeoprs]-[\w-]{10,}/],
  ['AI service key', /\bsk-(?:ant-|proj-)?[\w-]{32,}/],
  ['Stripe key', /\b[sr]k_live_[A-Za-z0-9]{20,}/],
  ['npm token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['sign-in token', /\beyJ[\w-]{15,}\.eyJ[\w-]{15,}\.[\w-]{15,}/],
  ['password in a web address', /https?:\/\/[^\s/:@'"`$]+:[^\s/@'"`$]{6,}@/],
  ['hard-coded secret', /(?:api[_-]?key|secret|token|passw(?:or)?d)['"]?\s*[:=]\s*['"][A-Za-z0-9+/=_-]{24,}['"]/i, /^(?:games\.html|docs\/index\.html|test\/fake-github\.mjs)$/],
]
const FILES = /(?:^|\/)(?:\.env(?!\.example)[^/]*|id_(?:rsa|dsa|ecdsa|ed25519)|credentials\.json|[^/]+\.(?:pem|p12|pfx|key))$/

const range = process.argv.includes('--outgoing') ? ['HEAD', '--not', '--remotes=origin'] : ['--all']
const found = new Set()
let commit = '', file = '', commits = 0
for (const line of git('log', ...range, '-p', '-m', '--no-color', '--no-ext-diff', '--unified=0', '--text', '--format=commit %h%n+%B').split('\n')) {
  if (/^commit [0-9a-f]{7,}$/.test(line)) { commit = line.slice(7); file = 'the commit message'; commits++; continue }
  if (line.startsWith('+++ ')) { file = line.slice(4).replace(/^b\//, ''); if (FILES.test(file)) found.add(`${commit}  ${file}  (a file type that holds secrets)`); continue }
  if (line[0] === '-' ) continue
  for (const [name, re, skip] of RULES) if (!(skip && skip.test(file)) && re.test(line)) found.add(`${commit}  ${file}  (${name})`)
}
if (found.size) {
  console.error('Possible secrets, so nothing should be pushed:\n  ' + [...found].join('\n  ') + '\nRemove them from the commit itself, not in a later commit. If one was already pushed, revoke it.')
  process.exit(1)
}
console.log(`No secrets found in ${commits} commit${commits === 1 ? '' : 's'}`)
