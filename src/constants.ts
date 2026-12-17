import type {
  AppSettings,
  EnglishLevel,
  EnRuSource,
  FontFamilyId,
  FontScale,
  PracticeMode,
  Tense,
  ThemeMode,
  UiLanguage,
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
  { id: 'translation', label: 'RU → EN', hint: 'Перевод' },
  { id: 'vocabulary', label: 'Vocabulary', hint: 'Слова и фразы' },
  { id: 'en_ru_passage', label: 'EN → RU', hint: 'Отрывки и песни' },
  { id: 'idioms', label: 'Idioms', hint: 'Идиомы' },
];

export const VOICES = ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir'];

export const STRICTNESS_LABELS: Record<number, string> = {
  1: 'Мягкая',
  2: 'Умеренная',
  3: 'Строгая',
  4: 'Высокая',
  5: 'Экзамен',
};

export const UI_LANGUAGES: Array<{ id: UiLanguage; code: string; label: string }> = [
  { id: 'ru', code: 'RU', label: 'Русский' },
  { id: 'en', code: 'EN', label: 'English' },
  { id: 'es', code: 'ES', label: 'Español' },
];

export const THEMES: Array<{
  id: ThemeMode;
  label: string;
  swatch: string;
  themeColor: string;
}> = [
  { id: 'dark', label: 'Тёмная', swatch: '#10b981', themeColor: '#151619' },
  { id: 'light', label: 'Светлая', swatch: '#f3f4f6', themeColor: '#f3f4f6' },
  { id: 'monokai', label: 'Monokai', swatch: '#a6e22e', themeColor: '#272822' },
  { id: 'nord', label: 'Nord', swatch: '#88c0d0', themeColor: '#2e3440' },
  { id: 'midnight', label: 'Midnight', swatch: '#38bdf8', themeColor: '#091024' },
  { id: 'dracula', label: 'Dracula', swatch: '#bd93f9', themeColor: '#282a36' },
  { id: 'coffee', label: 'Кофейная', swatch: '#6f4e37', themeColor: '#211915' },
  { id: 'light-coffee', label: 'Светло-кофейная', swatch: '#d4a373', themeColor: '#f5ebe0' },
];

export const FONT_SCALES: Array<{ id: FontScale; label: string; rootPx: number }> = [
  { id: 'sm', label: 'S', rootPx: 14 },
  { id: 'md', label: 'M', rootPx: 16 },
  { id: 'lg', label: 'L', rootPx: 18 },
  { id: 'xl', label: 'XL', rootPx: 20 },
];

export const FONT_FAMILIES: Array<{
  id: FontFamilyId;
  label: string;
  short: string;
  css: string;
}> = [
  { id: 'open-sans', label: 'Open Sans', short: 'O', css: '"Open Sans", system-ui, -apple-system, sans-serif' },
  { id: 'inter', label: 'Inter', short: 'I', css: '"Inter", system-ui, sans-serif' },
  { id: 'roboto', label: 'Roboto', short: 'R', css: '"Roboto", system-ui, sans-serif' },
  { id: 'montserrat', label: 'Montserrat', short: 'M', css: '"Montserrat", system-ui, sans-serif' },
  { id: 'nunito', label: 'Nunito', short: 'N', css: '"Nunito", system-ui, sans-serif' },
  { id: 'lato', label: 'Lato', short: 'L', css: '"Lato", system-ui, sans-serif' },
  { id: 'jetbrains-mono', label: 'JetBrains Mono', short: 'J', css: '"JetBrains Mono", ui-monospace, monospace' },
  { id: 'playfair', label: 'Playfair Display', short: 'P', css: '"Playfair Display", Georgia, serif' },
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
  fontFamily: 'open-sans',
  language: 'ru',
  micDeviceId: 'default',
};
