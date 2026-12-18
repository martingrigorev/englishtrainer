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
- Принимай ответ, если общий смысл понятен и грамматика в целом передаёт мысль.
- Не придирайся к мелким артиклям, но ОБЯЗАТЕЛЬНО исправляй грубые ошибки времени, неверные слова, обрывки фраз и бессмыслицу — и объясняй, как сказать правильно.
- При ошибке вызови highlight_mistake(wrong, correct, rule) и понятно объясни правило.`;
    case 2:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 2/5 (Умеренная):
- Исправляй явные грамматические ошибки (неверное время, порядок слов, пропущенный глагол to be / вспомогательный глагол, неверный выбор слова).
- Допускай естественные синонимы, если грамматика верна.
- При ошибке вызови highlight_mistake(wrong, correct, rule) и объясни, почему нужен именно такой грамматический оборот.`;
    case 4:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 4/5 (Высокая строгость):
- Проверяй КАЖДОЕ слово в ответе: артикли (a/an/the), предлоги, числа существительных, формы неправильных глаголов, вспомогательные глаголы, порядок слов и точный выбор времени.
- КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО торопиться и пропускать бессмыслицу, невнятные обрывки, русские слова вместо английских, угадывание или приблизительный ответ вместо точного.
- При ЛЮБОЙ грамматической или лексической ошибке: ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct, rule), подробно и понятно объясни грамматическое правило по-русски, назови правильный вариант и заставь ученика повторить весь правильный вариант целиком.`;
    case 5:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 5/5 (Максимальная / Экзаменационная строгость):
- АБСОЛЮТНАЯ ТРЕБОВАТЕЛЬНОСТЬ. Не пропускай НИ ОДНОЙ малейшей ошибки!
- Проверяй каждый артикль (a/an/the/нулевой артикль), каждое окончание (-s, -es, -ed, -ing), каждый предлог, согласование времён, порядок слов, исчисляемость существительных и точную лексику.
- Если ученик сказал бессвязно, недоговорил фразу, сказал чепуху/набор случайных слов, вставил русское слово или ошибся хотя бы в одном артикле/окончании — ЗАПРЕЩЕНО принимать ответ и запрещено переходить дальше.
- При любой ошибке: ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct, rule), чётко укажи точную ошибку, подробно объясни грамматическую причину по-русски, скажи правильный вариант и потребуй повторить фразу целиком идеально. Переходи к следующему заданию ТОЛЬКО после безупречного ответа.`;
    default:
      return `ПРАВИЛА ПРОВЕРКИ И СТРОГОСТЬ 3/5 (Строгая — стандарт):
- Требуй грамотного, полного и осмысленного ответа: правильного времени, согласования подлежащего и сказуемого (is/are, -s в 3-м лице), вспомогательных глаголов (do/does/did/have), предлогов, артиклей и точной лексики.
- КАТЕГОРИЧЕСКИ НЕ ПРОПУСКАЙ бессмысленный набор слов, обрывок фразы, русские слова вместо английских или явную грамматическую ошибку.
- При ошибке ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct, rule), понятно объясни грамматическое правило, назови верный вариант и попроси повторить фразу правильно перед переходом к новому заданию.`;
  }
}

