# Сборка Windows `.exe` для English Trainer

Проект упакован на базе **Electron + Vite + встроенный Node.js сервер** (единый исполняемый `.exe` без необходимости запускать консоль или браузер вручную).

## Вариант 1. Сборка на Windows ПК (локально)
Требования: установленный **Node.js 20+** (рекомендуется Node 22 LTS).

```bash
npm install
npm run dist:win
```

После сборки в папке `release/` появятся два файла:
- `English-Trainer-Portable-1.0.0.exe` — переносная версия (запускается сразу без установки).
- `English-Trainer-Setup-1.0.0.exe` — классический установщик Windows с ярлыком на рабочем столе и в меню «Пуск».

Для тестового запуска desktop-окна без сборки `.exe`:
```bash
npm run desktop
```

## Вариант 2. Автоматическая сборка через GitHub Actions (без Windows под рукой)
1. Загрузите проект в репозиторий на GitHub.
2. Откройте вкладку **Actions** → **Build Windows EXE** → **Run workflow** (или просто сделайте `git push` в `main`).
3. Скачайте архив `english-trainer-windows-exe` со страницей сборки — внутри будут оба `.exe` файла.

## Где задать `GEMINI_API_KEY` для `.exe`
Положите файл `.env` со строкой:
```env
GEMINI_API_KEY=ваш_ключ_gemini_api
```
в одно из мест:
1. Рядом с `English-Trainer-Portable-1.0.0.exe` (удобно для переносной версии).
2. В папку данных приложения `%APPDATA%\English Trainer\.env` (открывается прямо из меню окна: **Файл → Открыть папку настроек пользователя**).
3. Либо задайте системную переменную окружения `GEMINI_API_KEY` в Windows.
