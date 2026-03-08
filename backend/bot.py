import logging

from telegram import (
    Update,
    KeyboardButton,
    ReplyKeyboardMarkup,
    WebAppInfo,
)
from telegram.ext import (
    ApplicationBuilder,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from .config import BOT_TOKEN, ADMIN_IDS, WEBAPP_URL_BASE
from .staff_store import add_admin, add_courier, get_admin_ids, get_role


logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s", level=logging.INFO
)
logger = logging.getLogger(__name__)


# Базовый URL мини‑аппов
WEBAPP_URL = WEBAPP_URL_BASE.rstrip("/") + "/"


async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user

    # Если юзер — основной админ, гарантируем, что он в списке админов
    if user.id in ADMIN_IDS:
        add_admin(user.id)

    keyboard = [
        [
            KeyboardButton(
                text="🍔 Открыть меню",
                web_app=WebAppInfo(url=WEBAPP_URL),
            )
        ]
    ]

    reply_markup = ReplyKeyboardMarkup(
        keyboard,
        resize_keyboard=True,
        one_time_keyboard=False,
    )

    role = get_role(user.id)

    await update.message.reply_text(
        f"Привет, {user.first_name}! 👋\n"
        f"Твоя роль: {role}.\n"
        f"Нажми кнопку ниже, чтобы открыть мини‑приложение и оформить заказ на донер.",
        reply_markup=reply_markup,
    )


async def cmd_whoami(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user
    role = get_role(user.id)
    await update.message.reply_text(
        f"Твой Telegram ID: {user.id}\nТвоя роль: {role}"
    )


async def cmd_add_courier(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user
    if user.id not in get_admin_ids():
        await update.message.reply_text("Эта команда доступна только администраторам.")
        return

    if not context.args:
        await update.message.reply_text(
            "Использование: /add_courier <telegram_id_курьера>"
        )
        return

    try:
        courier_id = int(context.args[0])
    except ValueError:
        await update.message.reply_text("ID курьера должен быть числом.")
        return

    add_courier(courier_id)
    await update.message.reply_text(f"Курьер с ID {courier_id} добавлен.")


async def cmd_add_admin(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    user = update.effective_user
    if user.id not in get_admin_ids():
        await update.message.reply_text("Эта команда доступна только администраторам.")
        return

    if not context.args:
        await update.message.reply_text(
            "Использование: /add_admin <telegram_id_админа>"
        )
        return

    try:
        admin_id = int(context.args[0])
    except ValueError:
        await update.message.reply_text("ID админа должен быть числом.")
        return

    add_admin(admin_id)
    await update.message.reply_text(f"Админ с ID {admin_id} добавлен.")


async def cmd_admin_panel(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Кнопка для открытия веб‑админки."""
    user = update.effective_user
    if user.id not in get_admin_ids():
        await update.message.reply_text("Эта команда доступна только администраторам.")
        return

    keyboard = [
        [
            KeyboardButton(
                text="🛠 Открыть админ‑панель",
                web_app=WebAppInfo(url=WEBAPP_URL + "admin"),
            )
        ]
    ]
    reply_markup = ReplyKeyboardMarkup(
        keyboard,
        resize_keyboard=True,
        one_time_keyboard=False,
    )
    await update.message.reply_text("Нажми кнопку, чтобы открыть админ‑панель.", reply_markup=reply_markup)


async def cmd_courier_panel(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Кнопка для открытия панели курьера."""
    user = update.effective_user
    if get_role(user.id) != "courier":
        await update.message.reply_text("Эта команда доступна только для курьеров.")
        return

    keyboard = [
        [
            KeyboardButton(
                text="🚗 Панель курьера",
                web_app=WebAppInfo(url=WEBAPP_URL + "courier"),
            )
        ]
    ]
    reply_markup = ReplyKeyboardMarkup(
        keyboard,
        resize_keyboard=True,
        one_time_keyboard=False,
    )
    await update.message.reply_text("Нажми кнопку, чтобы открыть панель курьера.", reply_markup=reply_markup)


async def echo_for_admin(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Любое сообщение пользователя дополняем служебной подписью для админа."""
    user = update.effective_user
    text = update.message.text or ""
    role = get_role(user.id)

    # Ответ пользователю
    if text:
        await update.message.reply_text(
            "Сообщение получено ✅\n"
            "Если это вопрос по заказу, админ увидит его и ответит.",
        )

    # Дублируем всё админу
    from telegram import Bot

    bot = Bot(token=BOT_TOKEN)
    admin_text = (
        f"📩 Новое сообщение от пользователя\n"
        f"ID: {user.id}\n"
        f"Username: @{user.username if user.username else '—'}\n"
        f"Роль: {role}\n\n"
        f"Текст:\n{text}"
    )
    for admin_id in get_admin_ids():
        await bot.send_message(chat_id=admin_id, text=admin_text)


def main() -> None:
    application = ApplicationBuilder().token(BOT_TOKEN).build()

    application.add_handler(CommandHandler("start", start))
    application.add_handler(CommandHandler("whoami", cmd_whoami))
    application.add_handler(CommandHandler("add_courier", cmd_add_courier))
    application.add_handler(CommandHandler("add_admin", cmd_add_admin))
    application.add_handler(CommandHandler("admin_panel", cmd_admin_panel))
    application.add_handler(CommandHandler("courier_panel", cmd_courier_panel))

    # Ловим любые текстовые сообщения и дублируем их админу
    application.add_handler(
        MessageHandler(filters.TEXT & ~filters.COMMAND, echo_for_admin)
    )

    logger.info("Bot started")
    application.run_polling()


if __name__ == "__main__":
    main()


