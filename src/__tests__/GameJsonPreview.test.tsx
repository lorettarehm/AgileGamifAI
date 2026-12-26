import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import GameJsonPreview from '../components/GameJsonPreview';
import { gameToJson, GameFormData } from '../services/gameJson';

const game: GameFormData = {
  title: 'Sailboat Retrospective',
  description: 'Reflect with a sailboat metaphor.',
  framework: ['Scrum'],
  purpose: ['Retrospective'],
  minParticipants: 3,
  maxParticipants: 12,
  duration: 45,
  materials: ['Sticky notes'],
  instructions: 'Draw a sailboat.',
  facilitationTips: 'Timebox discussion.',
  complexity: 'Easy',
  isFavorite: false,
  learningOutcomes: ['Surface improvements'],
  isAccessible: false,
  accessibilityNotes: '',
  requiredKnowledgeLevel: 'Agile Basics',
};

describe('GameJsonPreview', () => {
  test('renders current game as editable JSON', () => {
    render(<GameJsonPreview game={game} onApply={jest.fn()} />);
    const textarea = screen.getByLabelText('Game JSON') as HTMLTextAreaElement;
    expect(textarea.value).toContain('"title": "Sailboat Retrospective"');
    expect(screen.getByRole('button', { name: /apply json to form/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /copy json/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download json/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /import json file/i })).toBeInTheDocument();
  });

  test('applying edited JSON calls onApply with validated data', () => {
    const onApply = jest.fn();
    render(<GameJsonPreview game={game} onApply={onApply} />);
    const edited = gameToJson({ ...game, title: 'Hot Air Balloon Retro' });
    fireEvent.change(screen.getByLabelText('Game JSON'), { target: { value: edited } });
    fireEvent.click(screen.getByRole('button', { name: /apply json to form/i }));
    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Hot Air Balloon Retro' })
    );
    expect(screen.getByRole('status')).toHaveTextContent(/applied/i);
  });

  test('invalid JSON shows inline errors and does not apply', () => {
    const onApply = jest.fn();
    render(<GameJsonPreview game={game} onApply={onApply} />);
    fireEvent.change(screen.getByLabelText('Game JSON'), {
      target: { value: '{ broken' },
    });
    fireEvent.click(screen.getByRole('button', { name: /apply json to form/i }));
    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/Invalid JSON/);
  });

  test('preview refreshes when form data changes (AI fill)', () => {
    const { rerender } = render(<GameJsonPreview game={game} onApply={jest.fn()} />);
    rerender(
      <GameJsonPreview game={{ ...game, title: 'AI Generated Game' }} onApply={jest.fn()} />
    );
    const textarea = screen.getByLabelText('Game JSON') as HTMLTextAreaElement;
    expect(textarea.value).toContain('"title": "AI Generated Game"');
  });
});
