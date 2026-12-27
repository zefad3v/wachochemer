import { readFileSync } from 'node:fs';
import { betterAuth } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';
import { twoFactor } from 'better-auth/plugins';
import { validateIngredientCatalog, validateRecipe, weekDates } from '../../../src/domain/model.mjs';
import { assessPlan } from '../../../src/domain/planning.mjs';

const catalog = JSON.parse(readFileSync(new URL('../../../data/ingredients.json', import.meta.url)));
const ingredientIds = validateIngredientCatalog(catalog);
const idPattern = '[a-z0-9]+(?:-[a-z0-9]+)*';
const endpoint = new RegExp(`^/api/households/(${idPattern})/(recipes|weeks)(?:/(${idPattern}))?$`);
const authRoutes = new Map([
  ['/api/auth/sign-up/email', 'POST'],
  ['/api/auth/verify-email', 'GET'],
  ['/api/auth/sign-in/email', 'POST'],
  ['/api/auth/sign-out', 'POST'],
  ['/api/auth/two-factor/enable', 'POST'],
  ['/api/auth/two-factor/verify-totp', 'POST']
]);

export function makeAuth({ pool, baseURL, secret, sendVerificationEmail }) {
  return betterAuth({
    appName: 'Wa chochemer PoC',
    baseURL,
    secret,
    database: pool,
    telemetry: { enabled: false },
    emailAndPassword: { enabled: true, requireEmailVerification: true },
    emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: false, sendVerificationEmail },
    session: { cookieCache: { enabled: false }, disableSessionRefresh: true },
    plugins: [twoFactor({ trustDeviceMaxAge: 0 })],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/two-factor/verify-totp') {
          return { context: { body: { ...ctx.body, trustDevice: false } } };
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        // Better Auth creates a fresh session upon successful enrollment or TOTP sign-in.
        // Only this exact endpoint can convey that server-side proof to PostgreSQL.
        const verified = ctx.context.newSession;
        if (ctx.path === '/two-factor/verify-totp' && verified?.user.twoFactorEnabled &&
          ctx.context.returned?.user?.id === verified.user.id) {
          await pool.query('INSERT INTO household.totp_sessions (session_id) VALUES ($1) ON CONFLICT DO NOTHING',
            [verified.session.id]);
        }
      })
    }
  });
}

const json = (value, status = 200) =>
  Response.json(value, { status, headers: { 'cache-control': 'no-store' } });
const fail = (status, error) => json({ error }, status);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function makeApp({ auth, pool, baseURL }) {
  return async function handle(request) {
    try {
      const { pathname } = new URL(request.url);
      // The synthetic verification links are the only state-changing GET route.
      if (request.method === 'POST' || request.method === 'PUT') {
        if (request.headers.get('origin') !== new URL(baseURL).origin) return fail(403, 'origin');
        if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
          return fail(415, 'media-type');
        }
      }
      if (authRoutes.get(pathname) === request.method) return await auth.handler(request);

      const route = endpoint.exec(pathname);
      if (!route) return fail(404, 'route');
      const [, household, table, id] = route;
      const method = request.method;
      if (!['GET', 'PUT'].includes(method) || (!id && (method === 'PUT' || table === 'weeks'))) {
        return fail(405, 'method');
      }
      if (id && table === 'weeks') {
        try {
          if (weekDates(id)[0] !== id) return fail(400, 'week-start');
        } catch {
          return fail(400, 'week-start');
        }
      }

      const session = await auth.api.getSession({ headers: request.headers });
      if (!session) return fail(401, 'session');

      let body;
      if (method === 'PUT') {
        try {
          body = await request.json();
        } catch {
          return fail(400, 'json');
        }
      }

      const db = await pool.connect();
      try {
        await db.query('BEGIN');
        await db.query("SELECT set_config('issue88.session_token', $1, true)", [session.session.token]);
        const access = await db.query('SELECT household.can_access($1) AS allowed', [household]);
        const response = access.rows[0].allowed
          ? await (method === 'GET' ? readDocument(db, table, household, id) :
            writeDocument(db, table, household, id, body))
          : fail(403, 'household');
        await db.query('COMMIT');
        return response;
      } catch (error) {
        await db.query('ROLLBACK');
        if (error.code === '42501') return fail(403, 'household');
        throw error;
      } finally {
        db.release();
      }
    } catch {
      return fail(500, 'internal');
    }
  };
}

async function readDocument(db, table, household, id) {
  // table is selected exclusively by the route's recipes|weeks alternation.
  const result = id
    ? await db.query(`SELECT id, revision, document FROM household.${table} WHERE household_id = $1 AND id = $2`,
      [household, id])
    : await db.query('SELECT id, revision, document FROM household.recipes WHERE household_id = $1 ORDER BY id',
      [household]);
  return id ? (result.rowCount ? json(result.rows[0]) : fail(404, 'document')) : json(result.rows);
}

async function writeDocument(db, table, household, id, body) {
  if (!isRecord(body)) return fail(422, 'document');
  const { revision, document } = body;
  if (!Number.isInteger(revision) || revision < 0 || revision >= 2147483647) {
    return fail(422, 'revision');
  }
  if (table === 'recipes') {
    try {
      validateRecipe(document, ingredientIds);
      if (document.id !== id || document.householdRecipe !== true) return fail(422, 'recipe');
    } catch {
      return fail(422, 'recipe');
    }
  } else if (!(await validWeek(db, household, id, document))) {
    return fail(422, 'week');
  }

  const parameters = [household, id, document];
  const result = revision === 0
    ? await db.query(`INSERT INTO household.${table} (household_id, id, document, revision)
      VALUES ($1, $2, $3, 1) ON CONFLICT (household_id, id) DO NOTHING RETURNING id, revision, document`,
      parameters)
    : await db.query(`UPDATE household.${table} SET document = $3, revision = revision + 1
      WHERE household_id = $1 AND id = $2 AND revision = $4 RETURNING id, revision, document`,
      [...parameters, revision]);
  return result.rowCount ? json(result.rows[0], revision === 0 ? 201 : 200) : fail(409, 'revision-conflict');
}

async function validWeek(db, household, id, plan) {
  if (!isRecord(plan) || plan.version !== 2 || !isRecord(plan.entries)) return false;
  const dates = weekDates(id);
  for (const [key, entry] of Object.entries(plan.entries)) {
    if (!dates.includes(key.split('|')[0]) || !isRecord(entry) ||
      !['manual', 'recipe'].includes(entry.type) ||
      (entry.type === 'recipe' && typeof entry.recipeId !== 'string')) return false;
  }
  const { rows } = await db.query('SELECT id, document FROM household.recipes WHERE household_id = $1', [household]);
  const recipes = Object.assign(Object.create(null), Object.fromEntries(rows.map(({ id, document }) => [id, document])));
  return assessPlan(plan, recipes).issues.length === 0;
}
