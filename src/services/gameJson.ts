import { AgileFramework, AgileKnowledgeLevel, Game, GameComplexity, GamePurpose } from '../types';

/**
 * Game JSON serialisation, parsing and schema validation (#3).
 *
 * Single source of truth for the editable JSON preview in the Create flow
 * and for importing pasted/downloaded game JSON back into the form.
 * Validation is structural only; content guardrails (language, PG rating)
 * belong to the pre-inference pipeline tracked in #155 and are not
 * claimed here.
 */

export const FRAMEWORKS: AgileFramework[] = [
  'Scrum',
  'Kanban',
  'XP',
  'Lean',
  'LeSS',
  'Nexus',
  'General',
];

export const PURPOSES: GamePurpose[] = [
  'Team Building',
  'Problem Solving',
  'Retrospective',
  'Estimation',
  'Planning',
  'Prioritization',
  'Process Improvement',
];

export const COMPLEXITIES: GameComplexity[] = ['Easy', 'Medium', 'Hard'];

export const KNOWLEDGE_LEVELS: AgileKnowledgeLevel[] = [
  'New to Agile',
  'Agile Basics',
  'Agile Practitioner',
  'Agile Master',
];

export type GameFormData = Omit<Game, 'id'>;

export interface GameJsonResult {
  ok: boolean;
  game?: GameFormData;
  errors: string[];
}

/** Fields written to / read from JSON, in display order. */
export const GAME_JSON_FIELDS = [
  'title',
  'description',
  'framework',
  'purpose',
  'minParticipants',
  'maxParticipants',
  'duration',
  'materials',
  'instructions',
  'facilitationTips',
  'complexity',
  'learningOutcomes',
  'isAccessible',
  'accessibilityNotes',
  'requiredKnowledgeLevel',
] as const;

/** Serialise form data to pretty-printed JSON (id/isFavorite omitted). */
export function gameToJson(game: GameFormData): string {
  const ordered: Record<string, unknown> = {};
  for (const field of GAME_JSON_FIELDS) {
    ordered[field] = game[field] ?? (field === 'accessibilityNotes' ? '' : undefined);
  }
  return JSON.stringify(ordered, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkString(
  data: Record<string, unknown>,
  field: string,
  errors: string[],
  required = true
): string {
  const value = data[field];
  if (value === undefined || value === null) {
    if (required) errors.push(`"${field}" is required.`);
    return '';
  }
  if (typeof value !== 'string') {
    errors.push(`"${field}" must be a string.`);
    return '';
  }
  if (required && !value.trim()) {
    errors.push(`"${field}" must not be empty.`);
  }
  return value;
}

function checkEnumArray<T extends string>(
  data: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
  errors: string[]
): T[] {
  const value = data[field];
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(`"${field}" must be a non-empty array.`);
    return [];
  }
  const invalid = value.filter((v) => !allowed.includes(v as T));
  if (invalid.length > 0) {
    errors.push(
      `"${field}" contains unsupported value(s): ${invalid
        .map((v) => JSON.stringify(v))
        .join(', ')}. Allowed: ${allowed.join(', ')}.`
    );
  }
  return value.filter((v): v is T => allowed.includes(v as T));
}

function checkStringArray(
  data: Record<string, unknown>,
  field: string,
  errors: string[]
): string[] {
  const value = data[field];
  if (!Array.isArray(value) || value.length === 0) {
    errors.push(`"${field}" must be a non-empty array of strings.`);
    return [''];
  }
  if (value.some((v) => typeof v !== 'string' || !v.trim())) {
    errors.push(`"${field}" must contain only non-empty strings.`);
  }
  return value.filter((v): v is string => typeof v === 'string');
}

function checkNumber(
  data: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  errors: string[]
): number {
  const value = data[field];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push(`"${field}" must be a number.`);
    return min;
  }
  if (value < min || value > max) {
    errors.push(`"${field}" must be between ${min} and ${max}.`);
  }
  return value;
}

function checkEnum<T extends string>(
  data: Record<string, unknown>,
  field: string,
  allowed: readonly T[],
  fallback: T,
  errors: string[]
): T {
  const value = data[field];
  if (!allowed.includes(value as T)) {
    errors.push(`"${field}" must be one of: ${allowed.join(', ')}.`);
    return fallback;
  }
  return value as T;
}

/**
 * Parse and validate game JSON text. Tolerates a surrounding markdown
 * code fence (common when pasting LLM output). Unknown fields are
 * reported so typos surface instead of being silently dropped;
 * `id`/`isFavorite` are accepted and ignored (form assigns its own).
 */
export function parseGameJson(text: string): GameJsonResult {
  const errors: string[] = [];
  const stripped = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  if (!stripped) {
    return { ok: false, errors: ['JSON is empty. Paste or type a game object first.'] };
  }

  let data: unknown;
  try {
    data = JSON.parse(stripped);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'unknown parse error';
    return { ok: false, errors: [`Invalid JSON: ${detail}`] };
  }

  if (!isRecord(data)) {
    return { ok: false, errors: ['JSON must be a single game object, not an array or value.'] };
  }

  const known = new Set<string>([...GAME_JSON_FIELDS, 'id', 'isFavorite']);
  for (const key of Object.keys(data)) {
    if (!known.has(key)) {
      errors.push(`Unknown field "${key}". Remove it or check for a typo.`);
    }
  }

  const isAccessible = data['isAccessible'];
  if (typeof isAccessible !== 'boolean') {
    errors.push('"isAccessible" must be true or false.');
  }

  const game: GameFormData = {
    title: checkString(data, 'title', errors),
    description: checkString(data, 'description', errors),
    framework: checkEnumArray(data, 'framework', FRAMEWORKS, errors),
    purpose: checkEnumArray(data, 'purpose', PURPOSES, errors),
    minParticipants: checkNumber(data, 'minParticipants', 1, 100, errors),
    maxParticipants: checkNumber(data, 'maxParticipants', 1, 100, errors),
    duration: checkNumber(data, 'duration', 5, 240, errors),
    materials: checkStringArray(data, 'materials', errors),
    instructions: checkString(data, 'instructions', errors),
    facilitationTips: checkString(data, 'facilitationTips', errors, false),
    complexity: checkEnum(data, 'complexity', COMPLEXITIES, 'Medium', errors),
    isFavorite: false,
    learningOutcomes: checkStringArray(data, 'learningOutcomes', errors),
    isAccessible: isAccessible === true,
    accessibilityNotes: checkString(data, 'accessibilityNotes', errors, false),
    requiredKnowledgeLevel: checkEnum(
      data,
      'requiredKnowledgeLevel',
      KNOWLEDGE_LEVELS,
      'Agile Basics',
      errors
    ),
  };

  if (game.minParticipants > game.maxParticipants) {
    errors.push('"minParticipants" must be less than or equal to "maxParticipants".');
  }
  if (game.isAccessible && !game.accessibilityNotes?.trim()) {
    errors.push('"accessibilityNotes" is required when "isAccessible" is true.');
  }

  return errors.length === 0 ? { ok: true, game, errors } : { ok: false, errors };
}
