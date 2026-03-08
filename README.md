# Doner Express – Telegram Mini App

Простой мини‑апп для заказа донеров через Telegram.

## Установка

```bash
pip install -r requirements.txt
```

## Запуск backend (FastAPI)

```bash
python -m backend.main
```

Приложение будет доступно по адресу `http://127.0.0.1:8000/`.

## Запуск Telegram‑бота

1. Создайте бота через `@BotFather` и получите токен.
2. Установите переменные окружения:

```bash
set TELEGRAM_BOT_TOKEN=ВАШ_ТОКЕН
set WEBAPP_URL=https://ВАШ_ДОМЕН_ИЛИ_NGROK/
```

3. Запустите бота:

```bash
python -m backend.bot
```

## Привязка мини‑приложения

В настройках бот‑платформы Telegram укажите `WEBAPP_URL` как URL мини‑аппа (должен быть доступен по HTTPS), затем используйте команду `/start` – появится кнопка «Открыть меню» с жёлто‑белым мини‑приложением.

