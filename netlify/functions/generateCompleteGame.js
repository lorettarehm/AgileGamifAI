/**
 * Netlify Function: Generate Complete Game
 * Generates a complete game from a user prompt via HuggingFace
 * Inference Providers router.
 */
const { createGenerateHandler } = require('./_lib/hfChat');

exports.handler = createGenerateHandler({
  missingMessage: 'Missing required parameters: userPrompt and systemPrompt',
  failureMessage: 'Failed to generate game suggestion. Please try again.',
  buildPrompt: ({ userPrompt }) =>
    userPrompt ? `User request: ${userPrompt}` : null,
});
