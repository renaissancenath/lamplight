// Tiny SQL layer. Uses Postgres when DATABASE_URL is set (free on Neon/Supabase),
// otherwise a local SQLite file. Queries are written once with $1, $2 params.
const crypto = require('crypto');
const path = require('path');

const usePg = !!process.env.DATABASE_URL;
let run;

if (usePg) {
  const { Pool } = require('pg');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === 'off' ? false : { rejectUnauthorized: false },
    max: 5,
  });
  run = async (sql, params = []) => (await pool.query(sql, params)).rows;
} else {
  // built into Node 22.13+, so nothing to compile on Windows
  const { DatabaseSync } = require('node:sqlite');
  const file = process.env.SQLITE_FILE || path.join(__dirname, 'data.sqlite');
  const sdb = new DatabaseSync(file);
  sdb.exec('PRAGMA journal_mode = WAL');
  run = async (sql, params = []) => {
    const stmt = sdb.prepare(sql.replace(/\$\d+/g, '?'));
    if (/^\s*select/i.test(sql)) return stmt.all(...params);
    stmt.run(...params);
    return [];
  };
}

async function init() {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    device_id TEXT,
    ip TEXT,
    name TEXT NOT NULL,
    avatar TEXT NOT NULL,
    created_at BIGINT NOT NULL,
    last_seen BIGINT NOT NULL
  )`);
  await run(`CREATE INDEX IF NOT EXISTS users_device ON users(device_id)`);
  await run(`CREATE INDEX IF NOT EXISTS users_ip ON users(ip)`);
  await run(`CREATE TABLE IF NOT EXISTS study_days (
    user_id TEXT NOT NULL,
    day TEXT NOT NULL,
    minutes INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day)
  )`);
  console.log(`[db] ready (${usePg ? 'postgres' : 'sqlite'})`);
}

const one = async (sql, p) => (await run(sql, p))[0] || null;

module.exports = {
  init,
  userById: (id) => one(`SELECT * FROM users WHERE id = $1`, [id]),
  userByDevice: (d) => one(`SELECT * FROM users WHERE device_id = $1 ORDER BY last_seen DESC LIMIT 1`, [d]),
  userByIp: (ip) => one(`SELECT * FROM users WHERE ip = $1 ORDER BY last_seen DESC LIMIT 1`, [ip]),

  async createUser({ deviceId, ip, name, avatar }) {
    const id = crypto.randomUUID();
    const now = Date.now();
    await run(
      `INSERT INTO users (id, device_id, ip, name, avatar, created_at, last_seen) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, deviceId, ip, name, JSON.stringify(avatar), now, now]
    );
    return this.userById(id);
  },

  async updateUser(id, name, avatar, ip) {
    await run(`UPDATE users SET name = $1, avatar = $2, ip = $3, last_seen = $4 WHERE id = $5`,
      [name, JSON.stringify(avatar), ip, Date.now(), id]);
    return this.userById(id);
  },

  touch: (id, deviceId, ip) =>
    run(`UPDATE users SET device_id = $1, ip = $2, last_seen = $3 WHERE id = $4`, [deviceId, ip, Date.now(), id]),

  addMinutes: (userId, day, mins) =>
    run(`INSERT INTO study_days (user_id, day, minutes) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, day) DO UPDATE SET minutes = study_days.minutes + excluded.minutes`,
      [userId, day, mins]),

  days: (userId) => run(`SELECT day, minutes FROM study_days WHERE user_id = $1 ORDER BY day`, [userId]),
};
