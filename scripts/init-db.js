#!/usr/bin/env node
/**
 * Creates the Campus Lost and Found tables in Supabase and loads the sample
 * data - without opening the Supabase SQL editor.
 *
 *   node scripts/init-db.js          # asks for confirmation, then runs
 *   node scripts/init-db.js --yes    # no prompt
 *   node scripts/init-db.js --dry-run
 *
 * Requires DATABASE_URL in .env (the "Session pooler" or "Direct" connection
 * string from Supabase -> Connect).
 */

require('dotenv').config();

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = path.join(__dirname, '..');
const SCHEMA_FILE = path.join(ROOT, 'database', 'schema.sql');
const SEED_FILE = path.join(ROOT, 'database', 'seed.sql');

const args = process.argv.slice(2);
const skipPrompt = args.includes('--yes') || args.includes('-y');
const dryRun = args.includes('--dry-run');

const url = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;

function fail(message, hint) {
  console.error('\n  ERROR: ' + message);
  if (hint) console.error('  ' + hint.split('\n').join('\n  '));
  console.error('');
  process.exit(1);
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close();
    resolve(answer.trim().toLowerCase());
  }));
}

async function main() {
  console.log('\n=== Campus Lost and Found - database setup ===\n');

  if (!fs.existsSync(SCHEMA_FILE)) fail('database/schema.sql is missing.', 'Run this command from the project folder.');
  if (!fs.existsSync(SEED_FILE)) fail('database/seed.sql is missing.');

  const schemaSql = fs.readFileSync(SCHEMA_FILE, 'utf8');
  const seedSql = fs.readFileSync(SEED_FILE, 'utf8');

  if (dryRun) {
    console.log('DRY RUN - nothing will be sent to the database.\n');
    console.log(`schema.sql : ${schemaSql.length} characters, ${schemaSql.split(';').length - 1} statements`);
    console.log(`seed.sql   : ${seedSql.length} characters`);
    console.log(`DATABASE_URL is ${url ? 'set' : 'NOT set'}`);
    return;
  }

  if (!url) {
    fail(
      'DATABASE_URL is not set in your .env file.',
      'Open Supabase -> your project -> Connect (top of the page) -> "Session pooler" -> copy the string.\n' +
      'It looks like: postgresql://postgres.abcdefgh:YOUR-PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres\n' +
      'Paste it into .env as DATABASE_URL=... and replace YOUR-PASSWORD with your database password.'
    );
  }

  if (!/^postgres(ql)?:\/\//.test(url)) {
    fail('DATABASE_URL does not look like a Postgres connection string.', 'It must start with postgresql://');
  }

  const masked = url.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:****@');
  console.log('Target: ' + masked + '\n');

  if (!skipPrompt) {
    console.log('This will DROP the existing users / items / claims tables and recreate them.');
    console.log('Any data already in this Supabase project will be lost.\n');
    const answer = await ask('Type "yes" to continue: ');
    if (answer !== 'yes' && answer !== 'y') {
      console.log('\nCancelled. Nothing was changed.\n');
      return;
    }
    console.log('');
  }

  const { Client } = require('pg');
  const client = new Client({
    connectionString: url,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000
  });
  client.on('error', () => {});

  try {
    await client.connect();
  } catch (err) {
    const message = String(err.message || err);
    let hint = '';
    if (/password authentication failed/i.test(message)) {
      hint = 'The password in DATABASE_URL is wrong. Reset it in Supabase -> Settings -> Database -> Reset database password, then paste the new string.';
    } else if (/ENOTFOUND|getaddrinfo/i.test(message)) {
      hint = 'The host name is wrong or unreachable. Re-copy the connection string from Supabase -> Connect.';
    } else if (/ETIMEDOUT|timeout/i.test(message)) {
      hint = 'The connection timed out. Use the "Session pooler" string instead of "Direct connection" - it works on more networks.';
    } else if (/self.signed|certificate/i.test(message)) {
      hint = 'TLS problem with the connection. Make sure the string starts with postgresql:// and keep ?sslmode=require at the end.';
    }
    fail('Could not connect to the database.\n  ' + message, hint);
  }

  console.log('[1/3] Creating tables from database/schema.sql ...');
  try {
    await client.query(schemaSql);
    console.log('      Tables created: users, items, claims (plus indexes and triggers).');
  } catch (err) {
    await client.end().catch(() => {});
    fail('schema.sql failed: ' + err.message, 'Fix the reported line in database/schema.sql and run again.');
  }

  console.log('[2/3] Loading sample data from database/seed.sql ...');
  try {
    await client.query(seedSql);
    console.log('      Sample data loaded.');
  } catch (err) {
    await client.end().catch(() => {});
    const dropped = ['ECONNRESET', 'EPIPE', '08006', '08003', '57P01'].includes(err.code);
    fail(
      'seed.sql failed: ' + err.message,
      dropped
        ? 'The Supabase pooler closed the connection during the batch.\n' +
          'The tables were created successfully; load the sample data with:\n' +
          '    node scripts/seed-db.js\n' +
          'That sends one statement at a time and retries dropped connections.'
        : 'The tables were created; only the sample data is missing. Fix seed.sql and run again.'
    );
  }

  console.log('[3/3] Checking the result ...\n');

  const counts = {};
  for (const table of ['users', 'items', 'claims']) {
    const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM ${table}`);
    counts[table] = rows[0].n;
  }

  const { rows: accounts } = await client.query(
    "SELECT full_name, email, role, password_hash FROM users ORDER BY role DESC, created_at ASC"
  );

  const bcrypt = require('bcryptjs');
  const expected = {
    'admin@saiuniversity.edu.in': 'Admin@123',
    'ujwalthoufidhsk@gmail.com': 'Student@123',
    'ananya.r-29@scds.saiuniversity.edu.in': 'Student@123'
  };

  let allGood = counts.users === 3 && counts.items >= 10 && counts.claims >= 1;

  console.log('  Rows: users=' + counts.users + '  items=' + counts.items + '  claims=' + counts.claims);
  if (counts.items < 10) {
    allGood = false;
    console.log('  WARNING: the brief requires at least 10 sample item records.');
  }
  console.log('');

  for (const account of accounts) {
    const pass = expected[account.email];
    const ok = pass ? await bcrypt.compare(pass, account.password_hash) : null;
    const flag = ok === true ? 'login OK' : ok === false ? 'PASSWORD MISMATCH' : 'no known password';
    if (ok === false) allGood = false;
    console.log(`  ${account.role.padEnd(8)} ${account.email.padEnd(42)} ${flag}`);
  }

  await client.end();

  console.log('');
  if (allGood) {
    console.log('  Database ready. Start the app with:  npm start');
    console.log('  Then open http://localhost:3000 and log in with admin@saiuniversity.edu.in / Admin@123');
  } else {
    console.log('  Database created, but the checks above did not all pass.');
    console.log('  Re-read the warnings before continuing.');
    process.exitCode = 1;
  }
  console.log('');
}

main().catch((err) => {
  console.error('\n  Unexpected error: ' + (err && err.message ? err.message : err) + '\n');
  process.exit(1);
});
