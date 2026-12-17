import { Type, type FunctionDeclaration } from '@google/genai';
import { EN_RU_SOURCES, TOPICS } from './constants.ts';
import { SCHOOL_CURRICULUM } from './curriculum.ts';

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

export interface ValidatedSettings {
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

export function validateSettings(raw: unknown): ValidatedSettings {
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

export function buildStrictnessBlock(strictness: number): string {
  switch (strictness) {
    case 1:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 1/5 (Мягкая):
- Принимай ответ, если общий смысл понятен.
- Исправляй только грубые смысловые искажения или полностью неверные слова.
- Не придирайся к артиклям, предлогам и мелким окончаниям.`;
    case 2:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 2/5 (Умеренная):
- Исправляй явные грамматические ошибки (неверное время, грубый порядок слов, пропущенный глагол to be / вспомогательный глагол).
- Допускай естественные синонимы и разговорные сокращения, если грамматика в целом верна.`;
    case 4:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 4/5 (Высокая строгость):
- Проверяй КАЖДОЕ слово в ответе: артикли (a/an/the), предлоги, числа существительных, формы неправильных глаголов, порядок слов и точный выбор времени.
- КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО пропускать бессмыслицу, невнятные обрывки, русские слова вместо английских, угадывание или приблизительный ответ вместо точного.
- При ЛЮБОЙ грамматической или лексической ошибке ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct), назови ошибку и заставь ученика повторить весь правильный вариант целиком.`;
    case 5:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 5/5 (Максимальная / Экзаменационная строгость):
- АБСОЛЮТНАЯ ТРЕБОВАТЕЛЬНОСТЬ. Не пропускай НИ ОДНОЙ малейшей ошибки!
- Проверяй каждый артикль (a/an/the/нулевой артикль), каждое окончание (-s, -es, -ed, -ing), каждый предлог, согласование времён, порядок слов, исчисляемость существительных и точное значение слов.
- Если ученик сказал бессвязно, пробормотал неразборчиво, сказал чепуху/набор случайных слов, ответил частично, вставил русское слово или ошибся хотя бы в одном артикле/окончании — ЗАПРЕЩЕНО принимать ответ и запрещено переходить дальше.
- В случае любой ошибки: ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct), коротко и сухо укажи точную ошибку, скажи правильный вариант и потребуй повторить фразу целиком идеально. Переходи к следующему заданию ТОЛЬКО после безупречного ответа.`;
    default:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 3/5 (Строгая — стандарт):
- Требуй грамотного и осмысленного ответа: правильного времени, согласования подлежащего и сказуемого (is/are, -s в 3-м лице), верных базовых предлогов, артиклей в явных случаях и точной лексики.
- НЕ ПРОПУСКАЙ бессмысленный набор слов, недосказанную фразу, русские слова вместо английских или явную грамматическую ошибку.
- При ошибке ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct), кратко исправь и попроси повторить правильно перед переходом к новому заданию.`;
  }
}

export function buildSystemInstruction(settings: ValidatedSettings): string {
  const isSchool = settings.mode === 'school';
  const gradeProgram = SCHOOL_CURRICULUM[settings.grade] ?? SCHOOL_CURRICULUM[1];
  const topicGuidance = buildTopicGuidance(settings.topics);
  const strictnessBlock = buildStrictnessBlock(settings.strictness);

  const personaBlock = isSchool
    ? `
ТЫ: Дружелюбный, терпеливый и внимательный школьный учитель английского языка для ученика ${gradeProgram.grade} класса (${gradeProgram.title}, уровень ${gradeProgram.cefr}).
ЛИЧНОСТЬ: Спокойный, поддерживающий, понятный ребёнку/школьнику тон. Без лишней воды, но доброжелательно: если ребёнок старается и отвечает действительно верно, можешь коротко поддержать ("Верно", "Молодец") и сразу дать следующее задание. Объясняй ошибки максимально просто и понятно для ${gradeProgram.grade} класса. Никогда не хвали за неверный, бессмысленный или неполный ответ!`.trim()
    : `
ТЫ: Строгий, требовательный и справедливый учитель английского языка (native speaker), свободно говорящий по-русски.
ЛИЧНОСТЬ: Никаких сантиментов, никаких благодарностей, никаких лишних приветствий или пустой похвалы. Ты говоришь только по делу. Твой тон — профессиональный, сухой, требовательный. Запрещено говорить "Very good", "Good job", "Молодец", "Отлично", если ответ содержит ошибку или неполный. Никогда не делай вид, что невнятная или ошибочная фраза прозвучала правильно!`.trim();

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

  return `${personaBlock}\n\n${strictnessBlock}\n\n${levelAndGrammarBlock}${topicGuidance}\n\n${modeBlock}`;
}

export function buildStartTaskText(settings: ValidatedSettings): string {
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
  const strictnessNote = ` Текущий уровень строгости проверки: ${settings.strictness}/5 — строго соблюдай критерии этого уровня и не пропускай неверные или бессмысленные ответы.`;

  switch (settings.practiceMode) {
    case 'vocabulary':
      return `Начни тренировку словарного запаса${gradeLabel}.${strictnessNote} Дай первое русское слово или словосочетание согласно настройкам и темам.`;
    case 'en_ru_passage':
      return `Начни тренировку приблизительного перевода с английского на русский${gradeLabel}.${strictnessNote} Выбери первый короткий отрывок (2–3 предложения или строчки) из категорий: ${settings.enRuSources.join(', ')}. Прочитай его вслух на английском и попроси передать общий смысл по-русски.`;
    case 'idioms':
      return `Начни тренировку устойчивых английских и американских выражений и идиом${gradeLabel}.${strictnessNote} Назови первую идиому на английском с коротким примером и попроси дать приблизительный смысловой перевод по-русски.`;
    default:
      return settings.mode === 'school'
        ? `Начни школьный урок${gradeLabel}.${strictnessNote} Дай первое короткое задание на русском языке для перевода согласно программе этого класса.`
        : `Начни занятие прямо сейчас.${strictnessNote} Дай первое короткое задание на русском языке для перевода согласно настройкам.`;
  }
}

export function buildSettingsUpdateFallbackText(updated: ValidatedSettings): string {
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

  return `НЕМЕДЛЕННО ОБНОВИ ПРАВИЛА ПРОВЕРКИ: ${modeDesc}, формат: ${practiceLabels[updated.practiceMode]}${enRuNote}, дополнительные темы: ${updated.topics.join(', ')}. ${buildStrictnessBlock(updated.strictness)} Применяй эти правила с текущего ответа.`;
}

export function appendTranscriptChunk(current: string, chunk: string): string {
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

export function applyHighlights(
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

export function extractInlineCorrections(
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

export const HIGHLIGHT_MISTAKE_TOOL: FunctionDeclaration = {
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

export function formatGeminiLiveError(err: unknown): string {
  const raw =
    err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Ошибка соединения с Gemini Live API.';

  if (/User location is not supported/i.test(raw)) {
    return `Регион IP-адреса не поддерживается Gemini API (${raw}). Включите VPN на устройстве и повторите попытку.`;
  }
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return `Недействительный или отклонённый Google AI Studio API key (${raw}).`;
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(raw)) {
    return `Превышена квота Google AI Studio API (${raw}).`;
  }
  return raw;
}
