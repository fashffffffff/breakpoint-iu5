# Деплой: Web, Telegram Mini App, PWA (iOS/Android) и нативные сборки Capacitor

Проект в папке [app/](file:///Users/fash/case-championship/circle_table/app) собирается в статический комплект (`dist/`), который сразу работает на всех платформах из одной кодовой базы.

## 1. Прод-деплой сайта (`https://study.fashf.ru`)
Сайт уже выложен на сервер `arch-msi` (`old-laptop`) через пользовательский `systemd`-сервис на порту `18310` и системный Caddy (маршрут `breakpoint-study` с автоматическим TLS).

Чтобы обновить сайт после правок:
```bash
cd /Users/fash/case-championship/circle_table/app
npm run build
rsync -az --delete dist/ old-laptop:~/apps/breakpoint-study/dist/
```

## 2. Подключение Telegram-бота и Mini App (`bot/`)
В папке [bot/](file:///Users/fash/case-championship/circle_table/bot) уже лежит готовый бот на Node.js (`index.mjs`), который настраивает кнопку меню WebApp в Telegram, команду `/start` и быстрые кнопки на **Теорию**, **Практику** и **Билеты РК** по адресу `https://study.fashf.ru`.

1. Откройте `@BotFather`, создайте бота (`/newbot`) и скопируйте токен.
2. Впишите токен в файл [bot/.env](file:///Users/fash/case-championship/circle_table/bot/.env) в строку `BOT_TOKEN=...`.
3. Задеплойте бота на домашний сервер одной командой:
```bash
/Users/fash/case-championship/circle_table/bot/deploy-bot.sh
```
*(Если прямой доступ к `api.telegram.org` на сервере закрыт провайдером, укажите в `bot/.env` адрес вашего прокси/зеркала в `TELEGRAM_API_BASE=`.)*

## 3. Установка как приложение на iPhone и Android (PWA)
Манифест (`manifest.webmanifest`), Service Worker (`sw.js`) и иконки (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) генерируются автоматически при `npm run build`.
- **iPhone (Safari):** открыть HTTPS-ссылку -> «Поделиться» -> «На экран Домой» -> запустится на весь экран без адресной строки и будет работать даже без сети.
- **Android (Chrome):** кнопка установки появляется автоматически или через меню «Установить приложение», а на странице «О проекте» есть встроенная кнопка вызова системного окна установки.

## 4. Нативные проекты iOS (`.ipa`) и Android (`.apk`) через Capacitor
Конфигурация [capacitor.config.ts](file:///Users/fash/case-championship/circle_table/app/capacitor.config.ts) уже настроена (`appId: ru.bmstu.iu5.breakpoint`, `webDir: dist`).

```bash
cd /Users/fash/case-championship/circle_table/app

# Добавить нативные оболочки (один раз; требуются @capacitor/ios и @capacitor/android):
npm install @capacitor/ios @capacitor/android
npx cap add ios
npx cap add android

# Собрать веб-часть и синхронизировать с Xcode / Android Studio:
npm run mobile:sync

# Открыть в Xcode (на Mac) или Android Studio:
npx cap open ios
npx cap open android
```
