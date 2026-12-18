import { Command, InvalidArgumentError } from 'commander'
import { existsSync, readFileSync, realpathSync } from 'fs'
import { isIP } from 'net'
import { fileURLToPath } from 'url'
import { initCommand } from './commands/init.js'
import { statusCommand } from './commands/status.js'
import { handoffCommand } from './commands/handoff.js'
import { logCommand } from './commands/log.js'
import { checkCommand } from './commands/check.js'
import { touchCommand } from './commands/touch.js'
import { syncCommand } from './commands/sync.js'
import { bridgeCommand } from './commands/bridge.js'
import { watchCommand } from './commands/watch.js'
import { planCommand } from './commands/plan.js'
import { releaseCommand } from './commands/release.js'
import { loadConfig } from './core/config.js'
import { error } from './utils/format.js'

export const program = new Command()
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8'))

export function parsePositiveInt(value: string) {
  if (value.trim() !== value) {
    throw new InvalidArgumentError('must be a positive number')
  }

  if (!/^\+?[1-9]\d*$/.test(value)) {
    throw new InvalidArgumentError('must be a positive number')
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new InvalidArgumentError('must be a positive number')
  }

  return parsed
}

export function parsePort(value: string) {
  if (value.trim() !== value) {
    throw new InvalidArgumentError('must be a valid port')
  }

  if (value.length > 1 && value.startsWith('0')) {
    throw new InvalidArgumentError('must be a valid port')
  }

  if (!/^\d+$/.test(value)) {
    throw new InvalidArgumentError('must be a valid port')
  }

  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 65535) {
    throw new InvalidArgumentError('must be a valid port')
  }

  return parsed
}

export function parseHost(value: string) {
  if (value.trim() !== value || value.length === 0) {
    throw new InvalidArgumentError('must be a valid host')
  }

  if (/\s/.test(value)) {
    throw new InvalidArgumentError('must be a valid host')
  }

  const hasUrlParts = value.includes('://') || value.includes('/') || value.includes('\\') || value.includes('?') || value.includes('#')
  const ipVersion = isIP(value)
  const hasBadColon = value.includes(':') && ipVersion !== 6
  const hasBadDots = value.includes('..') || value.startsWith('.') || value.endsWith('.')
  const hasBadIpv4 = ipVersion === 0 && /^(?:0x[\da-f]+|\d+)(?:\.(?:0x[\da-f]+|\d+))*$/i.test(value)
  const hasBadChars = ipVersion === 0 && value.split('.').some(part => !/^[a-zA-Z0-9-]+$/.test(part))
  const hasBadLabel = ipVersion === 0 && value.split('.').some(part => part.startsWith('-') || part.endsWith('-'))
  const hasLongLabel = ipVersion === 0 && value.split('.').some(part => part.length > 63)
  const hasLongHost = ipVersion === 0 && value.length > 253

  if (hasUrlParts || hasBadColon || hasBadDots || hasBadIpv4 || hasBadChars || hasBadLabel || hasLongLabel || hasLongHost) {
    throw new InvalidArgumentError('must be a valid host')
  }

  return value
}

