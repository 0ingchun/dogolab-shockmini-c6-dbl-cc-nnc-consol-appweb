import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, stat, readdir} from 'node:fs/promises';
import path from 'node:path';
import {assets, root} from '../build.mjs';

test('standalone files and deployment assets exist', async () => {
  assert.equal(new Set(assets).size, assets.length);
  for (const file of [...assets, 'README.md', 'start.cmd', 'start.ps1', 'serve.py', 'package.json',
    'tests/README.md', '.github/README.md', '.github/workflows/README.md', '.github/workflows/pages.yml']) {
    assert.ok((await stat(path.join(root, file))).isFile(), file);
    assert.ok(!file.includes('..') && !file.startsWith('/'));
  }
});

test('page and module resources stay inside GitHub Pages repository subpath', async () => {
  for (const file of assets.filter(name => /\.(html|mjs)$/.test(name))) {
    const text = await readFile(path.join(root, file), 'utf8');
    for (const [, ref] of [...text.matchAll(/(?:src|href)=["']([^"']+)["']/g),
      ...text.matchAll(/(?:from\s*|import\s*\()["']([^"']+)["']/g)]) {
      if (/^(?:https?:|data:|#)/.test(ref)) continue;
      const url = new URL(ref, `https://example.github.io/another-repo/${file}`);
      assert.ok(url.pathname.startsWith('/another-repo/'), `${file}: ${ref}`);
      const target = url.pathname.slice('/another-repo/'.length) || 'index.html';
      assert.ok(assets.includes(target), `${file}: missing ${target}`);
    }
  }
});

async function files(folder = root) {
  const out = [];
  for (const item of await readdir(folder, {withFileTypes: true})) {
    if (['.git', 'dist', 'node_modules', '__pycache__'].includes(item.name)) continue;
    const file = path.join(folder, item.name);
    if (item.isDirectory()) out.push(...await files(file));
    else if (item.isFile()) out.push(file);
  }
  return out;
}
test('source has no personal paths, token formats or real hardware addresses', async () => {
  const forbidden = [/\b[A-Z]:[\\/]Users[\\/]/i, /\/home\/[^/\s]+\//,
    /github[_]pat_[A-Za-z0-9_]{20,}/, /gh[pousr]_[A-Za-z0-9]{20,}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\b(?:[a-f0-9]{2}:){5}[a-f0-9]{2}\b/i];
  for (const file of await files()) {
    const text = await readFile(file, 'utf8');
    for (const pattern of forbidden) assert.ok(!pattern.test(text), `Sensitive marker: ${path.relative(root,file)}`);
  }
});
