// Loads every generated SQL and MongoDB script into a real server running in
// Docker, then checks row counts, relations, and Thai text.
//
// Usage: node scripts/verify-databases.mjs [postgresql mysql mariadb mssql mongodb]
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const dist = path.resolve(process.argv.find((arg) => arg.startsWith('--dist='))?.slice(7) ?? 'dist');
const read = (file) => JSON.parse(readFileSync(path.join(dist, file), 'utf8'));
const records = read('thai-postal-codes.json');
const tables = {
  provinces: read('relational/provinces.json').length,
  districts: read('relational/districts.json').length,
  subdistricts: read('relational/subdistricts.json').length,
  postal_codes: read('relational/postal-codes.json').length
};

// Chiang Mai, looked up by code, proves that Thai text survived the import.
const PROBE_SQL = "SELECT name FROM provinces WHERE id = '50'";
const PROBE_NAME = 'เชียงใหม่';
const JOIN_SQL = 'SELECT COUNT(*) FROM postal_codes pc JOIN subdistricts s ON s.id = pc.subdistrict_id JOIN districts d ON d.id = s.district_id JOIN provinces p ON p.id = d.province_id';

const PASSWORD = 'Verify-Passw0rd';

const ENGINES = {
  postgresql: {
    image: 'postgres:17-alpine',
    env: [`POSTGRES_PASSWORD=${PASSWORD}`],
    dialect: 'postgresql',
    ready: ['pg_isready', '-h', '127.0.0.1', '-U', 'postgres'],
    client: (database) => ['psql', '-h', '127.0.0.1', '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1', '-q', '-t', '-A'],
    createDatabase: (name) => `CREATE DATABASE ${name};`,
    adminDatabase: 'postgres'
  },
  mysql: mysqlLike('mysql:8.4', 'mysql'),
  mariadb: mysqlLike('mariadb:11', 'mariadb'),
  mssql: {
    image: 'mcr.microsoft.com/mssql/server:2022-latest',
    env: ['ACCEPT_EULA=Y', `MSSQL_SA_PASSWORD=${PASSWORD}`],
    dialect: 'mssql',
    ready: ['/opt/mssql-tools18/bin/sqlcmd', '-C', '-S', 'localhost', '-U', 'sa', '-P', PASSWORD, '-Q', 'SELECT 1', '-b'],
    client: (database) => ['/opt/mssql-tools18/bin/sqlcmd', '-C', '-S', 'localhost', '-U', 'sa', '-P', PASSWORD, '-d', database, '-b', '-h', '-1', '-W', '-f', 'o:65001'],
    createDatabase: (name) => `CREATE DATABASE ${name};`,
    adminDatabase: 'master',
    queryPrefix: 'SET NOCOUNT ON;\n',
    // Load from a file, as users do: sqlcmd detects the byte order mark only there.
    loadFromFile: true
  }
};

function mysqlLike(image, binary) {
  const command = (database) => [binary, '-h', '127.0.0.1', '-uroot', `-p${PASSWORD}`, '--default-character-set=utf8mb4', '-N', '-B', ...(database ? [database] : [])];
  return {
    image,
    env: [`MYSQL_ROOT_PASSWORD=${PASSWORD}`],
    dialect: 'mysql',
    ready: [...command(), '-e', 'SELECT 1'],
    client: command,
    createDatabase: (name) => `CREATE DATABASE ${name};`,
    adminDatabase: ''
  };
}

function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (result.status !== 0) {
    throw new Error(`docker ${args.slice(0, 4).join(' ')} failed:\n${(result.stderr || result.stdout).slice(-2000)}`);
  }
  return result.stdout.trim();
}

async function waitUntilReady(container, command) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (spawnSync('docker', ['exec', container, ...command], { stdio: 'ignore' }).status === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`${container} did not become ready:\n${spawnSync('docker', ['logs', '--tail', '30', container], { encoding: 'utf8' }).stdout}`);
}

function expect(label, actual, expected) {
  if (String(actual).trim() !== String(expected)) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
  console.log(`  ok ${label} = ${expected}`);
}

async function withContainer(name, image, env, ready, run) {
  const container = `thai-geo-db-verify-${name}-${process.pid}`;
  docker(['run', '-d', '--name', container, ...env.flatMap((value) => ['-e', value]), image]);
  try {
    await waitUntilReady(container, ready);
    await run(container);
  } finally {
    execFileSync('docker', ['rm', '-f', '-v', container], { stdio: 'ignore' });
  }
}

