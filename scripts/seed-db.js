#!/usr/bin/env node
/**
 * Loads a .sql file into the database one statement at a time, reconnecting
 * if the Supabase pooler drops the connection.
 *
 *   node scripts/seed-db.js                      (loads database/seed.sql)
 *   node scripts/seed-db.js database/schema.sql  (any other file)
 */

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');

const file = process.argv[2] || path.join(__dirname, '..', 'database', 'seed.sql');
const url = process.env.DATABASE_URL;

// Split on semicolons that are outside strings, $$ blocks and comments.
function split(sql) {
  const out = [];
  let cur = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') { cur += sql[i]; i += 1; }
      continue;
    }
    if (c === '/' && sql[i + 1] === '*') {
      while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) { cur += sql[i]; i += 1; }
      cur += '*/'; i += 2; continue;
    }
    if (c === "'") {
      cur += c; i += 1;
      while (i < sql.length) {
        cur += sql[i];
        if (sql[i] === "'" && sql[i + 1] === "'") { cur += sql[i + 1]; i += 2; continue; }
        if (sql[i] === "'") { i += 1; break; }
        i += 1;
      }
      continue;
    }
    if (c === '$') {
      const tag = sql.slice(i).match(/^\$[A-Za-z_]*\$/);
      if (tag) {
        const end = sql.indexOf(tag[0], i + tag[0].length);
        const stop = end === -1 ? sql.length : end + tag[0].length;
        cur += sql.slice(i, stop); i = stop; continue;
      }
    }
    if (c === ';') {
      if (cur.trim()) out.push(cur.trim());
      cur = ''; i += 1; continue;
    }
    cur += c; i += 1;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function makeClient() {
  const client = new Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
    keepAlive: true,
    connectionTimeoutMillis: 15000
  });
  // Without a listener, a dropped socket crashes Node instead of being retried.
  client.on('error', () => {});
  return client;
}

(async () => {
  if (!url) throw new Error('DATABASE_URL is not set in .env');
  if (!fs.existsSync(file)) throw new Error(file + ' not found');

  const statements = split(fs.readFileSync(file, 'utf8'));
  console.log(`\n=== ${path.basename(file)}: ${statements.length} statements ===\n`);

  let client = makeClient();
  await client.connect();

  for (let n = 0; n < statements.length; n += 1) {
    for (let attempt = 1; ; attempt += 1) {
      try {
        await client.query(statements[n]);
        console.log(`  [${n + 1}/${statements.length}] OK`);
        break;
      } catch (err) {
        const dropped = ['ECONNRESET', 'EPIPE', '08006', '08003', '57P01'].includes(err.code);
        if (dropped && attempt < 3) {
          console.log(`  [${n + 1}/${statements.length}] connection dropped, retrying...`);
          try { await client.end(); } catch (_) { /* already gone */ }
          client = makeClient();
          await client.connect();
          continue;
        }
        console.error(`\n  FAILED on statement ${n + 1}: ${err.message}`);
        console.error('  ' + statements[n].replace(/\s+/g, ' ').slice(0, 120) + '...\n');
        process.exit(1);
      }
    }
  }

  console.log('');
  for (const table of ['users', 'items', 'claims']) {
    const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM ${table}`);
    console.log(`  ${table.padEnd(7)} ${rows[0].n} rows`);
  }

  const { rows: users } = await client.query(
    'SELECT email, password_hash FROM users ORDER BY created_at ASC'
  );
  await client.end();

  const known = {
    'admin@saiuniversity.edu.in': 'Admin@123',
    'ujwalthoufidhsk@gmail.com': 'Student@123',
    'ananya.r-29@scds.saiuniversity.edu.in': 'Student@123'
  };

  console.log('');
  for (const user of users) {
    const pass = known[user.email];
    const flag = !pass ? '-' : (await bcrypt.compare(pass, user.password_hash)) ? 'login OK' : 'PASSWORD MISMATCH';
    console.log(`  ${user.email.padEnd(42)} ${flag}`);
  }

  console.log('\nDone. Start the app with:  npm start\n');
})().catch((err) => {
  console.error('\n  ERROR: ' + (err && err.message ? err.message : err) + '\n');
  process.exit(1);
});
