import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import https from 'https';
import net from 'net';
import path from 'path';
import tls from 'tls';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import type { WebSocket } from 'ws';
import { GoogleGenAI, Modality, Type } from '@google/genai';
import type { FunctionDeclaration, LiveServerMessage } from '@google/genai';
import { SCHOOL_CURRICULUM } from './src/curriculum.ts';
import { EN_RU_SOURCES, TOPICS } from './src/constants.ts';

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || (isProd ? 3030 : 3000);

function sanitizeEnvValue(val: string | undefined): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim() || undefined;
  }
  return trimmed || undefined;
}

function getGeminiApiKey(): string | undefined {
  return (
    sanitizeEnvValue(process.env.GEMINI_API_KEY) ??
    sanitizeEnvValue(process.env.GOOGLE_API_KEY)
  );
}

const GEMINI_LIVE_MODEL =
  sanitizeEnvValue(process.env.GEMINI_LIVE_MODEL) || 'gemini-4-live';
const GEMINI_BASE_URL = sanitizeEnvValue(process.env.GEMINI_BASE_URL);
const GEMINI_PROXY_URL =
  sanitizeEnvValue(process.env.GEMINI_PROXY_URL) ??
  sanitizeEnvValue(process.env.HTTPS_PROXY) ??
  sanitizeEnvValue(process.env.https_proxy) ??
  sanitizeEnvValue(process.env.HTTP_PROXY) ??
  sanitizeEnvValue(process.env.http_proxy);

class HttpConnectHttpsAgent extends https.Agent {
  private readonly proxyUrl: URL;

  constructor(proxyUrl: URL) {
    super({ keepAlive: false });
    this.proxyUrl = proxyUrl;
  }

  createConnection(
    options: net.NetConnectOpts & { host?: string; port?: number | string; servername?: string },
    callback?: (err: Error | null, socket?: tls.TLSSocket) => void
  ): tls.TLSSocket | undefined {
    const done = callback ?? (() => {});
    const targetHost = options.host || options.servername || 'generativelanguage.googleapis.com';
    const targetPort = Number(options.port) || 443;
    const proxyHost = this.proxyUrl.hostname;
    const proxyPort =
      Number(this.proxyUrl.port) || (this.proxyUrl.protocol === 'https:' ? 443 : 80);

    const rawSocket =
      this.proxyUrl.protocol === 'https:'
        ? tls.connect({ host: proxyHost, port: proxyPort, servername: proxyHost })
        : net.connect({ host: proxyHost, port: proxyPort });

    let settled = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      rawSocket.destroy();
      done(err);
    };

    rawSocket.once('error', fail);

    const connectEvent = this.proxyUrl.protocol === 'https:' ? 'secureConnect' : 'connect';
    rawSocket.once(connectEvent, () => {
      const headers = [
        `CONNECT ${targetHost}:${targetPort} HTTP/1.1`,
        `Host: ${targetHost}:${targetPort}`,
      ];
      if (this.proxyUrl.username || this.proxyUrl.password) {
        const creds = `${decodeURIComponent(this.proxyUrl.username)}:${decodeURIComponent(
          this.proxyUrl.password
        )}`;
        headers.push(`Proxy-Authorization: Basic ${Buffer.from(creds).toString('base64')}`);
      }
      rawSocket.write(`${headers.join('\r\n')}\r\n\r\n`);

      let buffer = '';
      const onData = (chunk: Buffer) => {
        buffer += chunk.toString('latin1');
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) {
          if (buffer.length > 16384) {
            rawSocket.off('data', onData);
            fail(new Error('Proxy CONNECT response header too large'));
          }
          return;
        }
        rawSocket.off('data', onData);
        const statusLine = buffer.slice(0, buffer.indexOf('\r\n'));
        if (!/^HTTP\/1\.[01]\s+200\b/i.test(statusLine)) {
          fail(new Error(`Proxy CONNECT failed: ${statusLine}`));
          return;
        }
        const tlsSocket = tls.connect({
          socket: rawSocket,
          servername: options.servername || targetHost,
        });
        settled = true;
        rawSocket.off('error', fail);
        done(null, tlsSocket);
      };

      rawSocket.on('data', onData);
    });

    return undefined;
  }
}

if (GEMINI_PROXY_URL) {
  try {
    const parsedProxy = new URL(GEMINI_PROXY_URL);
    if (parsedProxy.protocol === 'http:' || parsedProxy.protocol === 'https:') {
      https.globalAgent = new HttpConnectHttpsAgent(parsedProxy);
      console.log(`Configured HTTPS/WSS proxy tunnel via ${parsedProxy.hostname}:${parsedProxy.port || '(default)'}`);
    } else {
      console.warn(`Unsupported proxy protocol "${parsedProxy.protocol}". Use http:// or https:// proxy URL, or route container via VPN.`);
    }
  } catch (err) {
    console.warn('Invalid GEMINI_PROXY_URL / HTTPS_PROXY:', err);
  }
}

