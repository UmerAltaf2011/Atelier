// A small, dependency-free JSON database. Every change is flushed to disk
// (atomic write), so user data survives restarts. Swap this one file for
// Postgres / MongoDB / SQLite when you outgrow it: the rest of the app only
// uses the functions exported here.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, env } from './env.js';

const isVercel = !!process.env.VERCEL;
const databaseUrl = env('DATABASE_URL') || env('POSTGRES_URL') || env('NEON_DATABASE_URL');

const dir = path.resolve(ROOT, env('DATA_DIR', 'server/storage'));
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'db.json');

let data = { meta: {}, users: {}, emails: {} };
if (!isVercel) {
  try { data = { ...data, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { /* first run */ }
}

function flushNow() {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
}

let timer = null;
export function save() {
  clearTimeout(timer);
  // Vercel's filesystem is temporary. Serverless requests flush changes to Neon
  // before responding; writing the deployment bundle or /tmp would mislead users.
  if (isVercel) return;
  timer = setTimeout(() => {
    try { flushNow(); } catch (e) { console.error('[db] write failed:', e.message); }
  }, 250);
}

if (!isVercel && !data.meta.secret) { data.meta.secret = crypto.randomBytes(32).toString('hex'); flushNow(); }
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { try { flushNow(); } catch { /* ignore */ } process.exit(0); });
}

export const secret = () => env('JWT_SECRET') || data.meta.secret;

let sqlClient;
let remoteRows = new Map();
const stable = value => {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
  return JSON.stringify(value);
};

async function getSql() {
  if (!databaseUrl) return null;
  if (!sqlClient) {
    const { neon } = await import('@neondatabase/serverless');
    sqlClient = neon(databaseUrl);
    await sqlClient`CREATE TABLE IF NOT EXISTS atelier_users (
      id text PRIMARY KEY,
      email text UNIQUE,
      payload jsonb NOT NULL
    )`;
    await sqlClient`CREATE TABLE IF NOT EXISTS atelier_meta (
      key text PRIMARY KEY,
      value text NOT NULL
    )`;
  }
  return sqlClient;
}

// Called once at the start of every Vercel request so separate function
// instances see the same accounts. The local JSON file remains the dev store.
export async function loadRemote() {
  if (!isVercel || !databaseUrl) return false;
  const sql = await getSql();
  const [users, secrets] = await Promise.all([
    sql`SELECT id, email, payload FROM atelier_users`,
    sql`SELECT value FROM atelier_meta WHERE key = 'jwt_secret'`,
  ]);
  let persistedSecret = secrets[0]?.value || '';
  if (!persistedSecret) {
    const candidate = crypto.randomBytes(32).toString('hex');
    const [row] = await sql`INSERT INTO atelier_meta (key, value) VALUES ('jwt_secret', ${candidate})
      ON CONFLICT (key) DO UPDATE SET value = atelier_meta.value RETURNING value`;
    persistedSecret = row.value;
  }
  data = { meta: { secret: persistedSecret }, users: {}, emails: {} };
  remoteRows = new Map();
  for (const row of users) {
    data.users[row.id] = row.payload;
    if (row.email) data.emails[row.email] = row.id;
    remoteRows.set(row.id, stable(row.payload));
  }
  return true;
}

// Persist only changed accounts. This keeps writes small and avoids replacing
// other users' records when two Vercel functions handle requests at once.
export async function flushRemote() {
  if (!isVercel || !databaseUrl) return false;
  const sql = await getSql();
  if (data.meta.secret) {
    await sql`INSERT INTO atelier_meta (key, value) VALUES ('jwt_secret', ${data.meta.secret})
      ON CONFLICT (key) DO NOTHING`;
  }
  for (const id of remoteRows.keys()) {
    if (!data.users[id]) {
      await sql`DELETE FROM atelier_users WHERE id = ${id}`;
      remoteRows.delete(id);
    }
  }
  for (const [id, user] of Object.entries(data.users)) {
    const value = stable(user);
    if (remoteRows.get(id) === value) continue;
    await sql`INSERT INTO atelier_users (id, email, payload)
      VALUES (${id}, ${user.email || null}, ${JSON.stringify(user)}::jsonb)
      ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, payload = EXCLUDED.payload`;
    remoteRows.set(id, value);
  }
  return true;
}

export const storageMode = () => isVercel
  ? (databaseUrl ? 'Neon Postgres' : 'temporary Vercel storage — add DATABASE_URL')
  : 'local JSON file';
export const persistentStorageAvailable = () => !isVercel || !!databaseUrl;

export const defaultState = () => ({
  dna: {
    archetypeId: 'minimalism',
    archetype: 'Minimalist',
    runnerUpId: '',
    palette: 'Bone, Charcoal & Stone',
    swatches: ['#e9e4da', '#2b2b2e', '#9c9a94'],
    silhouette: 'Clean lines, muted tones',
    occasion: 'Everyday',
    budgetTier: 'Contemporary & Luxury',
    completed: false,
  },
  saved: [],
  outfits: [],
  currency: 'USD',
  currencyAuto: true,
  location: null,
  prefs: { liveLocation: false },
});

export function createUser() {
  const user = {
    id: `u_${crypto.randomBytes(8).toString('hex')}`,
    createdAt: Date.now(),
    lastSeen: Date.now(),
    email: null,
    name: null,
    passwordHash: null,
    state: defaultState(),
    savedAt: null,
    chat: [],
    verified: false,
    codes: {},
    quiz: { ids: [], texts: [] },
  };
  data.users[user.id] = user;
  save();
  return user;
}

export const getUser = id => data.users[id] || null;
export const findByEmail = email => {
  const id = data.emails[String(email).toLowerCase()];
  return id ? data.users[id] : null;
};
export function setEmail(user, email) {
  if (user.email) delete data.emails[user.email];
  user.email = String(email).toLowerCase();
  data.emails[user.email] = user.id;
  save();
}
export function deleteUser(user) {
  if (user.email) delete data.emails[user.email];
  delete data.users[user.id];
  save();
}
export const userCount = () => Object.keys(data.users).length;
