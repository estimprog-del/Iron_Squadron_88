export const GAME_WIDTH = 540;
export const GAME_HEIGHT = 960;

export const DEVELOPER_URL = 'https://github.com/estimprog-del';

// Anonymous visit counter (Abacus, https://abacus.jasoncameron.dev).
// Namespace + key identify the counter; the namespace uses the app package id
// so the web PWA and the Android app share the same total.
export const VISITS_API = 'https://abacus.jasoncameron.dev';
export const VISITS_NAMESPACE = 'io.github.estimprog.ironsquadron88';
export const VISITS_KEY = 'visits';

export const DIFFICULTY_ORDER = ['cadet', 'pilot', 'ace'] as const;
