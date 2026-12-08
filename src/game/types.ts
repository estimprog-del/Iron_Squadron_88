export type Lang = 'es' | 'en';

export type Difficulty = 'cadet' | 'pilot' | 'ace';

export interface HighScore {
  name: string;
  score: number;
  wave: number;
}

export interface SaveData {
  lang: Lang;
  muted: boolean;
  autoFire: boolean;
  difficulty: Difficulty;
  highScores: HighScore[];
}

export interface RunResult {
  score: number;
  wave: number;
}
