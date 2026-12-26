/**
 * Netlify Function: Games API (Neon Postgres)
 *
 * Replaces the browser-side Supabase client (issue #137). The Neon
 * connection string (DATABASE_URL) stays server-side in Netlify env vars;
 * the browser only talks to this function. That also removes the open
 * anonymous RLS policies from #134 by design: no arbitrary updates are
 * possible, only list / save-or-increment / popularity +/-1.
 *
 *   GET    /.netlify/functions/games           -> { games: [...] }
 *   POST   /.netlify/functions/games           -> { id, popularity }
 *          body: { game_data: {...}, prompt?: string }
 *          Inserts, or increments popularity if the title already exists.
 *   PUT    /.netlify/functions/games           -> { id, popularity }
 *          body: { id: string, delta: 1 | -1 }  (clamped at 0)
 */

const MAX_GAME_DATA_BYTES = 32 * 1024;
const MAX_TITLE_LENGTH = 200;
const MAX_PROMPT_LENGTH = 2000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
  'Content-Type': 'application/json',
};

const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

function validateGameData(gameData) {
  if (!gameData || typeof gameData !== 'object' || Array.isArray(gameData)) {
    return 'game_data must be an object';
  }
  if (typeof gameData.title !== 'string' || !gameData.title.trim()) {
    return 'game_data.title is required';
  }
  if (gameData.title.length > MAX_TITLE_LENGTH) return 'game_data.title is too long';
  if (JSON.stringify(gameData).length > MAX_GAME_DATA_BYTES) return 'game_data is too large';
  return null;
}

/**
 * Handler factory so tests can inject a mocked query function.
 * `sql` is a Neon tagged-template query function:
 *   const rows = await sql`SELECT ... WHERE id = ${id}`;
 */
function createHandler(getSql) {
  return async (event) => {
    if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };

    let sql;
    try {
      sql = await getSql();
    } catch (err) {
      console.error('Games API: database not configured', err);
      return reply(500, { error: 'Database is not configured. Please check server configuration.' });
    }

    try {
      if (event.httpMethod === 'GET') {
        const rows = await sql`
          SELECT id, game_data, prompt, popularity, created_at
          FROM liked_games
          ORDER BY popularity DESC, created_at DESC
          LIMIT 500`;
        return reply(200, { games: rows });
      }

      if (event.httpMethod === 'POST') {
        let payload;
        try {
          payload = JSON.parse(event.body || '{}');
        } catch {
          return reply(400, { error: 'Invalid JSON body' });
        }
        const problem = validateGameData(payload.game_data);
        if (problem) return reply(400, { error: problem });
        const prompt =
          typeof payload.prompt === 'string' ? payload.prompt.slice(0, MAX_PROMPT_LENGTH) : null;

        const existing = await sql`
          SELECT id, popularity FROM liked_games
          WHERE game_data->>'title' = ${payload.game_data.title}
          LIMIT 1`;
        if (existing.length > 0) {
          const rows = await sql`
            UPDATE liked_games
            SET popularity = COALESCE(popularity, 0) + 1
            WHERE id = ${existing[0].id}
            RETURNING id, popularity`;
          return reply(200, rows[0]);
        }
        const rows = await sql`
          INSERT INTO liked_games (game_data, prompt, popularity)
          VALUES (${JSON.stringify(payload.game_data)}::jsonb, ${prompt}, 1)
          RETURNING id, popularity`;
        return reply(201, rows[0]);
      }

      if (event.httpMethod === 'PUT') {
        let payload;
        try {
          payload = JSON.parse(event.body || '{}');
        } catch {
          return reply(400, { error: 'Invalid JSON body' });
        }
        if (typeof payload.id !== 'string' || !UUID_RE.test(payload.id)) {
          return reply(400, { error: 'A valid game id is required' });
        }
        if (payload.delta !== 1 && payload.delta !== -1) {
          return reply(400, { error: 'delta must be 1 or -1' });
        }
        const rows = await sql`
          UPDATE liked_games
          SET popularity = GREATEST(0, COALESCE(popularity, 0) + ${payload.delta})
          WHERE id = ${payload.id}
          RETURNING id, popularity`;
        if (rows.length === 0) return reply(404, { error: 'Game not found' });
        return reply(200, rows[0]);
      }

      return reply(405, { error: 'Method not allowed' });
    } catch (err) {
      console.error('Games API error:', err);
      return reply(500, { error: 'Failed to process request. Please try again later.' });
    }
  };
}

let cachedSql = null;
async function getSql() {
  if (cachedSql) return cachedSql;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const { neon } = await import('@neondatabase/serverless');
  cachedSql = neon(url);
  return cachedSql;
}

exports.handler = createHandler(getSql);
exports.createHandler = createHandler;
exports.validateGameData = validateGameData;
