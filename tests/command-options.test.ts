import fs from 'fs'
import os from 'os'
import path from 'path'
import { describe, expect, it, vi } from 'vitest'
import { parseAgent, program } from '../src/index.js'

describe('command options', () => {
  it('rejects agent names that cannot be used in handoff filenames', () => {
    expect(() => parseAgent('claude:code')).toThrow('must be a valid agent')
    expect(() => parseAgent('codex|cli')).toThrow('must be a valid agent')
  })

  it('rejects unknown status agents', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jaiye-status-agent-'))
    const cwd = process.cwd()
    const command = program.commands.find(command => command.name() === 'status')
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
      vi.spyOn(process, 'exit').mockImplementation((() => {
        throw new Error('exit')
      }) as never)

      expect(() => command?.parse(['--agent', 'claude'], { from: 'user' })).toThrow('exit')
      expect(logs.join('\n')).toContain('Unknown agent: claude. Valid agents: codex')
    } finally {
      process.chdir(cwd)
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  it('shows a handoff example in command help', () => {
    const command = program.commands.find(command => command.name() === 'handoff')
    let output = ''
    command?.configureOutput({ writeOut: text => { output += text } })

    command?.outputHelp()
    expect(output).toContain('jaiye-agent handoff --from claude --to codex')
  })

  it('shows handoff aliases in command help', () => {
    const command = program.commands.find(command => command.name() === 'handoff')
    let output = ''
    command?.configureOutput({ writeOut: text => { output += text } })

    command?.outputHelp()
    expect(output).toContain('Aliases: pass, send, handover')
  })

  it('rejects reservation hours that produce an invalid date', () => {
    const command = program.commands.find(command => command.name() === 'plan')
    const option = command?.options.find(option => option.long === '--hours')

    expect(() => option?.parseArg?.('9007199254740991', undefined)).toThrow('must be a valid reservation length')
    expect(option?.parseArg?.('4', undefined)).toBe(4)
  })

  it('shows reservation examples in command help', () => {
    const plan = program.commands.find(command => command.name() === 'plan')
    const release = program.commands.find(command => command.name() === 'release')
    let output = ''

    plan?.configureOutput({ writeOut: text => { output += text } })
    plan?.outputHelp()
    release?.configureOutput({ writeOut: text => { output += text } })
    release?.outputHelp()

    expect(output).toContain('jaiye-agent plan --agent codex src/index.ts')
    expect(output).toContain('jaiye-agent release --agent codex --all')
    expect(output).toContain('Aliases: reserve, claim')
    expect(output).toContain('Aliases: unreserve, unclaim, free')
  })

  it('allows a zero bridge limit for --all', () => {
    const command = program.commands.find(command => command.name() === 'bridge')
    const limit = command?.options.find(option => option.long === '--limit')

    expect(limit?.parseArg?.('0', undefined)).toBe(0)
  })

  it('accepts the short option for bridge archive age', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jaiye-archive-option-'))
    const file = path.join(dir, 'bridge.md')
    fs.writeFileSync(file, `# Bridge

### CODEX - 2000-01-01T00:00:00.000Z

Old message

DONE: finished
`)
    const command = program.commands.find(command => command.name() === 'bridge')
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})

    try {
      command?.parse(['--archive', '-O', '12h', '--file', file], { from: 'user' })
      expect(fs.readFileSync(path.join(dir, 'bridge_archive.md'), 'utf-8')).toContain('Old message')
      expect(fs.readFileSync(file, 'utf-8')).not.toContain('Old message')
    } finally {
      log.mockRestore()
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })
})
