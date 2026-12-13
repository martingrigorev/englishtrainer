# Запуск English Trainer на Windows (с VPN)

На Windows приложение можно запускать **двумя способами** — оба работают с любым VPN (как обычным TUN-VPN вроде AmneziaVPN / WireGuard / OpenVPN, так и прокси-VPN вроде v2rayN / Clash / Hiddify с системным прокси Windows) и не требуют HTTPS-сертификатов для доступа к микрофону.

---

## Способ 1. Быстрый запуск в браузере (`start-windows.bat`)
Требования: **Node.js 20+** (рекомендуется Node 22 LTS с [nodejs.org](https://nodejs.org/)).

1. Скачайте/распакуйте папку проекта на Windows.
2. Запустите **`start-windows.bat`** двойным кликом:
   - Если файла `.env` ещё нет, скрипт создаст его из `.env.example` и откроет в Блокноте — вставьте ваш ключ Google AI Studio в строку `GEMINI_API_KEY=...` (без кавычек) и сохраните файл.
   - Скрипт сам установит зависимости, соберёт проект, определит системный прокси Windows (если используется прокси-VPN), запустит сервер на `http://localhost:3030` и откроет браузер.
3. На адресе `http://localhost:3030` Chrome/Edge/Firefox разрешают доступ к микрофону автоматически.

### Запуск из терминала (PowerShell / CMD)
```bash
npm install
npm run build
npm run build:server
npm run start:win
```

---

## Способ 2. Настольное Windows-приложение и сборка `.exe` (Electron)
Для тестового запуска в отдельном окне без сборки `.exe`:
```bash
npm install
npm run desktop
```

Для сборки `.exe` файлов проще всего запустить **`build-exe-windows.bat`** двойным кликом (или выполнить в терминале):
```bash
npm install
npm run dist:win
```
После сборки в папке `release/` появятся:
- `English-Trainer-Portable-1.0.0.exe` — переносная версия (без установки).
- `English-Trainer-Setup-1.0.0.exe` — установщик Windows с ярлыками.

### Автоматическая сборка `.exe` через GitHub Actions
1. Загрузите проект в репозиторий на GitHub.
2. Откройте **Actions** → **Build Windows EXE** → **Run workflow**.
3. Скачайте артефакт `english-trainer-windows-exe` с готовыми `.exe`.

---

## Где задать `GEMINI_API_KEY` для `.exe`
Положите файл `.env` со строкой `GEMINI_API_KEY=ваш_ключ` в одно из мест:
1. Рядом с `English-Trainer-Portable-1.0.0.exe`.
2. В папку данных приложения `%APPDATA%\English Trainer\.env` (открывается из меню окна: **Файл → Открыть папку настроек пользователя**).
3. Либо в системные переменные окружения Windows.

---

## Работа через VPN на Windows
- **Обычный VPN (WireGuard, OpenVPN, AmneziaVPN и др.)**: весь трафик автоматически идёт через VPN — дополнительных настроек не нужно.
- **Прокси-VPN (v2rayN, Clash, Hiddify, Nekoray в режиме системного прокси)**: при включённом системном прокси Windows приложение само находит порт прокси и туннелирует туда запросы к Gemini Live API. При необходимости можно также указать прокси вручную в `.env`: `GEMINI_PROXY_URL=http://127.0.0.1:7890`.
