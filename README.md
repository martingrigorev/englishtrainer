<div align="center">

<img src="public/icon.svg" alt="English Trainer Logo" width="88" height="88" />

# English Trainer

**Голосовой тренажёр английского языка в реальном времени (Web / PWA · Windows · Android)**  
**Real-time Voice English Trainer (Web / PWA · Windows · Android)**  
**Entrenador de inglés por voz en tiempo real (Web / PWA · Windows · Android)**

[![Build Windows & Android Apps](../../actions/workflows/build-apps.yml/badge.svg)](../../actions/workflows/build-apps.yml)
[![Latest Release](https://img.shields.io/badge/Releases-Windows%20%26%20Android-0B1E4B)](../../releases/latest)
[![Powered by Gemini Live](https://img.shields.io/badge/AI-Gemini%20Live%20API-10b981)](../../releases/latest)

[🇷🇺 Русский](#-русский) · [🇺🇸 English](#-english) · [🇪🇸 Español](#-español)

<br />

<img src="docs/hero.png" alt="English Trainer Desktop & Mobile Preview" width="900" />

</div>

---

## 🇷🇺 Русский

**English Trainer** — голосовой тренажёр английского языка с живым двусторонним диалогом на базе **Gemini Live API** (`gemini-4-live`). Работает как автономное приложение для **Android (`.apk`)**, **Windows (`Setup.exe` / `Portable.exe`)** и **веб-приложение / PWA** — без отдельного сервера.

### Основные возможности
- **Живой голосовой диалог в реальном времени**: естественная речь преподавателя с мгновенным откликом, перебиванием (barge-in) и индикатором громкости диалога.
- **4 режима тренировки**:
  - `RU → EN` — перевод с русского на английский.
  - `Vocabulary` — активная тренировка слов и устойчивых фраз.
  - `EN → RU` — перевод фрагментов из музыки, фильмов, книг, философии и истории.
  - `Idioms` — отработка современных идиом в контексте.
- **Два учебных профиля**: **Общий (`A0–C2`)** с выбором времён и тем + **Школьная программа (`1–11 класс`)** с темами и грамматикой каждого класса.
- **Настраиваемая строгость (`1–5`)**: от мягкой поддержки до экзаменационного разбора с подсветкой ошибок (`[ERROR]` / `[CORRECT]`) в чате.
- **Гибкая кастомизация в шапке в один клик**:
  - Язык интерфейса: `RU / EN / ES`
  - 8 шрифтов (по умолчанию `Open Sans`) и 4 размера (`S / M / L / XL`)
  - 8 цветовых тем (`Dark`, `Light`, `Monokai`, `Nord`, `Midnight`, `Dracula`, `Кофейная`, `Светло-кофейная`)
  - Выбор голоса, скорости, тона и микрофона.

### Скачать готовые сборки (Windows и Android)
Перейдите в раздел **[Releases](../../releases/latest)**:
- **`English-Trainer-Setup-1.0.0.exe`** — классический установщик для Windows.
- **`English-Trainer-Portable-1.0.0.exe`** — переносимая версия для Windows (запуск без установки).
- **`english-trainer.apk`** — автономное приложение для Android.

> Оба приложения работают напрямую через VPN на устройстве — поднимать отдельный сервер или вручную создавать `.env` не нужно.

### Настройка API-ключа перед сборкой на GitHub
Чтобы ключ Gemini автоматически и скрытно вшивался в `.exe` и `.apk` во время сборки:
1. Откройте репозиторий на GitHub: **Settings → Secrets and variables → Actions → New repository secret**.
2. Создайте секрет **`GEMINI_API_KEY`** и вставьте ваш ключ Google AI Studio.
3. Запустите workflow **`Build Windows & Android Apps`** (вручную во вкладке **Actions** или пушем в `main`).

### Локальный запуск для разработчиков
```bash
npm install
cp .env.example .env   # укажите GEMINI_API_KEY
npm run dev            # веб-версия на http://localhost:3000
npm run dist:win       # сборка Windows Setup.exe и Portable.exe
```

---

## 🇺🇸 English

**English Trainer** is a real-time voice English coach powered by the **Gemini Live API** (`gemini-4-live`). It runs as a standalone **Android (`.apk`)** app, **Windows (`Setup.exe` / `Portable.exe`)** desktop app, and **Web / PWA** — with no external backend required.

### Key Features
- **Real-Time Voice Dialogue**: low-latency two-way speech with natural interruption handling (barge-in) and a high-sensitivity dialogue meter.
- **4 Practice Modes**:
  - `RU → EN` — active sentence translation practice.
  - `Vocabulary` — targeted word and phrase drills.
  - `EN → RU` — real excerpts from Music, Movies, Books, Philosophy, and History.
  - `Idioms` — contextual idiom training.
- **Two Learning Tracks**: **General (`A0–C2`)** with customizable tenses and topics + **School Curriculum (`Grades 1–11`)**.
- **Adjustable Strictness (`1–5`)**: scales seamlessly from gentle encouragement to exam-grade precision with inline mistake highlighting in the chat log.
- **One-Click Header Customization**:
  - Interface languages: `RU / EN / ES`
  - 8 font families (`Open Sans` default) & 4 font sizes (`S / M / L / XL`)
  - 8 themes (`Dark`, `Light`, `Monokai`, `Nord`, `Midnight`, `Dracula`, `Coffee`, `Light Coffee`)
  - Tutor voice, speed, pitch, and input microphone selector.

### Download Prebuilt Apps (Windows & Android)
Grab the latest binaries from **[Releases](../../releases/latest)**:
- **`English-Trainer-Setup-1.0.0.exe`** — Windows NSIS installer.
- **`English-Trainer-Portable-1.0.0.exe`** — standalone Windows portable executable.
- **`english-trainer.apk`** — signed standalone Android APK.

> Both desktop and mobile builds run directly on your device (with device VPN if needed) — no external server or manual `.env` configuration required for end users.

### GitHub Actions Build Secret Setup
To embed your Gemini key invisibly into the compiled Windows and Android binaries during CI:
1. Open your GitHub repository: **Settings → Secrets and variables → Actions → New repository secret**.
2. Add **`GEMINI_API_KEY`** with your Google AI Studio key.
3. Run **`Build Windows & Android Apps`** from the **Actions** tab (or push to `main`).

### Local Development
```bash
npm install
cp .env.example .env   # set GEMINI_API_KEY
npm run dev            # web app at http://localhost:3000
npm run dist:win       # build Windows installer & portable exe
```

---

## 🇪🇸 Español

**English Trainer** es un entrenador de inglés por voz en tiempo real basado en **Gemini Live API** (`gemini-4-live`). Funciona como aplicación independiente para **Android (`.apk`)**, **Windows (`Setup.exe` / `Portable.exe`)** y **Web / PWA**, sin necesidad de un servidor externo.

### Características principales
- **Diálogo de voz en tiempo real**: conversación bidireccional fluida con detección de interrupciones y medidor de nivel de voz de alta sensibilidad.
- **4 modos de práctica**:
  - `RU → EN` — práctica de traducción activa.
  - `Vocabulary` — entrenamiento de vocabulario y expresiones.
  - `EN → RU` — fragmentos de música, cine, libros, filosofía e historia.
  - `Idioms` — práctica de modismos en contexto.
- **Dos perfiles de aprendizaje**: **General (`A0–C2`)** con tiempos verbales y temas personalizables + **Programa escolar (`Cursos 1–11`)**.
- **Nivel de exigencia (`1–5`)**: desde apoyo suave hasta corrección rigurosa con marcado de errores en el chat.
- **Personalización rápida en la barra superior**:
  - Idioma de la interfaz: `RU / EN / ES`
  - 8 fuentes (`Open Sans` por defecto) y 4 tamaños (`S / M / L / XL`)
  - 8 temas visuales (`Dark`, `Light`, `Monokai`, `Nord`, `Midnight`, `Dracula`, `Café`, `Café claro`)
  - Selección de voz, velocidad, tono y micrófono de entrada.

### Descargar versiones listas (Windows y Android)
Disponibles en **[Releases](../../releases/latest)**:
- **`English-Trainer-Setup-1.0.0.exe`** — instalador para Windows.
- **`English-Trainer-Portable-1.0.0.exe`** — versión portable para Windows.
- **`english-trainer.apk`** — aplicación independiente firmada para Android.

> Ambas aplicaciones funcionan directamente en el dispositivo (usando VPN del dispositivo si es necesario), sin servidor externo ni archivos `.env` manuales.

### Configurar la clave API en GitHub Actions
Para integrar la clave de forma oculta durante la compilación en GitHub:
1. Ve a **Settings → Secrets and variables → Actions → New repository secret**.
2. Crea el secreto **`GEMINI_API_KEY`** con tu clave de Google AI Studio.
3. Ejecuta el flujo **`Build Windows & Android Apps`** en la pestaña **Actions** (o haz push a `main`).

### Desarrollo local
```bash
npm install
cp .env.example .env   # añade GEMINI_API_KEY
npm run dev            # versión web en http://localhost:3000
npm run dist:win       # compilar instalador y ejecutable portable de Windows
```
