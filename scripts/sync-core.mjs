#!/usr/bin/env node
/**
 * Pulls the single-source shared core from ahmed-el5hatib/sabil-app.
 *
 * Same rule as the Android repo: this repository never commits a second copy of
 * the shared data layer, numeral rules, content files, or shared components.
 * `core-lock.json` pins an exact commit and a SHA-256 digest for every file.
 *
 *   node scripts/sync-core.mjs            # sync into core/ and verify digests
 *   node scripts/sync-core.mjs --check    # verify core/ matches core-lock.json
 *   node scripts/sync-core.mjs --update --source ../sabil-app
 */
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCK_PATH = path.join(ROOT, 'core-lock.json')
const CORE_DIR = path.join(ROOT, 'core')
const DEFAULT_REPO = 'https://github.com/ahmed-el5hatib/sabil-app.git'

const CORE_DIRS = ['src/shared', 'src/renderer/src']
const CORE_EXTRA = ['scripts/build-library.mjs', 'LICENSE', 'NOTICE.md']

function walk(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, base, out)
    else out.push(path.relative(base, full).split(path.sep).join('/'))
  }
  return out
}

const sha = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

function collectFrom(sourceDir) {
  const files = {}
  for (const dir of CORE_DIRS) {
    for (const rel of walk(path.join(sourceDir, dir))) {
      const full = path.join(sourceDir, dir, rel)
      files[`${dir}/${rel}`] = sha(full)
    }
  }
  for (const rel of CORE_EXTRA) {
    const full = path.join(sourceDir, rel)
    if (fs.existsSync(full)) files[rel] = sha(full)
  }
  return Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)))
}

function copyInto(sourceDir, files) {
  fs.rmSync(CORE_DIR, { recursive: true, force: true })
  for (const rel of Object.keys(files)) {
    const to = path.join(CORE_DIR, rel)
    fs.mkdirSync(path.dirname(to), { recursive: true })
    fs.copyFileSync(path.join(sourceDir, rel), to)
  }
}

function verify(files) {
  const bad = []
  for (const [rel, digest] of Object.entries(files)) {
    const full = path.join(CORE_DIR, rel)
    if (!fs.existsSync(full)) bad.push(`${rel}: missing`)
    else if (sha(full) !== digest) bad.push(`${rel}: digest mismatch`)
  }
  return bad
}

const args = process.argv.slice(2)
const check = args.includes('--check')
const update = args.includes('--update')
const sourceArg = args.includes('--source') ? args[args.indexOf('--source') + 1] : null
const lock = JSON.parse(fs.readFileSync(LOCK_PATH, 'utf8'))

if (check) {
  const bad = verify(lock.files)
  if (bad.length) {
    console.error(`core does not match core-lock.json:\n  ${bad.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`core matches core-lock.json (${Object.keys(lock.files).length} files at ${lock.commit.slice(0, 8)})`)
  process.exit(0)
}

if (update) {
  if (!sourceArg) {
    console.error('--update needs --source <path to a sabil-app checkout>')
    process.exit(2)
  }
  const commit = execFileSync('git', ['-C', sourceArg, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  const files = collectFrom(sourceArg)
  fs.writeFileSync(LOCK_PATH, `${JSON.stringify({ repo: DEFAULT_REPO, commit, files }, null, 2)}\n`)
  copyInto(sourceArg, files)
  console.log(`core-lock.json updated: ${Object.keys(files).length} files at ${commit.slice(0, 8)}`)
  process.exit(0)
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sabil-core-'))
execFileSync('git', ['clone', '--quiet', DEFAULT_REPO, tmp], { stdio: 'inherit' })
execFileSync('git', ['-C', tmp, 'checkout', '--quiet', lock.commit], { stdio: 'inherit' })
copyInto(tmp, lock.files)
fs.rmSync(tmp, { recursive: true, force: true })
const bad = verify(lock.files)
if (bad.length) {
  console.error(`core does not match core-lock.json after sync:\n  ${bad.join('\n  ')}`)
  process.exit(1)
}
console.log(`core synced: ${Object.keys(lock.files).length} files at ${lock.commit.slice(0, 8)}`)
