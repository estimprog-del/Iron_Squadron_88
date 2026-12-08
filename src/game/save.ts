import type { Difficulty, HighScore, Lang, SaveData } from './types';

const STORAGE_KEY = 'is88.save.v1';
const MAX_SCORES = 8;

const DEFAULTS: SaveData = {
  lang: 'es',
  muted: false,
  autoFire: true,
  difficulty: 'pilot',
  highScores: [],
};

const LANGS: Lang[] = ['es', 'en'];
const DIFFICULTIES: Difficulty[] = ['cadet', 'pilot', 'ace'];

let cache: SaveData | null = null;

function sanitizeScore(value: unknown): HighScore | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const name = typeof raw.name === 'string' ? raw.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) : '';
  const score = typeof raw.score === 'number' && Number.isFinite(raw.score) ? Math.max(0, Math.floor(raw.score)) : 0;
  const wave = typeof raw.wave === 'number' && Number.isFinite(raw.wave) ? Math.max(1, Math.floor(raw.wave)) : 1;
  if (!name) return null;
  return { name: name.padEnd(3, '-'), score, wave };
}

function sanitize(raw: unknown): SaveData {
  const data = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const scores = Array.isArray(data.highScores)
    ? data.highScores
        .map(sanitizeScore)
        .filter((s): s is HighScore => s !== null)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_SCORES)
    : [];

  return {
    lang: LANGS.includes(data.lang as Lang) ? (data.lang as Lang) : DEFAULTS.lang,
    muted: typeof data.muted === 'boolean' ? data.muted : DEFAULTS.muted,
    autoFire: typeof data.autoFire === 'boolean' ? data.autoFire : DEFAULTS.autoFire,
    difficulty: DIFFICULTIES.includes(data.difficulty as Difficulty)
      ? (data.difficulty as Difficulty)
      : DEFAULTS.difficulty,
    highScores: scores,
  };
}

export function loadSave(): SaveData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    cache = sanitize(raw ? (JSON.parse(raw) as unknown) : {});
  } catch {
    cache = sanitize({});
  }
  return cache;
}

export function persist(patch: Partial<SaveData>): SaveData {
  const next = sanitize({ ...loadSave(), ...patch });
  cache = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode / quota: the game keeps running with in-memory settings.
  }
  return next;
}

export function addHighScore(entry: HighScore): HighScore[] {
  const scores = [...loadSave().highScores, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_SCORES);
  persist({ highScores: scores });
  return scores;
}

export function qualifiesForBoard(score: number): boolean {
  const scores = loadSave().highScores;
  return score > 0 && (scores.length < MAX_SCORES || score > (scores[scores.length - 1]?.score ?? 0));
}
