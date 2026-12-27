import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import test from 'node:test';
import { base32 } from '@better-auth/utils/base32';
import { createOTP } from '@better-auth/utils/otp';
import { getMigrations } from 'better-auth/db/migration';
import { toNodeHandler } from 'better-auth/node';
import pg from 'pg';
import { makeApp, makeAuth } from './app.mjs';

const { Pool } = pg;
const syntheticPassword = 'Issue-88-Synthetic-Test!';
const monday = '2026-12-21';
const weekStart = '2026-12-24';

function client(baseURL) {
  const cookies = new Map();
  return async (path, { method = 'GET', body, status = 200, origin = baseURL } = {}) => {
    const response = await fetch(new URL(path, baseURL), {
      method,
      redirect: 'manual',
      headers: {
        cookie: [...cookies.values()].join('; '),
        origin,
        ...(body === undefined ? {} : { 'content-type': 'application/json' })
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0];
      const name = pair.split('=')[0];
      if (pair === `${name}=`) cookies.delete(name);
      else cookies.set(name, pair);
    }
    const content = await response.text();
    const result = content ? JSON.parse(content) : null;
    if (status !== null) assert.equal(response.status, status, `${method} ${new URL(path, baseURL).pathname}: ${result?.error ?? result?.code ?? ''}`);
    return { status: response.status, result };
  };
}

function recipe(title) {
  return {
    schemaVersion: 1,
    id: 'hausrezept',
    slug: 'hausrezept',
    householdRecipe: true,
    locale: 'de-CH',
    title,
    baseServings: 2,
    prepMinutes: null,
    cookMinutes: 12,
    ingredients: [{ingredientId: 'onion', quantity: 1.5, unit: 'piece'}],
    instructions: { 'de-CH': ['Zwiebeln schneiden.'] }
  };
}

test('synthetische Konten und zwei getrennte Haushalte auf PostgreSQL', async (t) => {
  assert.ok(process.env.ISSUE88_DATABASE_URL, 'Über npm test mit einer frischen Docker-Datenbank ausführen.');
  const admin = new Pool({ connectionString: process.env.ISSUE88_DATABASE_URL });
  t.after(() => admin.end());
  const { rows: [db] } = await admin.query("SELECT current_setting('server_version') AS version");
  t.diagnostic(`PostgreSQL ${db.version}`);

  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const mail = new Map();
  const sendVerificationEmail = async ({ user, url }) => mail.set(user.email, url);
  const secret = randomBytes(48).toString('hex');
  const options = { baseURL, secret, sendVerificationEmail };
  const migrator = makeAuth({ ...options, pool: admin });
  const migrations = await getMigrations(migrator.options);
  await migrations.runMigrations();

  const rolePool = async (role) => {
    const password = randomBytes(24).toString('hex');
    await admin.query(`CREATE ROLE ${role} LOGIN PASSWORD '${password}'`);
    const url = new URL(process.env.ISSUE88_DATABASE_URL);
    url.username = role;
    url.password = password;
    const pool = new Pool({ connectionString: url.href });
    t.after(() => pool.end());
    return pool;
  };
  const appPool = await rolePool('issue88_api');
  const authPool = await rolePool('issue88_auth');

  await admin.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO issue88_auth`);
  await admin.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  const auth = makeAuth({ ...options, pool: authPool });
  server.on('request', toNodeHandler(makeApp({ auth, pool: appPool, baseURL })));

  const a = client(baseURL);
  const aold = client(baseURL);
  const b = client(baseURL);
  const coMember = client(baseURL);
  const anonymous = client(baseURL);
  const recipesA = '/api/households/alpha/recipes';
  const recipesB = '/api/households/beta/recipes';
  const recipeA = recipesA + '/hausrezept';
  const recipeB = recipesB + '/hausrezept';
  const weekA = '/api/households/alpha/weeks/' + weekStart;
  const weekB = '/api/households/beta/weeks/' + weekStart;
  const identities = {
    a: { name: 'Ada', email: 'ada@example.test', password: syntheticPassword },
    b: { name: 'Berta', email: 'berta@example.test', password: syntheticPassword },
    coMember: { name: 'Clara', email: 'clara@example.test', password: syntheticPassword }
  };
  const signIn = (request, account, status = 200) => request('/api/auth/sign-in/email', {
    method: 'POST', body: { email: account.email, password: account.password }, status
  });
  const put = (request, path, revision, document, status) =>
    request(path, { method: 'PUT', body: { revision, document }, status });
  const authPost = (request, path, body, status = 200) =>
    request('/api/auth/' + path, { method: 'POST', body, status });

  await t.test('E-Mail-Verifikation, Sitzung und Zugehörigkeit', async () => {
    await anonymous(recipeA, { status: 401 });
    for (const [request, identity] of [[a, identities.a], [b, identities.b], [coMember, identities.coMember]]) {
      await authPost(request, 'sign-up/email', identity);
      await signIn(request, identity, 403);
      const verification = mail.get(identity.email);
      assert.equal(new URL(verification).origin, baseURL);
      await request(verification, { status: 302 });
      await signIn(request, identity);
    }
    await a(recipesA, { status: 403 });
    await admin.query("INSERT INTO household.households VALUES ('alpha', 'Haushalt Alpha'), ('beta', 'Haushalt Beta')");
    await admin.query(`INSERT INTO household.members (household_id, user_id)
      SELECT mapped.household_id, u.id
      FROM (VALUES ('alpha', $1::text), ('beta', $2::text), ('alpha', $3::text)) AS mapped(household_id, email)
      JOIN public."user" AS u ON u.email = mapped.email`,
    [identities.a.email, identities.b.email, identities.coMember.email]);
    assert.deepEqual((await a(recipesA)).result, []);
    await a(recipesB, { status: 403 });
    await b(recipesA, { status: 403 });
  });

  await t.test('Rezept-/Wochenexport und gleichberechtigte Mitglieder; fremde Daten bleiben getrennt', async () => {
    const alpha = recipe('Zwiebeln Alpha');
    const beta = recipe('Zwiebeln Beta');
    assert.deepEqual((await put(a, recipeA, 0, alpha, 201)).result, { id: alpha.id, revision: 1, document: alpha });
    await put(b, recipeB, 0, beta, 201);
    assert.deepEqual((await coMember(recipeA)).result.document, alpha);
    assert.deepEqual((await b(recipeB)).result.document, beta);
    assert.deepEqual((await a(recipesA)).result.map((entry) => entry.document), [alpha]);
    await put(b, recipeA, 1, beta, 403);
    await a(recipeB, { status: 403 });
    await a('/api/households/alpha/weeks/' + monday, { status: 400 });

    const plan = { version: 2, entries: {
      [`${weekStart}|lunch`]: { type: 'recipe', recipeId: alpha.id, cookedServings: 3.5, consumedServings: 2 },
      [`${weekStart}|dinner`]: { type: 'manual', title: 'Suppe & Brot' }
    } };
    assert.deepEqual((await put(coMember, weekA, 0, plan, 201)).result.document, plan);
    assert.deepEqual((await a(weekA)).result.document, plan);
    await b(weekA, { status: 403 });
    await a(weekB, { status: 403 });
    await put(b, weekA, 1, plan, 403);
    await b(weekB, { status: 404 });
    // A valid recipe ID from another household must remain unresolved.
    await put(a, recipesA + '/nur-alpha', 0, { ...alpha, id: 'nur-alpha', slug: 'nur-alpha' }, 201);
    const crossHouseholdPlan = structuredClone(plan);
    crossHouseholdPlan.entries[`${weekStart}|lunch`].recipeId = 'nur-alpha';
    await put(b, weekB, 0, crossHouseholdPlan, 422);
    await put(b, weekB, 0, plan, 201);
  });

  await t.test('Revisionen: genau ein konkurrierendes Update und kein Überschreiben bei Konflikten', async () => {
    const attempts = await Promise.all([
      put(a, recipeA, 1, recipe('Entwurf Ada'), null),
      put(coMember, recipeA, 1, recipe('Entwurf Clara'), null)
    ]);
    assert.deepEqual(attempts.map(({status}) => status).sort(), [200, 409]);
    const winner = attempts.find(({ status }) => status === 200);
    assert.deepEqual((await a(recipeA)).result, winner.result);
    await put(a, recipeA, 0, recipe('Doppelte Anlage'), 409);
    const old = (await a(weekA)).result;
    const next = { version: 2, entries: {} };
    await put(coMember, weekA, old.revision, next, 200);
    await put(a, weekA, old.revision, old.document, 409);
    assert.deepEqual((await a(weekA)).result, { ...old, revision: 2, document: next });
  });

  await t.test('TOTP-Enrolment, Alt-Sitzung, neuer Login und Live-Entzug', async () => {
    await signIn(aold, identities.a);
    await aold(recipeA);
    const activation = await authPost(a, 'two-factor/enable', { password: syntheticPassword });
    await aold(recipeA); // pending enrollment does not require a factor until verified
    const rawSecret = base32.decode(new URL(activation.result.totpURI).searchParams.get('secret'));
    await authPost(a, 'two-factor/verify-totp', { code: 'invalid' }, 401);
    await authPost(a, 'two-factor/verify-totp', { code: await createOTP(rawSecret).totp() });
    await a(recipeA);
    await aold(recipeA, { status: 403 });
    await put(aold, recipeA, 2, recipe('Ohne TOTP'), 403);
    await authPost(a, 'sign-out', {});
    await a(recipeA, { status: 401 });
    const challenge = await signIn(a, identities.a);
    assert.equal(challenge.result.twoFactorRedirect, true);
    await a(recipeA, { status: 401 });
    await authPost(a, 'two-factor/verify-totp', { code: await createOTP(rawSecret).totp(), trustDevice: true });
    await a(recipeA);
    await a(recipesB, { status: 403 });
    await authPost(a, 'sign-out', {});
    assert.equal((await signIn(a, identities.a)).result.twoFactorRedirect, true);
    await authPost(a, 'two-factor/verify-totp', { code: await createOTP(rawSecret).totp() });
    const proof = await admin.query(`DELETE FROM household.totp_sessions AS t
      USING public.session AS s, public."user" AS u
      WHERE t.session_id = s.id AND s."userId" = u.id AND u.email = $1
      RETURNING t.session_id`, [identities.a.email]);
    assert.equal(proof.rowCount, 1);
    await a(recipeA, { status: 403 });
    await admin.query('INSERT INTO household.totp_sessions VALUES ($1)', [proof.rows[0].session_id]);
    await a(recipeA);
    await a('/api/auth/two-factor/disable', { method: 'POST', body: { password: syntheticPassword }, status: 404 });
    await admin.query("DELETE FROM household.members WHERE household_id = 'alpha' AND user_id = (SELECT id FROM public.\"user\" WHERE email = $1)", [identities.a.email]);
    await a(recipeA, { status: 403 });
    await coMember(recipeA);
  });

  await t.test('Datenbank verweigert Zugriff ausserhalb eines autorisierten Transaktionskontexts', async () => {
    for (const table of ['recipes', 'weeks']) {
      const { rows } = await appPool.query(`SELECT id FROM household.${table}`);
      assert.deepEqual(rows, []);
    }
    const { rows: [session] } = await admin.query(`SELECT s.token FROM public.session AS s
      JOIN public."user" AS u ON u.id = s."userId" WHERE u.email = $1`, [identities.coMember.email]);
    const db = await appPool.connect();
    try {
      await db.query('BEGIN');
      await db.query("SELECT set_config('issue88.session_token', $1, true)", [session.token]);
      const { rows } = await db.query('SELECT DISTINCT household_id FROM household.recipes');
      assert.deepEqual(rows, [{ household_id: 'alpha' }]);
      const changed = await db.query("UPDATE household.weeks SET revision = revision + 1 WHERE household_id = 'beta'");
      assert.equal(changed.rowCount, 0);
      await assert.rejects(db.query("INSERT INTO household.recipes VALUES ('beta', 'hausrezept', 1, '{}')"), { code: '42501' });
    } finally {
      await db.query('ROLLBACK');
      db.release();
    }
    await assert.rejects(appPool.query('SELECT * FROM public.session'), { code: '42501' });
    await assert.rejects(appPool.query('SELECT * FROM household.totp_sessions'), { code: '42501' });
    await assert.rejects(authPool.query('SELECT * FROM household.recipes'), { code: '42501' });
    await a(recipeA, { method: 'PUT', body: { revision: 2, document: recipe('Fremder Ursprung') },
      status: 403, origin: 'https://example.test' });
  });
});
