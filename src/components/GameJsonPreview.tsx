import React, { useRef, useState } from 'react';
import { Button } from './ui/Button';
import { GameFormData, gameToJson, parseGameJson } from '../services/gameJson';

interface GameJsonPreviewProps {
  /** Current form data; preview refreshes when it changes (e.g. AI fill). */
  game: GameFormData;
  /** Called with validated data when edits/import are applied to the form. */
  onApply: (game: GameFormData) => void;
}

/**
 * Visible, editable JSON preview for the Create flow (#3).
 * Edit or paste JSON, validate against the game schema with inline
 * errors, apply back to the form fields, copy, download, or import
 * a .json file.
 */
const GameJsonPreview: React.FC<GameJsonPreviewProps> = ({ game, onApply }) => {
  const [text, setText] = useState(() => gameToJson(game));
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lastSynced, setLastSynced] = useState(text);

  // Refresh from the form when it changes underneath us (AI generation,
  // suggestion pick), unless there are unapplied edits in the textarea.
  // Render-time state adjustment (React docs pattern, no effect needed).
  const formJson = gameToJson(game);
  if (!dirty && formJson !== lastSynced) {
    setLastSynced(formJson);
    setText(formJson);
  }

  const applyText = (value: string) => {
    const result = parseGameJson(value);
    if (!result.ok || !result.game) {
      setErrors(result.errors);
      setNotice(null);
      return;
    }
    setErrors([]);
    setDirty(false);
    const formatted = gameToJson(result.game);
    setLastSynced(formatted);
    setText(formatted);
    onApply(result.game);
    setNotice('JSON applied to the form fields above.');
  };

  const refreshFromForm = () => {
    const next = gameToJson(game);
    setLastSynced(next);
    setText(next);
    setErrors([]);
    setDirty(false);
    setNotice('Preview refreshed from the form fields.');
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('JSON copied to clipboard.');
    } catch {
      setNotice('Copy failed — select the JSON text and copy manually.');
    }
  };

  const downloadJson = () => {
    const slug =
      game.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'agile-game';
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice(`Downloaded ${slug}.json.`);
  };

  const importFile = async (file: File) => {
    const content = await file.text();
    setText(content);
    setDirty(true);
    applyText(content);
  };

  return (
    <section
      aria-label="Game JSON preview"
      className="mb-6 rounded-lg border border-purple-200 bg-purple-50/50 p-4"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-purple-800">Game JSON</h2>
        <p className="text-xs text-purple-600">
          Edit, paste or import JSON, then apply it to the form.
        </p>
      </div>

      <label htmlFor="game-json" className="sr-only">
        Game JSON
      </label>
      <textarea
        id="game-json"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setDirty(true);
          setNotice(null);
        }}
        rows={14}
        spellCheck={false}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length > 0 ? 'game-json-errors' : undefined}
        className={`w-full rounded-md border bg-white p-3 font-mono text-xs sm:text-sm focus:border-purple-500 focus:ring-2 focus:ring-purple-500 ${
          errors.length > 0 ? 'border-red-500' : 'border-purple-300'
        }`}
      />

      {errors.length > 0 && (
        <ul id="game-json-errors" role="alert" className="mt-2 list-disc pl-5 text-sm text-red-600">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      {notice && (
        <p role="status" className="mt-2 text-sm text-teal-700">
          {notice}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => applyText(text)}>
          Apply JSON to form
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={refreshFromForm}>
          Refresh from form
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={copyJson}>
          Copy JSON
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={downloadJson}>
          Download JSON
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
        >
          Import JSON file
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label="Import JSON file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importFile(file);
            e.target.value = '';
          }}
        />
      </div>
    </section>
  );
};

export default GameJsonPreview;
