import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl || rawUrl.includes('CHANGE_ME')) {
  console.error('ERROR: DATABASE_URL in .env is missing or still uses the CHANGE_ME placeholder.');
  process.exit(1);
}

const parsed = new URL(rawUrl);
const host = parsed.hostname || 'localhost';
const port = parsed.port || '5432';
const user = decodeURIComponent(parsed.username || 'postgres');
const password = decodeURIComponent(parsed.password || '');
const dbName = parsed.pathname.replace(/^\//, '') || 'pulsefleet';

if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
  console.error('ERROR: Database name must contain only alphanumeric characters and underscores.');
  process.exit(1);
}

const psqlCandidates = [
  'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe',
  'C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe',
  'C:\\Program Files\\PostgreSQL\\16\\bin\\psql.exe',
  'psql',
];
const psqlBin = psqlCandidates.find((p) => p === 'psql' || fs.existsSync(p)) ?? 'psql';
const childEnv = { ...process.env, PGPASSWORD: password };

function maskSecrets(text) {
  let out = String(text || '');
  if (password) out = out.split(password).join('***');
  return out.split(rawUrl).join('***');
}

const listRes = spawnSync(psqlBin, ['-w', '-h', host, '-p', port, '-U', user, '-d', 'postgres', '-tAc', 'SELECT datname FROM pg_database'], {
  env: childEnv,
  encoding: 'utf8',
});

if (listRes.status !== 0) {
  console.error('PostgreSQL connection check failed:', maskSecrets(listRes.stderr || listRes.stdout));
  process.exit(listRes.status || 1);
}

const existingDbs = (listRes.stdout || '')
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean);

if (existingDbs.includes(dbName)) {
  console.log(`Database "${dbName}" already exists (no destructive changes made).`);
} else {
  console.log(`Database "${dbName}" does not exist. Creating...`);
  const createRes = spawnSync(
    psqlBin,
    ['-w', '-h', host, '-p', port, '-U', user, '-d', 'postgres', '-c', `CREATE DATABASE "${dbName}"`],
    { env: childEnv, encoding: 'utf8' }
  );
  if (createRes.status !== 0) {
    console.error('Failed to create database:', maskSecrets(createRes.stderr || createRes.stdout));
    process.exit(createRes.status || 1);
  }
  console.log(`Created database "${dbName}" successfully.`);
}

const verifyRes = spawnSync(
  psqlBin,
  ['-w', '-h', host, '-p', port, '-U', user, '-d', dbName, '-tAc', 'SELECT current_database()'],
  { env: childEnv, encoding: 'utf8' }
);

if (verifyRes.status !== 0) {
  console.error('Target database verification failed:', maskSecrets(verifyRes.stderr || verifyRes.stdout));
  process.exit(verifyRes.status || 1);
}

console.log(`Verified live PostgreSQL connection to "${(verifyRes.stdout || '').trim()}" on ${host}:${port}.`);