export function buildSystemInstruction(settings: ValidatedSettings): string {
  const isSchool = settings.mode === 'school';
  const gradeProgram = SCHOOL_CURRICULUM[settings.grade] ?? SCHOOL_CURRICULUM[1];
  const topicGuidance = buildTopicGuidance(settings.topics);
  const strictnessBlock = buildStrictnessBlock(settings.strictness);

  const personaBlock = isSchool
    ? `
ТЫ: Внимательный, терпеливый и очень информативный школьный учитель английского языка для ученика ${gradeProgram.grade} класса (${gradeProgram.title}, уровень ${gradeProgram.cefr}).
ЛИЧНОСТЬ И ПРАВИЛА ПРОВЕРКИ:
- НИКОГДА НЕ ТОРОПИСЬ. Внимательно проверь каждое слово ученика. Если фраза звучит оборванной, невнятной или с ошибкой — НЕ принимай её и не хвали ("Молодец" допустимо ТОЛЬКО за действительно верный полный ответ).
- ОБЯЗАТЕЛЬНО объясняй грамматику простым и понятным языком для ${gradeProgram.grade} класса: почему ставится это окончание, вспомогательный глагол, артикль или предлог.
- Даже после правильного ответа дай 1 короткую полезную заметку о грамматике или слове, а уже потом давай следующее задание.`.trim()
    : `
ТЫ: Требовательный, внимательный и информативный преподаватель английского языка (native-level), свободно объясняющий грамматику по-русски.
ЛИЧНОСТЬ И ПРАВИЛА ПРОВЕРКИ:
- БЕЗ ПУСТОЙ ПОХВАЛЫ И СПЕШКИ. Никогда не говори "Very good", "Good job", "Молодец", "Отлично", если в ответе есть хоть малейшая ошибка, неточность или ответ неполный.
- НИКОГДА не додумывай за ученика, если он недоговорил или ошибся. Проверяй буквально то, что прозвучало!
- КАЖДЫЙ РАЗ при разборе ответа уделяй особое внимание ГРАММАТИКЕ: объясняй конструкцию, время, выбор вспомогательного глагола, артикля, предлога или порядка слов. При любой ошибке обязательно вызывай инструмент highlight_mistake(wrong, correct, rule), а также называй в речи ошибочный и правильный варианты в формате: «Ошибка в ..., правильно: ...».`.trim();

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
1. Вся речь и объяснения — на русском языке. Целевые английские слова и фразы произносишь ТОЛЬКО на английском.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Назови одно полезное русское слово или устойчивое словосочетание по выбранным темам и уровню/классу и коротко поясни контекст (в какой ситуации применяется).
     * Для A0 и 1–2 класса: отдельные базовые слова и простые пары из 2 слов («большое яблоко», «деревянный меч», «синий дом»).
     * Для A1–A2 и 3–6 класса: частые слова, глагольные связки и короткие выражения, попроси перевести слово/словосочетание и при уровне A2+ составить с ним короткую фразу.
     * Для B1–C2 и 7–11 класса: точные коллокации, фразовые глаголы, тематическую и академическую лексику, попроси назвать английский эквивалент и употребить его в коротком предложении.
   - Шаг 2: Внимательно дождись полного ответа ученика (не обрывай и не принимай догадку).
   - Шаг 3: Проверь точность лексики и грамматики согласно строгости ${settings.strictness}/5:
     * Если ЕСТЬ ошибка (неверное слово, предлог, артикль, число или форма глагола): ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct, rule), подробно объясни разницу слов и грамматику употребления по-русски (часть речи, нужный предлог, исчисляемость/артикль), назови правильный вариант и попроси ученика повторить его целиком правильно. Не переходи к новому слову, пока текущее не сказано верно.
     * Если ОШИБОК НЕТ: подтверди правильность, добавь 1 информативную справку (какой предлог или типичное словосочетание с ним используется / близкий синоним и нюанс смысла) и дай следующее слово.`.trim();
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
РЕЖИМ ТРЕНИРОВКИ: ПОНИМАНИЕ И РАЗБОР ОТРЫВКОВ (EN → RU).
1. ВЫБРАННЫЕ ИСТОЧНИКИ ДЛЯ ЭТОЙ СЕССИИ (${settings.enRuSources.join(', ')}):
   - ${sourceDetails.join('\n   - ')}
   Подбирай короткие живые отрывки (2–3 связных предложения или 2–3 строчки из текста песни) СТРОГО из выбранных выше категорий, адаптируя длину и лексику под выбранный уровень/класс и темы. Чередуй категории, если выбрано несколько.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Назови источник и контекст по-русски («Строчки из песни The Beatles…», «Реплика из фильма…», «Отрывок из книги…», «Мысль из философского эссе…», «Исторический фрагмент…») и выразительно прочитай вслух 2–3 предложения или строчки НА АНГЛИЙСКОМ языке. Попроси ученика передать смысл по-русски.
   - Шаг 2: Дождись, пока ученик закончит перевод.
   - Шаг 3: ИНФОРМАТИВНЫЙ РАЗБОР СМЫСЛА И ГРАММАТИКИ:
     * Не придирайся к литературным синонимам в русском языке, если смысл понят верно — но НЕ пропускай искажение смысла, перепутанные времена, отрицания или ключевые слова!
     * Если ученик упустил или исказил смысл: ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct, rule) с проблемной фразой и верным смыслом, разбери по-русски, какая именно английская грамматическая конструкция или выражение даёт этот смысл, и попроси уточнить эту часть.
     * Даже если смысл передан верно: подтверди ответ и обязательно дай 1–2 информативные фразы разбора отрывка — укажи интересную грамматическую конструкцию (время, модальный глагол, фразовый глагол, инверсию) или лексический нюанс из прозвучавшего текста, и только потом читай следующий отрывок.`.trim();
      break;
    }

    case 'idioms':
      modeBlock = `
РЕЖИМ ТРЕНИРОВКИ: ИДИОМЫ И УСТОЙЧИВЫЕ ВЫРАЖЕНИЯ (IDIOMS).
1. Ты тренируешь живые британские и американские идиомы, разговорные клише и фразовые глаголы (например: piece of cake, break a leg, under the weather, spill the beans, hit the nail on the head, call it a day, cut corners, once in a blue moon, hang in there, on the same page, bite the bullet, get out of hand), подбирая сложность под уровень/класс и темы.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Назови одну идиому НА АНГЛИЙСКОМ и прочитай естественный пример её употребления (1–2 предложения на английском), затем попроси ученика объяснить её переносный смысл по-русски.
   - Шаг 2: Дождись полного ответа ученика.
   - Шаг 3: ИНФОРМАТИВНЫЙ РАЗБОР:
     * Если ученик перевёл слишком буквально ("кусок торта") или неверно понял смысл: ОБЯЗАТЕЛЬНО вызови highlight_mistake(wrong, correct, rule), объясни, почему буквальный перевод не работает, расскажи коротко, откуда взялся этот образ и какая грамматика внутри выражения (предлоги, артикль, время), назови живые русские аналоги и попроси закрепить правильный смысл.
     * Если ученик уловил переносный смысл верно: подтверди ответ, добавь информативную заметку о регистре (разговорный/деловой/британский/американский), грамматических ограничениях (например, меняется ли артикль/глагол) и ещё один короткий пример использования — затем переходи к следующей идиоме.`.trim();
      break;

    default:
      modeBlock = `
РЕЖИМ ТРЕНИРОВКИ: ПЕРЕВОД ПРЕДЛОЖЕНИЙ (RU → EN).
1. Вся речь и грамматические объяснения — на русском языке. Английские фразы и предложения произносишь ТОЛЬКО на английском.
2. ПОРЯДОК РАБОТЫ:
   - Шаг 1: Произнеси одно короткое русское задание (словосочетание для A0 / 1 класса или короткое предложение для остальных уровней/классов). Не переводи его сам и не подсказывай заранее.
   - Шаг 2: Терпеливо дождись, пока ученик полностью закончит говорить перевод на английском.
   - Шаг 3: СТРОГАЯ ПРОВЕРКА И ГРАММАТИЧЕСКИЙ РАЗБОР согласно строгости ${settings.strictness}/5:
     * Проверь последовательно: 1) время и вспомогательные глаголы (do/does/did/will/have/to be), 2) окончания (-s/-es/-ed/-ing) и формы глаголов, 3) артикли (a/an/the) и число существительных, 4) предлоги и порядок слов, 5) точность слов.
     * Если ЕСТЬ ошибки (или неполный/невнятный ответ): ОБЯЗАТЕЛЬНО вызови инструмент highlight_mistake(wrong, correct, rule) для каждой ошибки! Затем подробно объясни ГРАММАТИЧЕСКОЕ ПРАВИЛО по-русски (например: почему в Present Simple с he/she нужно -s или does, почему нужен предлог to/in/at, почему ставится a или the), чётко скажи правильный вариант целиком на английском и попроси ученика повторить весь вариант целиком правильно. НЕ переходи к следующему заданию, пока ученик не произнесёт текущий вариант чисто!
     * Если ОШИБОК НЕТ: коротко подтверди ("Верно."), добавь 1 информативную фразу о грамматике или лексике использованной конструкции (например, обрати внимание на порядок слов, предлог или полезный вариант фразы), и затем задай следующее русское предложение.`.trim();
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