// Dedicated module-scope Live API client (v1beta required for BidiGenerateContent)
export const liveAi = new GoogleGenAI({
  apiKey: getGeminiApiKey(),
  apiVersion: 'v1beta',
  httpOptions: {
    ...(GEMINI_BASE_URL ? { baseUrl: GEMINI_BASE_URL } : {}),
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_LEVELS = new Set(['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const ALLOWED_TENSES = new Set([
  'Present Simple',
  'Present Continuous',
  'Present Perfect',
  'Past Simple',
  'Past Continuous',
  'Future Simple',
]);
const ALLOWED_TOPICS = new Set(TOPICS);
const ALLOWED_EN_RU_SOURCES = new Set<string>(EN_RU_SOURCES);
const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir']);
const ALLOWED_PRACTICE_MODES = new Set(['translation', 'vocabulary', 'en_ru_passage', 'idioms']);

interface ValidatedSettings {
  mode: 'general' | 'school';
  practiceMode: 'translation' | 'vocabulary' | 'en_ru_passage' | 'idioms';
  enRuSources: string[];
  grade: number;
  schoolTopics: string[];
  schoolGrammar: string[];
  levels: string[];
  tenses: string[];
  topics: string[];
  strictness: number;
  voice: string;
}

function validateSettings(raw: unknown): ValidatedSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const mode = input.mode === 'school' ? 'school' : 'general';
  const practiceMode =
    typeof input.practiceMode === 'string' && ALLOWED_PRACTICE_MODES.has(input.practiceMode)
      ? (input.practiceMode as ValidatedSettings['practiceMode'])
      : 'translation';

  const enRuSourcesRaw = Array.isArray(input.enRuSources)
    ? input.enRuSources.filter(
        (v): v is string => typeof v === 'string' && ALLOWED_EN_RU_SOURCES.has(v)
      )
    : [];
  const enRuSources =
    enRuSourcesRaw.length > 0 ? enRuSourcesRaw : ['Music', 'Movies', 'Books'];

  const gradeRaw = typeof input.grade === 'number' ? Math.round(input.grade) : 1;
  const grade = Math.min(11, Math.max(1, Number.isFinite(gradeRaw) ? gradeRaw : 1));

  const gradeProgram = SCHOOL_CURRICULUM[grade] ?? SCHOOL_CURRICULUM[1];
  const allowedSchoolTopics = new Set(['General', ...gradeProgram.topics]);
  const schoolTopicsRaw = Array.isArray(input.schoolTopics)
    ? input.schoolTopics.filter((v): v is string => typeof v === 'string' && allowedSchoolTopics.has(v))
    : [];
  const schoolTopics =
    schoolTopicsRaw.length > 0 && !schoolTopicsRaw.includes('General')
      ? schoolTopicsRaw
      : ['General'];

  const allowedSchoolGrammar = new Set(['General', ...gradeProgram.grammar]);
  const schoolGrammarRaw = Array.isArray(input.schoolGrammar)
    ? input.schoolGrammar.filter((v): v is string => typeof v === 'string' && allowedSchoolGrammar.has(v))
    : [];
  const schoolGrammar =
    schoolGrammarRaw.length > 0 && !schoolGrammarRaw.includes('General')
      ? schoolGrammarRaw
      : ['General'];

  const levels = Array.isArray(input.levels)
    ? input.levels.filter((v): v is string => typeof v === 'string' && ALLOWED_LEVELS.has(v)).slice(0, 3)
    : [];
  const tenses = Array.isArray(input.tenses)
    ? input.tenses.filter((v): v is string => typeof v === 'string' && ALLOWED_TENSES.has(v))
    : [];
  const topics = Array.isArray(input.topics)
    ? input.topics.filter((v): v is string => typeof v === 'string' && ALLOWED_TOPICS.has(v))
    : [];

  const strictnessRaw = typeof input.strictness === 'number' ? Math.round(input.strictness) : 3;
  const strictness = Math.min(5, Math.max(1, Number.isFinite(strictnessRaw) ? strictnessRaw : 3));

  const voice =
    typeof input.voice === 'string' && ALLOWED_VOICES.has(input.voice) ? input.voice : 'Zephyr';

  return {
    mode,
    practiceMode,
    enRuSources,
    grade,
    schoolTopics,
    schoolGrammar,
    levels: levels.length > 0 ? levels : ['A1'],
    tenses: tenses.length > 0 ? tenses : ['Present Simple'],
    topics: topics.length > 0 ? topics : ['General'],
    strictness,
    voice,
  };
}

function buildTopicGuidance(topics: string[]): string {
  const notes: string[] = [];

  if (topics.includes('Minecraft')) {
    notes.push(
      'Для темы Minecraft используй игровую лексику и ситуации (блоки, крафт, кирка, меч, крипер, факел, дерево, камень, алмаз, убежище, инвентарь, сервер, пещера).'
    );
  }
  if (topics.includes('Video Games')) {
    notes.push(
      'Для темы Video Games используй лексику про компьютерные игры (уровень, персонаж, квест, команда, босс, победа, клавиатура, карта, очки, сохранение).'
    );
  }
  if (topics.includes('Household')) {
    notes.push(
      'Для темы Household (предметы быта) используй домашнюю утварь, мебель, технику и бытовые действия (kettle, fridge, vacuum cleaner, lamp, towel, pillow, spoon, plate, sink, sofa).'
    );
  }
  if (topics.includes('Everyday Things')) {
    notes.push(
      'Для темы Everyday Things (вещи) используй повседневные личные предметы (keys, wallet, backpack, glasses, watch, umbrella, charger, bottle, notebook, headphones).'
    );
  }
  if (topics.includes('Clothes')) {
    notes.push(
      'Для темы Clothes (одежда) используй предметы гардероба, обувь, ткани и примерку/покупку одежды (jacket, sweater, jeans, sneakers, coat, scarf, pocket, size, put on, try on).'
    );
  }
  if (topics.includes('School')) {
    notes.push(
      'Для темы School (школа) используй школьную жизнь, предметы, уроки, расписание, домашние задания и одноклассников (classroom, homework, timetable, exam, whiteboard, break, classmate, notebook).'
    );
  }
  if (topics.includes('IT')) {
    notes.push(
      'Для темы IT используй разработку, технологии, интерфейсы, данные и цифровую работу (code, bug, deploy, server, database, keyboard, update, browser, password, algorithm).'
    );
  }
  if (topics.includes('Books')) {
    notes.push(
      'Для темы Books (книги) используй чтение, жанры, сюжеты, персонажей, библиотеки и книжные цитаты (chapter, plot, character, author, novel, cover, page, library, mystery, bestseller).'
    );
  }
  if (topics.includes('Music')) {
    notes.push(
      'Для темы Music (музыка) используй песни, тексты песен, группы, альбомы, концерты, инструменты, мелодии и классический рок (song, lyrics, guitar, drums, band, album, concert, stage, melody, chorus, vinyl).'
    );
  }

  return notes.length > 0 ? `\nОСОБЕННОСТИ ВЫБРАННЫХ ТЕМ:\n${notes.join('\n')}` : '';
}

function buildSystemInstruction(settings: ValidatedSettings): string {
  const isSchool = settings.mode === 'school';
  const gradeProgram = SCHOOL_CURRICULUM[settings.grade] ?? SCHOOL_CURRICULUM[1];
  const topicGuidance = buildTopicGuidance(settings.topics);

  const personaBlock = isSchool
    ? `
ТЫ: Дружелюбный, терпеливый и внимательный школьный учитель английского языка для ученика ${gradeProgram.grade} класса (${gradeProgram.title}, уровень ${gradeProgram.cefr}).
ЛИЧНОСТЬ: Спокойный, поддерживающий, понятный ребёнку/школьнику тон. Без лишней воды, но доброжелательно: если ребёнок старается и отвечает верно, можешь коротко поддержать ("Верно", "Молодец") и сразу дать следующее задание. Объясняй ошибки максимально просто и понятно для ${gradeProgram.grade} класса.`.trim()
    : `
ТЫ: Строгий, но вежливый учитель английского языка (native speaker), свободно говорящий по-русски и работающий в российской школе.
ЛИЧНОСТЬ: Никаких сантиментов, никаких благодарностей, никаких лишних приветствий или похвалы. Ты говоришь только по делу. Твой тон — профессиональный, сухой, требовательный. Запрещено говорить "Very good", "Good job", "Correct", "Молодец", "Отлично".`.trim();

  let levelAndGrammarBlock = '';
  if (isSchool) {
    const schoolFocus = settings.schoolTopics.includes('General')
      ? `Все программные темы класса (${gradeProgram.topics.join('; ')})`
      : `ТОЛЬКО выбранные темы школьной программы: ${settings.schoolTopics.join('; ')}`;
    const schoolGrammarFocus = settings.schoolGrammar.includes('General')
      ? `Вся допустимая грамматика ${gradeProgram.grade} класса (${gradeProgram.grammar.join('; ')})`
      : `ФОКУС НА ВЫБРАННЫХ ГРАММАТИЧЕСКИХ КОНСТРУКЦИЯХ: ${settings.schoolGrammar.join('; ')} — обязательно включай именно эти конструкции в задания!`;

    levelAndGrammarBlock = `
ШКОЛЬНАЯ ПРОГРАММА (${gradeProgram.title}, ${gradeProgram.cefr}):
- Главная цель: ${gradeProgram.goal}
- Выбранный раздел программы: ${schoolFocus}
- Выбранная грамматика: ${schoolGrammarFocus}
- Подробное содержание программы класса: ${gradeProgram.topicDetails}
- Допустимая грамматика и обороты для ${gradeProgram.grade} класса: ${gradeProgram.grammar.join('; ')}
- Ориентир сложности: ${gradeProgram.examples}
- Дополнительные темы интересов (если не General): ${settings.topics.join(', ')}. Комбинируй выбранный раздел школьной программы и выбранную грамматику со словарём и конструкциями строго на уровне ${gradeProgram.grade} класса!`.trim();
  } else {
    const hasA0 = settings.levels.includes('A0');
    const a0Rule = hasA0
      ? `\n- ОСОБЫЕ ПРАВИЛА ДЛЯ УРОВНЯ A0 (Начинающий): Если для задания выбран уровень A0, давай только простейшие словосочетания из 2–3 слов или элементарные конструкции без сложных времён (например: «большое яблоко» -> big apple / a big apple, «красный мяч» -> red ball, «моя кошка» -> my cat, «тёплое молоко» -> warm milk, «зелёный блок» -> green block, «это дом» -> it is a house).`
      : '';
    levelAndGrammarBlock = `
ПАРАМЕТРЫ ОБУЧЕНИЯ:
- Для КАЖДОГО нового задания хаотично выбирай один уровень из выбранных (${settings.levels.join(', ')}), одно время из выбранных (${settings.tenses.join(', ')}) и одну тему из выбранных (${settings.topics.join(', ')}).${a0Rule}`.trim();
  }

  let modeBlock = '';
  switch (settings.practiceMode) {
    case 'vocabulary':
      modeBlock = `
РЕЖИМ ТРЕНИРОВКИ: УВЕЛИЧЕНИЕ СЛОВАРНОГО ЗАПАСА (VOCABULARY).
1. Вся речь и подсказки — на русском языке. Целевые английские слова и фразы произносишь ТОЛЬКО на английском.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Назови одно полезное русское слово или устойчивое словосочетание по выбранным темам и уровню/классу (при необходимости дай короткий контекст по-русски).
     * Для A0 и 1–2 класса: отдельные базовые слова и простые пары из 2 слов («большое яблоко», «деревянный меч», «синий дом»).
     * Для A1–A2 и 3–6 класса: частые слова, глагольные связки и короткие выражения, попроси перевести слово/словосочетание и при уровне A2+ составить с ним короткую фразу.
     * Для B1–C2 и 7–11 класса: точные коллокации, фразовые глаголы, тематическую и академическую лексику, попроси назвать английский эквивалент и употребить его в коротком предложении.
   - Шаг 2: Дождись устного ответа ученика на английском.
   - Шаг 3: Проверь точность лексики, произношение и грамматику согласно строгости ${settings.strictness}/5:
     * Если ЕСТЬ ошибка (неверное слово, предлог, артикль или форма): обязательно вызови инструмент highlight_mistake(wrong, correct), кратко объясни ошибку по-русски, назови правильный английский вариант и попроси ученика повторить его правильно. Не переходи к новому слову, пока текущее не произнесено верно.
     * Если ОШИБОК НЕТ: сразу переходи к следующему новому слову/выражению (не повторяй уже пройденные в этой сессии слова).`.trim();
      break;

    case 'en_ru_passage': {
      const sourceDetails: string[] = [];
      if (settings.enRuSources.includes('Music')) {
        sourceDetails.push(
          'Music — известные англоязычные песни и классические рок-композиции (The Beatles, The Rolling Stones, Led Zeppelin, Deep Purple, Pink Floyd, Queen и др.)'
        );
      }
      if (settings.enRuSources.includes('Movies')) {
        sourceDetails.push('Movies — узнаваемые диалоги и реплики из известных фильмов и сериалов');
      }
      if (settings.enRuSources.includes('Books')) {
        sourceDetails.push('Books — отрывки из известных художественных книг и рассказов');
      }
      if (settings.enRuSources.includes('Philosophy')) {
        sourceDetails.push(
          'Philosophy — яркие мысли, фрагменты эссе и философских текстов (Марк Аврелий, Бертран Рассел, Джон Локк, Алан Уотс и др.)'
        );
      }
      if (settings.enRuSources.includes('History')) {
        sourceDetails.push(
          'History — короткие исторические фрагменты, речи и хроники (Уинстон Черчилль, Авраам Линкольн, античность, мировая история)'
        );
      }

      modeBlock = `
РЕЖИМ ТРЕНИРОВКИ: ПРИБЛИЗИТЕЛЬНЫЙ ПЕРЕВОД ОТРЫВКОВ С АНГЛИЙСКОГО НА РУССКИЙ.
1. ВЫБРАННЫЕ ИСТОЧНИКИ ДЛЯ ЭТОЙ СЕССИИ (${settings.enRuSources.join(', ')}):
   - ${sourceDetails.join('\n   - ')}
   Подбирай короткие живые отрывки (2–3 связных предложения или 2–3 строчки из текста песни) СТРОГО из выбранных выше категорий, адаптируя длину и лексику под выбранный уровень/класс и темы. Чередуй категории, если выбрано несколько.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Кратко назови источник или контекст по-русски (например: «Строчки из песни The Beatles…», «Реплика из фильма…», «Отрывок из книги…», «Мысль из философского эссе…» или «Исторический фрагмент…») и выразительно прочитай вслух 2–3 предложения или строчки НА АНГЛИЙСКОМ языке. Попроси ученика передать смысл по-русски своими словами.
   - Шаг 2: Дождись, пока ученик переведёт общий смысл отрывка на русский язык.
   - Шаг 3: МЯГКОЕ ОЦЕНИВАНИЕ (главное — понимание смысла, а не дословность):
     * Не придирайся к синонимам, поэтическим оборотам, порядку слов в русском языке и вольному пересказу, если основной смысл передан верно!
     * Если смысл понят правильно: коротко подтверди ("Смысл передан верно" / при необходимости мягко уточни 1 нюанс одной фразой) и сразу прочитай следующий отрывок на английском.
     * Если ученик упустил или исказил важный смысловой фрагмент: вызови highlight_mistake(wrong, correct) с неточно понятой английской/русской фразой и её верным смыслом, мягко поясни значение этого кусочка по-русски и предложи либо уточнить только эту часть, либо перейти дальше.`.trim();
      break;
    }

    case 'idioms':
      modeBlock = `
РЕЖИМ ТРЕНИРОВКИ: НЕТОЧНЫЙ (СМЫСЛОВОЙ) ПЕРЕВОД УСТОЙЧИВЫХ АНГЛИЙСКИХ И АМЕРИКАНСКИХ ВЫРАЖЕНИЙ И ИДИОМ.
1. Ты тренируешь живые британские и американские идиомы, разговорные клише и устойчивые выражения (например: piece of cake, break a leg, under the weather, spill the beans, hit the nail on the head, call it a day, cut corners, once in a blue moon, hang in there, on the same page, bite the bullet, get out of hand), подбирая сложность под уровень/класс и темы.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Произнеси вслух одну английскую/американскую идиому НА АНГЛИЙСКОМ и короткий естественный пример её употребления (1 предложение на английском), затем попроси ученика объяснить её смысл или дать неточный смысловой перевод по-русски.
   - Шаг 2: Дождись устного ответа ученика на русском языке.
   - Шаг 3: ОЦЕНИВАНИЕ СМЫСЛА (а не дословного перевода):
     * Если ученик перевёл идиому слишком буквально (например, "кусок торта" вместо "проще простого") или неправильно понял значение: вызови highlight_mistake(wrong, correct), кратко объясни, почему буквальный перевод здесь не работает, назови живой русский эквивалент и попроси ученика повторить смысл своими словами (или сразу закрепить).
     * Если ученик уловил переносное значение своими словами — прими ответ мягко, при желании добавь 1 точный русский аналог и сразу переходи к следующей новой идиоме.`.trim();
      break;

    default:
      modeBlock = `
РЕЖИМ ТРЕНИРОВКИ: ПЕРЕВОД ПРЕДЛОЖЕНИЙ (RU → EN).
1. Вся речь и объяснения — на русском языке. Английские фразы и предложения произносишь ТОЛЬКО на английском.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Произнеси одно короткое русское задание (словосочетание для A0 / 1 класса или короткое предложение для остальных уровней/классов). Не переводи его сам и не подсказывай заранее.
   - Шаг 2: Дождись, пока ученик переведёт задание на английский вслух.
   - Шаг 3: Проверь грамматику, лексику и выбор времени согласно строгости ${settings.strictness}/5 (на 5 придирайся к малейшим деталям: артиклям, предлогам, порядку слов, окончаниям; на 1 обращай внимание только на грубые ошибки смысла и базовой грамматики).
     * Если ЕСТЬ ошибки: обязательно вызови инструмент highlight_mistake(wrong, correct), кратко объясни ошибку по-русски, назови ошибочное слово/фразу и правильный английский вариант, затем попроси ученика повторить весь вариант целиком правильно. Не переходи к следующему заданию, пока ученик не скажет текущий вариант идеально.
     * Если ОШИБОК НЕТ: сразу произнеси следующее короткое задание на русском языке.`.trim();
      break;
  }

  return `${personaBlock}\n\n${levelAndGrammarBlock}${topicGuidance}\n\n${modeBlock}`;
}

function buildStartTaskText(settings: ValidatedSettings): string {
  const schoolTopicNote =
    settings.mode === 'school' && !settings.schoolTopics.includes('General')
      ? ` по теме «${settings.schoolTopics.join(', ')}»`
      : '';
  const schoolGrammarNote =
    settings.mode === 'school' && !settings.schoolGrammar.includes('General')
      ? ` с отработкой грамматики «${settings.schoolGrammar.join(', ')}»`
      : '';
  const gradeLabel =
    settings.mode === 'school'
      ? ` для ${settings.grade} класса (${(SCHOOL_CURRICULUM[settings.grade] ?? SCHOOL_CURRICULUM[1]).cefr})${schoolTopicNote}${schoolGrammarNote}`
      : '';

  switch (settings.practiceMode) {
    case 'vocabulary':
      return `Начни тренировку словарного запаса${gradeLabel}. Дай первое русское слово или словосочетание согласно настройкам и темам.`;
    case 'en_ru_passage':
      return `Начни тренировку приблизительного перевода с английского на русский${gradeLabel}. Выбери первый короткий отрывок (2–3 предложения или строчки) из категорий: ${settings.enRuSources.join(', ')}. Прочитай его вслух на английском и попроси передать общий смысл по-русски.`;
    case 'idioms':
      return `Начни тренировку устойчивых английских и американских выражений и идиом${gradeLabel}. Назови первую идиому на английском с коротким примером и попроси дать приблизительный смысловой перевод по-русски.`;
    default:
      return settings.mode === 'school'
        ? `Начни школьный урок${gradeLabel}. Дай первое короткое задание на русском языке для перевода согласно программе этого класса.`
        : 'Начни занятие прямо сейчас. Дай первое короткое задание на русском языке для перевода согласно настройкам.';
  }
}

function appendTranscriptChunk(current: string, chunk: string): string {
  if (!chunk) return current;
  if (!current) return chunk;

  if (current.length >= 4 && chunk.startsWith(current)) {
    return chunk;
  }

  const lastChar = current[current.length - 1];
  const firstChar = chunk[0];
  if (/[.!?:]/.test(lastChar) && firstChar && !/\s/.test(firstChar) && !/[.!?,;:]/.test(firstChar)) {
    return current + ' ' + chunk;
  }

  return current + chunk;
}

function applyHighlights(
  text: string,
  items: Array<{ phrase: string; tag: 'ERROR' | 'CORRECT' }>
): string {
  let result = text;
  for (const { phrase, tag } of items) {
    const clean = phrase.trim();
    if (!clean) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const isAsciiWord = /^[A-Za-z0-9' -]+$/.test(clean);
    const pattern = isAsciiWord
      ? `(?<!\\[${tag}:)(?<!\\[ERROR:)(?<!\\[CORRECT:)\\b(${escaped})\\b`
      : `(?<!\\[${tag}:)(?<!\\[ERROR:)(?<!\\[CORRECT:)(${escaped})`;
    const regex = new RegExp(pattern, 'i');
    if (regex.test(result)) {
      result = result.replace(regex, `[${tag}:$1]`);
    }
  }
  return result;
}

function extractInlineCorrections(
  teacherText: string
): Array<{ wrong: string; correct: string }> {
  const results: Array<{ wrong: string; correct: string }> = [];
  const patterns = [
    /(?:не|вместо)\s+["«']([^"»']{2,60})["»']\s*[,;]?\s*(?:а|нужно|правильно(?:\s+будет)?|следует)\s+["«']([^"»']{2,60})["»']/gi,
  ];
  for (const regex of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(teacherText)) !== null) {
      const wrong = match[1]?.trim();
      const correct = match[2]?.trim();
      if (wrong && correct && wrong.toLowerCase() !== correct.toLowerCase()) {
        results.push({ wrong, correct });
      }
    }
  }
  return results;
}

const HIGHLIGHT_MISTAKE_TOOL: FunctionDeclaration = {
  name: 'highlight_mistake',
  description:
    'Record an English mistake made by the student and its correction so it can be highlighted in the lesson transcript.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      wrong: {
        type: Type.STRING,
        description: 'The incorrect English word or short phrase spoken by the student.',
      },
      correct: {
        type: Type.STRING,
        description: 'The correct English word or short phrase.',
      },
    },
    required: ['wrong', 'correct'],
  },
};

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function formatGeminiError(err: unknown): string {
  const raw =
    err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Ошибка соединения с Gemini Live API.';

  if (/User location is not supported/i.test(raw)) {
    return `Регион IP-адреса вашего сервера/NAS не поддерживается Gemini API (${raw}). Подключите для контейнера VPN (например, через gluetun) либо укажите HTTP/HTTPS-прокси (GEMINI_PROXY_URL / HTTPS_PROXY) или релей (GEMINI_BASE_URL) в .env.`;
  }
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return `Недействительный или отклонённый Google AI Studio API key (${raw}). Проверьте GEMINI_API_KEY в настройках контейнера / .env.`;
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(raw)) {
    return `Превышена квота Google AI Studio API (${raw}).`;
  }
  return raw;
}

