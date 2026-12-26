/**
 * Shared HuggingFace Inference Providers client for Netlify functions.
 *
 * The old serverless Inference API host (api-inference.huggingface.co)
 * is retired. Current API is OpenAI-compatible chat completions via
 * the router: https://router.huggingface.co/v1/chat/completions
 * Docs: https://github.com/huggingface/hub-docs/blob/HEAD/docs/inference-providers/index.md
 */

const ROUTER_URL = 'https://router.huggingface.co/v1/chat/completions';
// Currently hosted instruct model from HF docs; :cheapest routing keeps
// free/low-credit accounts on the lowest-price provider. Override with
// HF_MODEL in Netlify env if a different model is preferred.
const DEFAULT_MODEL = 'deepseek-ai/DeepSeek-V4.1-Flash:cheapest';

/**
 * Extract the first balanced JSON object from model output, tolerating
 * code fences and surrounding prose (issue #3).
 */
function extractJsonObject(text) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new Error('Empty response from LLM service');
  }
  const start = text.indexOf('{');
  if (start === -1) throw new Error('No JSON object in LLM response');

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth += 1;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return JSON.parse(text.slice(start, i + 1));
    }
  }
  throw new Error('Unbalanced JSON object in LLM response');
}

async function generateJson({ systemPrompt, userPrompt, fetchImpl }) {
  const apiKey = process.env.HF_ACCESS_TOKEN;
  if (!apiKey) {
    const err = new Error('LLM service is not configured');
    err.code = 'HF_NOT_CONFIGURED';
    throw err;
  }
  const doFetch = fetchImpl || globalThis.fetch;
  const response = await doFetch(ROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.HF_MODEL || DEFAULT_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `${userPrompt}\n\nReturn only a single valid JSON object. No markdown, no code fences, no explanation.`,
        },
      ],
      max_tokens: 1000,
      temperature: 0.7,
      stream: false,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(
      `HuggingFace router error ${response.status}: ${detail.slice(0, 300)}`
    );
  }
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  return extractJsonObject(content);
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

/**
 * Build a Netlify handler: validates fields via `buildPrompt(body)`
 * returning a user prompt string, or null for a 400.
 */
function createGenerateHandler({ buildPrompt, missingMessage, failureMessage }) {
  return async (event) => {
    if (event.httpMethod === 'OPTIONS') {
      return { statusCode: 200, headers: CORS_HEADERS, body: '' };
    }
    if (event.httpMethod !== 'POST') {
      return {
        statusCode: 405,
        headers: CORS_HEADERS,
        body: JSON.stringify({ error: 'Method not allowed' }),
      };
    }
    try {
      const body = JSON.parse(event.body || '{}');
      const userPrompt = buildPrompt(body);
      if (!userPrompt || !body.systemPrompt) {
        return {
          statusCode: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ error: missingMessage }),
        };
      }
      const data = await generateJson({
        systemPrompt: body.systemPrompt,
        userPrompt,
      });
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ data }),
      };
    } catch (error) {
      console.error('LLM API Error:', error);
      const notConfigured = error && error.code === 'HF_NOT_CONFIGURED';
      return {
        statusCode: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: notConfigured
            ? 'LLM service is not configured. Please check server configuration.'
            : failureMessage,
        }),
      };
    }
  };
}

module.exports = {
  ROUTER_URL,
  DEFAULT_MODEL,
  extractJsonObject,
  generateJson,
  createGenerateHandler,
};
