import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { harvestReport } from '../src/core/harvest.js';

const dirs: string[] = [];
async function repoWith(files: Record<string, string>): Promise<string> {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'lexicon-todo-loc-'));
  dirs.push(base);
  const dir = path.join(base, 'repo');
  await fs.mkdir(dir);
  for (const [rel, text] of Object.entries(files)) {
    await fs.mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
    await fs.writeFile(path.join(dir, rel), text);
  }
  return dir;
}

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => fs.rm(d, { recursive: true, force: true })));
});

// An isolated TODO in a temporary source file is reported with its marker,
// its repo-relative file and its 1-based line.
describe('harvest TODO marker location', () => {
  it('reports the marker with its file and line', async () => {
    const dir = await repoWith({ 'work.ts': 'const a = 1;\nconst b = 2;\n// TODO: later\nconst c = 3;\n' });
    const report = await harvestReport(dir, { git: false, markerLimit: 10 });
    expect(report.markers).toEqual([{ marker: 'TODO', file: 'work.ts', line: 3 }]);
  });

  it('reports the right file and line in a nested directory', async () => {
    const dir = await repoWith({ 'src/deep/mod.py': '# header\n\n\n# TODO fix\n' });
    const report = await harvestReport(dir, { git: false, markerLimit: 10 });
    expect(report.markers).toEqual([{ marker: 'TODO', file: path.join('src', 'deep', 'mod.py'), line: 4 }]);
  });

  it('counts lines across CRLF endings', async () => {
    const dir = await repoWith({ 'win.ts': 'a\r\nb\r\n// TODO: x\r\n' });
    const report = await harvestReport(dir, { git: false, markerLimit: 10 });
    expect(report.markers).toEqual([{ marker: 'TODO', file: 'win.ts', line: 3 }]);
  });

  it('does not report a word that only contains TODO, or any marker when markerLimit is omitted', async () => {
    const dir = await repoWith({ 'work.ts': 'const TODOS = 1;\n// TODO: x\n' });
    expect((await harvestReport(dir, { git: false, markerLimit: 10 })).markers).toEqual([
      { marker: 'TODO', file: 'work.ts', line: 2 },
    ]);
    expect((await harvestReport(dir, { git: false })).markers).toBeUndefined();
  });
});
