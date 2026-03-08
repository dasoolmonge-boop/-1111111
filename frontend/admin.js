const TgApp = window.Telegram?.WebApp;

const adminInfoEl = document.getElementById("admin-info");
const ordersListEl = document.getElementById("orders-list");

const STATUS_LABELS = {
  new: "Новый",
  confirmed: "Подтверждён",
  cooking: "Готовится",
  to_courier: "Передан курьеру",
  on_the_way: "В пути",
  done: "Доставлен",
  cancelled: "Отменён",
};

function initTelegramAdmin() {
  if (!TgApp) return;
  TgApp.expand();
  TgApp.setHeaderColor("#FFD54F");
  TgApp.setBackgroundColor("#FFFDF5");

  const user = TgApp.initDataUnsafe?.user;
  if (user) {
    adminInfoEl.innerHTML = `<span>Админ: ${
      user.first_name || ""
    } (@${user.username || "—"})</span>`;
  }
}

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error("Request failed");
  return res.json();
}

async function loadData() {
  const [orders, couriers] = await Promise.all([
    fetchJson("/api/orders"),
    fetchJson("/api/couriers"),
  ]);
  renderOrders(orders, couriers);
}

function renderOrders(orders, couriers) {
  ordersListEl.innerHTML = "";
  if (!orders.length) {
    ordersListEl.innerHTML =
      '<p style="font-size:13px;color:#8d6e63;">Заказов пока нет.</p>';
    return;
  }

  const courierOptions = [
    { id: "", label: "Не назначен" },
    ...couriers.map((c) => ({ id: String(c.id), label: `Курьер #${c.id}` })),
  ];

  orders
    .slice()
    .sort((a, b) => (a.id > b.id ? -1 : 1))
    .forEach((order) => {
      const card = document.createElement("div");
      card.className = "card";

      const currentStatus = order.status;
      const currentCourier = order.courier_id ? String(order.courier_id) : "";

      card.innerHTML = `
        <div class="card-header">
          <div class="card-title">Заказ #${order.id}</div>
          <div class="card-badge">${STATUS_LABELS[currentStatus] || currentStatus}</div>
        </div>
        <div class="card-desc">
          Клиент: @${order.username || "—"} (ID: ${order.user_id || "—"})<br/>
          Адрес: ${order.address}<br/>
          Комментарий: ${order.comment || "—"}<br/>
          Сумма: <b>${order.total} ₽</b>
        </div>
        <div class="card-bottom" style="flex-direction:column;align-items:stretch;gap:6px;">
          <label style="font-size:12px;color:#6d4c41;">
            Статус:
            <select class="admin-status" data-id="${order.id}" style="margin-left:4px;">
              ${Object.entries(STATUS_LABELS)
                .map(
                  ([value, label]) =>
                    `<option value="${value}" ${
                      value === currentStatus ? "selected" : ""
                    }>${label}</option>`
                )
                .join("")}
            </select>
          </label>
          <label style="font-size:12px;color:#6d4c41;">
            Курьер:
            <select class="admin-courier" data-id="${order.id}" style="margin-left:4px;">
              ${courierOptions
                .map(
                  (c) =>
                    `<option value="${c.id}" ${
                      c.id === currentCourier ? "selected" : ""
                    }>${c.label}</option>`
                )
                .join("")}
            </select>
          </label>
          <button class="btn-add admin-save" data-id="${
            order.id
          }" style="width:100%;text-align:center;">
            Сохранить
          </button>
        </div>
      `;

      ordersListEl.appendChild(card);
    });
}

ordersListEl.addEventListener("click", async (e) => {
  const btn = e.target.closest(".admin-save");
  if (!btn) return;

  const orderId = btn.dataset.id;
  const statusSelect = document.querySelector(
    `.admin-status[data-id="${orderId}"]`
  );
  const courierSelect = document.querySelector(
    `.admin-courier[data-id="${orderId}"]`
  );

  const status = statusSelect.value;
  const courierIdRaw = courierSelect.value;
  const courier_id = courierIdRaw ? parseInt(courierIdRaw, 10) : null;

  btn.disabled = true;
  btn.textContent = "Сохраняю...";

  try {
    await fetchJson(`/api/orders/${orderId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, courier_id }),
    });

    if (TgApp) {
      TgApp.showPopup({
        title: "Готово",
        message: `Статус заказа #${orderId} обновлён`,
        buttons: [{ type: "ok", text: "Ок" }],
      });
    }

    await loadData();
  } catch (e) {
    console.error(e);
    if (TgApp) {
      TgApp.showAlert("Ошибка при обновлении статуса.");
    }
  } finally {
    btn.disabled = false;
    btn.textContent = "Сохранить";
  }
});

document.addEventListener("DOMContentLoaded", () => {
  initTelegramAdmin();
  loadData().catch((e) => console.error(e));
});

