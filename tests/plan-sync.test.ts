import fs from 'fs'
import os from 'os'
import path from 'path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { program } from '../src/index.js'

const cwd = process.cwd()

afterEach(() => {
  process.chdir(cwd)
  vi.restoreAllMocks()
})

describe('plan and sync commands', () => {
  it('counts duplicate planned files once', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jaiye-plan-command-'))
    const logs: string[] = []

    try {
      process.chdir(dir)
      fs.mkdirSync('.jaiye')
      fs.writeFileSync('.jaiye/config.yaml', `
version: 2
agents:
  - name: codex
    description: codex
ownership: []
settings:
  handoff_dir: ".jaiye/handoffs"
  conflict_mode: "warn"
  base_branch: "main"
`)
      vi.spyOn(console, 'log').mockImplementation(message => logs.push(String(message)))

      program.parse(['node', 'jaiye-agent', 'plan', '--agent', 'codex', 'notes.md', 'notes.md'], { from: 'node' })

      expect(logs.join('\n')).toContain('Reserved 1 file as codex')
      const state = JSON.parse(fs.readFileSync('.jaiye/state.json', 'utf-8'))
      expect(Object.keys(state.reservations)).toEqual(['notes.md'])
    } finally {
      process.chdir(cwd)
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('shows sync aliases and an example in command help', () => {
    const command = program.commands.find(command => command.name() === 'sync')
    let output = ''

    command?.configureOutput({ writeOut: text => { output += text } })
    command?.outputHelp()

    expect(output).toContain('Aliases: refresh')
    expect(output).toContain('jaiye-agent sync')
  })
})
