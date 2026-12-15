/** CLI help and Commander action wiring. */
import { describe, expect, it, vi } from 'vitest';
import { buildProgram } from '../src/cli/program.js';
import { makeIO } from './helpers.js';
import type { DaemonCommandOptions } from '../src/daemon/clipboard.js';

const runDaemonCommand = vi.hoisted(() => vi.fn(async (_opts: DaemonCommandOptions) => 0));
vi.mock('../src/daemon/clipboard.js', () => ({ runDaemonCommand }));

const runSetupCli = vi.hoisted(() => vi.fn());
vi.mock('../src/cli/cmd-setup.js', () => ({ runSetupCli }));

it('lists the registered setup command in CLI help without running setup', async () => {
  const io = makeIO();
  const program = buildProgram(io).configureOutput({ writeOut: io.stdout, writeErr: io.stderr });

  await expect(program.parseAsync(['--help'], { from: 'user' })).rejects.toMatchObject({
    code: 'commander.helpDisplayed',
    exitCode: 0,
  });
  expect(io.out).toMatch(/^  setup \[options\] {2,}\S/m);
  expect(runSetupCli).not.toHaveBeenCalled();
});

describe('daemon command wiring', () => {
  it('forwards expander mode, a custom socket, and the project directory', async () => {
    runDaemonCommand.mockClear();
    const program = buildProgram(makeIO());
    await program.parseAsync(['node', 'lexicon', '--cwd', '/project', 'daemon', '--expander', '--socket', '/run/custom expander.sock']);
    expect(runDaemonCommand).toHaveBeenCalledTimes(1);
    expect(runDaemonCommand).toHaveBeenCalledWith(expect.objectContaining({
      expander: true,
      socketPath: '/run/custom expander.sock',
      cwd: '/project',
    }));
  });

  it('keeps the default socket when expander mode has no override', async () => {
    runDaemonCommand.mockClear();
    await buildProgram(makeIO()).parseAsync(['node', 'lexicon', 'daemon', '--expander']);
    expect(runDaemonCommand).toHaveBeenCalledTimes(1);
    const options = runDaemonCommand.mock.calls[0]?.[0];
    expect(options).toEqual(expect.objectContaining({ expander: true }));
    expect(options).not.toHaveProperty('socketPath');
  });

  it('keeps ordinary daemon calls in clipboard mode', async () => {
    runDaemonCommand.mockClear();
    await buildProgram(makeIO()).parseAsync(['node', 'lexicon', 'daemon', '--once']);
    expect(runDaemonCommand).toHaveBeenCalledWith(expect.objectContaining({ expander: false, once: true }));
  });
});