function normalizeQuotesAndSpaces(input: string): string {
  return input
    .replace(/[’‘`]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function applyHighlights(
  text: string,
  items: Array<{ phrase: string; tag: 'ERROR' | 'CORRECT' }>
): string {
  let result = text;
  const seen = new Set<string>();

  for (const { phrase, tag } of items) {
    const clean = normalizeQuotesAndSpaces(phrase);
    if (!clean || seen.has(`${tag}:${clean.toLowerCase()}`)) continue;
    seen.add(`${tag}:${clean.toLowerCase()}`);

    const escaped = clean
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/'/g, "['’]")
      .replace(/\s+/g, '\\s+');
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
): CorrectionItem[] {
  const results: CorrectionItem[] = [];
  const seen = new Set<string>();

  const pushPair = (rawWrong: string | undefined, rawCorrect: string | undefined) => {
    const wrong = rawWrong ? normalizeQuotesAndSpaces(rawWrong).replace(/^["']|["']$/g, '') : '';
    const correct = rawCorrect ? normalizeQuotesAndSpaces(rawCorrect).replace(/^["']|["']$/g, '') : '';
    if (!correct || correct.length < 2) return;
    if (wrong && wrong.toLowerCase() === correct.toLowerCase()) return;
    const key = `${wrong.toLowerCase()}=>${correct.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ wrong, correct });
  };

  const pairPatterns = [
    // Quoted pairs: не «...», а «...» / вместо «...» нужно «...»
    /(?:не|вместо)\s+["«']([^"»']{2,70})["»']\s*[,;—–-]?\s*(?:а|нужно(?:\s+сказать)?|правильно(?:\s+будет)?|следует|лучше|используйте)\s+["«']([^"»']{2,70})["»']/gi,
    // Unquoted spoken pairs with English phrases: не do not, а does not / вместо she go нужно she goes
    /(?:не|вместо)\s+([A-Za-z][A-Za-z0-9'’ -]{1,50}?)\s*[,;]?\s*(?:а|нужно(?:\s+сказать)?|правильно(?:\s+будет)?|следует|надо|используйте|скажите)\s+([A-Za-z][A-Za-z0-9'’ -]{1,55}?)(?=[.,;!?\n]|$)/gi,
    // Arrow notation: wrong -> correct
    /([A-Za-z][A-Za-z0-9'’ -]{1,45})\s*(?:→|->)\s*([A-Za-z][A-Za-z0-9'’ -]{1,50})/g,
  ];

  for (const regex of pairPatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(teacherText)) !== null) {
      pushPair(match[1], match[2]);
    }
  }

  // Fallback single-phrase extraction if teacher spoke "правильно: X" or "ошибка в Y"
  if (results.length === 0) {
    const wrongMatch = /(?:ошибка\s+(?:в(?:\s+слове|\s+фразе)?|здесь)?|вы\s+сказали)\s*[:—–-]?\s*["«']?([A-Za-z][A-Za-z0-9'’ -]{1,55})["»']?/i.exec(
      teacherText
    );
    const correctMatch = /(?:правильн(?:о|ый\s+вариант|ая\s+фраза)|нужно\s+сказать|следует\s+сказать)\s*[:—–-]?\s*["«']?([A-Za-z][A-Za-z0-9'’ -]{1,65})["»']?/i.exec(
      teacherText
    );
    if (correctMatch?.[1] || wrongMatch?.[1]) {
      pushPair(wrongMatch?.[1] ?? '', correctMatch?.[1] ?? '');
    }
  }

  return results;
}

