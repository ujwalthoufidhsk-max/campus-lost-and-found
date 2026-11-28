/**
 * Integration test for the Campus Lost and Found REST API.
 * Runs the real Express app against an in-memory Supabase stand-in,
 * so every route, guard and workflow is exercised without a live database.
 *
 * Usage:  npm test
 */

process.env.PORT = '3999';
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
process.env.JWT_SECRET = 'test-secret';

const path = require('path');
const fake = require('./fakeSupabase');

// Inject the fake client in place of server/config/supabase.js
const configPath = path.resolve(__dirname, '..', 'server', 'config', 'supabase.js');
require.cache[configPath] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: fake
};

const BASE = `http://127.0.0.1:${process.env.PORT}`;
let pass = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    pass += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(`${name}${detail ? ` -> ${detail}` : ''}`);
    console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function call(method, url, { body, token, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${url}`, { method, headers, body: payload });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, body: json };
}

async function main() {
  // Boot the real server (server.js calls app.listen on require)
  require('../server/server.js');
  await new Promise((r) => setTimeout(r, 400));

  // Seed an admin account directly in the fake store
  const bcrypt = require('bcryptjs');
  const adminHash = await bcrypt.hash('Admin@123', 4);
  fake._tables().users.push({
    id: '11111111-1111-1111-1111-111111111111',
    full_name: 'Campus Security & Admin',
    email: 'admin@saiuniversity.edu.in',
    password_hash: adminHash,
    student_id: 'ADMIN-001',
    phone: '+91-9840011001',
    role: 'admin',
    created_at: new Date().toISOString()
  });

  console.log('\n--- Health & static hosting ---');
  const health = await call('GET', '/api/health');
  check('GET /api/health returns 200', health.status === 200 && health.body.success === true);

  const home = await fetch(`${BASE}/index.html`);
  const homeHtml = await home.text();
  check('GET /index.html serves the home page', home.status === 200 && homeHtml.includes('Campus Lost'));

  const unknown = await call('GET', '/api/does-not-exist');
  check('Unknown API route returns 404 JSON', unknown.status === 404 && unknown.body.success === false);

  console.log('\n--- Authentication ---');
  const badEmail = await call('POST', '/api/auth/register', {
    body: { full_name: 'Test', email: 'not-an-email', password: 'secret123' }
  });
  check('Register with invalid email -> 400', badEmail.status === 400);

  const shortPass = await call('POST', '/api/auth/register', {
    body: { full_name: 'Test', email: 'short@test.edu', password: '123' }
  });
  check('Register with short password -> 400', shortPass.status === 400);

  const reg = await call('POST', '/api/auth/register', {
    body: {
      full_name: 'Ananya Ramanathan',
      email: 'ananya.r-29@scds.saiuniversity.edu.in',
      password: 'Student@123',
      student_id: 'SCDS2025014',
      phone: '+91-9840033003'
    }
  });
  check('Register new student -> 201 with token', reg.status === 201 && !!reg.body.token, JSON.stringify(reg.body).slice(0, 120));
  const ananyaToken = reg.body.token;
  const ananyaId = reg.body.user && reg.body.user.id;

  const dup = await call('POST', '/api/auth/register', {
    body: { full_name: 'Ananya', email: 'ANANYA.R-29@scds.saiuniversity.edu.in', password: 'Student@123' }
  });
  check('Duplicate email (different case) -> 409', dup.status === 409);

  const wrongPass = await call('POST', '/api/auth/login', {
    body: { email: 'ananya.r-29@scds.saiuniversity.edu.in', password: 'wrong-password' }
  });
  check('Login with wrong password -> 401', wrongPass.status === 401);

  const login = await call('POST', '/api/auth/login', {
    body: { email: 'ananya.r-29@scds.saiuniversity.edu.in', password: 'Student@123' }
  });
  check('Login with correct password -> 200', login.status === 200 && !!login.body.token);
  check('Login response never leaks password_hash', !JSON.stringify(login.body).includes('password_hash'));

  const adminLogin = await call('POST', '/api/auth/login', {
    body: { email: 'admin@saiuniversity.edu.in', password: 'Admin@123' }
  });
  check('Admin login -> 200', adminLogin.status === 200);
  const adminToken = adminLogin.body.token;

  const meNoToken = await call('GET', '/api/auth/me');
  check('GET /api/auth/me without token -> 401', meNoToken.status === 401);

  const meBad = await call('GET', '/api/auth/me', { token: 'garbage.token.value' });
  check('GET /api/auth/me with invalid token -> 401', meBad.status === 401);

  const me = await call('GET', '/api/auth/me', { token: ananyaToken });
  check('GET /api/auth/me with valid token -> 200', me.status === 200 && me.body.user.email === 'ananya.r-29@scds.saiuniversity.edu.in');

  console.log('\n--- Item reporting & retrieval ---');
  const noAuthItem = await call('POST', '/api/items', {
    body: { title: 'X', listing_type: 'lost', category: 'Electronics', description: 'd', location: 'l', item_date: '2026-11-01' }
  });
  check('POST /api/items without token -> 401', noAuthItem.status === 401);

  const badCat = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: 'Headphones', listing_type: 'lost', category: 'Spaceships', description: 'desc', location: 'Library', item_date: '2026-11-01' }
  });
  check('POST /api/items with invalid category -> 400', badCat.status === 400);

  const badType = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: 'Headphones', listing_type: 'stolen', category: 'Electronics', description: 'desc', location: 'Library', item_date: '2026-11-01' }
  });
  check('POST /api/items with invalid listing_type -> 400', badType.status === 400);

  const missing = await call('POST', '/api/items', { token: ananyaToken, body: { title: 'Only a title' } });
  check('POST /api/items with missing fields -> 400', missing.status === 400);

  const created = await call('POST', '/api/items', {
    token: ananyaToken,
    body: {
      title: 'Blue Casio Wristwatch',
      listing_type: 'lost',
      category: 'Accessories',
      description: 'Blue dial Casio watch with a scratched strap, lost near the library entrance.',
      location: 'Central Library',
      item_date: '2026-11-20'
    }
  });
  check('POST /api/items valid -> 201', created.status === 201 && !!created.body.item);
  const itemId = created.body.item && created.body.item.id;
  check('Created item defaults to status "open"', created.body.item && created.body.item.status === 'open');
  check('Created item is linked to the reporter', created.body.item && created.body.item.user_id === ananyaId);

  const list = await call('GET', '/api/items');
  check('GET /api/items -> 200 with array', list.status === 200 && Array.isArray(list.body.items));

  const search = await call('GET', '/api/items?search=casio');
  check('GET /api/items?search=casio finds the item', search.status === 200 && search.body.count >= 1);

  const filtered = await call('GET', '/api/items?type=lost&category=Accessories&sort=oldest');
  check('GET /api/items with type+category+sort filters -> 200', filtered.status === 200);

  const one = await call('GET', `/api/items/${itemId}`);
  check('GET /api/items/:id -> 200', one.status === 200 && one.body.item.title === 'Blue Casio Wristwatch');

  const none = await call('GET', '/api/items/99999999-9999-4999-8999-999999999999');
  check('GET /api/items/:id for unknown id -> 404', none.status === 404);

  const stats = await call('GET', '/api/items/stats');
  check('GET /api/items/stats -> 200 with totals', stats.status === 200 && typeof stats.body.stats.totalItems === 'number');

  const dupes = await call('GET', '/api/items/duplicates?category=Accessories&listing_type=lost&title=watch');
  check('GET /api/items/duplicates -> 200 with matches array', dupes.status === 200 && Array.isArray(dupes.body.matches));

  console.log('\n--- Ownership / authorisation ---');
  const editOther = await call('PUT', `/api/items/${itemId}`, {
    token: adminToken,
    body: { title: 'Renamed by admin' }
  });
  check('PUT item as admin (allowed) -> 200', editOther.status === 200);

  const reg2 = await call('POST', '/api/auth/register', {
    body: { full_name: 'Rahul Verma', email: 'rahul.v@scds.saiuniversity.edu.in', password: 'Student@123' }
  });
  const rahulToken = reg2.body.token;

  const editNotOwner = await call('PUT', `/api/items/${itemId}`, {
    token: rahulToken,
    body: { title: 'Hijacked title' }
  });
  check('PUT item as unrelated student -> 403', editNotOwner.status === 403);

  const deleteNotOwner = await call('DELETE', `/api/items/${itemId}`, { token: rahulToken });
  check('DELETE item as unrelated student -> 403', deleteNotOwner.status === 403);

  console.log('\n--- Claim workflow ---');
  const ownClaim = await call('POST', '/api/claims', {
    token: ananyaToken,
    body: { item_id: itemId, proof_details: 'I own this watch, it has my initials.', contact_info: '+91-9840033003' }
  });
  check('Claiming your own item -> 400', ownClaim.status === 400);

  const shortProof = await call('POST', '/api/claims', {
    token: rahulToken,
    body: { item_id: itemId, proof_details: 'mine', contact_info: '+91-9000000000' }
  });
  check('Claim with too-short proof -> 400', shortProof.status === 400);

  const claim = await call('POST', '/api/claims', {
    token: rahulToken,
    body: {
      item_id: itemId,
      proof_details: 'Blue dial, scratched strap on the left side, initials RV engraved on the back.',
      contact_info: '+91-9000000000'
    }
  });
  check('Valid claim submission -> 201', claim.status === 201 && !!claim.body.claim);
  const claimId = claim.body.claim && claim.body.claim.id;

  const afterClaim = await call('GET', `/api/items/${itemId}`);
  check('Item status moves to "claimed" after a claim', afterClaim.body.item.status === 'claimed');

  const claimAgain = await call('POST', '/api/claims', {
    token: rahulToken,
    body: { item_id: itemId, proof_details: 'Second attempt on the same item.', contact_info: '+91-9000000000' }
  });
  check('Duplicate claim on same item -> 409', claimAgain.status === 409);

  const myClaims = await call('GET', '/api/claims/my', { token: rahulToken });
  check('GET /api/claims/my -> 200 with submittedClaims', myClaims.status === 200 && Array.isArray(myClaims.body.submittedClaims));

  const ownerClaims = await call('GET', '/api/claims/my', { token: ananyaToken });
  check('Item owner sees received claims', ownerClaims.status === 200 && Array.isArray(ownerClaims.body.receivedClaims));

  const allClaimsStudent = await call('GET', '/api/claims', { token: rahulToken });
  check('GET /api/claims as student -> 403', allClaimsStudent.status === 403);

  const allClaimsAdmin = await call('GET', '/api/claims', { token: adminToken });
  check('GET /api/claims as admin -> 200', allClaimsAdmin.status === 200 && Array.isArray(allClaimsAdmin.body.claims));

  const badStatus = await call('PATCH', `/api/claims/${claimId}/status`, {
    token: ananyaToken,
    body: { status: 'maybe' }
  });
  check('PATCH claim with invalid status -> 400', badStatus.status === 400);

  const reviewByStranger = await call('PATCH', `/api/claims/${claimId}/status`, {
    token: rahulToken,
    body: { status: 'approved' }
  });
  check('Claimant cannot approve their own claim -> 403', reviewByStranger.status === 403);

  const approve = await call('PATCH', `/api/claims/${claimId}/status`, {
    token: ananyaToken,
    body: { status: 'approved', reviewer_note: 'Initials confirmed, handed over at the library desk.' }
  });
  check('Item owner approves claim -> 200', approve.status === 200 && approve.body.claim.status === 'approved');

  const afterApprove = await call('GET', `/api/items/${itemId}`);
  check('Approving a claim resolves the item', afterApprove.body.item.status === 'resolved');

  const claimOnResolved = await call('POST', '/api/claims', {
    token: adminToken,
    body: { item_id: itemId, proof_details: 'Trying to claim an already resolved item.', contact_info: '+91-9840011001' }
  });
  check('Claiming a resolved item -> 400', claimOnResolved.status === 400);

  console.log('\n--- Hardening / input validation ---');
  const badUuid = await call('GET', '/api/items/not-a-uuid');
  check('GET /api/items/:id with a non-UUID -> 400', badUuid.status === 400);

  const badUuidPut = await call('PUT', '/api/items/not-a-uuid', { token: adminToken, body: { title: 'x' } });
  check('PUT /api/items/:id with a non-UUID -> 400', badUuidPut.status === 400);

  const nullTitle = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: null, listing_type: 'lost', category: 'Other', description: 'd', location: 'Library', item_date: '2026-11-01' }
  });
  check('POST /api/items with a null title -> 400, not 500', nullTitle.status === 400);

  const badDate = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: 'Bad date item', listing_type: 'lost', category: 'Other', description: 'desc', location: 'Library', item_date: 'not-a-date' }
  });
  check('POST /api/items with an invalid date -> 400', badDate.status === 400);

  const futureDate = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: 'Future item', listing_type: 'lost', category: 'Other', description: 'desc', location: 'Library', item_date: '2099-01-01' }
  });
  check('POST /api/items with a future date -> 400', futureDate.status === 400);

  const longTitle = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: 'x'.repeat(200), listing_type: 'lost', category: 'Other', description: 'desc', location: 'Library', item_date: '2026-11-01' }
  });
  check('POST /api/items with a 200-character title -> 400', longTitle.status === 400);

  const badScheme = await call('POST', '/api/items', {
    token: ananyaToken,
    body: { title: 'Scripted image', listing_type: 'lost', category: 'Other', description: 'desc', location: 'Library', item_date: '2026-11-01', image_url: 'javascript:alert(1)' }
  });
  check('POST /api/items with a javascript: image_url -> 400', badScheme.status === 400);

  const publicItem = await call('GET', `/api/items/${itemId}`);
  const reporter = publicItem.body.item && publicItem.body.item.reporter;
  check('Public item view hides the reporter email', !reporter || reporter.email === undefined);
  check('Public item view hides the reporter student id', !reporter || reporter.student_id === undefined);
  check('Public item view still shows the reporter name', Boolean(reporter && reporter.full_name));

  const reviewAgain = await call('PATCH', `/api/claims/${claimId}/status`, {
    token: ananyaToken,
    body: { status: 'rejected' }
  });
  check('Reviewing an already-decided claim -> 409', reviewAgain.status === 409);

  console.log('\n--- Cleanup path ---');
  const del = await call('DELETE', `/api/items/${itemId}`, { token: ananyaToken });
  check('Owner can delete their own item -> 200', del.status === 200);

  console.log(`\n=========================================`);
  console.log(` RESULT: ${pass} passed, ${failures.length} failed`);
  if (failures.length) {
    console.log(' Failures:');
    failures.forEach((f) => console.log(`   - ${f}`));
  }
  console.log(`=========================================\n`);
  process.exit(failures.length ? 1 : 0);
}

main().catch((err) => {
  console.error('Test harness error:', err);
  process.exit(1);
});
