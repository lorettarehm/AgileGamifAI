/**
 * Tests for the HuggingFace generation functions (#148) with a mocked
 * @huggingface/inference client. Mirrors gamesFunction.test.ts.
 * Regression target: missing HF_ACCESS_TOKEN reached production as a
 * generic UI error; these tests pin the 500 contract.
 */

jest.mock('@huggingface/inference', () => {
  const textGeneration = jest.fn();
  return {
    HfInference: jest.fn().mockImplementation(() => ({ textGeneration })),
    __mockTextGeneration: textGeneration,
  };
});

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { __mockTextGeneration: mockTextGeneration } = require('@huggingface/inference') as {
  __mockTextGeneration: jest.Mock;
};

type HandlerEvent = { httpMethod: string; body: string | null };
type HandlerResponse = { statusCode: number; body: string };
type Handler = (mockEvent: HandlerEvent) => Promise<HandlerResponse>;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const generateGameData = require('../../netlify/functions/generateGameData.js') as {
  handler: Handler;
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const generateCompleteGame = require('../../netlify/functions/generateCompleteGame.js') as {
  handler: Handler;
};

export {};

const mockEvent = (httpMethod: string, body?: unknown): HandlerEvent => ({
  httpMethod,
  body: body === undefined ? null : JSON.stringify(body),
});

const ORIGINAL_TOKEN = process.env['HF_ACCESS_TOKEN'];

beforeEach(() => {
  mockTextGeneration.mockReset();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  if (ORIGINAL_TOKEN === undefined) delete process.env['HF_ACCESS_TOKEN'];
  else process.env['HF_ACCESS_TOKEN'] = ORIGINAL_TOKEN;
});

describe.each([
  ['generateGameData', generateGameData.handler, { partialGameData: { title: 'X' }, systemPrompt: 's' }],
  ['generateCompleteGame', generateCompleteGame.handler, { userPrompt: 'u', systemPrompt: 's' }],
])('%s', (_name, handler, validBody) => {
  it('returns 500 when HF_ACCESS_TOKEN is not configured', async () => {
    delete process.env['HF_ACCESS_TOKEN'];
    const res = await handler(mockEvent('POST', validBody));
    expect(res.statusCode).toBe(500);
    expect(JSON.parse(res.body).error).toContain('not configured');
    expect(mockTextGeneration).not.toHaveBeenCalled();
  });

  it('returns 405 for non-POST', async () => {
    process.env['HF_ACCESS_TOKEN'] = 'test-token';
    const res = await handler(mockEvent('GET'));
    expect(res.statusCode).toBe(405);
  });

  it('returns 400 when required parameters are missing', async () => {
    process.env['HF_ACCESS_TOKEN'] = 'test-token';
    const res = await handler(mockEvent('POST', {}));
    expect(res.statusCode).toBe(400);
    expect(mockTextGeneration).not.toHaveBeenCalled();
  });

  it('returns parsed game data on success', async () => {
    process.env['HF_ACCESS_TOKEN'] = 'test-token';
    mockTextGeneration.mockResolvedValue({
      generated_text: JSON.stringify({ title: 'Sailboat Retro' }),
    });
    const res = await handler(mockEvent('POST', validBody));
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).data.title).toBe('Sailboat Retro');
    expect(mockTextGeneration).toHaveBeenCalledTimes(1);
  });

  it('returns 500 when the model call fails', async () => {
    process.env['HF_ACCESS_TOKEN'] = 'test-token';
    mockTextGeneration.mockRejectedValue(new Error('model unavailable'));
    const res = await handler(mockEvent('POST', validBody));
    expect(res.statusCode).toBe(500);
  });

  it('returns 500 when the model returns non-JSON', async () => {
    process.env['HF_ACCESS_TOKEN'] = 'test-token';
    mockTextGeneration.mockResolvedValue({ generated_text: 'not json at all' });
    const res = await handler(mockEvent('POST', validBody));
    expect(res.statusCode).toBe(500);
  });
});
