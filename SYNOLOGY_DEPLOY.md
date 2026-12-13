# Запуск English Trainer на Synology NAS (Container Manager + Google AI Studio API Key)

## 1. Получение Google AI Studio API Key
1. Откройте [Google AI Studio — API keys](https://aistudio.google.com/apikey) и войдите в Google-аккаунт.
2. Нажмите **Create API key** и скопируйте сгенерированный ключ (обычно начинается с `AQ.` или `AIza`).

---

## 2. Подготовка файлов на Synology
1. Скопируйте всю папку проекта на NAS (например, в `/volume1/docker/english-trainer`).
   *(Убедитесь, что в папке есть `Dockerfile`, `docker-compose.yml`, `package.json`, `package-lock.json`, `server.ts`, `src/`, `public/`, `scripts/build-server.mjs`.)*
2. Внутри этой папки создайте файл `.env` на основе `.env.example` (без кавычек вокруг ключа):
   ```env
   GEMINI_API_KEY=ваш_ключ_из_google_ai_studio
   APP_PORT=3030
   ```
   *(Если порт `3030` уже занят другим сервисом на NAS, укажите свободный, например `APP_PORT=3080`.)*

---

## 3. Запуск через Container Manager (DSM 7.2+)
1. Откройте **Container Manager** → **Проект (Project)** → **Создать (Create)**.
2. Задайте:
   - **Имя проекта**: `english-trainer`
   - **Путь**: `/volume1/docker/english-trainer`
   - **Источник**: **Использовать существующий docker-compose.yml** (Container Manager подхватит его автоматически).
3. Если вы не создавали `.env` заранее, добавьте переменную `GEMINI_API_KEY` прямо в Container Manager: **Контейнер** → `english-trainer` → **Настройки (Settings)** → **Среда (Environment)** → `GEMINI_API_KEY` → сохранить и перезапустить контейнер.
4. Завершите мастер и дождитесь сборки образа и перехода контейнера в статус **Healthy** (зелёный индикатор).

### Альтернатива через SSH
```bash
cd /volume1/docker/english-trainer
cp .env.example .env
# Впишите ваш ключ Google AI Studio в .env (GEMINI_API_KEY=...)
docker compose up -d --build
```

Проверка работы и наличия ключа (сам ключ не раскрывается):
```bash
curl http://127.0.0.1:3030/api/health
```
Ожидаемый ответ:
```json
{"ok":true,"apiKeyConfigured":true,"model":"gemini-4-live"}
```

---

## 4. Обязательно для микрофона: HTTPS Reverse Proxy + WebSocket
Современные браузеры **блокируют доступ к микрофону** на обычном HTTP (`http://IP-NAS:3030`) — микрофон работает только через `https://` или `http://localhost`.

Чтобы голосовой тренажёр работал с телефона, планшета и любого ПК:
1. На Synology откройте **Панель управления (Control Panel)** → **Портал входа (Login Portal)** → **Дополнительно (Advanced)** → **Обратный прокси (Reverse Proxy)** → **Создать**.
2. Вкладка **Общие (General)**:
   - **Имя обратного прокси**: `English Trainer`
   - **Источник (Source)**: протокол `HTTPS`, имя хоста (например, `english.ваш-домен.synology.me`), порт `443` (или другой свободный HTTPS-порт).
   - **Назначение (Destination)**: протокол `HTTP`, имя хоста `localhost`, порт `3030` (или ваш `APP_PORT`).
3. Вкладка **Настраиваемый заголовок (Custom Header)** → **Создать** → **WebSocket**
   *(автоматически добавит заголовки `Upgrade` и `Connection` — они обязательны для работы `/api/live`)*.
4. В **Панель управления → Безопасность → Сертификат** выпустите/привяжите SSL-сертификат Let's Encrypt для выбранного домена.

После настройки открывайте приложение по адресу `https://english.ваш-домен.synology.me`.

---

## 5. Частые проблемы и проверка
- **«Live connection closed before setup completed (code 1007): User location is not supported for the API use»**:
  Google Gemini API ограничивает доступ по IP-адресу региона, из которого обращается ваш NAS. Варианты решения:
  1. **Через HTTP/HTTPS-прокси**: добавьте в `.env` (или в переменные среды контейнера) строку:
     ```env
     GEMINI_PROXY_URL=http://IP_или_хост_прокси:порт
     ```
     *(Если прокси с логином и паролем: `http://user:password@host:port`. Подходит локальный Clash/Xray/3proxy/Privoxy или прокси на вашем VPS.)*
  2. **Через собственный релей / обратный прокси**: задайте `GEMINI_BASE_URL=https://ваш-релей-домен` в `.env`.
  3. **Через VPN на Synology / Docker (`gluetun`)**: направьте исходящий трафик контейнера через VPN-подключение с поддерживаемой локацией (например, Европа или США).
- **Ошибка сборки `Get "https://registry-1.docker.io/v2/": net/http: request canceled while waiting for connection`**:
  - В `Dockerfile` по умолчанию используется зеркало `public.ecr.aws/docker/library/node:22-bookworm-slim` вместо `registry-1.docker.io`, и финальный образ не скачивает `npm`-пакеты повторно.
  - Если сеть провайдера блокирует внешние реестры, добавьте зеркало реестра в **Container Manager → Реестр → Настройки → Редактировать → Включить зеркало реестра** (например, `https://mirror.gcr.io` или `https://dockerhub.timeweb.cloud`), а также проверьте в **Панель управления → Сеть**, что задан рабочий DNS (например, `8.8.8.8` / `1.1.1.1`) и при проблемах отключён IPv6.
- **«Браузер блокирует микрофон на незащищённом HTTP-адресе»**: вы открыли приложение по `http://IP-NAS:3030` вместо `https://...`. Настройте Reverse Proxy с HTTPS (раздел 4).
- **«Ключ GEMINI_API_KEY не настроен на сервере»**: проверьте `/api/health` (`apiKeyConfigured` должен быть `true`), убедитесь что файл `.env` лежит рядом с `docker-compose.yml` или ключ задан в переменных окружения контейнера, и перезапустите проект.
- **«Недействительный или отклонённый Google AI Studio API key»**: проверьте, что ключ скопирован полностью без лишних пробелов и активен в [Google AI Studio](https://aistudio.google.com/apikey).
- **Обрыв соединения на паузе**: сервер отправляет WebSocket ping каждые 25 секунд, поэтому Synology Reverse Proxy не разрывает соединение во время паузы.

---

## 6. Установка как PWA / Android APK
- Откройте сайт по HTTPS в Chrome/Safari на телефоне или ПК и нажмите **Install** в шапке приложения (или «Добавить на экран «Домой»»).
- При желании можно собрать `.apk` через [pwabuilder.com](https://www.pwabuilder.com), указав ваш HTTPS-домен.
