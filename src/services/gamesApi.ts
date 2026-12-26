import { Game } from '../types';

/**
 * Games API client (issue #137).
 * Talks to the Netlify function backed by Neon Postgres; no database
 * credentials ever reach the browser.
 */

const ENDPOINT = '/.netlify/functions/games';

interface LikedGameRow {
  id: string;
  game_data: Game;
  prompt: string | null;
  popularity: number;
  created_at: string;
}

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch(ENDPOINT, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    throw new Error(`Games API request failed (${response.status})`);
  }
  return (await response.json()) as T;
}

/** List saved games, most popular first. Throws on network/server error. */
export async function fetchLikedGames(): Promise<Game[]> {
  const { games } = await request<{ games: LikedGameRow[] }>();
  return games.map((row) => ({ ...row.game_data, id: row.id, isFavorite: false }));
}

/**
 * Save a liked game. If a game with the same title already exists, its
 * popularity is incremented instead. Returns the row id.
 */
export async function saveLikedGame(game: Game, prompt?: string): Promise<string> {
  const { id } = await request<{ id: string; popularity: number }>({
    method: 'POST',
    body: JSON.stringify({ game_data: game, prompt: prompt || null }),
  });
  return id;
}

/** Adjust popularity by +1 or -1 (server clamps at 0). */
export async function adjustPopularity(id: string, delta: 1 | -1): Promise<void> {
  await request<{ id: string; popularity: number }>({
    method: 'PUT',
    body: JSON.stringify({ id, delta }),
  });
}
