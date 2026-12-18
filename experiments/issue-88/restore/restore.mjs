import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHmac, randomBytes} from 'node:crypto';
import {readFileSync, readdirSync} from 'node:fs';
import {setTimeout as sleep} from 'node:timers/promises';

const postgresImage = 'postgres:17.12-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325';
const authImage = 'supabase/gotrue:v2.199.0@sha256:85c8323c05854ba911a8b2968c513e7e1b4cf7ebf75a30124ae923e7127cf01f';
const migrations = new URL('../../../supabase/migrations/', import.meta.url);
const tests = new URL('../../../supabase/tests/', import.meta.url);
const prefix = `wachochemer-88-restore-${randomBytes(5).toString('hex')}`;
const password = randomBytes(24).toString('hex');
const encryptionKey = randomBytes(16).toString('hex');
const userPassword = randomBytes(24).toString('hex');
const accountA = 'restore-a@example.test';
const accountB = 'restore-b@example.test';
const containers = [];

function docker(args, {input, encoding = 'utf8', quiet = false, label = args[0]} = {}) {
  const result = spawnSync('docker', args, {encoding, input, maxBuffer: 16 * 1024 * 1024});
  if (result.error || result.status !== 0) {
    const diagnostic = quiet ? '' : `: ${String(result.stderr).trim()}`;
    throw new Error(`${label} fehlgeschlagen (${result.error?.code ?? result.status})${diagnostic}`);
  }
  return result.stdout;
}

function launch(name, options, image, command = []) {
  docker(['run', '--rm', '-d', '--name', name, '--network', prefix, ...options, image, ...command], {label: name});
  containers.push(name);
}

async function waitFor(label, check) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      if (await check()) return;
    } catch {
      // The process is still starting.
    }
    await sleep(500);
  }
  throw new Error(`${label} nicht bereit`);
}

