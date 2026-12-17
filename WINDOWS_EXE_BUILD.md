# Сборка полностью автономных приложений Windows (.exe) и Android (.apk)

Оба приложения работают **напрямую через VPN на устройстве** — отдельный сервер и ручное создание текстовых `.env`-файлов не требуются.

## Скрытое добавление API-ключа при сборке (GitHub Secrets)
1. В репозитории на GitHub откройте **Settings → Secrets and variables → Actions → New repository secret**.
2. Добавьте секрет с именем `GEMINI_API_KEY` и вставьте ваш ключ Google AI Studio.
3. При сборке ключ автоматически шифруется (XOR) и вшивается внутрь нативного бинарника (`BuildConfig` в Android и внутренний модуль `.exe` в Windows), не попадая в открытом виде в репозиторий или веб-бандл.

## Автоматическая сборка через GitHub Actions
При пуше в `main` / `master` или ручном запуске workflow `Build Windows & Android Apps` (`.github/workflows/build-apps.yml`) создаётся релиз с файлами:
- `English-Trainer-Setup-1.0.0.exe` — установщик Windows (NSIS)
- `English-Trainer-Portable-1.0.0.exe` — переносимая версия для Windows (Portable)
- `english-trainer.apk` — подписанное автономное приложение для Android

## Локальная сборка Windows `.exe`
1. Установите Node.js 20+.
2. При необходимости задайте `set GEMINI_API_KEY=ваш_ключ` в консоли и запустите `build-exe-windows.bat` (или `npm install && npm run dist:win`).
3. Готовые файлы появятся в папке `release\`.