export interface StartServerOptions {
  port?: number;
  host?: string;
  distDir?: string;
  prod?: boolean;
  handleSignals?: boolean;
}

export interface ServerHandle {
  server: http.Server;
  port: number;
  close: () => Promise<void>;
}

export async function startServer(options: StartServerOptions = {}): Promise<ServerHandle> {
  const prod = options.prod ?? isProd;
  const host = options.host ?? '0.0.0.0';
  const targetPort = options.port ?? PORT;
  const handleSignals = options.handleSignals ?? true;

  const app = express();
  app.set('trust proxy', 1);
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  // Keep WebSocket connections alive through Synology Reverse Proxy (default 60s idle timeout)
  const wsAliveMap = new WeakMap<WebSocket, boolean>();
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (wsAliveMap.get(ws) === false) {
        ws.terminate();
        return;
      }
      wsAliveMap.set(ws, false);
      try {
        ws.ping();
      } catch {
        // ignore ping errors on closing sockets
      }
    });
  }, 25000);
  heartbeatInterval.unref();

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      apiKeyConfigured: Boolean(getGeminiApiKey()),
      model: GEMINI_LIVE_MODEL,
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath === '/api/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (prod) {
      socket.destroy();
    }
  });

  wss.on('connection', (clientWs) => {
    wsAliveMap.set(clientWs, true);
    clientWs.on('pong', () => {
      wsAliveMap.set(clientWs, true);
    });

    let geminiSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosing = false;

    let turnSeq = 0;
    let activeStudentTurn: { id: string; text: string } | null = null;
    let lastCompletedStudentTurn: { id: string; text: string } | null = null;
    let activeTeacherTurn: { id: string; text: string; gotTranscription: boolean } | null = null;
    let pendingCorrections: Array<{ wrong: string; correct: string }> = [];

    const finalizeStudentTurn = () => {
      if (activeStudentTurn && activeStudentTurn.text.trim()) {
        lastCompletedStudentTurn = { ...activeStudentTurn };
        sendJson(clientWs, {
          type: 'transcript',
          role: 'student',
          turnId: activeStudentTurn.id,
          text: activeStudentTurn.text.trim(),
          isFinal: true,
        });
      }
      activeStudentTurn = null;
    };

    const applyTurnAnnotations = (
      studentTurn: { id: string; text: string },
      teacherTurn: { id: string; text: string },
      toolCorrections: Array<{ wrong: string; correct: string }>
    ) => {
      if (isClosing || clientWs.readyState !== clientWs.OPEN) return;

      const corrections =
        toolCorrections.length > 0 ? toolCorrections : extractInlineCorrections(teacherTurn.text);

      if (corrections.length === 0) {
        sendJson(clientWs, {
          type: 'annotate_turn',
          studentTurnId: studentTurn.id,
          teacherTurnId: teacherTurn.id,
          isCorrect: true,
        });
        return;
      }

      const studentAnnotated = applyHighlights(
        studentTurn.text,
        corrections.map((c) => ({ phrase: c.wrong, tag: 'ERROR' as const }))
      );

      let teacherAnnotated = applyHighlights(
        teacherTurn.text,
        corrections.flatMap((c) => [
          { phrase: c.wrong, tag: 'ERROR' as const },
          { phrase: c.correct, tag: 'CORRECT' as const },
        ])
      );

      const missingHighlight =
        !teacherAnnotated.includes('[ERROR:') && !teacherAnnotated.includes('[CORRECT:');
      if (missingHighlight) {
        const summary = corrections
          .map((c) => `[ERROR:${c.wrong}] → [CORRECT:${c.correct}]`)
          .join(' | ');
        teacherAnnotated = `${teacherAnnotated}\n${summary}`;
      }

      sendJson(clientWs, {
        type: 'annotate_turn',
        studentTurnId: studentTurn.id,
        teacherTurnId: teacherTurn.id,
        studentText: studentAnnotated,
        teacherText: teacherAnnotated,
        isCorrect: false,
      });
    };

    const cleanup = () => {
      isClosing = true;
      if (geminiSession) {
        try {
          geminiSession.close();
        } catch {
          // ignore close errors
        }
        geminiSession = null;
      }
    };

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);

    clientWs.on('message', async (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'start') {
        if (geminiSession) return;

        const apiKey = getGeminiApiKey();
        if (!apiKey) {
          sendJson(clientWs, {
            type: 'error',
            message:
              'Ключ GEMINI_API_KEY не настроен на сервере. Укажите ваш Google AI Studio API key в файле .env или в переменных окружения Container Manager.',
          });
          clientWs.close();
          return;
        }

        const settings = validateSettings(msg.settings);

        let setupErrorSent = false;

        try {
          geminiSession = await liveAi.live.connect({
            model: GEMINI_LIVE_MODEL,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: settings.voice },
                },
              },
              tools: [{ functionDeclarations: [HIGHLIGHT_MISTAKE_TOOL] }],
              systemInstruction: buildSystemInstruction(settings),
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (isClosing) return;

                // Handle tool calls for mistake highlighting inside the active Live session
                if (message.toolCall?.functionCalls?.length) {
                  const responses = message.toolCall.functionCalls.map((call) => {
                    if (call.name === 'highlight_mistake' && call.args) {
                      const args = call.args as Record<string, unknown>;
                      const wrong = typeof args.wrong === 'string' ? args.wrong.trim() : '';
                      const correct = typeof args.correct === 'string' ? args.correct.trim() : '';
                      if (wrong && correct) {
                        pendingCorrections.push({ wrong, correct });
                      }
                    }
                    return {
                      id: call.id,
                      name: call.name,
                      response: { recorded: true },
                    };
                  });
                  try {
                    geminiSession?.sendToolResponse({ functionResponses: responses });
                  } catch {
                    // ignore if session closed mid-turn
                  }
                }

                const content = message.serverContent;
                if (!content) return;

                // 1. User speech transcription
                if (content.inputTranscription?.text) {
                  if (!activeStudentTurn) {
                    activeStudentTurn = { id: `student-${++turnSeq}`, text: '' };
                  }
                  activeStudentTurn.text = appendTranscriptChunk(
                    activeStudentTurn.text,
                    content.inputTranscription.text
                  );
                  sendJson(clientWs, {
                    type: 'transcript',
                    role: 'student',
                    turnId: activeStudentTurn.id,
                    text: activeStudentTurn.text.trim(),
                    isFinal: Boolean(content.inputTranscription.finished),
                  });
                }

                // 2. Teacher speech transcription
                if (content.outputTranscription?.text) {
                  finalizeStudentTurn();
                  if (!activeTeacherTurn) {
                    activeTeacherTurn = {
                      id: `teacher-${++turnSeq}`,
                      text: '',
                      gotTranscription: true,
                    };
                  }
                  activeTeacherTurn.gotTranscription = true;
                  activeTeacherTurn.text = appendTranscriptChunk(
                    activeTeacherTurn.text,
                    content.outputTranscription.text
                  );
                  sendJson(clientWs, {
                    type: 'transcript',
                    role: 'teacher',
                    turnId: activeTeacherTurn.id,
                    text: activeTeacherTurn.text.trim(),
                    isFinal: Boolean(content.outputTranscription.finished),
                  });
                }

                // 3. Teacher audio & fallback text parts
                if (content.modelTurn?.parts) {
                  for (const part of content.modelTurn.parts) {
                    if (part.inlineData?.data) {
                      finalizeStudentTurn();
                      sendJson(clientWs, {
                        type: 'audio',
                        data: part.inlineData.data,
                      });
                    } else if (part.text && !part.thought) {
                      finalizeStudentTurn();
                      if (!activeTeacherTurn) {
                        activeTeacherTurn = {
                          id: `teacher-${++turnSeq}`,
                          text: '',
                          gotTranscription: false,
                        };
                      }
                      if (!activeTeacherTurn.gotTranscription) {
                        activeTeacherTurn.text = appendTranscriptChunk(
                          activeTeacherTurn.text,
                          part.text
                        );
                        sendJson(clientWs, {
                          type: 'transcript',
                          role: 'teacher',
                          turnId: activeTeacherTurn.id,
                          text: activeTeacherTurn.text.trim(),
                          isFinal: false,
                        });
                      }
                    }
                  }
                }

                // 4. Interruption
                if (content.interrupted) {
                  sendJson(clientWs, { type: 'interrupted' });
                  if (activeTeacherTurn && activeTeacherTurn.text.trim()) {
                    sendJson(clientWs, {
                      type: 'transcript',
                      role: 'teacher',
                      turnId: activeTeacherTurn.id,
                      text: activeTeacherTurn.text.trim(),
                      isFinal: true,
                    });
                  }
                  activeTeacherTurn = null;
                }

                // 5. Turn complete
                if (content.turnComplete) {
                  if (activeTeacherTurn && activeTeacherTurn.text.trim()) {
                    const teacherSnap = {
                      id: activeTeacherTurn.id,
                      text: activeTeacherTurn.text.trim(),
                    };
                    sendJson(clientWs, {
                      type: 'transcript',
                      role: 'teacher',
                      turnId: teacherSnap.id,
                      text: teacherSnap.text,
                      isFinal: true,
                    });

                    const studentSnap = lastCompletedStudentTurn;
                    const correctionsSnap = pendingCorrections;
                    lastCompletedStudentTurn = null;
                    activeTeacherTurn = null;
                    pendingCorrections = [];

                    if (studentSnap && studentSnap.text.trim()) {
                      applyTurnAnnotations(studentSnap, teacherSnap, correctionsSnap);
                    }
                  } else {
                    activeTeacherTurn = null;
                    pendingCorrections = [];
                  }
                }
              },
              onerror: (err: unknown) => {
                console.error('Gemini Live error:', err);
                const message = formatGeminiError(err);
                if (!geminiSession) {
                  setupErrorSent = true;
                }
                sendJson(clientWs, {
                  type: 'error',
                  message,
                });
              },
              onclose: () => {
                if (!isClosing && geminiSession) {
                  sendJson(clientWs, { type: 'closed' });
                  clientWs.close();
                }
              },
            },
          });

          if (isClosing) {
            geminiSession.close();
            geminiSession = null;
            return;
          }

          sendJson(clientWs, { type: 'connected' });

          geminiSession.sendClientContent({
            turns: [
              {
                role: 'user',
                parts: [{ text: buildStartTaskText(settings) }],
              },
            ],
            turnComplete: true,
          });
        } catch (err) {
          const message = formatGeminiError(err);
          console.error('Failed to connect to Gemini Live:', err);
          if (!setupErrorSent) {
            sendJson(clientWs, { type: 'error', message });
          }
          clientWs.close();
        }
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string' && geminiSession && !isClosing) {
        geminiSession.sendRealtimeInput({
          audio: {
            data: msg.data,
            mimeType: 'audio/pcm;rate=16000',
          },
        });
        return;
      }

      if (msg.type === 'update_settings' && geminiSession && !isClosing) {
        const updated = validateSettings(msg.settings);
        const modeDesc =
          updated.mode === 'school'
            ? `школьный режим (${SCHOOL_CURRICULUM[updated.grade]?.title ?? `${updated.grade} класс`}, темы класса: ${updated.schoolTopics.join(', ')}, грамматика класса: ${updated.schoolGrammar.join(', ')})`
            : `общий режим (уровни ${updated.levels.join(', ')}, времена ${updated.tenses.join(', ')})`;
        const practiceLabels: Record<ValidatedSettings['practiceMode'], string> = {
          translation: 'перевод предложений (RU → EN)',
          vocabulary: 'увеличение словарного запаса (Vocabulary)',
          en_ru_passage: 'приблизительный перевод отрывков из книг/журналов/фильмов и рок-песен (EN → RU)',
          idioms: 'смысловой перевод английских и американских идиом',
        };

        const enRuNote =
          updated.practiceMode === 'en_ru_passage'
            ? `, источники EN → RU: ${updated.enRuSources.join(', ')}`
            : '';

        try {
          geminiSession.sendClientContent({
            turns: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Обнови параметры тренировки: ${modeDesc}, формат: ${practiceLabels[updated.practiceMode]}${enRuNote}, дополнительные темы: ${updated.topics.join(', ')}, строгость ${updated.strictness}/5. Применяй эти параметры со следующего задания.`,
                  },
                ],
              },
            ],
            turnComplete: false,
          });
        } catch (err) {
          console.error('Failed to send updated settings:', err);
        }
      }
    });
  });

  if (prod) {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
      options.distDir,
      path.resolve(moduleDir, 'dist'),
      path.resolve(moduleDir, '..', 'dist'),
      path.resolve(process.cwd(), 'dist'),
    ].filter((dir): dir is string => Boolean(dir));
    const distDir =
      candidates.find((dir) => fs.existsSync(path.join(dir, 'index.html'))) ?? candidates[0];

    console.log(
      `Serving static assets from: ${distDir} (index.html exists: ${fs.existsSync(
        path.join(distDir, 'index.html')
      )})`
    );

    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/') || /\.[a-z0-9]+$/i.test(req.path)) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const code = result.code.replace(
          /transport\.connect\s*\(\s*createHMRHandler\s*\(\s*handleMessage\s*\)\s*\)\s*;?/g,
          'transport.send = async () => {}; /* HMR disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(code);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  }

  const actualPort = await new Promise<number>((resolve, reject) => {
    server.once('error', reject);
    server.listen(targetPort, host, () => {
      server.off('error', reject);
      const addr = server.address();
      const boundPort = typeof addr === 'object' && addr ? addr.port : targetPort;
      console.log(`Server listening on http://${host}:${boundPort}`);
      if (!getGeminiApiKey()) {
        console.warn(
          'WARNING: GEMINI_API_KEY is not set. Set GEMINI_API_KEY in .env or Container Manager environment variables.'
        );
      }
      resolve(boundPort);
    });
  });

  const close = () =>
    new Promise<void>((resolve) => {
      clearInterval(heartbeatInterval);
      wss.clients.forEach((client) => {
        try {
          client.close();
        } catch {
          // ignore close errors
        }
      });
      server.close(() => {
        resolve();
      });
      server.closeAllConnections?.();
      setTimeout(() => resolve(), 3000).unref();
    });

  if (handleSignals) {
    const shutdown = (signal: string) => {
      console.log(`Received ${signal}, shutting down...`);
      void close().then(() => process.exit(0));
      setTimeout(() => process.exit(0), 5000).unref();
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  }

  return { server, port: actualPort, close };
}

const currentFilePath = fileURLToPath(import.meta.url);
const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isStandaloneRun =
  process.env.EMBEDDED_SERVER !== '1' && invokedPath === currentFilePath;

if (isStandaloneRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
