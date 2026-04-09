require("dotenv").config();
const { createClient } = require("@supabase/supabase-js");

const RETAILCRM_BASE_URL = process.env.RETAILCRM_BASE_URL;
const RETAILCRM_API_KEY = process.env.RETAILCRM_API_KEY;
const RETAILCRM_SITE = process.env.RETAILCRM_SITE;

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_TABLE = process.env.SUPABASE_TABLE || "retailcrm_orders";

if (
  !RETAILCRM_BASE_URL ||
  !RETAILCRM_API_KEY ||
  !RETAILCRM_SITE ||
  !SUPABASE_URL ||
  !SUPABASE_SERVICE_ROLE_KEY
) {
  console.error("Не заданы обязательные переменные окружения.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function retailcrmGet(path, query = {}) {
  const url = new URL(`${RETAILCRM_BASE_URL}${path}`);

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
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
    throw new Error(
      `RetailCRM GET error: ${res.status} ${JSON.stringify(data)}`
    );
  }

  return data;
}

function mapOrder(order) {
  return {
    external_id: order.externalId || null,
    retailcrm_id: order.id || null,
    number: order.number || null,
    site: order.site || null,
    order_type: order.orderType || null,
    order_method: order.orderMethod || null,
    status: order.status || null,
    first_name: order.firstName || null,
    last_name: order.lastName || null,
    phone: order.phone || null,
    email: order.email || null,
    country_iso: order.countryIso || null,
    currency: order.currency || null,
    total_sum: order.totalSumm ?? null,
    order_sum: order.summ ?? null,
    created_at_crm: order.createdAt || null,
    status_updated_at_crm: order.statusUpdatedAt || null,
    customer_comment: order.customerComment || null,
    delivery_city: order.delivery?.address?.city || null,
    delivery_text: order.delivery?.address?.text || null,
    items_count: Array.isArray(order.items) ? order.items.length : 0,
    raw_json: order,
    synced_at: new Date().toISOString(),
  };
}

async function upsertBatch(rows) {
  const { error } = await supabase
    .from(SUPABASE_TABLE)
    .upsert(rows, {
      onConflict: "external_id",
      ignoreDuplicates: false,
    });

  if (error) {
    throw new Error(`Supabase upsert error: ${error.message}`);
  }
}

async function fetchOrdersPage(page = 1, limit = 50) {
  // Для RetailCRM список заказов обычно получают через /api/v5/orders
  return retailcrmGet("/api/v5/orders", {
    site: RETAILCRM_SITE,
    page,
    limit,
  });
}

async function syncAllOrders() {
  let page = 1;
  const limit = 50;
  let totalSynced = 0;

  while (true) {
    console.log(`Загружаю страницу ${page}...`);

    const data = await fetchOrdersPage(page, limit);
    const orders = Array.isArray(data.orders) ? data.orders : [];

    if (orders.length === 0) {
      break;
    }

    const mapped = orders.map(mapOrder);
    await upsertBatch(mapped);

    totalSynced += mapped.length;
    console.log(`Страница ${page}: сохранено ${mapped.length}`);

    // stop condition
    if (orders.length < limit) {
      break;
    }

    page += 1;
  }

  console.log(`Готово. Всего синхронизировано: ${totalSynced}`);
}

syncAllOrders().catch((err) => {
  console.error("Ошибка синхронизации:", err.message);
  process.exit(1);
});