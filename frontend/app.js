const TelegramApp = window.Telegram?.WebApp;

const MENU = [
  {
    id: "classic",
    name: "Классический донер",
    desc: "Курица, овощи, соус фирменный",
    price: 260,
    badge: "Хит",
  },
  {
    id: "cheese",
    name: "Чиз донер",
    desc: "Сыр, курица, огурцы, томаты",
    price: 290,
    badge: "Сырный",
  },
  {
    id: "beef",
    name: "Говяжий донер",
    desc: "Мраморная говядина, соус BBQ",
    price: 320,
    badge: "Премиум",
  },
  {
    id: "veg",
    name: "Вегги донер",
    desc: "Фалафель, овощи, тахини",
    price: 250,
    badge: "Веган",
  },
];

const state = {
  cart: {},
  user: {
    id: null,
    username: null,
    firstName: null,
  },
};

const menuList = document.getElementById("menu-list");
const cartItemsEl = document.getElementById("cart-items");
const cartCountEl = document.getElementById("cart-count");
const cartTotalEl = document.getElementById("cart-total");
const addressEl = document.getElementById("address");
const commentEl = document.getElementById("comment");
const orderBtn = document.getElementById("order-btn");
const userInfoEl = document.getElementById("user-info");
const cartSectionEl = document.querySelector(".cart-section");

function initTelegram() {
  if (!TelegramApp) return;

  TelegramApp.expand();
  TelegramApp.setHeaderColor("#FFD54F");
  TelegramApp.setBackgroundColor("#FFFDF5");

  const initDataUnsafe = TelegramApp.initDataUnsafe || {};
  const user = initDataUnsafe.user;

  if (user) {
    state.user.id = user.id;
    state.user.username = user.username;
    state.user.firstName = user.first_name;

    userInfoEl.innerHTML = `<span>Заказ для: ${
      user.first_name || "гость"
    }${user.username ? " (@" + user.username + ")" : ""}</span>`;
  }
}

function renderMenu() {
  menuList.innerHTML = "";
  MENU.forEach((item) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-header">
        <div class="card-title">${item.name}</div>
        <div class="card-badge">${item.badge}</div>
      </div>
      <div class="card-desc">${item.desc}</div>
      <div class="card-bottom">
        <span class="price">${item.price} ₽</span>
        <button class="btn-add" data-id="${item.id}">Добавить</button>
      </div>
    `;
    menuList.appendChild(card);
  });

  menuList.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-add");
    if (!btn) return;
    const id = btn.dataset.id;
    addToCart(id);
  });
}

function addToCart(id) {
  const item = MENU.find((x) => x.id === id);
  if (!item) return;

  if (!state.cart[id]) {
    state.cart[id] = { ...item, qty: 0 };
  }
  state.cart[id].qty += 1;

  renderCart();

  // Лёгкая анимация корзины
  if (cartSectionEl) {
    cartSectionEl.classList.remove("cart-bump");
    void cartSectionEl.offsetWidth; // перезапуск анимации
    cartSectionEl.classList.add("cart-bump");
  }
}

function changeQty(id, delta) {
  const item = state.cart[id];
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    delete state.cart[id];
  }
  renderCart();
}

function renderCart() {
  const items = Object.values(state.cart);
  cartItemsEl.innerHTML = "";

  if (items.length === 0) {
    cartItemsEl.innerHTML =
      '<p style="font-size:13px;color:#8d6e63;margin:4px 0;">Корзина пуста. Добавьте донер из меню.</p>';
    cartCountEl.textContent = "0";
    cartTotalEl.textContent = "0 ₽";
    orderBtn.disabled = true;
    return;
  }

  let total = 0;
  let count = 0;

  items.forEach((item) => {
    total += item.price * item.qty;
    count += item.qty;

    const row = document.createElement("div");
    row.className = "cart-item";
    row.innerHTML = `
      <div class="cart-item-info">
        <span class="cart-item-name">${item.name}</span>
        <span class="cart-item-price">${item.price} ₽ × ${item.qty}</span>
      </div>
      <div class="cart-item-controls">
        <button class="qty-btn" data-id="${item.id}" data-delta="-1">−</button>
        <span class="qty-label">${item.qty}</span>
        <button class="qty-btn" data-id="${item.id}" data-delta="1">+</button>
      </div>
    `;
    cartItemsEl.appendChild(row);
  });

  cartCountEl.textContent = String(count);
  cartTotalEl.textContent = `${total} ₽`;

  // Обновляем текст кнопки заказа
  orderBtn.textContent = `Оформить заказ на ${total} ₽`;
  orderBtn.disabled = !addressEl.value.trim();
}

cartItemsEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".qty-btn");
  if (!btn) return;
  const id = btn.dataset.id;
  const delta = parseInt(btn.dataset.delta, 10);
  changeQty(id, delta);
});

addressEl.addEventListener("input", () => {
  const hasAddress = addressEl.value.trim().length > 5;
  const hasItems = Object.keys(state.cart).length > 0;
  orderBtn.disabled = !(hasAddress && hasItems);
});

async function sendOrder() {
  const items = Object.values(state.cart);
  if (!items.length) return;

  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const payload = {
    user_id: state.user.id,
    username: state.user.username,
    items: items.map((i) => ({
      id: i.id,
      name: i.name,
      price: i.price,
      qty: i.qty,
    })),
    total,
    address: addressEl.value.trim(),
    comment: commentEl.value.trim(),
  };

  try {
    orderBtn.disabled = true;
    orderBtn.classList.add("order-btn-highlight");

    const res = await fetch("/api/order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (TelegramApp && data.status === "ok") {
      TelegramApp.showAlert(data.message || "Заказ принят!");
      TelegramApp.close();
    } else {
      alert(data.message || "Заказ принят!");
    }
  } catch (e) {
    console.error(e);
    if (TelegramApp) {
      TelegramApp.showAlert("Ошибка при оформлении заказа. Попробуйте еще раз.");
    } else {
      alert("Ошибка при оформлении заказа. Попробуйте еще раз.");
    }
  } finally {
    orderBtn.disabled = false;
    orderBtn.classList.remove("order-btn-highlight");
  }
}

orderBtn.addEventListener("click", sendOrder);

document.addEventListener("DOMContentLoaded", () => {
  initTelegram();
  renderMenu();
  renderCart();
});