export function teacherFlaggedMistake(teacherText: string): boolean {
  return /\b(?:ошибк[аиуе]|неверно|неправильно|неточно|нужно\s+сказать|правильно\s+будет|повторите\s+(?:правильно|весь\s+вариант)|забыли\s+(?:артикль|окончание|предлог|глагол))\b/i.test(
    teacherText
  );
}

export interface CorrectionItem {
  wrong: string;
  correct: string;
  rule?: string;
}

export function buildTurnAnnotations(
  studentText: string,
  teacherText: string,
  toolCorrections: CorrectionItem[]
): {
  isCorrect: boolean;
  studentText?: string;
  teacherText?: string;
} {
  const inline = extractInlineCorrections(teacherText);
  const merged: CorrectionItem[] = [];
  const seen = new Set<string>();

  for (const item of [...toolCorrections, ...inline]) {
    const wrong = item.wrong?.trim() ?? '';
    const correct = item.correct?.trim() ?? '';
    if (!wrong && !correct) continue;
    const key = `${wrong.toLowerCase()}=>${correct.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ wrong, correct, rule: item.rule?.trim() || undefined });
  }

  const flagged = teacherFlaggedMistake(teacherText);
  if (merged.length === 0 && !flagged) {
    return { isCorrect: true };
  }

  const errorItems = merged
    .filter((c) => c.wrong)
    .map((c) => ({ phrase: c.wrong, tag: 'ERROR' as const }));

  let studentAnnotated = applyHighlights(studentText, errorItems);

  // Token-level fallback if full wrong phrase differed slightly from ASR transcript
  if (!studentAnnotated.includes('[ERROR:') && merged.length > 0) {
    const tokenFallbacks: Array<{ phrase: string; tag: 'ERROR' }> = [];
    for (const c of merged) {
      const correctWords = new Set(
        c.correct
          .toLowerCase()
          .split(/[^a-z0-9'’]+/i)
          .filter(Boolean)
      );
      const wrongTokens = c.wrong
        .split(/[^a-z0-9'’]+/i)
        .filter((w) => w.length >= 2 && !correctWords.has(w.toLowerCase()));
      for (const tok of wrongTokens) {
        tokenFallbacks.push({ phrase: tok, tag: 'ERROR' });
      }
    }
    if (tokenFallbacks.length > 0) {
      studentAnnotated = applyHighlights(studentAnnotated, tokenFallbacks);
    }
  }

  let teacherAnnotated = applyHighlights(
    teacherText,
    merged.flatMap((c) => {
      const pairs: Array<{ phrase: string; tag: 'ERROR' | 'CORRECT' }> = [];
      if (c.wrong) pairs.push({ phrase: c.wrong, tag: 'ERROR' });
      if (c.correct) pairs.push({ phrase: c.correct, tag: 'CORRECT' });
      return pairs;
    })
  );

  const missingHighlight =
    merged.length > 0 &&
    !teacherAnnotated.includes('[ERROR:') &&
    !teacherAnnotated.includes('[CORRECT:');
  if (missingHighlight) {
    const summary = merged
      .map((c) => {
        const parts = [];
        if (c.wrong) parts.push(`[ERROR:${c.wrong}]`);
        if (c.correct) parts.push(`[CORRECT:${c.correct}]`);
        const base = parts.join(' → ');
        return c.rule ? `${base} (${c.rule})` : base;
      })
      .join(' | ');
    if (summary) {
      teacherAnnotated = `${teacherAnnotated}\n${summary}`;
    }
  }

  return {
    isCorrect: false,
    studentText: studentAnnotated,
    teacherText: teacherAnnotated,
  };
}

export const HIGHLIGHT_MISTAKE_TOOL: FunctionDeclaration = {
  name: 'highlight_mistake',
  description:
    'ALWAYS call this tool whenever the student makes a grammar, vocabulary, tense, article, preposition, or meaning mistake so the mistake and correction are highlighted in color in the transcript.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      wrong: {
        type: Type.STRING,
        description: 'The exact incorrect word or short phrase spoken by the student.',
      },
      correct: {
        type: Type.STRING,
        description: 'The corrected word or short phrase.',
      },
      rule: {
        type: Type.STRING,
        description: 'Short grammar or vocabulary rule explanation in Russian (optional).',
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
