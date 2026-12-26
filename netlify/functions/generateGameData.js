/**
 * Netlify Function: Generate Game Data
 * Completes partial game data via HuggingFace Inference Providers router.
 */
const { createGenerateHandler } = require('./_lib/hfChat');

exports.handler = createGenerateHandler({
  missingMessage: 'Missing required parameters: partialGameData and systemPrompt',
  failureMessage: 'Failed to generate game data. Please try again.',
  buildPrompt: ({ partialGameData }) =>
    partialGameData
      ? `Partial game data: ${JSON.stringify(partialGameData, null, 2)}\n\nComplete the game data, maintaining any existing values and generating appropriate values for missing fields.`
      : null,
});
