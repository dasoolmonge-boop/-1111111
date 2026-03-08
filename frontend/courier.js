const TgCourier = window.Telegram?.WebApp;

const courierInfoEl = document.getElementById("courier-info");
const courierOrdersEl = document.getElementById("courier-orders");

const STATUS_LABELS = {
  new: "Новый",
  confirmed: "Подтверждён",
  cooking: "Готовится",
  to_courier: "Передан курьеру",
  on_the_way: "В пути",
  done: "Доставлен",
  cancelled: "Отменён",
};

let courierId = null;

function initTelegramCourier() {
  if (!TgCourier) return;
  TgCourier.expand();
  TgCourier.setHeaderColor("#FFD54F");
  TgCourier.setBackgroundColor("#FFFDF5");

  const user = TgCourier.initDataUnsafe?.user;
  if (user) {
    courierId = user.id;
    courierInfoEl.innerHTML = `<span>Курьер: ${
      user.first_name || ""
    } (@${user.username || "—"}, ID: ${user.id})</span>`;
  }
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}

async function loadCourierOrders() {
  if (!courierId) {
    courierOrdersEl.innerHTML =
      '<p style="font-size:13px;color:#8d6e63;">Не удалось определить ID курьера.</p>';
    return;
  }

  const orders = await fetchJson(
    `/api/courier/orders?courier_id=${encodeURIComponent(courierId)}`
  );
  renderCourierOrders(orders);
}

function renderCourierOrders(orders) {
  courierOrdersEl.innerHTML = "";

  if (!orders.length) {
    courierOrdersEl.innerHTML =
      '<p style="font-size:13px;color:#8d6e63;">Активных заказов нет.</p>';
    return;
  }

  orders
    .slice()
    .sort((a, b) => (a.id > b.id ? -1 : 1))
    .forEach((order) => {
      const card = document.createElement("div");
      card.className = "card";

      card.innerHTML = `
        <div class="card-header">
          <div class="card-title">Заказ #${order.id}</div>
          <div class="card-badge">${STATUS_LABELS[order.status] || order.status}</div>
        </div>
        <div class="card-desc">
          Адрес: ${order.address}<br/>
          Комментарий: ${order.comment || "—"}<br/>
          Сумма: <b>${order.total} ₽</b>
        </div>
        <div class="card-bottom" style="gap:6px;">
          <button class="btn-add courier-status" data-id="${
            order.id
          }" data-status="on_the_way">
            🚗 В пути
          </button>
          <button class="btn-add courier-status" data-id="${
            order.id
          }" data-status="done">
            🎉 Доставлен
          </button>
        </div>
      `;

      courierOrdersEl.appendChild(card);
    });
}

courierOrdersEl.addEventListener("click", async (e) => {
  const btn = e.target.closest(".courier-status");
  if (!btn) return;
  if (!courierId) return;

  const orderId = btn.dataset.id;
  const status = btn.dataset.status;

  btn.disabled = true;

  try {
    await fetchJson(`/api/orders/${orderId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, courier_id: courierId }),
    });

    if (TgCourier) {
      TgCourier.showPopup({
        title: "Обновлено",
        message: `Статус заказа #${orderId} → ${
          STATUS_LABELS[status] || status
        }`,
        buttons: [{ type: "ok", text: "Ок" }],
      });
    }

    await loadCourierOrders();
  } catch (e) {
    console.error(e);
    if (TgCourier) {
      TgCourier.showAlert("Ошибка при обновлении статуса.");
    }
  } finally {
    btn.disabled = false;
  }
});

document.addEventListener("DOMContentLoaded", () => {
  initTelegramCourier();
  loadCourierOrders().catch((e) => console.error(e));
});