async function verifySql(name, engine) {
  await withContainer(name, engine.image, engine.env, engine.ready, async (container) => {
    const run = (database, sql) => docker(['exec', '-i', container, ...engine.client(database)], sql);
    const query = (database, sql) => run(database, `${engine.queryPrefix ?? ''}${sql};\n`);
    const load = (database, file) => {
      const source = path.join(dist, 'sql', file);
      if (!engine.loadFromFile) return run(database, readFileSync(source));
      docker(['cp', source, `${container}:/tmp/load.sql`]);
      docker(['exec', '-u', 'root', container, 'chmod', '644', '/tmp/load.sql']);
      return docker(['exec', container, ...engine.client(database), '-i', '/tmp/load.sql']);
    };
    const fresh = (database) => run(engine.adminDatabase, engine.createDatabase(database));

    fresh('combined');
    load('combined', `${engine.dialect}.sql`);
    expect('combined rows', query('combined', 'SELECT COUNT(*) FROM thai_postal_codes'), records.length);
    expect('combined provinces', query('combined', 'SELECT COUNT(DISTINCT province) FROM thai_postal_codes'), tables.provinces);

    fresh('relational');
    load('relational', `${engine.dialect}-relational.sql`);
    for (const [table, count] of Object.entries(tables)) {
      expect(`${table} rows`, query('relational', `SELECT COUNT(*) FROM ${table}`), count);
    }
    expect('joined rows', query('relational', JOIN_SQL), tables.postal_codes);
    expect('Thai text', query('relational', PROBE_SQL), PROBE_NAME);

    // Every per-table script must load into an empty database on its own.
    for (const [table, count] of Object.entries(tables)) {
      const database = `only_${table}`;
      fresh(database);
      load(database, `${engine.dialect}/${table.replace('_', '-')}.sql`);
      expect(`standalone ${table}`, query(database, `SELECT COUNT(*) FROM ${table}`), count);
    }
  });
}

async function verifyMongodb() {
  const ready = ['mongosh', '--quiet', '--eval', 'db.runCommand({ ping: 1 })'];
  await withContainer('mongodb', 'mongo:8', [], ready, async (container) => {
    const evaluate = (database, script) => docker(['exec', container, 'mongosh', database, '--quiet', '--eval', script]);
    const load = (database, file) => {
      docker(['cp', path.join(dist, 'mongodb', file), `${container}:/tmp/${file}`]);
      docker(['exec', container, 'mongosh', database, '--quiet', `/tmp/${file}`]);
    };

    load('combined', 'thai-postal-codes.mongodb.js');
    expect('combined documents', evaluate('combined', 'db.thai_postal_codes.countDocuments()'), records.length);

    load('relational', 'thai-postal-codes.relational.mongodb.js');
    for (const [collection, count] of Object.entries(tables)) {
      expect(`${collection} documents`, evaluate('relational', `db.${collection}.countDocuments()`), count);
    }
    expect('Thai text', evaluate('relational', "db.provinces.findOne({ _id: '50' }).name"), PROBE_NAME);

    // The plain JSON files must work with mongoimport too.
    docker(['cp', path.join(dist, 'relational', 'subdistricts.json'), `${container}:/tmp/subdistricts.json`]);
    docker(['exec', container, 'mongoimport', '--db', 'imported', '--collection', 'subdistricts', '--jsonArray', '--file', '/tmp/subdistricts.json']);
    expect('mongoimport subdistricts', evaluate('imported', 'db.subdistricts.countDocuments()'), tables.subdistricts);
  });
}

const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const names = requested.length > 0 ? requested : [...Object.keys(ENGINES), 'mongodb'];
const failed = [];

for (const name of names) {
  console.log(`\n== ${name}`);
  try {
    if (name === 'mongodb') await verifyMongodb();
    else if (ENGINES[name]) await verifySql(name, ENGINES[name]);
    else throw new Error(`Unknown engine: ${name}`);
  } catch (error) {
    console.error(error.message);
    failed.push(name);
  }
}

console.log(failed.length > 0 ? `\nFAILED: ${failed.join(', ')}` : `\nAll verified: ${names.join(', ')}`);
process.exitCode = failed.length > 0 ? 1 : 0;
