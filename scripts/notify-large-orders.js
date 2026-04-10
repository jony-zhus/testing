require("dotenv").config();
const fs = require("fs");
const path = require("path");

const RETAILCRM_BASE_URL = process.env.RETAILCRM_BASE_URL;
const RETAILCRM_API_KEY = process.env.RETAILCRM_API_KEY;
const RETAILCRM_SITE = process.env.RETAILCRM_SITE;

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

const THRESHOLD = 50000;
const STATE_FILE = path.resolve(__dirname, "notified-orders.json");

if (
  !RETAILCRM_BASE_URL ||
  !RETAILCRM_API_KEY ||
  !RETAILCRM_SITE ||
  !TELEGRAM_BOT_TOKEN ||
  !TELEGRAM_CHAT_ID
) {
  console.error("Не заданы нужные переменные окружения.");
  process.exit(1);
}

function loadState() {
  if (!fs.existsSync(STATE_FILE)) {
    return { notifiedIds: [] };
  }
  return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
}

async function retailcrmGet(pathname, query = {}) {
  const url = new URL(`${RETAILCRM_BASE_URL}${pathname}`);

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const res = await fetch(url, {
    method: "GET",
    headers: {
      "X-API-KEY": RETAILCRM_API_KEY,
      Accept: "application/json",
    },
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || !data || data.success === false) {
    throw new Error(`RetailCRM error: ${res.status} ${JSON.stringify(data)}`);
  }

  return data;
}

async function sendTelegramMessage(text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text,
      parse_mode: "HTML",
    }),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok || !data || data.ok !== true) {
    throw new Error(`Telegram error: ${res.status} ${JSON.stringify(data)}`);
  }

  return data;
}

function formatMoney(value) {
  return new Intl.NumberFormat("ru-RU").format(Number(value || 0)) + " ₸";
}

function buildMessage(order) {
  const customer = [order.firstName, order.lastName].filter(Boolean).join(" ") || "Без имени";
  const orderNumber = order.number || order.id || order.externalId || "—";
  const sum = order.totalSumm ?? order.summ ?? 0;
  const city = order.delivery?.address?.city || "Не указан";
  const phone = order.phone || "—";

  return [
    "🚨 <b>Новый крупный заказ</b>",
    "",
    `<b>Заказ:</b> ${orderNumber}`,
    `<b>Сумма:</b> ${formatMoney(sum)}`,
    `<b>Клиент:</b> ${customer}`,
    `<b>Телефон:</b> ${phone}`,
    `<b>Город:</b> ${city}`,
    `<b>Статус:</b> ${order.status || "—"}`,
  ].join("\n");
}

async function main() {
  const state = loadState();
  const notified = new Set(state.notifiedIds || []);

  const data = await retailcrmGet("/api/v5/orders", {
    site: RETAILCRM_SITE,
    limit: 50,
    page: 1,
  });

  const orders = Array.isArray(data.orders) ? data.orders : [];

  const freshLargeOrders = orders.filter((order) => {
    const id = String(order.externalId || order.id || "");
    const sum = Number(order.totalSumm ?? order.summ ?? 0);

    return id && !notified.has(id) && sum >= THRESHOLD;
  });

  for (const order of freshLargeOrders) {
    const id = String(order.externalId || order.id);
    const message = buildMessage(order);

    await sendTelegramMessage(message);
    notified.add(id);

    console.log(`Отправлено уведомление по заказу ${id}`);
  }

  saveState({ notifiedIds: Array.from(notified) });
  console.log(`Проверено заказов: ${orders.length}, отправлено: ${freshLargeOrders.length}`);
}

main().catch((err) => {
  console.error("Ошибка:", err.message);
  process.exit(1);
});