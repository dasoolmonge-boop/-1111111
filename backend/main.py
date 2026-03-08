from enum import Enum
from uuid import uuid4
from typing import Dict, List, Optional

from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from telegram import Bot

from .config import BOT_TOKEN
from .staff_store import get_admin_ids, get_courier_ids


app = FastAPI(title="Doner Delivery Mini App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.mount("/static", StaticFiles(directory="frontend"), name="static")


class CartItem(BaseModel):
    id: str
    name: str
    price: float
    qty: int


class OrderStatus(str, Enum):
    NEW = "new"
    CONFIRMED = "confirmed"
    COOKING = "cooking"
    TO_COURIER = "to_courier"
    ON_THE_WAY = "on_the_way"
    DONE = "done"
    CANCELLED = "cancelled"


class OrderRequest(BaseModel):
    user_id: Optional[int] = None
    username: Optional[str] = None
    items: List[CartItem]
    total: float
    address: str
    comment: Optional[str] = None


class Order(OrderRequest):
    id: str
    status: OrderStatus
    courier_id: Optional[int] = None


class StatusUpdate(BaseModel):
    status: OrderStatus
    courier_id: Optional[int] = None


ORDERS: Dict[str, Order] = {}
bot = Bot(token=BOT_TOKEN)


def _format_order_text(order: Order) -> str:
    items_text = "\n".join(
        f"• {item.name} × {item.qty} = {item.price * item.qty} ₽"
        for item in order.items
    )
    username = f"@{order.username}" if order.username else "—"
    return (
        f"🆕 Новый заказ #{order.id}\n"
        f"Статус: {order.status}\n\n"
        f"Клиент: {username} (ID: {order.user_id})\n"
        f"Адрес: {order.address}\n"
        f"Комментарий: {order.comment or '—'}\n\n"
        f"Позиции:\n{items_text}\n\n"
        f"Итого: {order.total} ₽"
    )


def _notify_admins(text: str) -> None:
    for admin_id in get_admin_ids():
        try:
            bot.send_message(chat_id=admin_id, text=text)
        except Exception:
            continue


def _notify_courier(courier_id: int, text: str) -> None:
    try:
        bot.send_message(chat_id=courier_id, text=text)
    except Exception:
        pass


@app.get("/", response_class=HTMLResponse)
async def index():
    with open("frontend/index.html", "r", encoding="utf-8") as f:
        html = f.read()
    return HTMLResponse(content=html)


@app.get("/admin", response_class=HTMLResponse)
async def admin_page():
    with open("frontend/admin.html", "r", encoding="utf-8") as f:
        html = f.read()
    return HTMLResponse(content=html)


@app.get("/courier", response_class=HTMLResponse)
async def courier_page():
    with open("frontend/courier.html", "r", encoding="utf-8") as f:
        html = f.read()
    return HTMLResponse(content=html)


@app.post("/api/order")
async def create_order(order: OrderRequest):
    order_id = uuid4().hex[:8].upper()
    new_order = Order(
        id=order_id,
        status=OrderStatus.NEW,
        **order.dict(),
    )
    ORDERS[order_id] = new_order

    text = _format_order_text(new_order)
    _notify_admins(text)

    return {
        "status": "ok",
        "message": f"Заказ #{order_id} принят! Скоро с вами свяжется оператор.",
        "order": new_order,
    }


@app.get("/api/orders")
async def list_orders() -> List[Order]:
    return list(ORDERS.values())


@app.post("/api/orders/{order_id}/status")
async def update_status(order_id: str, body: StatusUpdate):
    order = ORDERS.get(order_id)
    if not order:
        return {"status": "error", "message": "Заказ не найден"}

    order.status = body.status
    # сохраняем курьера, если указан
    if body.courier_id is not None:
        order.courier_id = body.courier_id
    ORDERS[order_id] = order

    status_text_map = {
        OrderStatus.CONFIRMED: "✅ Заказ подтверждён",
        OrderStatus.COOKING: "👨‍🍳 Заказ готовится",
        OrderStatus.TO_COURIER: "📦 Заказ передан курьеру",
        OrderStatus.ON_THE_WAY: "🚗 Заказ в пути",
        OrderStatus.DONE: "🎉 Заказ доставлен",
        OrderStatus.CANCELLED: "⛔ Заказ отменён",
    }
    base_text = status_text_map.get(body.status, f"Статус заказа #{order_id} обновлён")

    # Уведомляем админов о смене статуса
    _notify_admins(f"{base_text}\nID заказа: #{order_id}")

    # Когда заказ передан курьеру, уведомляем курьера
    if body.status == OrderStatus.TO_COURIER and body.courier_id:
        courier_text = (
            f"📦 Вам передан заказ #{order_id}\n"
            f"Адрес: {order.address}\n"
            f"Комментарий: {order.comment or '—'}\n"
            f"Сумма: {order.total} ₽"
        )
        _notify_courier(body.courier_id, courier_text)

    return {"status": "ok", "order": order}


@app.get("/api/couriers")
async def list_couriers():
    return [{"id": cid} for cid in get_courier_ids()]


@app.get("/api/courier/orders")
async def list_courier_orders(courier_id: int):
    # Активные заказы для конкретного курьера
    active_statuses = {
        OrderStatus.NEW,
        OrderStatus.CONFIRMED,
        OrderStatus.COOKING,
        OrderStatus.TO_COURIER,
        OrderStatus.ON_THE_WAY,
    }
    return [
        order
        for order in ORDERS.values()
        if order.courier_id == courier_id and order.status in active_statuses
    ]


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)

