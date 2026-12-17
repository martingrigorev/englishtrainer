export type EnglishLevel = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type Tense =
  | 'Present Simple'
  | 'Present Continuous'
  | 'Present Perfect'
  | 'Past Simple'
  | 'Past Continuous'
  | 'Future Simple';

export type AppMode = 'general' | 'school';
export type PracticeMode = 'translation' | 'vocabulary' | 'en_ru_passage' | 'idioms';
export type EnRuSource = 'Music' | 'Movies' | 'Books' | 'Philosophy' | 'History';
export type ThemeMode =
  | 'dark'
  | 'light'
  | 'monokai'
  | 'nord'
  | 'midnight'
  | 'dracula'
  | 'coffee'
  | 'light-coffee';
export type FontScale = 'sm' | 'md' | 'lg' | 'xl';
export type UiLanguage = 'ru' | 'en' | 'es';
export type FontFamilyId =
  | 'open-sans'
  | 'inter'
  | 'roboto'
  | 'montserrat'
  | 'nunito'
  | 'lato'
  | 'jetbrains-mono'
  | 'playfair';

export interface AppSettings {
  mode: AppMode;
  practiceMode: PracticeMode;
  enRuSources: EnRuSource[];
  grade: number; // 1-11 for school mode
  schoolTopics: string[]; // 'General' or specific grade curriculum topics
  schoolGrammar: string[]; // 'General' or specific grade grammar structures
  levels: EnglishLevel[];
  tenses: Tense[];
  topics: string[];
  strictness: number; // 1-5
  voice: string;
  speed: number;
  pitch: number;
  theme: ThemeMode;
  fontScale: FontScale;
  fontFamily: FontFamilyId;
  language: UiLanguage;
  micDeviceId: string;
}

export interface ChatMessage {
  id: string;
  role: 'teacher' | 'student';
  text: string;
  timestamp: number;
  isCorrect?: boolean;
  corrections?: string;
}