function sql(db, input, label = 'SQL-Prüfung') {
  return docker(['exec', '-i', db, 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=sqlstate', '-U', 'postgres', '-d', 'postgres'],
    {input, label}).trim();
}

async function stack(side) {
  const db = `${prefix}-${side}-db`;
  const auth = `${prefix}-${side}-auth`;
  launch(db, ['--env', `POSTGRES_PASSWORD=${password}`], postgresImage);
  await waitFor(`${side} PostgreSQL`, () => docker(['exec', db, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], {quiet: true}));
  sql(db, `
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create role supabase_auth_admin login noinherit createrole password '${password}';
    create schema auth authorization supabase_auth_admin;
    alter role supabase_auth_admin set search_path to auth;
    revoke create on schema public from public;
  `, `${side} Rollen und Standardrechte`);

  const settings = {
    API_EXTERNAL_URL: `http://${auth}:9999`,
    GOTRUE_API_HOST: '0.0.0.0',
    GOTRUE_API_PORT: '9999',
    GOTRUE_DB_DRIVER: 'postgres',
    GOTRUE_DB_DATABASE_URL: `postgres://supabase_auth_admin:${password}@${db}:5432/postgres`,
    GOTRUE_DB_ENCRYPTION_KEY: encryptionKey,
    GOTRUE_SITE_URL: 'http://localhost',
    GOTRUE_JWT_SECRET: randomBytes(32).toString('hex'),
    GOTRUE_JWT_AUD: 'authenticated',
    GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
    GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
    GOTRUE_MAILER_AUTOCONFIRM: 'true',
    GOTRUE_RATE_LIMIT_EMAIL_SENT: '20',
  };
  launch(auth, ['--publish', '127.0.0.1::9999', ...Object.entries(settings).flatMap(([key, value]) => ['--env', `${key}=${value}`])], authImage);
  const address = docker(['port', auth, '9999/tcp']).trim();
  assert.match(address, /^127\.0\.0\.1:[0-9]+$/);
  const url = `http://${address}`;
  await waitFor(`${side} Auth`, async () => (await fetch(`${url}/health`, {signal: AbortSignal.timeout(1000)})).ok);
  sql(db, `
    create or replace function auth.jwt() returns jsonb language sql stable as $$
      select nullif(current_setting('request.jwt.claims', true), '')::jsonb;
    $$;
    create or replace function auth.uid() returns uuid language sql stable as $$
      select (auth.jwt()->>'sub')::uuid;
    $$;
  `, `${side} SQL-Claim-Helfer`);
  return {db, url};
}

async function authRequest(stack, path, {body, accessToken, expected = 200} = {}) {
  const headers = {'content-type': 'application/json'};
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  const response = await fetch(`${stack.url}${path}`, {
    method: body === undefined ? 'GET' : 'POST', headers, body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, expected, `${path} Status`);
  return response.json();
}

function claims(jwt) {
  return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'));
}

// Generate a standard TOTP response for the synthetic enrolment in this test.
function totp(secret) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bits = [...secret.replace(/=+$/, '')].map(char => alphabet.indexOf(char).toString(2).padStart(5, '0')).join('');
  const bytes = Buffer.from((bits.match(/.{8}/g) ?? []).map(byte => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac('sha1', bytes).update(counter).digest();
  return String((mac.readUInt32BE(mac.at(-1) & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

async function completeMfa(stack, session, enrolment) {
  const path = `/factors/${enrolment.id}`;
  const accessToken = session.access_token;
  const challenge = await authRequest(stack, `${path}/challenge`, {body: {}, accessToken});
  return authRequest(stack, `${path}/verify`, {
    body: {challenge_id: challenge.id, code: totp(enrolment.totp.secret)}, accessToken,
  });
}

function appSql(stack, session, statement) {
  const {sub, aal} = claims(session.access_token);
  assert.match(sub, /^[0-9a-f-]{36}$/);
  assert.match(aal, /^aal[12]$/);
  return sql(stack.db, `set role authenticated; set request.jwt.claims = '${JSON.stringify({sub, aal})}';\n${statement}`);
}

function dump(db, args) {
  return docker(['exec', db, 'pg_dump', '-Fc', '-U', 'postgres', '-d', 'postgres', ...args], {encoding: 'buffer', quiet: true, label: 'pg_dump'});
}

function restore(db, archive, args = []) {
  docker(['exec', '-i', db, 'pg_restore', '-U', 'postgres', '-d', 'postgres', '--exit-on-error', '--single-transaction', ...args],
    {input: archive, quiet: args.length > 0, label: 'pg_restore'});
}

async function run() {
  docker(['network', 'create', prefix]);
  try {
    const source = await stack('quelle');
    const target = await stack('ziel');
    console.log(`PostgreSQL ${sql(source.db, 'show server_version;')}, GoTrue v2.199.0`);

    for (const file of readdirSync(migrations).sort()) {
      sql(source.db, readFileSync(new URL(file, migrations)), file);
    }
    const sourceA = await authRequest(source, '/signup', {body: {email: accountA, password: userPassword}});
    const sourceB = await authRequest(source, '/signup', {body: {email: accountB, password: userPassword}});
    const enrolment = await authRequest(source, '/factors', {body: {factor_type: 'totp', friendly_name: 'Restore'}, accessToken: sourceA.access_token});
    const sourceMfa = await completeMfa(source, sourceA, enrolment);
    assert.equal(claims(sourceMfa.access_token).aal, 'aal2');
    const homeA = appSql(source, sourceMfa, "select public.create_household('Synthetisch A');");
    const homeB = appSql(source, sourceB, "select public.create_household('Synthetisch B');");
    const draft = {
      activeMinutes: 20, title: 'Restore', description: '', source: '', baseServings: 2, prepMinutes: 3, cookMinutes: 5,
      ingredients: [{name: 'Mehl', quantity: 100, unit: 'g', optional: false}], steps: ['Mischen.'],
    };
    const recipeId = '60000000-0000-4000-8000-000000000001';
    const recipeRevision = appSql(source, sourceMfa, `select public.save_household_recipe('${homeA}', '${recipeId}', 0, '${JSON.stringify(draft)}');`);
    const invitation = appSql(source, sourceMfa, `select public.invite_household_member('${homeA}', 'restore-invite@example.test');`);
    const plan = appSql(source, sourceMfa, `select public.save_household_meal('${homeA}', '2026-12-18', 'lunch', 0, '{"type":"recipe","recipeId":"${recipeId}","cookedServings":2,"consumedServings":2}');`);
    const sourceSnapshot = appSql(source, sourceMfa, `select public.household_snapshot('${homeA}');`);

    const schemas = ['-n', 'public', '-n', 'wachochemer_private'];
    const backupStart = performance.now();
    const schema = dump(source.db, ['--schema-only', ...schemas]);
    const data = dump(source.db, ['--data-only', ...schemas, '-n', 'auth', '-T', 'auth.schema_migrations']);
    const backupMs = Math.round(performance.now() - backupStart);
    sql(target.db, 'drop schema public;', 'Leeres Schema im neu erzeugten Ziel');
    const restoreStart = performance.now();
    restore(target.db, schema);
    sql(target.db, 'grant usage on schema public to public;', 'Standardrecht für Schema public');
    restore(target.db, data, ['--disable-triggers']);
    console.log(`Synthetischer Dump ${schema.length + data.length} B in ${backupMs} ms, SQL-Restore in ${Math.round(performance.now() - restoreStart)} ms`);

    await authRequest(target, '/user', {accessToken: sourceMfa.access_token, expected: 403});
    const refreshed = await authRequest(target, '/token?grant_type=refresh_token', {body: {refresh_token: sourceMfa.refresh_token}});
    assert.equal(claims(refreshed.access_token).sub, sourceA.user.id);
    assert.equal(claims(refreshed.access_token).aal, 'aal2');
    const login = await authRequest(target, '/token?grant_type=password', {body: {email: accountA, password: userPassword}});
    assert.equal(login.user.id, sourceA.user.id);
    assert.ok(login.user.email_confirmed_at);
    assert.equal(claims(login.access_token).aal, 'aal1');
    assert.equal(appSql(target, login, 'select count(*) from public.households;'), '0');
    const verified = await completeMfa(target, login, enrolment);
    assert.equal(claims(verified.access_token).aal, 'aal2');
    assert.equal(appSql(target, verified, 'select id from public.households;'), homeA);
    assert.equal(appSql(target, verified, `select public.household_snapshot('${homeA}');`), sourceSnapshot);
    assert.equal(appSql(target, verified, `select count(*) from public.households where id = '${homeB}';`), '0');
    assert.equal(appSql(target, verified, 'select revision from public.household_meals;'), plan);
    assert.equal(appSql(target, verified, `select revision from public.household_recipes where id = '${recipeId}';`), recipeRevision);
    const preview = sql(target.db, `set role anon; select public.household_invitation_preview('${invitation}');`);
    assert.deepEqual(JSON.parse(preview), {email: 'restore-invite@example.test', household_name: 'Synthetisch A'});
    console.log('PASS altes Access-JWT, Refresh, Konten-ID, Passwort-Login, bestätigte E-Mail, MFA/AAL2, Isolation, Snapshot/Revision und Einladung');

    const nextRevision = appSql(target, verified, `select public.save_household_meal('${homeA}', '2026-12-18', 'lunch', ${plan}, '{"type":"manual","title":"Nur im Ziel"}');`);
    assert.ok(Number(nextRevision) > Number(plan));
    assert.equal(appSql(source, sourceMfa, `select public.household_snapshot('${homeA}');`), sourceSnapshot);
    console.log('PASS Revisionsfolge und getrennte Quelle nach Zielschreibzugriff');

    for (const file of readdirSync(tests).filter(file => file.endsWith('.sql')).sort()) {
      // The PGlite table is a projection of GoTrue's factor table.
      const fixture = readFileSync(new URL(file, tests), 'utf8').replace(
        'insert into auth.mfa_factors values',
        'insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values',
      );
      sql(target.db, fixture, file);
      console.log(`PASS Restore: ${file}`);
    }
  } finally {
    for (const name of containers.reverse()) docker(['rm', '-f', '-v', name]);
    docker(['network', 'rm', prefix]);
  }
}

await run();
