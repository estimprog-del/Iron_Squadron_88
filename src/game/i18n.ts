import { loadSave, persist } from './save';
import type { Lang } from './types';

const ES = {
  start: 'PULSA START',
  insertCoin: 'INSERT COIN',
  highScores: 'MEJORES PUNTUACIONES',
  noScores: 'SIN RÉCORDS TODAVÍA',
  difficulty: 'DIFICULTAD',
  cadet: 'CADETE',
  pilot: 'PILOTO',
  ace: 'AS',
  score: 'PUNTOS',
  wave: 'OLEADA',
  gameOver: 'GAME OVER',
  playAgain: 'JUGAR DE NUEVO',
  backToTitle: 'TÍTULO',
  infoPrivacy: 'INFO / PRIVACIDAD',
  developer: 'DESARROLLADOR',
  autoFire: 'AUTO-FIRE',
  on: 'ON',
  off: 'OFF',
  sound: 'SONIDO',
  language: 'IDIOMA',
  newRecord: '¡NUEVO RÉCORD!',
  enterInitials: 'INTRODUCE TUS INICIALES',
  saveScore: 'GUARDAR',
  saved: 'GUARDADO',
  back: 'VOLVER',
  privacy: 'PRIVACIDAD',
  terms: 'TÉRMINOS',
  credits: 'CRÉDITOS',
  openPrivacy: 'ABRIR POLÍTICA DE PRIVACIDAD',
  openTerms: 'ABRIR TÉRMINOS DE USO',
  openDeveloperPage: 'ABRIR GITHUB DEL DESARROLLADOR',
  pause: 'PAUSA',
  resume: 'CONTINUAR',
  restart: 'REINICIAR',
  quit: 'SALIR AL TÍTULO',
  loop: 'LOOP',
  bomb: 'BOMBA',
  fire: 'FUEGO',
  waveIncoming: 'OLEADA',
  bossIncoming: '¡ALERTA DE JEFE!',
  finalScore: 'PUNTUACIÓN FINAL',
  reachedWave: 'OLEADA ALCANZADA',
  powerDouble: '¡DOBLE CAÑÓN!',
  powerFan: '¡TRIPLE ABANICO!',
  powerEscort: '¡CAZAS ESCOLTA!',
  powerBomb: '¡BOMBA RELÁMPAGO!',
  powerPow: '¡FUSELAJE REPARADO!',
  powerLife: '¡VIDA EXTRA!',
  bossDown: '¡JEFE DERRIBADO!',
  waveCleared: 'OLEADA SUPERADA',
  copyright: '© 2026 ESTIMPROG · HECHO CON PHASER 3',
  visits: 'VISITAS',
  privacySummary:
    'Iron Squadron 88 no recopila, almacena ni comparte datos personales. No hay cuentas, anuncios ni analítica. El juego guarda tus récords, idioma y preferencias en el almacenamiento local, y al abrir el título envía una petición anónima a un contador de visitas (Abacus) sin cookies ni identificadores.',
  termsSummary:
    'Juego arcade gratuito ofrecido “tal cual”, sin garantías. Úsalo para disfrutar; no está permitido revenderlo ni redistribuir sus recursos como producto propio. Las puntuaciones guardadas pueden perderse si borras los datos del navegador o de la app.',
  creditsBody:
    'Desarrollado por Estimprog. Motor: Phaser 3 + TypeScript + Vite. Gráficos, explosiones, escenarios y audio chiptune generados por procedimiento en tiempo de ejecución. Empaquetado Android con Capacitor.',
  moreInfoHint: 'El documento completo se abre en tu navegador.',
  developerLink: 'https://github.com/estimprog-del',
  tapToStart: 'TOCA O PULSA ENTER',
  selectDifficulty: 'ELIGE TU NIVEL',
} as const;

export type I18nKey = keyof typeof ES;

const EN: Record<I18nKey, string> = {
  start: 'PRESS START',
  insertCoin: 'INSERT COIN',
  highScores: 'HIGH SCORES',
  noScores: 'NO RECORDS YET',
  difficulty: 'DIFFICULTY',
  cadet: 'CADET',
  pilot: 'PILOT',
  ace: 'ACE',
  score: 'SCORE',
  wave: 'WAVE',
  gameOver: 'GAME OVER',
  playAgain: 'PLAY AGAIN',
  backToTitle: 'TITLE',
  infoPrivacy: 'INFO / PRIVACY',
  developer: 'DEVELOPER',
  autoFire: 'AUTO-FIRE',
  on: 'ON',
  off: 'OFF',
  sound: 'SOUND',
  language: 'LANGUAGE',
  newRecord: 'NEW RECORD!',
  enterInitials: 'ENTER YOUR INITIALS',
  saveScore: 'SAVE',
  saved: 'SAVED',
  back: 'BACK',
  privacy: 'PRIVACY',
  terms: 'TERMS',
  credits: 'CREDITS',
  openPrivacy: 'OPEN PRIVACY POLICY',
  openTerms: 'OPEN TERMS OF USE',
  openDeveloperPage: 'OPEN DEVELOPER GITHUB',
  pause: 'PAUSED',
  resume: 'RESUME',
  restart: 'RESTART',
  quit: 'QUIT TO TITLE',
  loop: 'LOOP',
  bomb: 'BOMB',
  fire: 'FIRE',
  waveIncoming: 'WAVE',
  bossIncoming: 'WARNING: BOSS!',
  finalScore: 'FINAL SCORE',
  reachedWave: 'WAVE REACHED',
  powerDouble: 'DOUBLE CANNON!',
  powerFan: 'TRIPLE FAN!',
  powerEscort: 'WINGMEN!',
  powerBomb: 'LIGHTNING BOMB!',
  powerPow: 'AIRFRAME REPAIRED!',
  powerLife: 'EXTRA LIFE!',
  bossDown: 'BOSS DOWN!',
  waveCleared: 'WAVE CLEARED',
  copyright: '© 2026 ESTIMPROG · MADE WITH PHASER 3',
  visits: 'VISITS',
  privacySummary:
    'Iron Squadron 88 does not collect, store or share personal data. There are no accounts, ads or analytics. The game keeps your high scores, language and preferences in local storage, and when the title screen opens it sends an anonymous request to a visit counter (Abacus) with no cookies or identifiers.',
  termsSummary:
    'Free arcade game provided “as is”, without warranties. Use it for fun; reselling it or redistributing its assets as your own product is not allowed. Saved scores may be lost if browser or app data is cleared.',
  creditsBody:
    'Made by Estimprog. Engine: Phaser 3 + TypeScript + Vite. Graphics, explosions, scenery and chiptune audio are generated procedurally at runtime. Android packaging by Capacitor.',
  moreInfoHint: 'The full document opens in your browser.',
  developerLink: 'https://github.com/estimprog-del',
  tapToStart: 'TAP OR PRESS ENTER',
  selectDifficulty: 'CHOOSE YOUR LEVEL',
};

let current: Lang = loadSave().lang;

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang): void {
  current = lang;
  persist({ lang });
}

export function t(key: I18nKey): string {
  return (current === 'en' ? EN : ES)[key];
}

export function difficultyLabel(d: 'cadet' | 'pilot' | 'ace'): string {
  return t(d);
}
