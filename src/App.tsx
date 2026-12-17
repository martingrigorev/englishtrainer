/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import Cookies from 'js-cookie';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mic,
  MicOff,
  RotateCcw,
  Pause,
  Play,
  Volume2,
  MessageSquare,
  GraduationCap,
  BookOpen,
  Languages,
  FileText,
  Quote,
  Moon,
  Sun,
  Code2,
  Snowflake,
  Sparkles,
  Ghost,
  Coffee,
  Croissant,
  Menu,
  X,
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useGeminiLive } from './hooks/useGeminiLive';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import {
  DEFAULT_SETTINGS,
  ENGLISH_LEVELS,
  EN_RU_SOURCES,
  FONT_FAMILIES,
  FONT_SCALES,
  PRACTICE_MODES,
  TENSES,
  THEMES,
  TOPICS,
  UI_LANGUAGES,
  VOICES,
} from './constants';
import { SCHOOL_CURRICULUM, SCHOOL_GRADES } from './curriculum';
import { getTranslations } from './i18n';
import {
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

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = Cookies.get('english_trainer_settings');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppSettings>;
        const validGrade =
          typeof parsed.grade === 'number' && parsed.grade >= 1 && parsed.grade <= 11
            ? Math.round(parsed.grade)
            : DEFAULT_SETTINGS.grade;
        const allowedGradeTopics = new Set([
          'General',
          ...(SCHOOL_CURRICULUM[validGrade]?.topics ?? []),
        ]);
        const validSchoolTopics = Array.isArray(parsed.schoolTopics)
          ? parsed.schoolTopics.filter(
              (t): t is string => typeof t === 'string' && allowedGradeTopics.has(t)
            )
          : [];
        const allowedGradeGrammar = new Set([
          'General',
          ...(SCHOOL_CURRICULUM[validGrade]?.grammar ?? []),
        ]);
        const validSchoolGrammar = Array.isArray(parsed.schoolGrammar)
          ? parsed.schoolGrammar.filter(
              (g): g is string => typeof g === 'string' && allowedGradeGrammar.has(g)
            )
          : [];
        const validLevels = Array.isArray(parsed.levels)
          ? parsed.levels.filter((l): l is EnglishLevel => ENGLISH_LEVELS.includes(l))
          : [];
        const validTenses = Array.isArray(parsed.tenses)
          ? parsed.tenses.filter((t): t is Tense => TENSES.includes(t))
          : [];
        const validTopics = Array.isArray(parsed.topics)
          ? parsed.topics.filter((t): t is string => TOPICS.includes(t))
          : [];
        const validEnRuSources = Array.isArray(parsed.enRuSources)
          ? parsed.enRuSources.filter((s): s is EnRuSource => EN_RU_SOURCES.includes(s))
          : [];

        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          mode: parsed.mode === 'school' ? 'school' : 'general',
          practiceMode: PRACTICE_MODES.some((m) => m.id === parsed.practiceMode)
            ? (parsed.practiceMode as PracticeMode)
            : DEFAULT_SETTINGS.practiceMode,
          enRuSources:
            validEnRuSources.length > 0 ? validEnRuSources : DEFAULT_SETTINGS.enRuSources,
          grade: validGrade,
          schoolTopics:
            validSchoolTopics.length > 0 && !validSchoolTopics.includes('General')
              ? validSchoolTopics
              : ['General'],
          schoolGrammar:
            validSchoolGrammar.length > 0 && !validSchoolGrammar.includes('General')
              ? validSchoolGrammar
              : ['General'],
          levels: validLevels.length > 0 ? validLevels : DEFAULT_SETTINGS.levels,
          tenses: validTenses.length > 0 ? validTenses : DEFAULT_SETTINGS.tenses,
          topics: validTopics.length > 0 ? validTopics : DEFAULT_SETTINGS.topics,
          strictness:
            typeof parsed.strictness === 'number' && parsed.strictness >= 1 && parsed.strictness <= 5
              ? Math.round(parsed.strictness)
              : DEFAULT_SETTINGS.strictness,
          theme: THEMES.some((t) => t.id === parsed.theme)
            ? (parsed.theme as ThemeMode)
            : DEFAULT_SETTINGS.theme,
          fontScale: FONT_SCALES.some((f) => f.id === parsed.fontScale)
            ? (parsed.fontScale as FontScale)
            : DEFAULT_SETTINGS.fontScale,
          fontFamily: FONT_FAMILIES.some((f) => f.id === parsed.fontFamily)
            ? (parsed.fontFamily as FontFamilyId)
            : DEFAULT_SETTINGS.fontFamily,
          language: UI_LANGUAGES.some((l) => l.id === parsed.language)
            ? (parsed.language as UiLanguage)
            : DEFAULT_SETTINGS.language,
          micDeviceId:
            typeof parsed.micDeviceId === 'string' && parsed.micDeviceId.trim().length > 0
              ? parsed.micDeviceId
              : DEFAULT_SETTINGS.micDeviceId,
        };
      }
    } catch {
      // Ignore malformed cookie
    }
    return DEFAULT_SETTINGS;
  });

  const [isPaused, setIsPaused] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const {
    isConnected,
    messages,
    setMessages,
    isRecording,
    studentLevel,
    teacherLevel,
    audioInputDevices,
    rawMicCount,
    windowsDevices,
    isTestingMic,
    testMicLevel,
    micDiagnostic,
    probeAndRefreshMicrophones,
    toggleMicTest,
    connect,
    disconnect,
  } = useGeminiLive(settings, isPaused);

  useEffect(() => {
    Cookies.set('english_trainer_settings', JSON.stringify(settings), { expires: 365 });
  }, [settings]);

  // Apply theme attribute & mobile browser theme-color
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    const themeObj = THEMES.find((t) => t.id === settings.theme) ?? THEMES[0];
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', themeObj.themeColor);
    }
  }, [settings.theme]);

  // Apply root font size
  useEffect(() => {
    const scaleObj = FONT_SCALES.find((f) => f.id === settings.fontScale) ?? FONT_SCALES[1];
    document.documentElement.style.fontSize = `${scaleObj.rootPx}px`;
  }, [settings.fontScale]);

  // Apply font family globally (Open Sans default)
  useEffect(() => {
    const familyObj =
      FONT_FAMILIES.find((f) => f.id === settings.fontFamily) ?? FONT_FAMILIES[0];
    document.documentElement.style.setProperty('--app-font-family', familyObj.css);
  }, [settings.fontFamily]);

  // Update HTML lang attribute
  useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);

  const cycleLanguage = () => {
    setSettings((prev) => {
      const idx = UI_LANGUAGES.findIndex((l) => l.id === prev.language);
      const next = UI_LANGUAGES[(idx + 1) % UI_LANGUAGES.length];
      return { ...prev, language: next.id };
    });
  };

  const cycleFontFamily = () => {
    setSettings((prev) => {
      const idx = FONT_FAMILIES.findIndex((f) => f.id === prev.fontFamily);
      const next = FONT_FAMILIES[(idx + 1) % FONT_FAMILIES.length];
      return { ...prev, fontFamily: next.id };
    });
  };

  const cycleFontScale = () => {
    setSettings((prev) => {
      const idx = FONT_SCALES.findIndex((f) => f.id === prev.fontScale);
      const next = FONT_SCALES[(idx + 1) % FONT_SCALES.length];
      return { ...prev, fontScale: next.id };
    });
  };

  const cycleTheme = () => {
    setSettings((prev) => {
      const idx = THEMES.findIndex((t) => t.id === prev.theme);
      const next = THEMES[(idx + 1) % THEMES.length];
      return { ...prev, theme: next.id };
    });
  };

  const toggleLevel = (level: EnglishLevel) => {
    setSettings((prev) => {
      const newLevels = prev.levels.includes(level)
        ? prev.levels.filter((l) => l !== level)
        : [...prev.levels, level].slice(-3);
      return { ...prev, levels: newLevels.length > 0 ? newLevels : [level] };
    });
  };

  const toggleTense = (tense: Tense) => {
    setSettings((prev) => {
      const newTenses = prev.tenses.includes(tense)
        ? prev.tenses.filter((t) => t !== tense)
        : [...prev.tenses, tense];
      return { ...prev, tenses: newTenses.length > 0 ? newTenses : [tense] };
    });
  };

  const toggleTopic = (topic: string) => {
    setSettings((prev) => {
      const newTopics = prev.topics.includes(topic)
        ? prev.topics.filter((t) => t !== topic)
        : [...prev.topics, topic];
      return { ...prev, topics: newTopics.length > 0 ? newTopics : [topic] };
    });
  };

  const toggleSchoolTopic = (topic: string) => {
    setSettings((prev) => {
      if (topic === 'General') {
        return { ...prev, schoolTopics: ['General'] };
      }
      const withoutGeneral = prev.schoolTopics.filter((t) => t !== 'General');
      const next = withoutGeneral.includes(topic)
        ? withoutGeneral.filter((t) => t !== topic)
        : [...withoutGeneral, topic];
      return { ...prev, schoolTopics: next.length > 0 ? next : ['General'] };
    });
  };

  const toggleSchoolGrammar = (grammarItem: string) => {
    setSettings((prev) => {
      if (grammarItem === 'General') {
        return { ...prev, schoolGrammar: ['General'] };
      }
      const withoutGeneral = prev.schoolGrammar.filter((g) => g !== 'General');
      const next = withoutGeneral.includes(grammarItem)
        ? withoutGeneral.filter((g) => g !== grammarItem)
        : [...withoutGeneral, grammarItem];
      return { ...prev, schoolGrammar: next.length > 0 ? next : ['General'] };
    });
  };

  const toggleEnRuSource = (source: EnRuSource) => {
    setSettings((prev) => {
      const next = prev.enRuSources.includes(source)
        ? prev.enRuSources.filter((s) => s !== source)
        : [...prev.enRuSources, source];
      return { ...prev, enRuSources: next.length > 0 ? next : [source] };
    });
  };

  const handleStart = () => {
    setIsPaused(false);
    setIsSidebarOpen(false);
    void connect();
  };

  const handleRestart = () => {
    disconnect();
    setIsPaused(false);
    setIsSidebarOpen(false);
    setMessages([]);
    setTimeout(() => {
      void connect();
    }, 300);
  };

  // Chat Log Auto-scroll
  const chatContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const t = getTranslations(settings.language);
  const currentGradeProgram = SCHOOL_CURRICULUM[settings.grade] ?? SCHOOL_CURRICULUM[1];
  const showTensesControl =
    settings.mode === 'general' &&
    settings.practiceMode === 'translation' &&
    settings.levels.some((l) => l !== 'A0');

  const currentLangMeta = UI_LANGUAGES.find((l) => l.id === settings.language) ?? UI_LANGUAGES[0];
  const currentFontFamilyMeta =
    FONT_FAMILIES.find((f) => f.id === settings.fontFamily) ?? FONT_FAMILIES[0];
  const currentFontScaleMeta =
    FONT_SCALES.find((f) => f.id === settings.fontScale) ?? FONT_SCALES[1];
  const currentThemeMeta = THEMES.find((th) => th.id === settings.theme) ?? THEMES[0];

  return (
    <div
      style={{ fontFamily: currentFontFamilyMeta.css }}
      className="flex h-[100dvh] w-full bg-[var(--bg-app)] text-[var(--text-primary)] overflow-hidden selection:bg-emerald-500/30 transition-colors duration-200 relative"
    >
      {/* Mobile Drawer Backdrop */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-[1px] md:hidden"
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (Desktop static / Mobile slide-over drawer) */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-[85vw] max-w-[340px] md:static md:z-auto md:w-[340px] xl:w-[370px] shrink-0 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] transition-transform duration-200 ease-out md:translate-x-0',
          isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        )}
      >
        {/* Top Compact Voice Section */}
        <div className="border-b border-[var(--border-subtle)] px-4 py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[1.5px] text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <Volume2 size={13} />
              <span>{t.lessonSettings}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              aria-label={t.closeSettings}
              className="md:hidden p-1 -mr-1 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
            >
              <X size={14} />
            </button>
          </div>

          {/* Compact Dual Voice Indicators */}
          <div className="flex items-center justify-around py-0.5">
            <div className="flex items-center gap-2.5">
              <div className="relative w-10 h-10 flex items-center justify-center">
                <motion.div
                  animate={{
                    scale: 1 + teacherLevel * 0.9,
                    opacity: isConnected ? 0.85 : 0.2,
                  }}
                  transition={{ duration: 0.08 }}
                  className={cn(
                    'absolute inset-0 rounded-full blur-md',
                    isConnected ? 'bg-blue-500/40' : 'bg-transparent'
                  )}
                />
                <motion.div
                  animate={{ scale: 1 + teacherLevel * 0.25 }}
                  transition={{ duration: 0.08 }}
                  className={cn(
                    'relative w-9 h-9 rounded-full border border-dashed flex items-center justify-center',
                    isConnected
                      ? 'border-blue-500/60 bg-blue-500/10'
                      : 'border-[var(--border-strong)] bg-[var(--bg-control)]'
                  )}
                >
                  <Volume2
                    size={15}
                    className={isConnected ? 'text-[var(--accent-blue)]' : 'text-[var(--text-muted)]'}
                  />
                </motion.div>
              </div>
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {t.instructor}
              </span>
            </div>

            <div className="h-6 w-px bg-[var(--border-subtle)]" />

            <div className="flex items-center gap-2.5">
              <div className="relative w-10 h-10 flex items-center justify-center">
                <motion.div
                  animate={{
                    scale: 1 + studentLevel * 0.9,
                    opacity: isConnected && !isPaused ? 0.85 : 0.2,
                  }}
                  transition={{ duration: 0.08 }}
                  className={cn(
                    'absolute inset-0 rounded-full blur-md',
                    isConnected && !isPaused ? 'bg-emerald-500/40' : 'bg-transparent'
                  )}
                />
                <motion.div
                  animate={{ scale: 1 + studentLevel * 0.25 }}
                  transition={{ duration: 0.08 }}
                  className={cn(
                    'relative w-9 h-9 rounded-full border border-dashed flex items-center justify-center',
                    isConnected && !isPaused
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-[var(--border-strong)] bg-[var(--bg-control)]'
                  )}
                >
                  {isRecording ? (
                    <Mic size={15} className="text-[var(--accent-emerald)]" />
                  ) : (
                    <MicOff size={15} className="text-[var(--text-muted)]" />
                  )}
                </motion.div>
              </div>
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {t.student}
              </span>
            </div>
          </div>

          {/* Voice Model & Speed / Pitch */}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between gap-2.5">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] shrink-0">
                {t.voice}
              </label>
              <select
                value={settings.voice}
                onChange={(e) => setSettings({ ...settings, voice: e.target.value })}
                className="flex-1 bg-[var(--bg-control)] border border-[var(--border-strong)] rounded px-2 py-1 text-xs focus:outline-none focus:border-[var(--accent-emerald)]"
              >
                {VOICES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] shrink-0">
                  {t.microphone}
                </label>
                <select
                  value={settings.micDeviceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSettings({ ...settings, micDeviceId: nextId });
                    if (isConnected) {
                      setTimeout(() => {
                        handleRestart();
                      }, 50);
                    }
                  }}
                  className="flex-1 min-w-0 bg-[var(--bg-control)] border border-[var(--border-strong)] rounded px-2 py-1 text-xs focus:outline-none focus:border-[var(--accent-emerald)]"
                >
                  <option value="default">{t.micAuto}</option>
                  {audioInputDevices.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label}
                    </option>
                  ))}
                  {audioInputDevices.length === 0 && rawMicCount === 0 && windowsDevices.length > 0 && (
                    <option value="" disabled>
                      Windows: {windowsDevices[0]}
                    </option>
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => void probeAndRefreshMicrophones()}
                  title={t.findMics}
                  aria-label={t.findMics}
                  className="px-2 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] text-[10px] font-bold shrink-0"
                >
                  <RotateCcw size={11} />
                </button>
                {!isConnected && (
                  <button
                    type="button"
                    onClick={() => void toggleMicTest()}
                    className={cn(
                      'px-2 py-1 rounded border text-[10px] font-bold uppercase tracking-wider shrink-0 transition-colors',
                      isTestingMic
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {isTestingMic ? t.stopTestMic : t.testMic}
                  </button>
                )}
              </div>
              {isTestingMic && (
                <div className="h-1.5 w-full rounded-full bg-[var(--bg-control)] overflow-hidden border border-[var(--border-subtle)]">
                  <div
                    className="h-full bg-[var(--accent-emerald)] transition-[width] duration-75"
                    style={{ width: `${Math.min(100, testMicLevel * 100)}%` }}
                  />
                </div>
              )}
              {micDiagnostic && (
                <p className="text-[10px] leading-snug text-[var(--error-text)]">
                  {micDiagnostic}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.speed}: {settings.speed}x
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={settings.speed}
                  onChange={(e) =>
                    setSettings({ ...settings, speed: parseFloat(e.target.value) })
                  }
                  className="accent-emerald-500 h-1 bg-[var(--bg-control)] rounded-lg appearance-none cursor-pointer"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.pitch}: {settings.pitch}x
                </label>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={settings.pitch}
                  onChange={(e) =>
                    setSettings({ ...settings, pitch: parseFloat(e.target.value) })
                  }
                  className="accent-emerald-500 h-1 bg-[var(--bg-control)] rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Simplified Scrollable Settings */}
        <div className="flex-1 px-4 py-3.5 flex flex-col gap-3.5 overflow-y-auto custom-scrollbar">
          {/* Profile Toggle */}
          <div className="space-y-1.5">
            <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
              {t.profile}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSettings({ ...settings, mode: 'general' })}
                className={cn(
                  'flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-[10px] font-bold uppercase tracking-wider border transition-all',
                  settings.mode === 'general'
                    ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                    : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                <Languages size={12} />
                <span>{t.general}</span>
              </button>
              <button
                type="button"
                onClick={() => setSettings({ ...settings, mode: 'school' })}
                className={cn(
                  'flex items-center justify-center gap-1.5 py-1.5 px-2 rounded text-[10px] font-bold uppercase tracking-wider border transition-all',
                  settings.mode === 'school'
                    ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                    : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                )}
              >
                <GraduationCap size={12} />
                <span>{t.schoolGrades}</span>
              </button>
            </div>
          </div>

          {/* Training Focus */}
          <div className="space-y-1.5">
            <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
              {t.practiceMode}
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {PRACTICE_MODES.map((modeItem) => {
                const isActive = settings.practiceMode === modeItem.id;
                return (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() => setSettings({ ...settings, practiceMode: modeItem.id })}
                    title={modeItem.hint}
                    className={cn(
                      'flex items-center gap-1.5 py-1.5 px-2 rounded border transition-all text-left text-[10px] font-bold uppercase tracking-wider',
                      isActive
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {modeItem.id === 'translation' && <MessageSquare size={11} />}
                    {modeItem.id === 'vocabulary' && <BookOpen size={11} />}
                    {modeItem.id === 'en_ru_passage' && <FileText size={11} />}
                    {modeItem.id === 'idioms' && <Quote size={11} />}
                    <span className="truncate">{modeItem.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* EN -> RU Source Categories */}
          {settings.practiceMode === 'en_ru_passage' && (
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                {t.enRuSources}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {EN_RU_SOURCES.map((source) => (
                  <button
                    key={source}
                    type="button"
                    onClick={() => toggleEnRuSource(source)}
                    className={cn(
                      'px-2 py-1 rounded text-[9px] font-bold border transition-all',
                      settings.enRuSources.includes(source)
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {source}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* School Grade 1-11 OR CEFR Levels */}
          {settings.mode === 'school' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.gradeLabel}
                </label>
                <span className="text-[9px] font-bold text-[var(--accent-emerald)]">
                  {currentGradeProgram.cefr}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {SCHOOL_GRADES.map((gradeNum) => (
                  <button
                    key={gradeNum}
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        grade: gradeNum,
                        schoolTopics: ['General'],
                        schoolGrammar: ['General'],
                      })
                    }
                    className={cn(
                      'py-1.5 rounded text-[10px] font-bold border transition-all',
                      settings.grade === gradeNum
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {gradeNum}
                  </button>
                ))}
              </div>
              <div className="p-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[10px] leading-snug text-[var(--text-muted)]">
                <span className="font-bold text-[var(--text-primary)]">{currentGradeProgram.title}: </span>
                <span>{currentGradeProgram.goal}</span>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.gradeTopics(settings.grade)}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {['General', ...currentGradeProgram.topics].map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => toggleSchoolTopic(topic)}
                      className={cn(
                        'px-2 py-1 rounded text-[9px] border transition-all text-left',
                        settings.schoolTopics.includes(topic)
                          ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                          : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.gradeGrammar(settings.grade)}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {['General', ...currentGradeProgram.grammar].map((grammarItem) => (
                    <button
                      key={grammarItem}
                      type="button"
                      onClick={() => toggleSchoolGrammar(grammarItem)}
                      className={cn(
                        'px-2 py-1 rounded text-[9px] border transition-all text-left leading-snug',
                        settings.schoolGrammar.includes(grammarItem)
                          ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                          : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      {grammarItem}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t.levelMax3}
                </label>
                {settings.levels.includes('A0') && (
                  <span className="text-[9px] text-[var(--accent-emerald)]">{t.a0Hint}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ENGLISH_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => toggleLevel(level)}
                    className={cn(
                      'px-2.5 py-1 rounded text-[10px] font-bold border transition-all',
                      settings.levels.includes(level)
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tenses */}
          {showTensesControl && (
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                {t.tenses}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {TENSES.map((tense) => (
                  <button
                    key={tense}
                    type="button"
                    onClick={() => toggleTense(tense)}
                    className={cn(
                      'px-2 py-1 rounded text-[9px] border transition-all',
                      settings.tenses.includes(tense)
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    {tense}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Topics */}
          <div className="space-y-1.5">
            <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
              {t.topics}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => toggleTopic(topic)}
                  className={cn(
                    'px-2 py-1 rounded text-[9px] border transition-all',
                    settings.topics.includes(topic)
                      ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                      : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  )}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          {/* Strictness */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                {t.strictness}
              </label>
              <span className="text-[10px] font-bold text-[var(--accent-emerald)]">
                {settings.strictness}/5 · {t.strictnessLevels[settings.strictness] ?? t.strictnessLevels[3]}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="5"
              step="1"
              value={settings.strictness}
              onChange={(e) =>
                setSettings({ ...settings, strictness: parseInt(e.target.value, 10) })
              }
              className="w-full accent-emerald-500 h-1.5 bg-[var(--bg-control)] rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>

        {/* Pinned Sidebar Actions */}
        <div className="p-3.5 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-2 bg-[var(--bg-panel)]">
          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center justify-center gap-1.5 bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-strong)] py-2 rounded text-[10px] uppercase tracking-widest transition-colors"
          >
            <RotateCcw size={13} />
            {t.restart}
          </button>
          <button
            type="button"
            onClick={() => isConnected && setIsPaused(!isPaused)}
            disabled={!isConnected}
            className={cn(
              'flex items-center justify-center gap-1.5 border py-2 rounded text-[10px] uppercase tracking-widest transition-colors disabled:opacity-40 disabled:cursor-not-allowed',
              isPaused
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:bg-[var(--bg-control-hover)]'
            )}
          >
            {isPaused ? <Play size={13} /> : <Pause size={13} />}
            {isPaused ? t.resume : t.pause}
          </button>
        </div>
      </aside>

      {/* Main Chat Container */}
      <main className="flex-1 flex flex-col bg-[var(--bg-app)] relative min-w-0">
        {/* Clean Minimal Single Header — Click-cycle Icon Controls Only (Zero Dropdowns) */}
        <header className="h-12 border-b border-[var(--border-subtle)] px-3 sm:px-5 flex items-center justify-between gap-2 bg-[var(--bg-header)] backdrop-blur-md z-20 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label={t.openSettings}
              className="md:hidden p-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] shrink-0"
            >
              <Menu size={16} />
            </button>
            <h1 className="text-xs sm:text-sm font-bold tracking-[2px] uppercase truncate">
              English Trainer
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton />

            {/* Language Cycle Button (RU / EN / ES) */}
            <button
              type="button"
              onClick={cycleLanguage}
              aria-label={t.languageTitle(currentLangMeta.label)}
              title={t.languageTitle(currentLangMeta.label)}
              className="w-8 h-8 flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors text-[11px] font-bold tracking-tight"
            >
              {currentLangMeta.code}
            </button>

            {/* Font Family Cycle Button (First Letter of 8 Fonts, Default Open Sans) */}
            <button
              type="button"
              onClick={cycleFontFamily}
              aria-label={t.fontFamilyTitle(currentFontFamilyMeta.label)}
              title={t.fontFamilyTitle(currentFontFamilyMeta.label)}
              style={{ fontFamily: currentFontFamilyMeta.css }}
              className="w-8 h-8 flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors text-sm font-bold"
            >
              {currentFontFamilyMeta.short}
            </button>

            {/* Font Size Cycle Button (S / M / L / XL) */}
            <button
              type="button"
              onClick={cycleFontScale}
              aria-label={t.fontSizeTitle(currentFontScaleMeta.label)}
              title={t.fontSizeTitle(currentFontScaleMeta.label)}
              className="w-8 h-8 flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors text-[11px] font-bold"
            >
              {currentFontScaleMeta.label}
            </button>

            {/* Theme Cycle Button (Symbolic Theme Icon + Accent Dot) */}
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={t.themeTitle(t.themes[settings.theme])}
              title={t.themeTitle(t.themes[settings.theme])}
              className="w-8 h-8 flex items-center justify-center rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] transition-colors relative"
            >
              {settings.theme === 'dark' && <Moon size={15} />}
              {settings.theme === 'light' && <Sun size={15} />}
              {settings.theme === 'monokai' && <Code2 size={15} />}
              {settings.theme === 'nord' && <Snowflake size={15} />}
              {settings.theme === 'midnight' && <Sparkles size={15} />}
              {settings.theme === 'dracula' && <Ghost size={15} />}
              {settings.theme === 'coffee' && <Coffee size={15} />}
              {settings.theme === 'light-coffee' && <Croissant size={15} />}
              <span
                className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border border-[var(--bg-panel)]"
                style={{ backgroundColor: currentThemeMeta.swatch }}
              />
            </button>
          </div>
        </header>

        {/* Full-Height Chat Log */}
        <div
          ref={chatContainerRef}
          className="flex-1 min-h-0 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5 space-y-3.5 sm:space-y-4 custom-scrollbar"
        >
          <AnimatePresence initial={false}>
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] space-y-4 text-center px-4">
                <MessageSquare size={40} strokeWidth={1.2} className="opacity-70" />
                <p className="text-xs uppercase tracking-[2px] opacity-80">
                  {t.readyTitle}
                </p>
                {!isConnected && (
                  <>
                    <button
                      type="button"
                      onClick={handleStart}
                      className="px-6 py-2.5 bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)] text-[var(--accent-emerald)] rounded-lg hover:opacity-90 transition-all text-xs uppercase tracking-widest font-bold"
                    >
                      {t.startSession}
                    </button>

                    {/* Quick Microphone Selector & Live Tester */}
                    <div className="w-full max-w-md pt-2 space-y-2">
                      <div className="flex items-center gap-1.5 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2">
                        <Mic size={14} className="text-[var(--accent-emerald)] shrink-0" />
                        <select
                          value={settings.micDeviceId}
                          onChange={(e) => setSettings({ ...settings, micDeviceId: e.target.value })}
                          aria-label={t.microphone}
                          className="flex-1 min-w-0 bg-[var(--bg-control)] border border-[var(--border-strong)] rounded px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-emerald)]"
                        >
                          <option value="default">{t.micAuto}</option>
                          {audioInputDevices.map((dev) => (
                            <option key={dev.deviceId} value={dev.deviceId}>
                              {dev.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void probeAndRefreshMicrophones()}
                          title={t.findMics}
                          className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] text-[11px] font-bold shrink-0"
                        >
                          {t.findMics}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleMicTest()}
                          className={cn(
                            'px-2.5 py-1 rounded border text-[11px] font-bold shrink-0 transition-colors',
                            isTestingMic
                              ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                              : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]'
                          )}
                        >
                          {isTestingMic ? t.stopTestMic : t.testMic}
                        </button>
                      </div>
                      {isTestingMic && (
                        <div className="h-1.5 w-full rounded-full bg-[var(--bg-control)] overflow-hidden border border-[var(--border-subtle)]">
                          <div
                            className="h-full bg-[var(--accent-emerald)] transition-[width] duration-75"
                            style={{ width: `${Math.min(100, testMicLevel * 100)}%` }}
                          />
                        </div>
                      )}
                      {micDiagnostic && (
                        <p className="text-[11px] text-[var(--error-text)] leading-snug">
                          {micDiagnostic}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  'flex flex-col gap-1 max-w-[90%] sm:max-w-[82%] md:max-w-[76%]',
                  msg.role === 'teacher' ? 'mr-auto items-start' : 'ml-auto items-end'
                )}
              >
                <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-wider text-[var(--text-muted)] px-0.5">
                  <span>{msg.role === 'teacher' ? t.teacherSpeaker : t.studentSpeaker}</span>
                  <span className="opacity-40">•</span>
                  <span>
                    {new Date(msg.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div
                  className={cn(
                    'px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl text-sm leading-relaxed border',
                    msg.role === 'teacher'
                      ? 'bg-[var(--bubble-teacher-bg)] border-[var(--bubble-teacher-border)] text-[var(--bubble-teacher-text)] rounded-tl-sm'
                      : 'bg-[var(--bubble-student-bg)] border-[var(--bubble-student-border)] text-[var(--bubble-student-text)] rounded-tr-sm'
                  )}
                >
                  <div className="whitespace-pre-wrap">
                    {msg.text.split(/(\[(?:ERROR|CORRECT):.*?\])/).map((part, i) => {
                      if (part.startsWith('[ERROR:') && part.endsWith(']')) {
                        return (
                          <span
                            key={i}
                            className="text-[var(--error-text)] font-bold underline decoration-red-500/50 underline-offset-4"
                          >
                            {part.slice(7, -1)}
                          </span>
                        );
                      }
                      if (part.startsWith('[CORRECT:') && part.endsWith(']')) {
                        return (
                          <span key={i} className="text-[var(--correct-text)] font-bold">
                            {part.slice(9, -1)}
                          </span>
                        );
                      }
                      return part;
                    })}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {/* Minimal Footer: High-Sensitivity Dialogue Activity Bar + Restart Chat Button Only */}
        <footer className="h-14 border-t border-[var(--border-subtle)] px-3 sm:px-5 flex items-center gap-3 bg-[var(--bg-header)] shrink-0">
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className={cn(
                'w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                isRecording
                  ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                  : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)]'
              )}
            >
              {isRecording ? <Mic size={13} className="animate-pulse" /> : <MicOff size={13} />}
            </span>
            <div
              className="h-2.5 flex-1 bg-[var(--bg-control)] rounded-full overflow-hidden relative border border-[var(--border-subtle)]"
              aria-label={t.dialogueAria}
            >
              <motion.div
                animate={{ width: `${Math.min(100, teacherLevel * 100)}%` }}
                transition={{ duration: 0.05, ease: 'linear' }}
                className="h-full bg-[var(--accent-blue)] absolute left-0 top-0 shadow-[0_0_10px_var(--accent-blue)]"
              />
              <motion.div
                animate={{ width: `${Math.min(100, studentLevel * 100)}%` }}
                transition={{ duration: 0.05, ease: 'linear' }}
                className="h-full bg-[var(--accent-emerald)] absolute right-0 top-0 shadow-[0_0_10px_var(--accent-emerald)]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            aria-label={t.restartChat}
            title={t.restartChat}
            className="h-9 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-wider font-bold transition-colors shrink-0"
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">{t.restart}</span>
          </button>
        </footer>
      </main>
      <OfflineIndicator />
    </div>
  );
}
