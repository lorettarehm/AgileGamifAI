/**
 * Tests for netlify/functions/games.js with a mocked Neon query function.
 * The handler factory takes an injected `sql` tagged-template function.
 */

type Row = Record<string, unknown>;
type SqlTag = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<Row[]>;
type HandlerEvent = { httpMethod: string; body: string | null };
type HandlerResponse = { statusCode: number; body: string };
type GamesFunction = {
  createHandler: (
    getSql: () => Promise<SqlTag>
  ) => (mockEvent: HandlerEvent) => Promise<HandlerResponse>;
  validateGameData: (gameData: unknown) => string | null;
};

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createHandler, validateGameData } = require(
  '../../netlify/functions/games.js'
) as GamesFunction;

export {};

/** Build a fake Neon `sql` tag that records queries and returns queued rows. */
function fakeSql(responses: Row[][]) {
  const calls: { text: string; values: unknown[] }[] = [];
  const sql: SqlTag = (strings, ...values) => {
    calls.push({ text: strings.join('?'), values });
    return Promise.resolve(responses.shift() ?? []);
  };
  return { sql, calls };
}

const mockEvent = (httpMethod: string, body?: unknown): HandlerEvent => ({
  httpMethod,
  body: body === undefined ? null : JSON.stringify(body),
});

describe('validateGameData', () => {
  it('rejects missing title and oversized payloads', () => {
    expect(validateGameData(null)).toBeTruthy();
    expect(validateGameData({})).toBeTruthy();
    expect(validateGameData({ title: 'x'.repeat(201) })).toBeTruthy();
    expect(validateGameData({ title: 'ok', blob: 'y'.repeat(40_000) })).toBeTruthy();
    expect(validateGameData({ title: 'Scrum Poker' })).toBeNull();
  });
});

describe('games function', () => {
  it('GET lists games ordered by popularity', async () => {
    const { sql, calls } = fakeSql([[{ id: 'a', game_data: { title: 'T' }, popularity: 3 }]]);
    const handler = createHandler(async () => sql);
    const res = await handler(mockEvent('GET'));
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).games).toHaveLength(1);
    expect(calls[0]?.text).toContain('ORDER BY popularity DESC');
  });

  it('POST inserts a new game with popularity 1', async () => {
    const { sql, calls } = fakeSql([[], [{ id: 'new-id', popularity: 1 }]]);
    const handler = createHandler(async () => sql);
    const res = await handler(mockEvent('POST', { game_data: { title: 'New' }, prompt: 'p' }));
    expect(res.statusCode).toBe(201);
    expect(JSON.parse(res.body).id).toBe('new-id');
    expect(calls[1]?.text).toContain('INSERT INTO liked_games');
    // Title is passed as a bound parameter, never interpolated into SQL text
    expect(calls[0]?.values).toContain('New');
    expect(calls[0]?.text).not.toContain('New');
  });

  it('POST increments popularity when the title already exists', async () => {
    const { sql, calls } = fakeSql([[{ id: 'old-id', popularity: 2 }], [{ id: 'old-id', popularity: 3 }]]);
    const handler = createHandler(async () => sql);
    const res = await handler(mockEvent('POST', { game_data: { title: 'Dup' } }));
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).popularity).toBe(3);
    expect(calls[1]?.text).toContain('popularity = COALESCE(popularity, 0) + 1');
  });

  it('POST rejects invalid game_data', async () => {
    const { sql } = fakeSql([]);
    const handler = createHandler(async () => sql);
    const res = await handler(mockEvent('POST', { game_data: { description: 'no title' } }));
    expect(res.statusCode).toBe(400);
  });

  it('PUT only allows delta +/-1 with a valid uuid, clamped at 0', async () => {
    const id = '123e4567-e89b-12d3-a456-426614174000';
    const { sql, calls } = fakeSql([[{ id, popularity: 0 }]]);
    const handler = createHandler(async () => sql);
    expect((await handler(mockEvent('PUT', { id, delta: 5 }))).statusCode).toBe(400);
    expect((await handler(mockEvent('PUT', { id: 'nope', delta: 1 }))).statusCode).toBe(400);
    const res = await handler(mockEvent('PUT', { id, delta: -1 }));
    expect(res.statusCode).toBe(200);
    expect(calls[0]?.text).toContain('GREATEST(0,');
  });

  it('returns 500 when DATABASE_URL is not configured', async () => {
    const handler = createHandler(async () => {
      throw new Error('DATABASE_URL is not set');
    });
    const res = await handler(mockEvent('GET'));
    expect(res.statusCode).toBe(500);
  });
});