export function parseAgent(value: string) {
  if (value.trim() !== value || value.length === 0 || value === '.' || value === '..' || value.startsWith('-') || value.includes(',') || value.includes('#') || value.includes('/') || value.includes('\\') || /[<>:"|?*]/.test(value) || /\s/.test(value) || /[\x00-\x1f\x7f]/.test(value)) {
    throw new InvalidArgumentError('must be a valid agent')
  }

  return value
}

export function parseBridgeStatus(value: string) {
  if (value.trim() !== value || value.length === 0 || /[\x00-\x1f\x7f]/.test(value) || /^(?: {0,3})### /m.test(value)) {
    throw new InvalidArgumentError('must be a valid status')
  }

  return value
}

export function parseBridgeBetween(value: string) {
  const agents = value.split(',')
  const hasTooFewAgents = agents.length < 2
  const hasEmptyAgent = agents.some(agent => agent.length === 0)
  const hasDuplicateAgent = new Set(agents).size !== agents.length
  const hasFlagAgent = agents.some(agent => agent.startsWith('-'))
  const hasDotAgent = agents.some(agent => agent === '.' || agent === '..')
  const hasPathAgent = agents.some(agent => agent.includes('/') || agent.includes('\\'))
  const hasInvalidAgent = agents.some(agent => /[<>:"|?*]/.test(agent))
  const hasHeadingAgent = agents.some(agent => agent.includes('#'))
  if (value.trim() !== value || value.length === 0 || hasTooFewAgents || hasEmptyAgent || hasDuplicateAgent || hasFlagAgent || hasDotAgent || hasPathAgent || hasInvalidAgent || hasHeadingAgent || /\s/.test(value) || /[\x00-\x1f\x7f]/.test(value)) {
    throw new InvalidArgumentError('must be valid agents')
  }

  return value
}

export function parseMode(value: string) {
  if (value.trim() !== value || value.length === 0 || value.startsWith('-') || /\s/.test(value) || /[\x00-\x1f\x7f]/.test(value)) {
    throw new InvalidArgumentError('must be a valid mode')
  }

  return value
}

export function parseSummary(value: string) {
  if (value.trim() !== value || value.length === 0 || value.startsWith('#') || /^(?: {0,3})## /m.test(value) || /[\x00-\x1f\x7f]/.test(value)) {
    throw new InvalidArgumentError('must be a valid summary')
  }

  return value
}

export function parseBridgeMessage(value: string) {
  if (value.trim().length === 0 || /[\x00-\x08\x0b-\x1f\x7f]/.test(value) || /^(?: {0,3})### /m.test(value)) {
    throw new InvalidArgumentError('must be a valid message')
  }

  return value
}

export function parseRef(value: string) {
  if (value.trim() !== value || value.length === 0) {
    throw new InvalidArgumentError('must be a valid ref')
  }

  const hasBadParts = value.includes('..') || value.includes('//') || value.includes('@{') || value.startsWith('/') || value.endsWith('/') || value.endsWith('.')
  const hasBadPath = value.startsWith('-') || value.split('/').some(part => part.startsWith('.') || part.endsWith('.lock'))
  const hasBadChars = /[\x00-\x20\x7f~^:?*[\\]/.test(value)

  if (hasBadParts || hasBadPath || hasBadChars) {
    throw new InvalidArgumentError('must be a valid ref')
  }

  return value
}

export function parseAge(value: string) {
  if (value.trim() !== value) {
    throw new InvalidArgumentError('must be a valid age')
  }

  if (!/^[1-9]\d*[dhm]$/.test(value)) {
    throw new InvalidArgumentError('must be a valid age')
  }

  const amount = Number(value.slice(0, -1))
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new InvalidArgumentError('must be a valid age')
  }

  const unit = value.at(-1)
  const milliseconds = unit === 'd' ? 24 * 60 * 60 * 1000 : unit === 'h' ? 60 * 60 * 1000 : 60 * 1000
  if (Number.isNaN(new Date(Date.now() - amount * milliseconds).getTime())) {
    throw new InvalidArgumentError('must be a valid age')
  }

  return value
}

export function parsePath(value: string) {
  if (value.trim() !== value || value.length === 0 || /[\x00-\x1f\x7f]/.test(value)) {
    throw new InvalidArgumentError('must be a valid path')
  }

  return value
}

program
  .name('jaiye-agent')
  .description('Multi-agent coordination protocol for AI coding tools')
  .version(pkg.version)
  .showSuggestionAfterError()
  .showHelpAfterError()

program
  .command('init')
  .alias('setup')
  .description('Initialize jaiye-agent in the current project')
  .option('-s, --scan', 'Infer ownership rules from the project structure')
  .addHelpText('after', '\nAliases: setup\n\nExamples:\n  jaiye-agent init\n  jaiye-agent init --scan\n')
  .allowExcessArguments(false)
  .action(initCommand)

program
  .command('status')
  .alias('ls')
  .alias('st')
  .alias('owners')
  .alias('ownership')
  .alias('who')
  .alias('list')
  .alias('files')
  .description('Show file ownership and conflicts')
  .option('-a, --all', 'Show all known files')
  .option('-r, --reserved', 'Show only reserved files')
  .option('-g, --agent <agent>', 'Show files for one agent', parseAgent)
  .option('-o, --owner <agent>', 'Show files for one owner', parseAgent)
  .addHelpText('after', '\nAliases: ls, st, owners, ownership, who, list, files\n\nExamples:\n  jaiye-agent status --all\n  jaiye-agent status --reserved --agent codex\n')
  .allowExcessArguments(false)
  .action((opts) => {
    if (opts.agent && opts.owner) {
      console.log(error('Do not pass --agent with --owner.'))
      process.exit(1)
    }

    const agent = opts.agent || opts.owner
    const agents = loadConfig().agents.map(item => item.name)
    if (agent && !agents.includes(agent)) {
      console.log(error(`Unknown agent: ${agent}. Valid agents: ${agents.join(', ')}`))
      process.exit(1)
    }

    statusCommand({ ...opts, agent })
  })

program
  .command('handoff')
  .alias('pass')
  .alias('send')
  .alias('handover')
  .description('Create a structured handoff between agents')
  .requiredOption('-f, --from <agent>', 'Agent handing off', parseAgent)
  .requiredOption('-t, --to <agent>', 'Agent receiving', parseAgent)
  .option('-s, --summary <text>', 'Short summary of the handoff', parseSummary)
  .option('-M, --mode <mode>', 'Context mode', parseMode)
  .option('-c, --context <text>', 'Context note')
  .addHelpText('after', '\nAliases: pass, send, handover\n\nExamples:\n  jaiye-agent handoff --from claude --to codex --summary "tests are ready"\n')
  .allowExcessArguments(false)
  .action(handoffCommand)

program
  .command('log')
  .alias('history')
  .alias('handoffs')
  .alias('recent')
  .description('Show handoff history. Use --all to show every handoff.')
  .option('-n, --limit <n>', 'Number of entries', (value) => value === '0' ? 0 : parsePositiveInt(value))
  .option('-a, --all', 'Show all handoffs (ignores --limit)')
  .addHelpText('after', '\nAliases: history, handoffs, recent\n\nExamples:\n  jaiye-agent log --all\n')
  .allowExcessArguments(false)
  .action((opts) => logCommand({ limit: opts.all || opts.limit === 0 ? Number.MAX_SAFE_INTEGER : opts.limit }))

program
  .command('check')
  .alias('ci')
  .alias('verify')
  .alias('audit')
  .alias('conflicts')
  .description('Check for ownership conflicts (CI mode)')
  .option('-b, --base <branch>', 'Base branch to compare against', parseRef)
  .addHelpText('after', '\nAliases: ci, verify, audit, conflicts\n\nExamples:\n  jaiye-agent check --base main\n')
  .allowExcessArguments(false)
  .action(checkCommand)

program
  .command('touch')
  .alias('mark')
  .description('Register that an agent touched files')
  .requiredOption('-g, --agent <agent>', 'Agent name', parseAgent)
  .argument('<files...>', 'Files touched', parsePath)
  .addHelpText('after', '\nAliases: mark\n\nExamples:\n  jaiye-agent touch --agent codex src/index.ts\n')
  .action((_files, opts, command) => touchCommand({ agent: opts.agent, files: [...new Set(command.args as string[])] }))

program
  .command('sync')
  .alias('refresh')
  .description('Sync .jaiye/state.json from the filesystem')
  .addHelpText('after', '\nAliases: refresh\n\nExamples:\n  jaiye-agent sync\n')
  .allowExcessArguments(false)
  .action(syncCommand)

program
  .command('plan')
  .alias('reserve')
  .alias('claim')
  .description('Reserve files before an agent starts work')
  .requiredOption('-g, --agent <agent>', 'Agent name', parseAgent)
  .option('-H, --hours <n>', 'Reservation length in hours', (value) => {
    const hours = parsePositiveInt(value)
    if (Number.isNaN(new Date(Date.now() + hours * 60 * 60 * 1000).getTime())) {
      throw new InvalidArgumentError('must be a valid reservation length')
    }
    return hours
  }, 4)
  .argument('<files...>', 'Files to reserve', parsePath)
  .addHelpText('after', '\nAliases: reserve, claim\n\nExamples:\n  jaiye-agent plan --agent codex src/index.ts\n')
  .action((_files, opts, command) => planCommand({ agent: opts.agent, files: [...new Set(command.args as string[])], hours: opts.hours }))

program
  .command('release')
  .alias('unreserve')
  .alias('unclaim')
  .alias('free')
  .description('Release reserved files')
  .requiredOption('-g, --agent <agent>', 'Agent name', parseAgent)
  .option('-a, --all', 'Release all reservations for agent')
  .argument('[files...]', 'Files to release', parsePath)
  .addHelpText('after', '\nAliases: unreserve, unclaim, free\n\nExamples:\n  jaiye-agent release --agent codex --all\n')
  .action((files, opts) => {
    if (opts.all && files.length > 0) {
      console.log(error('Do not pass files with --all.'))
      process.exit(1)
    }

    releaseCommand({ agent: opts.agent, files, all: opts.all })
  })

program
  .command('bridge')
  .alias('board')
  .alias('messages')
  .alias('msg')
  .alias('inbox')
  .alias('read')
  .alias('tail')
  .alias('latest')
  .description('Manage a project bridge')
  .option('-B, --between <agents>', 'Agents using the bridge', parseBridgeBetween)
  .option('-f, --file <path>', 'Bridge file path', parsePath)
  .option('-A, --append', 'Append a message')
  .option('-g, --agent <agent>', 'Agent writing the message', parseAgent)
  .option('-m, --message <text>', 'Message text', parseBridgeMessage)
  .option('-s, --status <status>', 'Status marker', parseBridgeStatus)
  .option('-R, --read', 'Read latest messages')
  .option('-T, --tail', 'Read latest messages')
  .option('-n, --limit <n>', 'Number of messages', (value) => value === '0' ? 0 : parsePositiveInt(value), 10)
  .option('-l, --all', 'Read every message')
  .option('-a, --archive', 'Archive old DONE messages')
  .option('-O, --older-than <age>', 'Archive age, like 7d', parseAge, '7d')
  .addHelpText('after', '\nReading aliases: board, messages, msg, inbox, read, tail, latest\n\nExamples:\n  jaiye-agent bridge --read --all\n  jaiye-agent bridge --append --agent codex --message "review ready"\n')
  .allowExcessArguments(false)
  .action((opts, command) => {
    const readAlias = ['board', 'messages', 'msg', 'inbox', 'read'].includes(command.parent?.args[0])
    const tailAlias = ['tail', 'latest'].includes(command.parent?.args[0])
    const read = opts.read || opts.all || readAlias
    const tail = opts.tail || tailAlias
    const rawArgs = command.rawArgs.length > 0 ? command.rawArgs : command.parent?.rawArgs || []
    const hasFlag = (long: string, short: string) => rawArgs.includes(long) || rawArgs.includes(short)
    const hasReadAction = hasFlag('--read', '-R') || readAlias
    const hasTailAction = hasFlag('--tail', '-T') || tailAlias
    const actions = [
      hasFlag('--append', '-A'),
      hasFlag('--archive', '-a'),
      hasReadAction || hasTailAction || hasFlag('--all', '-l')
    ]

    if (hasReadAction && hasTailAction || actions.filter(Boolean).length > 1) {
      console.log(error('Choose one bridge action.'))
      process.exit(1)
    }

    if (opts.limit === 0 && !opts.all) {
      console.log(error('Use --all with --limit 0.'))
      process.exit(1)
    }

    bridgeCommand({
      ...opts,
      read,
      tail,
      limit: opts.all ? Number.MAX_SAFE_INTEGER : opts.limit
    })
  })

program
  .command('watch')
  .alias('view')
  .alias('serve')
  .alias('live')
  .alias('dashboard')
  .alias('monitor')
  .description('Start a live local browser view')
  .option('-p, --port <port>', 'Port to run on', parsePort, 8787)
  .option('-H, --host <host>', 'Host to bind', parseHost, '127.0.0.1')
  .option('-d, --tasks-dir <path>', 'Task output directory', parsePath)
  .option('--task-dir <path>', 'Task output directory (alias for --tasks-dir)', parsePath)
  .option('-o, --open', 'Open in the browser')
  .addHelpText('after', '\nAliases: view, serve, live, dashboard, monitor\n\nExamples:\n  jaiye-agent watch\n  jaiye-agent watch --open\n  jaiye-agent watch --host 0.0.0.0 --port 3000\n  jaiye-agent watch --tasks-dir .jaiye/tasks\n  jaiye-agent watch --task-dir .jaiye/tasks\n')
  .allowExcessArguments(false)
  .action(opts => {
    if (opts.tasksDir && opts.taskDir) {
      console.log(error('Use either --tasks-dir or --task-dir.'))
      process.exit(1)
    }

    watchCommand({ ...opts, tasksDir: opts.tasksDir || opts.taskDir })
  })

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  program.parse()
}
