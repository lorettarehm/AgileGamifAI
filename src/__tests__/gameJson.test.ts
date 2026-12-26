import { gameToJson, parseGameJson, GameFormData } from '../services/gameJson';

const validGame: GameFormData = {
  title: 'Planning Cards',
  description: 'Team estimation with cards.',
  framework: ['Scrum'],
  purpose: ['Estimation'],
  minParticipants: 3,
  maxParticipants: 10,
  duration: 30,
  materials: ['Cards'],
  instructions: 'Pick a card together.',
  facilitationTips: 'Keep it friendly.',
  complexity: 'Easy',
  isFavorite: false,
  learningOutcomes: ['Estimate as a team'],
  isAccessible: true,
  accessibilityNotes: 'Large-print cards available.',
  requiredKnowledgeLevel: 'Agile Basics',
};

describe('gameJson', () => {
  test('round-trips form data through JSON', () => {
    const result = parseGameJson(gameToJson(validGame));
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.game).toEqual(validGame);
  });

  test('serialised JSON omits id and isFavorite', () => {
    const parsed = JSON.parse(gameToJson(validGame));
    expect(parsed).not.toHaveProperty('id');
    expect(parsed).not.toHaveProperty('isFavorite');
    expect(parsed.title).toBe('Planning Cards');
  });

  test('imports pasted JSON, tolerating a markdown code fence', () => {
    const result = parseGameJson('```json\n' + gameToJson(validGame) + '\n```');
    expect(result.ok).toBe(true);
    expect(result.game?.title).toBe('Planning Cards');
  });

  test('accepts and ignores id/isFavorite on import', () => {
    const withId = JSON.stringify({ ...validGame, id: 'abc', isFavorite: true });
    const result = parseGameJson(withId);
    expect(result.ok).toBe(true);
    expect(result.game?.isFavorite).toBe(false);
  });

  test('invalid JSON syntax returns an inline error, no game', () => {
    const result = parseGameJson('{ not json');
    expect(result.ok).toBe(false);
    expect(result.game).toBeUndefined();
    expect(result.errors[0]).toMatch(/Invalid JSON/);
  });

  test('empty input is rejected', () => {
    expect(parseGameJson('  ').errors[0]).toMatch(/empty/);
  });

  test('schema violations are listed per field', () => {
    const bad = JSON.stringify({
      ...validGame,
      title: '',
      framework: ['Waterfall'],
      complexity: 'Extreme',
      minParticipants: 20,
      maxParticipants: 5,
      duration: 'half an hour',
      typoField: true,
    });
    const result = parseGameJson(bad);
    expect(result.ok).toBe(false);
    const joined = result.errors.join('\n');
    expect(joined).toMatch(/"title" must not be empty/);
    expect(joined).toMatch(/"framework" contains unsupported/);
    expect(joined).toMatch(/"complexity" must be one of/);
    expect(joined).toMatch(/"minParticipants" must be less than or equal/);
    expect(joined).toMatch(/"duration" must be a number/);
    expect(joined).toMatch(/Unknown field "typoField"/);
  });

  test('accessible game without notes is rejected', () => {
    const result = parseGameJson(JSON.stringify({ ...validGame, accessibilityNotes: '' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toMatch(/accessibilityNotes/);
  });
});
