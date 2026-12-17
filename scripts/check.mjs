#!/usr/bin/env node
// The gate of the repository (PLAN.md §18.1, WP-M28-03).
//
//   npm run check
//
// The gates run in the order of their weight: the four static gates — the
// typecheck, the lint, the i18n check and the check of the work packages —
// read the sources and nothing else, so they run beside each other. The tests
// and the E2E need the database and the ports of the machine, so they wait for
// the static gates and run one after the other.
//
// Every gate writes its own log; the first failure ends the run with the exit
// code of the gate, so a red gate is a red gate.
//
// The Husky hooks reuse exactly this gate, so a local check can never be weaker
// than CI (PLAN.md §18.1):
//
//   node scripts/check.mjs --static   only the static gates (pre-commit)
//   node scripts/check.mjs --no-e2e   everything but the browser E2E (pre-push)
//
// A red typecheck in CI means the same typecheck was never run locally; the
// hooks exist so that cannot happen silently any more.

import { spawn } from 'node:child_process'

const staticOnly = process.argv.includes('--static')
const withoutE2e = process.argv.includes('--no-e2e')

/**
 * A gate that hangs must not hang the machine with it. Every gate gets half
 * an hour; a gate that runs longer is killed and counts as a red gate. The
 * limit can be moved with the environment variable CHECK_GATE_TIMEOUT.
 */
const GATE_TIMEOUT_SECONDS = Number(process.env.CHECK_GATE_TIMEOUT ?? 1800)

/** The static gates of the check — they run beside each other. */
const staticGates = [
  { name: 'typecheck', command: 'npm', args: ['run', 'typecheck', '--workspaces', '--if-present'] },
  { name: 'lint', command: 'npm', args: ['run', 'lint'] },
  { name: 'i18n', command: 'npm', args: ['run', 'i18n:check'] },
  { name: 'wp', command: 'npm', args: ['run', 'wp:check'] },
]

/** The gates that need the machine alone. */
const sequentialGates = [
  { name: 'tests', command: 'npx', args: ['vitest', 'run'] },
  { name: 'e2e', command: 'npm', args: ['run', 'test:e2e'] },
]

/**
 * On Windows `npm` and `npx` are `.cmd` shims: Node finds them only through a
 * shell and refuses to spawn a `.cmd` file without one. The commands and their
 * arguments are the constants above, never input, so the shell sees no foreign
 * text.
 */
const useShell = process.platform === 'win32'

function run(gate) {
  return new Promise((done) => {
    // `detached` gives the gate its own process group: the watchdog can then
    // kill the group (the test workers included) without touching the check.
    const child = spawn(gate.command, gate.args, {
      stdio: 'inherit',
      shell: useShell,
      detached: true,
    })

    let timer = null

    // A gate that cannot start is a red gate, not a crash of the check.
    child.on('error', (error) => {
      process.stderr.write(`check: the gate "${gate.name}" could not start: ${error.message}\n`)
      done({ name: gate.name, code: 1 })
    })

    child.on('close', (code) => {
      if (timer !== null) {
        clearTimeout(timer)
      }

      done({ name: gate.name, code: code ?? 1 })
    })

    // The watchdog of the gate: the whole group of the child dies, so the
    // workers of a test runner go with it and leave no orphan behind.
    timer = setTimeout(() => {
      process.stderr.write(
        `check: the gate "${gate.name}" ran longer than ${GATE_TIMEOUT_SECONDS} s and was killed\n`,
      )

      try {
        process.kill(-child.pid, 'SIGKILL')
      } catch {
        child.kill('SIGKILL')
      }
    }, GATE_TIMEOUT_SECONDS * 1000)
  })
}

async function main() {
  const results = await Promise.all(staticGates.map(run))
  const failed = results.find((result) => result.code !== 0)

  if (failed !== undefined) {
    process.stderr.write(`check: the gate "${failed.name}" failed\n`)

    return failed.code
  }

  if (staticOnly) {
    return 0
  }

  for (const gate of sequentialGates) {
    if (withoutE2e && gate.name === 'e2e') {
      continue
    }

    const result = await run(gate)

    if (result.code !== 0) {
      process.stderr.write(`check: the gate "${gate.name}" failed\n`)

      return result.code
    }
  }

  return 0
}

process.exitCode = await main()
