/**
 * Runs the Postman collection against the real Express app using the
 * in-memory database stand-in, and prints a summary.
 *
 *   node tests/runPostman.js
 */
process.env.PORT = '3998';
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret';

const path = require('path');
const newman = require('newman');
const fake = require('./fakeSupabase');

const configPath = path.resolve(__dirname, '..', 'server', 'config', 'supabase.js');
require.cache[configPath] = { id: configPath, filename: configPath, loaded: true, exports: fake };

const bcrypt = require('bcryptjs');

async function main() {
  require('../server/server.js');
  await new Promise((r) => setTimeout(r, 500));

  fake._tables().users.push({
    id: '11111111-1111-1111-1111-111111111111',
    full_name: 'Campus Security & Admin',
    email: 'admin@saiuniversity.edu.in',
    password_hash: await bcrypt.hash('Admin@123', 4),
    student_id: 'ADMIN-001',
    phone: '+91-9840011001',
    role: 'admin',
    created_at: new Date().toISOString()
  });

  newman.run(
    {
      collection: require('../docs/postman_collection.json'),
      environment: {
        values: [{ key: 'baseUrl', value: `http://127.0.0.1:${process.env.PORT}`, enabled: true }]
      },
      reporters: [],
      timeoutRequest: 10000
    },
    (err, summary) => {
      if (err) {
        console.error('newman error:', err);
        process.exit(1);
      }
      const s = summary.run.stats;
      const fails = [];
      summary.run.executions.forEach((ex) => {
        const name = ex.item.name;
        (ex.assertions || []).forEach((a) => {
          if (a.error) fails.push(`${name} :: ${a.assertion}`);
        });
        if (ex.requestError) fails.push(`${name} :: ${ex.requestError.message}`);
      });
      console.log(`\nRequests: ${s.requests.total}  Assertions: ${s.assertions.total}`);
      console.log(`Failed assertions: ${fails.length}`);
      fails.forEach((f) => console.log('  - ' + f));
      if (process.env.DEBUG_BODIES) {
        summary.run.executions.forEach((ex) => {
          const bad = (ex.assertions || []).some((a) => a.error);
          if (bad) console.log('\n[' + ex.item.name + '] status ' + ex.response.code + ' body: ' + (ex.response.stream ? Buffer.from(ex.response.stream).toString().slice(0, 400) : 'n/a'));
        });
      }
      process.exit(fails.length ? 1 : 0);
    }
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
