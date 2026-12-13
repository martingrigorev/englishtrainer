import type {
  AppSettings,
  EnglishLevel,
  EnRuSource,
  FontScale,
  PracticeMode,
  Tense,
  ThemeMode,
} from './types';

export const ENGLISH_LEVELS: EnglishLevel[] = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const TENSES: Tense[] = [
  'Present Simple',
  'Present Continuous',
  'Present Perfect',
  'Past Simple',
  'Past Continuous',
  'Future Simple',
];

export const TOPICS = [
  'General',
  'Minecraft',
  'Video Games',
  'Household',
  'Everyday Things',
  'Clothes',
  'School',
  'IT',
  'Books',
  'Music',
  'Animals',
  'Sports',
  'Travel',
  'Technology',
  'Food',
  'Work',
  'Education',
  'Family',
  'Hobbies',
];

export const EN_RU_SOURCES: EnRuSource[] = [
  'Music',
  'Movies',
  'Books',
  'Philosophy',
  'History',
];

export const PRACTICE_MODES: Array<{ id: PracticeMode; label: string; hint: string }> = [
  { id: 'translation', label: 'RU → EN', hint: 'Translation' },
  { id: 'vocabulary', label: 'Vocabulary', hint: 'Words & phrases' },
  { id: 'en_ru_passage', label: 'EN → RU', hint: 'Passages & lyrics' },
  { id: 'idioms', label: 'Idioms', hint: 'US/UK expressions' },
];

export const VOICES = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir'];

export const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'sepia', label: 'Sepia' },
];

export const FONT_SCALES: Array<{ id: FontScale; label: string; rootPx: number }> = [
  { id: 'sm', label: 'S', rootPx: 14 },
  { id: 'md', label: 'M', rootPx: 16 },
  { id: 'lg', label: 'L', rootPx: 18 },
  { id: 'xl', label: 'XL', rootPx: 20 },
];

export const DEFAULT_SETTINGS: AppSettings = {
  mode: 'general',
  practiceMode: 'translation',
  enRuSources: ['Music', 'Movies', 'Books'],
  grade: 1,
  schoolTopics: ['General'],
  schoolGrammar: ['General'],
  levels: ['A1'],
  tenses: ['Present Simple'],
  topics: ['General'],
  strictness: 3,
  voice: 'Zephyr',
  speed: 1.0,
  pitch: 1.0,
  theme: 'dark',
  fontScale: 'md',
};
