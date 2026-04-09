const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.RETAILCRM_BASE_URL;
const API_KEY = process.env.RETAILCRM_API_KEY;
const SITE = process.env.RETAILCRM_SITE;

if (!BASE_URL || !API_KEY || !SITE) {
  console.error(
    "Нужно задать RETAILCRM_BASE_URL, RETAILCRM_API_KEY и RETAILCRM_SITE"
  );
  process.exit(1);
}

const filePath = path.resolve(process.cwd(), "mock_orders.json");

if (!fs.existsSync(filePath)) {
  console.error(`Файл mock_orders.json не найден: ${filePath}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
const sourceOrders = Array.isArray(raw) ? raw : raw.orders;

if (!Array.isArray(sourceOrders)) {
  console.error("mock_orders.json должен быть массивом или объектом { orders: [...] }");
  process.exit(1);
}

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function mapItem(item, index) {
  const mapped = {
    quantity: toNumber(item.quantity ?? item.qty ?? 1, 1),
    initialPrice: toNumber(item.initialPrice ?? item.price ?? item.unitPrice ?? 0, 0),
    productName: item.productName ?? item.name ?? `Товар ${index + 1}`,
  };

  const offerExternalId =
    item.offer?.externalId ??
    item.offerExternalId ??
    item.externalId ??
    item.sku;

  if (offerExternalId) {
    mapped.offer = {
      externalId: String(offerExternalId),
    };
  }

  return mapped;
}

function mapOrder(order, index) {
  return {
    externalId: String(order.externalId ?? `mock-order-${index + 1}`),
    number: order.number ? String(order.number) : undefined,

    firstName: order.firstName ?? order.customer?.firstName ?? "Тест",
    lastName: order.lastName ?? order.customer?.lastName ?? "Пользователь",
    patronymic: order.patronymic ?? order.customer?.patronymic,
    phone: order.phone ?? order.customer?.phone ?? "+70000000000",
    email: order.email ?? order.customer?.email,

    customerComment: order.customerComment ?? order.comment,

    // Эти коды должны существовать в твоем RetailCRM
    status: "new",
    orderType: "main",
    orderMethod: "shopping-cart",

    items: Array.isArray(order.items) && order.items.length > 0
      ? order.items.map(mapItem)
      : [
          {
            quantity: 1,
            initialPrice: 0,
            productName: "Тестовый товар",
          },
        ],
  };
}

const orders = sourceOrders.map(mapOrder);

async function main() {
  const body = new URLSearchParams();
  body.set("site", SITE);
  body.set("orders", JSON.stringify(orders));

  const response = await fetch(`${BASE_URL}/api/v5/orders/upload`, {
    method: "POST",
    headers: {
      "X-API-KEY": API_KEY,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = await response.json().catch(() => null);

  console.log("Ответ RetailCRM:");
  console.log(JSON.stringify(data, null, 2));

  if (!response.ok || !data || data.success !== true) {
    console.error("Загрузка не удалась");
    process.exit(1);
  }

  const uploaded = Array.isArray(data.uploadedOrders) ? data.uploadedOrders.length : 0;
  const failed = Array.isArray(data.failedOrders) ? data.failedOrders.length : 0;

  console.log(`Загружено: ${uploaded}`);
  console.log(`Ошибок: ${failed}`);

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Ошибка:", err.message);
  process.exit(1);
});