import type { ThemeMode, UiLanguage } from './types';

export interface UiTranslations {
  openSettings: string;
  closeSettings: string;
  lessonSettings: string;
  instructor: string;
  student: string;
  voice: string;
  speed: string;
  pitch: string;
  profile: string;
  general: string;
  schoolGrades: string;
  practiceMode: string;
  enRuSources: string;
  gradeLabel: string;
  gradeTopics: (grade: number) => string;
  gradeGrammar: (grade: number) => string;
  levelMax3: string;
  a0Hint: string;
  tenses: string;
  topics: string;
  strictness: string;
  restart: string;
  pause: string;
  resume: string;
  readyTitle: string;
  startSession: string;
  teacherSpeaker: string;
  studentSpeaker: string;
  dialogueAria: string;
  restartChat: string;
  fontFamilyTitle: (name: string) => string;
  fontSizeTitle: (size: string) => string;
  themeTitle: (name: string) => string;
  languageTitle: (name: string) => string;
  strictnessLevels: Record<number, string>;
  themes: Record<ThemeMode, string>;
  microphone: string;
  micAuto: string;
  refreshMics: string;
  findMics: string;
  testMic: string;
  stopTestMic: string;
  micNotFoundHint: string;
}

const TRANSLATIONS: Record<UiLanguage, UiTranslations> = {
  ru: {
    openSettings: 'Открыть настройки',
    closeSettings: 'Закрыть меню',
    lessonSettings: 'Настройки урока',
    instructor: 'Тренер',
    student: 'Ученик',
    voice: 'Голос',
    speed: 'Скорость',
    pitch: 'Тон',
    profile: 'Профиль',
    general: 'Общий',
    schoolGrades: 'Школа 1–11',
    practiceMode: 'Режим практики',
    enRuSources: 'Источники (EN → RU)',
    gradeLabel: 'Класс',
    gradeTopics: (grade) => `Темы ${grade} класса`,
    gradeGrammar: (grade) => `Грамматика ${grade} класса`,
    levelMax3: 'Уровень (макс. 3)',
    a0Hint: 'A0: базовые',
    tenses: 'Времена',
    topics: 'Темы',
    strictness: 'Строгость',
    restart: 'Рестарт',
    pause: 'Пауза',
    resume: 'Продолжить',
    readyTitle: 'Готовы к тренировке',
    startSession: 'Начать занятие',
    teacherSpeaker: 'Тренер',
    studentSpeaker: 'Вы',
    dialogueAria: 'Индикатор диалога',
    restartChat: 'Рестарт чата',
    fontFamilyTitle: (name) => `Шрифт: ${name} (нажмите для смены)`,
    fontSizeTitle: (size) => `Размер шрифта: ${size} (нажмите для смены)`,
    themeTitle: (name) => `Тема: ${name} (нажмите для смены)`,
    languageTitle: (name) => `Язык: ${name} (EN / RU / ES)`,
    strictnessLevels: {
      1: 'Мягкая',
      2: 'Умеренная',
      3: 'Строгая',
      4: 'Высокая',
      5: 'Экзамен',
    },
    themes: {
      dark: 'Тёмная',
      light: 'Светлая',
      monokai: 'Monokai',
      nord: 'Nord',
      midnight: 'Midnight',
      dracula: 'Dracula',
      coffee: 'Кофейная',
      'light-coffee': 'Светло-кофейная',
    },
    microphone: 'Микрофон',
    micAuto: 'Авто (по умолчанию)',
    refreshMics: 'Обновить список микрофонов',
    findMics: 'Найти микрофоны',
    testMic: 'Тест',
    stopTestMic: 'Стоп',
    micNotFoundHint: 'Микрофон не выбран или ещё не разрешён',
  },
  en: {
    openSettings: 'Open settings',
    closeSettings: 'Close menu',
    lessonSettings: 'Lesson Settings',
    instructor: 'Tutor',
    student: 'Student',
    voice: 'Voice',
    speed: 'Speed',
    pitch: 'Pitch',
    profile: 'Profile',
    general: 'General',
    schoolGrades: 'School 1–11',
    practiceMode: 'Practice Mode',
    enRuSources: 'Sources (EN → RU)',
    gradeLabel: 'Grade',
    gradeTopics: (grade) => `Grade ${grade} Topics`,
    gradeGrammar: (grade) => `Grade ${grade} Grammar`,
    levelMax3: 'Level (max 3)',
    a0Hint: 'A0: starter',
    tenses: 'Tenses',
    topics: 'Topics',
    strictness: 'Strictness',
    restart: 'Restart',
    pause: 'Pause',
    resume: 'Resume',
    readyTitle: 'Ready to practice',
    startSession: 'Start Session',
    teacherSpeaker: 'Tutor',
    studentSpeaker: 'You',
    dialogueAria: 'Dialogue level indicator',
    restartChat: 'Restart chat',
    fontFamilyTitle: (name) => `Font: ${name} (click to cycle)`,
    fontSizeTitle: (size) => `Font size: ${size} (click to cycle)`,
    themeTitle: (name) => `Theme: ${name} (click to cycle)`,
    languageTitle: (name) => `Language: ${name} (EN / RU / ES)`,
    strictnessLevels: {
      1: 'Gentle',
      2: 'Moderate',
      3: 'Strict',
      4: 'High',
      5: 'Exam',
    },
    themes: {
      dark: 'Dark',
      light: 'Light',
      monokai: 'Monokai',
      nord: 'Nord',
      midnight: 'Midnight',
      dracula: 'Dracula',
      coffee: 'Coffee',
      'light-coffee': 'Light Coffee',
    },
    microphone: 'Microphone',
    micAuto: 'Auto (System default)',
    refreshMics: 'Refresh microphone list',
    findMics: 'Find mics',
    testMic: 'Test',
    stopTestMic: 'Stop',
    micNotFoundHint: 'No microphone selected or permission needed',
  },
  es: {
    openSettings: 'Abrir ajustes',
    closeSettings: 'Cerrar menú',
    lessonSettings: 'Ajustes de la clase',
    instructor: 'Tutor',
    student: 'Estudiante',
    voice: 'Voz',
    speed: 'Velocidad',
    pitch: 'Tono',
    profile: 'Perfil',
    general: 'General',
    schoolGrades: 'Escuela 1–11',
    practiceMode: 'Modo de práctica',
    enRuSources: 'Fuentes (EN → RU)',
    gradeLabel: 'Curso',
    gradeTopics: (grade) => `Temas del curso ${grade}`,
    gradeGrammar: (grade) => `Gramática del curso ${grade}`,
    levelMax3: 'Nivel (máx. 3)',
    a0Hint: 'A0: inicial',
    tenses: 'Tiempos',
    topics: 'Temas',
    strictness: 'Exigencia',
    restart: 'Reiniciar',
    pause: 'Pausa',
    resume: 'Reanudar',
    readyTitle: 'Listo para practicar',
    startSession: 'Iniciar sesión',
    teacherSpeaker: 'Tutor',
    studentSpeaker: 'Tú',
    dialogueAria: 'Indicador de diálogo',
    restartChat: 'Reiniciar chat',
    fontFamilyTitle: (name) => `Fuente: ${name} (clic para cambiar)`,
    fontSizeTitle: (size) => `Tamaño: ${size} (clic para cambiar)`,
    themeTitle: (name) => `Tema: ${name} (clic para cambiar)`,
    languageTitle: (name) => `Idioma: ${name} (EN / RU / ES)`,
    strictnessLevels: {
      1: 'Suave',
      2: 'Moderada',
      3: 'Estricta',
      4: 'Alta',
      5: 'Examen',
    },
    themes: {
      dark: 'Oscuro',
      light: 'Claro',
      monokai: 'Monokai',
      nord: 'Nord',
      midnight: 'Midnight',
      dracula: 'Dracula',
      coffee: 'Café',
      'light-coffee': 'Café claro',
    },
    microphone: 'Micrófono',
    micAuto: 'Auto (sistema)',
    refreshMics: 'Actualizar lista de micrófonos',
    findMics: 'Buscar micrófonos',
    testMic: 'Probar',
    stopTestMic: 'Parar',
    micNotFoundHint: 'Micrófono no detectado o requiere permiso',
  },
};

export function getTranslations(lang: UiLanguage): UiTranslations {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.ru;
}
