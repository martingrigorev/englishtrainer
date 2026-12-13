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
  AlertCircle,
  GraduationCap,
  BookOpen,
  Languages,
  Sun,
  Moon,
  FileText,
  Quote,
  Type as TypeIcon,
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
  FONT_SCALES,
  PRACTICE_MODES,
  TENSES,
  THEMES,
  TOPICS,
  VOICES,
} from './constants';
import { SCHOOL_CURRICULUM, SCHOOL_GRADES } from './curriculum';
import {
  AppSettings,
  EnglishLevel,
  EnRuSource,
  FontScale,
  PracticeMode,
  Tense,
  ThemeMode,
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
          theme: THEMES.some((t) => t.id === parsed.theme)
            ? (parsed.theme as ThemeMode)
            : DEFAULT_SETTINGS.theme,
          fontScale: FONT_SCALES.some((f) => f.id === parsed.fontScale)
            ? (parsed.fontScale as FontScale)
            : DEFAULT_SETTINGS.fontScale,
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
    connect,
    disconnect,
  } = useGeminiLive(settings, isPaused);

  useEffect(() => {
    Cookies.set('english_trainer_settings', JSON.stringify(settings), { expires: 365 });
  }, [settings]);

  // Apply theme & root font size scaling cleanly
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  useEffect(() => {
    const scaleObj = FONT_SCALES.find((f) => f.id === settings.fontScale) ?? FONT_SCALES[1];
    document.documentElement.style.fontSize = `${scaleObj.rootPx}px`;
  }, [settings.fontScale]);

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

  const currentGradeProgram = SCHOOL_CURRICULUM[settings.grade] ?? SCHOOL_CURRICULUM[1];
  const showTensesControl =
    settings.mode === 'general' &&
    settings.practiceMode === 'translation' &&
    settings.levels.some((l) => l !== 'A0');

  const activeSessionBadge =
    settings.mode === 'school'
      ? `School ${settings.grade} кл (${currentGradeProgram.cefr})`
      : settings.levels.join('/');
  const activePracticeMeta =
    PRACTICE_MODES.find((m) => m.id === settings.practiceMode) ?? PRACTICE_MODES[0];

  return (
    <div className="flex h-[100dvh] w-full bg-[var(--bg-app)] text-[var(--text-primary)] font-mono overflow-hidden selection:bg-emerald-500/30 transition-colors duration-200 relative">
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
          'fixed inset-y-0 left-0 z-40 w-[86vw] max-w-[360px] md:static md:z-auto md:w-[360px] xl:w-[390px] shrink-0 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] transition-transform duration-200 ease-out md:translate-x-0',
          isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        )}
      >
        {/* Top Section: Compact Dual Voice Visualizers */}
        <div className="border-b border-[var(--border-subtle)] px-5 py-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[2px] text-[var(--text-muted)]">
            <div className="flex items-center gap-2">
              <Volume2 size={12} />
              <span>Voice Processors</span>
            </div>
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close settings menu"
              className="md:hidden p-1 -mr-1 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)]"
            >
              <X size={14} />
            </button>
          </div>

          <div className="flex w-full justify-around items-center py-1">
            {/* Instructor Visualizer (Left) */}
            <div className="flex flex-col items-center gap-2">
              <div className="relative w-24 h-24 flex items-center justify-center">
                <motion.div
                  animate={{
                    scale: 1 + teacherLevel * 1.8,
                    opacity: isConnected ? 0.9 : 0.25,
                  }}
                  className={cn(
                    'w-16 h-16 rounded-full blur-xl transition-colors duration-500',
                    isConnected ? 'bg-blue-500/40' : 'bg-current/5'
                  )}
                />
                <motion.div
                  animate={{
                    scale: 1 + teacherLevel * 1.35,
                    rotate: isConnected ? 360 : 0,
                  }}
                  transition={{
                    rotate: { duration: 10, repeat: Infinity, ease: 'linear' },
                    scale: { type: 'spring', stiffness: 300, damping: 20 },
                  }}
                  className={cn(
                    'absolute w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center',
                    isConnected ? 'border-blue-500/50' : 'border-[var(--border-strong)]'
                  )}
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full border border-[var(--border-subtle)] flex items-center justify-center',
                      isConnected ? 'bg-blue-500/10' : 'bg-[var(--bg-control)]'
                    )}
                  >
                    <Volume2
                      size={16}
                      className={isConnected ? 'text-[var(--accent-blue)]' : 'text-[var(--text-muted)]'}
                    />
                  </div>
                </motion.div>
              </div>
              <span className="text-[9px] uppercase tracking-widest text-[var(--text-muted)]">
                Instructor
              </span>
            </div>

            {/* Student Visualizer (Right) */}
            <div className="flex flex-col items-center gap-2">
              <div className="relative w-24 h-24 flex items-center justify-center">
                <motion.div
                  animate={{
                    scale: 1 + studentLevel * 1.8,
                    opacity: isConnected && !isPaused ? 0.9 : 0.25,
                  }}
                  className={cn(
                    'w-16 h-16 rounded-full blur-xl transition-colors duration-500',
                    isConnected && !isPaused ? 'bg-emerald-500/40' : 'bg-current/5'
                  )}
                />
                <motion.div
                  animate={{
                    scale: 1 + studentLevel * 1.35,
                    rotate: isConnected && !isPaused ? 360 : 0,
                  }}
                  transition={{
                    rotate: { duration: 10, repeat: Infinity, ease: 'linear' },
                    scale: { type: 'spring', stiffness: 300, damping: 20 },
                  }}
                  className={cn(
                    'absolute w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center',
                    isConnected && !isPaused ? 'border-emerald-500/50' : 'border-[var(--border-strong)]'
                  )}
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full border border-[var(--border-subtle)] flex items-center justify-center',
                      isConnected && !isPaused ? 'bg-emerald-500/10' : 'bg-[var(--bg-control)]'
                    )}
                  >
                    {isRecording ? (
                      <Mic size={16} className="text-[var(--accent-emerald)]" />
                    ) : (
                      <MicOff size={16} className="text-[var(--text-muted)]" />
                    )}
                  </div>
                </motion.div>
              </div>
              <span className="text-[9px] uppercase tracking-widest text-[var(--text-muted)]">
                Student
              </span>
            </div>
          </div>

          {/* Voice Controls */}
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] shrink-0">
                Voice Model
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
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  Speed: {settings.speed}x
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
                  Pitch: {settings.pitch}x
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

        {/* Middle Section: Simplified Configuration */}
        <div className="flex-1 px-5 py-4 flex flex-col gap-4 overflow-y-auto custom-scrollbar">
          {/* Profile Toggle: General vs Kids / School */}
          <div className="space-y-1.5">
            <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
              Program Profile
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
                <span>General</span>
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
                <span>Kids 1–11</span>
              </button>
            </div>
          </div>

          {/* Training Focus: 4 Modes */}
          <div className="space-y-1.5">
            <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
              Training Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PRACTICE_MODES.map((modeItem) => {
                const isActive = settings.practiceMode === modeItem.id;
                return (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() => setSettings({ ...settings, practiceMode: modeItem.id })}
                    title={modeItem.hint}
                    className={cn(
                      'flex flex-col items-start gap-0.5 py-1.5 px-2.5 rounded border transition-all text-left',
                      isActive
                        ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                        : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                      {modeItem.id === 'translation' && <MessageSquare size={11} />}
                      {modeItem.id === 'vocabulary' && <BookOpen size={11} />}
                      {modeItem.id === 'en_ru_passage' && <FileText size={11} />}
                      {modeItem.id === 'idioms' && <Quote size={11} />}
                      <span>{modeItem.label}</span>
                    </div>
                    <span className="text-[9px] opacity-75 leading-tight">{modeItem.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* EN -> RU Source Categories */}
          {settings.practiceMode === 'en_ru_passage' && (
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                EN → RU Sources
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

          {/* School Grade 1-11 Selector OR CEFR Levels */}
          {settings.mode === 'school' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  School Grade (Класс)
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
              <div className="p-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-app)] text-[10px] leading-relaxed text-[var(--text-muted)] space-y-1">
                <div className="font-bold text-[var(--text-primary)]">
                  {currentGradeProgram.title}
                </div>
                <div>{currentGradeProgram.goal}</div>
              </div>

              {/* Per-Grade Curriculum Topics */}
              <div className="space-y-1.5">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  Grade Topics (Темы {settings.grade} класса)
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

              {/* Per-Grade Grammar Structures */}
              <div className="space-y-1.5">
                <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  Grade Grammar (Грамматика {settings.grade} класса)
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
                  English Level (Max 3)
                </label>
                {settings.levels.includes('A0') && (
                  <span className="text-[9px] text-[var(--accent-emerald)]">
                    A0: простые фразы
                  </span>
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

          {/* Tenses (shown only in General + Translation + A1+) */}
          {showTensesControl && (
            <div className="space-y-1.5">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                Tenses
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
              {settings.mode === 'school' ? 'Interest Topics (Доп. темы)' : 'Topics'}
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
            <div className="flex items-center justify-between">
              <label className="text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                Strictness
              </label>
              <span className="text-[10px] font-bold text-[var(--text-primary)]">
                {settings.strictness}/5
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
              className="w-full accent-emerald-500 h-1 bg-[var(--bg-control)] rounded-lg appearance-none cursor-pointer"
            />
          </div>
        </div>

        {/* Pinned Action Buttons */}
        <div className="p-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-2.5 bg-[var(--bg-panel)]">
          <button
            type="button"
            onClick={handleRestart}
            className="flex items-center justify-center gap-2 bg-[var(--bg-control)] hover:bg-[var(--bg-control-hover)] border border-[var(--border-strong)] py-2 rounded text-[10px] uppercase tracking-widest transition-colors"
          >
            <RotateCcw size={13} />
            Restart
          </button>
          <button
            type="button"
            onClick={() => isConnected && setIsPaused(!isPaused)}
            disabled={!isConnected}
            className={cn(
              'flex items-center justify-center gap-2 border py-2 rounded text-[10px] uppercase tracking-widest transition-colors disabled:opacity-40 disabled:cursor-not-allowed',
              isPaused
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)] hover:bg-[var(--bg-control-hover)]'
            )}
          >
            {isPaused ? <Play size={13} /> : <Pause size={13} />}
            {isPaused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </aside>

      {/* Main Content: Full-screen Chat Log */}
      <main className="flex-1 flex flex-col bg-[var(--bg-app)] relative min-w-0">
        {/* Header */}
        <header className="h-12 sm:h-14 border-b border-[var(--border-subtle)] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 bg-[var(--bg-header)] backdrop-blur-md z-10 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open settings menu"
              className="md:hidden p-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-primary)] hover:bg-[var(--bg-control-hover)] shrink-0"
            >
              <Menu size={16} />
            </button>
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h1 className="text-xs sm:text-sm font-bold tracking-[2px] sm:tracking-[3px] uppercase truncate">
              English Trainer
            </h1>
            <span className="hidden md:inline text-[10px] uppercase tracking-wider text-[var(--text-muted)] border-l border-[var(--border-strong)] pl-3 truncate">
              {activeSessionBadge} • {activePracticeMeta.label}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-4 text-[10px] text-[var(--text-muted)] uppercase tracking-wider shrink-0">
            <PWAInstallButton />

            {/* Font Size Selector */}
            <div className="flex items-center gap-0.5 sm:gap-1 border border-[var(--border-strong)] rounded bg-[var(--bg-control)] p-0.5">
              <TypeIcon size={11} className="hidden sm:block mx-1 opacity-70" />
              {FONT_SCALES.map((scale) => (
                <button
                  key={scale.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, fontScale: scale.id })}
                  className={cn(
                    'px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors',
                    settings.fontScale === scale.id
                      ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'hover:text-[var(--text-primary)]'
                  )}
                >
                  {scale.label}
                </button>
              ))}
            </div>

            {/* Theme Selector: Dark / Light / Sepia */}
            <div className="flex items-center gap-0.5 sm:gap-1 border border-[var(--border-strong)] rounded bg-[var(--bg-control)] p-0.5">
              {THEMES.map((themeItem) => (
                <button
                  key={themeItem.id}
                  type="button"
                  onClick={() => setSettings({ ...settings, theme: themeItem.id })}
                  title={themeItem.label}
                  className={cn(
                    'flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors',
                    settings.theme === themeItem.id
                      ? 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)]'
                      : 'hover:text-[var(--text-primary)]'
                  )}
                >
                  {themeItem.id === 'dark' && <Moon size={10} />}
                  {themeItem.id === 'light' && <Sun size={10} />}
                  {themeItem.id === 'sepia' && <FileText size={10} />}
                  <span className="hidden sm:inline">{themeItem.label}</span>
                </button>
              ))}
            </div>

            <div className="hidden lg:flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="opacity-60">Status:</span>
                <span className={isConnected ? 'text-[var(--accent-emerald)]' : 'text-red-500'}>
                  {isConnected ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="opacity-60">Session:</span>
                <span>{isConnected ? (isPaused ? 'Paused' : 'Active') : 'Standby'}</span>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Compact Top Voice Indicators */}
        <div className="md:hidden px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] flex items-center justify-between gap-2 shrink-0">
          {/* Instructor Mini Indicator (Left) */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
              <motion.div
                animate={{
                  scale: 1 + teacherLevel * 0.45,
                  opacity: isConnected ? 0.85 : 0.2,
                }}
                className={cn(
                  'absolute inset-0 rounded-full blur-sm',
                  isConnected ? 'bg-blue-500/40' : 'bg-transparent'
                )}
              />
              <motion.div
                animate={{ scale: 1 + teacherLevel * 0.25 }}
                className={cn(
                  'relative w-7 h-7 rounded-full border border-dashed flex items-center justify-center',
                  isConnected
                    ? 'border-blue-500/60 bg-blue-500/10'
                    : 'border-[var(--border-strong)] bg-[var(--bg-control)]'
                )}
              >
                <Volume2
                  size={12}
                  className={isConnected ? 'text-[var(--accent-blue)]' : 'text-[var(--text-muted)]'}
                />
              </motion.div>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] leading-none">
                Instructor
              </span>
              <div className="w-14 h-1 bg-[var(--bg-control)] rounded-full overflow-hidden">
                <motion.div
                  animate={{ width: `${Math.min(100, teacherLevel * 100)}%` }}
                  className="h-full bg-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Center Session Pill */}
          <div className="px-2 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[9px] uppercase tracking-wider text-[var(--text-muted)] truncate max-w-[38%]">
            {activeSessionBadge} • {activePracticeMeta.label}
          </div>

          {/* Student Mini Indicator (Right) */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex flex-col items-end gap-1 min-w-0">
              <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] leading-none">
                Student
              </span>
              <div className="w-14 h-1 bg-[var(--bg-control)] rounded-full overflow-hidden flex justify-end">
                <motion.div
                  animate={{ width: `${Math.min(100, studentLevel * 100)}%` }}
                  className="h-full bg-emerald-500"
                />
              </div>
            </div>
            <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
              <motion.div
                animate={{
                  scale: 1 + studentLevel * 0.45,
                  opacity: isConnected && !isPaused ? 0.85 : 0.2,
                }}
                className={cn(
                  'absolute inset-0 rounded-full blur-sm',
                  isConnected && !isPaused ? 'bg-emerald-500/40' : 'bg-transparent'
                )}
              />
              <motion.div
                animate={{ scale: 1 + studentLevel * 0.25 }}
                className={cn(
                  'relative w-7 h-7 rounded-full border border-dashed flex items-center justify-center',
                  isConnected && !isPaused
                    ? 'border-emerald-500/60 bg-emerald-500/10'
                    : 'border-[var(--border-strong)] bg-[var(--bg-control)]'
                )}
              >
                {isRecording ? (
                  <Mic size={12} className="text-[var(--accent-emerald)]" />
                ) : (
                  <MicOff size={12} className="text-[var(--text-muted)]" />
                )}
              </motion.div>
            </div>
          </div>
        </div>

        {/* Chat Log */}
        <div ref={chatContainerRef} className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-6 md:p-8 space-y-4 sm:space-y-5 custom-scrollbar">
          <AnimatePresence initial={false}>
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] space-y-4 opacity-75 text-center px-4">
                <MessageSquare size={44} strokeWidth={1} />
                <p className="text-xs uppercase tracking-[2px]">Waiting for session to start...</p>
                {!isConnected && (
                  <button
                    type="button"
                    onClick={handleStart}
                    className="px-6 py-2.5 bg-[var(--accent-emerald-soft)] border border-[var(--accent-emerald)] text-[var(--accent-emerald)] rounded hover:opacity-90 transition-all text-[10px] uppercase tracking-widest font-bold"
                  >
                    Initialize Teacher
                  </button>
                )}
              </div>
            )}
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn(
                  'flex flex-col gap-1.5 max-w-[92%] sm:max-w-[85%] md:max-w-[82%]',
                  msg.role === 'teacher' ? 'mr-auto' : 'ml-auto items-end'
                )}
              >
                <div className="flex items-center gap-2 text-[9px] uppercase tracking-wider text-[var(--text-muted)]">
                  {msg.role === 'teacher' ? 'Instructor' : 'Student'}
                  <span className="opacity-40">•</span>
                  {new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
                <div
                  className={cn(
                    'px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-lg text-sm leading-relaxed border',
                    msg.role === 'teacher'
                      ? 'bg-[var(--bubble-teacher-bg)] border-[var(--bubble-teacher-border)] text-[var(--bubble-teacher-text)]'
                      : 'bg-[var(--bubble-student-bg)] border-[var(--bubble-student-border)] text-[var(--bubble-student-text)]'
                  )}
                >
                  {/* Grammar & Vocabulary Highlighting Logic */}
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

        {/* Footer / Input Status */}
        <footer className="h-14 sm:h-16 border-t border-[var(--border-subtle)] px-3 sm:px-6 flex items-center gap-2.5 sm:gap-5 bg-[var(--bg-header)] shrink-0">
          <div
            className={cn(
              'flex items-center gap-2 sm:gap-2.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full border transition-all shrink-0',
              isRecording
                ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)]'
            )}
          >
            {isRecording ? <Mic size={14} className="animate-pulse" /> : <MicOff size={14} />}
            <span className="text-[10px] uppercase tracking-wider sm:tracking-widest font-bold">
              {isConnected && isPaused
                ? 'Paused'
                : isRecording
                ? 'Listening...'
                : 'Mic Off'}
            </span>
          </div>

          <div className="flex-1 flex items-center gap-4 min-w-0">
            <div className="h-1.5 flex-1 bg-[var(--bg-control)] rounded-full overflow-hidden relative">
              <motion.div
                animate={{ width: `${teacherLevel * 100}%` }}
                className="h-full bg-blue-500 absolute left-0"
              />
              <motion.div
                animate={{ width: `${studentLevel * 100}%` }}
                className="h-full bg-emerald-500 absolute right-0"
              />
            </div>
          </div>

          {/* Mobile Quick Controls (Pause & Restart without opening drawer) */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => isConnected && setIsPaused(!isPaused)}
              disabled={!isConnected}
              aria-label={isPaused ? 'Resume session' : 'Pause session'}
              className={cn(
                'p-1.5 rounded border transition-colors disabled:opacity-40 disabled:cursor-not-allowed',
                isPaused
                  ? 'bg-[var(--accent-emerald-soft)] border-[var(--accent-emerald)] text-[var(--accent-emerald)]'
                  : 'bg-[var(--bg-control)] border-[var(--border-strong)] text-[var(--text-muted)]'
              )}
            >
              {isPaused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart session"
              className="p-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-control)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw size={14} />
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 text-[10px] text-[var(--text-muted)] uppercase tracking-widest shrink-0">
            <AlertCircle size={13} />
            <span>
              {settings.practiceMode === 'vocabulary'
                ? 'Say the English word or phrase'
                : settings.practiceMode === 'en_ru_passage'
                ? 'Translate the passage into Russian'
                : settings.practiceMode === 'idioms'
                ? 'Explain the idiom in Russian'
                : 'Speak clearly in English'}
            </span>
          </div>
        </footer>
      </main>
      <OfflineIndicator />
    </div>
  );
}
