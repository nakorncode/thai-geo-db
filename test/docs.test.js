import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.join(import.meta.dirname, '..');

for (const document of ['README.md', 'README.en.md']) {
  test(`${document} links only to files that exist`, () => {
    const content = readFileSync(path.join(root, document), 'utf8');
    const links = [...content.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)].map((match) => match[1]);

    assert.ok(links.length > 0);
    assert.deepEqual(links.filter((link) => !existsSync(path.join(root, link))), []);
  });
}
