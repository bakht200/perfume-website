// One command to turn the AI photo studio on, driven by your local .env file:
//   npm run ai:setup            (sends the AI key to Supabase's server-side secret store, then deploys the function)
//   npm run ai:setup -- --dry-run   (checks .env and shows what would happen, sends nothing)
//
// Why not read .env directly on the server? The website is static (GitHub Pages) and has no server of its own.
// The AI function runs on Supabase, so the key has to reach it once. .env stays the only place you edit it.
// The key is NEVER given a VITE_ name: Vite publishes every VITE_ variable inside the public JavaScript.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const dry = process.argv.includes('--dry-run')
const env = process.env
const fail = (msg) => {
  console.error(`\n✗ ${msg}\n`)
  process.exit(1)
}

const key = (env.AI_IMAGE_API_KEY ?? '').trim()
const token = (env.SUPABASE_ACCESS_TOKEN ?? '').trim()
const ref = (env.SUPABASE_PROJECT_ID ?? '').trim()

if (!key) fail('AI_IMAGE_API_KEY is empty in .env. Paste your key after the = sign.')
if (!ref) fail('SUPABASE_PROJECT_ID is missing in .env.')
if (!token && !dry) fail('SUPABASE_ACCESS_TOKEN is empty in .env. Create one at https://supabase.com/dashboard/account/tokens')

// Safety net: refuse if the key could end up in the public website.
const leaked = Object.entries(env).find(([name, value]) => name.startsWith('VITE_') && value && value.includes(key))
if (leaked) fail(`${leaked[0]} contains the AI key. Remove it: VITE_ variables are published in the website.`)

const looksOpenAI = key.startsWith('sk-')
const looksGemini = key.startsWith('AIza')
if (!looksOpenAI && !looksGemini && !env.AI_PROVIDER) {
  fail('The key does not look like an OpenAI (sk-…) or Google (AIza…) key. Set AI_PROVIDER=openai or gemini in .env if it is correct.')
}

// Only these names go to the server.
const SERVER_VARS = ['AI_IMAGE_API_KEY', 'AI_PROVIDER', 'AI_IMAGE_MODEL', 'AI_MONTHLY_IMAGE_CAP', 'SITE_URL']
const sending = SERVER_VARS.filter((n) => (env[n] ?? '').trim())

console.log(`Project: ${ref}`)
console.log(`Provider: ${env.AI_PROVIDER?.trim() || (looksGemini ? 'gemini (detected)' : 'openai (detected)')}`)
console.log(`Will send to Supabase secrets: ${sending.join(', ')}`)
if (dry) {
  console.log('\nDry run only. Nothing was sent. Looks good.\n')
  process.exit(0)
}

const cli = (args) => spawnSync('npx', ['supabase', ...args], { stdio: 'inherit', env: { ...env, SUPABASE_ACCESS_TOKEN: token } })

const dir = mkdtempSync(path.join(tmpdir(), 'sl-ai-'))
const file = path.join(dir, 'secrets.env')
try {
  // A temp file keeps the key out of the process list; it is deleted right after.
  writeFileSync(file, sending.map((n) => `${n}=${env[n].trim()}`).join('\n') + '\n', { mode: 0o600 })
  console.log('\n1/2 Sending the key to Supabase…')
  if (cli(['secrets', 'set', '--env-file', file, `--remote=${ref}`]).status !== 0) fail('Could not set the secrets. Check SUPABASE_ACCESS_TOKEN and that it belongs to the account that owns this project.')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('\n2/2 Deploying the AI function…')
// The function checks the caller's sign-in and admin role itself, so gateway JWT verification is off.
if (cli(['functions', 'deploy', 'ai-product-image', `--remote=${ref}`, '--no-verify-jwt', '--use-api']).status !== 0) fail('Deploying the function failed. See the message above.')

console.log('\n✓ Done. Open Admin → Products → edit a product → "AI photo studio".\n')
