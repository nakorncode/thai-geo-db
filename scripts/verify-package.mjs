// Packs the npm package, installs the tarball into an empty project, and uses it
// the way a consumer would: Node (several versions in Docker), TypeScript, and a
// browser bundle.
//
// Usage: node scripts/verify-package.mjs [--docker]
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const work = mkdtempSync(path.join(tmpdir(), 'thai-geo-db-package-'));
const run = (command, cwd = work) => execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const bin = (name) => `"${path.join(root, 'node_modules', '.bin', name)}"`;

const consumer = `
import assert from 'node:assert/strict';
import { provinces, districts, subdistricts, postalCodes, findByPostalCode, getDistricts, getSubdistricts, getPostalCodes, getProvince } from '@nakorncode/thai-geo-db';
import records from '@nakorncode/thai-geo-db/records.json' with { type: 'json' };
import tree from '@nakorncode/thai-geo-db/tree.json' with { type: 'json' };

assert.equal(provinces.length, 77);
assert.ok(districts.length >= 900 && subdistricts.length >= 7000 && postalCodes.length >= records.length);
assert.equal(tree.length, 77);
assert.equal(getProvince('50').name, 'เชียงใหม่');
assert.equal(getProvince(10).nameEn, 'Bangkok');
assert.ok(getSubdistricts(getDistricts('50')[0].id).length > 0);
const matches = findByPostalCode('50200');
assert.ok(matches.length > 0);
assert.ok(matches.every((match) => match.province.id === '50' && getPostalCodes(match.subdistrict.id).includes('50200')));
assert.deepEqual(findByPostalCode('00000'), []);
console.log('consumer ok on node ' + process.version);
`;

const typed = `
import { findByPostalCode, provinces, type Province } from '@nakorncode/thai-geo-db';

const first: Province = provinces[0];
const names: string[] = findByPostalCode('50200').map((match) => match.subdistrict.name);
// @ts-expect-error codes are strings, so numeric comparison must not type-check
const wrong: number = first.id;
export { names, wrong };
`;

try {
  const [packed] = JSON.parse(run(`npm pack --json --pack-destination "${work}"`, root));
  const tarball = path.join(work, packed.filename);
  console.log(`packed ${packed.filename}: ${packed.entryCount} files, ${(statSync(tarball).size / 1e6).toFixed(2)} MB`);

  writeFileSync(path.join(work, 'package.json'), '{"name":"consumer","private":true,"type":"module"}\n');
  run(`npm install --no-audit --no-fund "${tarball}"`);
  const installed = JSON.parse(run('npm ls --all --json')).dependencies['@nakorncode/thai-geo-db'];
  if (installed.dependencies) throw new Error('The package must not have runtime dependencies.');
  console.log('installed with no runtime dependencies');

  writeFileSync(path.join(work, 'consumer.mjs'), consumer);
  process.stdout.write(run('node consumer.mjs'));
  writeFileSync(path.join(work, 'require.cjs'), "console.log('require ok, provinces: ' + require('@nakorncode/thai-geo-db').provinces.length);\n");
  process.stdout.write(run('node require.cjs'));

  writeFileSync(path.join(work, 'typed.ts'), typed);
  for (const resolution of ['--module nodenext', '--module preserve --moduleResolution bundler']) {
    run(`${bin('tsc')} --noEmit --strict --target es2022 ${resolution} typed.ts`);
    console.log(`typescript ok (${resolution})`);
  }

  writeFileSync(path.join(work, 'browser.js'), "import { findByPostalCode } from '@nakorncode/thai-geo-db';\nconsole.log(findByPostalCode('10200').length);\n");
  run(`${bin('esbuild')} browser.js --bundle --platform=browser --format=esm --log-level=warning --outfile=bundle.mjs`);
  console.log(`browser bundle ok, matches for 10200: ${run('node bundle.mjs').trim()}`);

  if (process.argv.includes('--docker')) {
    for (const image of ['node:20-alpine', 'node:22-alpine', 'node:24-alpine']) {
      process.stdout.write(run(`docker run --rm -v "${work}:/work" -w /work ${image} node consumer.mjs`));
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
