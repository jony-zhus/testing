"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { RefreshCw, Search, ShoppingCart, TrendingUp, Database } from "lucide-react";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const TABLE_NAME = "retailcrm_orders";

const PIE_COLORS = ["#0f172a", "#334155", "#64748b", "#94a3b8", "#cbd5e1", "#475569"];

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

function formatMoney(value: number | string | null | undefined) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "KZT",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function formatDateLabel(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
  }).format(date);
}

type OrderRow = {
  external_id: string | null;
  number: string | null;
  status: string | null;
  total_sum: number | null;
  order_sum: number | null;
  created_at_crm: string | null;
  synced_at: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  delivery_city: string | null;
};

function groupByDay(rows: OrderRow[]) {
  const map = new Map<string, { date: string; orders: number; revenue: number }>();

  for (const row of rows) {
    const sourceDate = row.created_at_crm || row.synced_at;
    if (!sourceDate) continue;

    const date = new Date(sourceDate);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate()
    ).padStart(2, "0")}`;

    const current = map.get(key) || { date: key, orders: 0, revenue: 0 };
    current.orders += 1;
    current.revenue += Number(row.total_sum || row.order_sum || 0);
    map.set(key, current);
  }

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

function groupByStatus(rows: OrderRow[]) {
  const map = new Map<string, number>();

  for (const row of rows) {
    const key = row.status || "unknown";
    map.set(key, (map.get(key) || 0) + 1);
  }

  return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
}

function groupByCity(rows: OrderRow[]) {
  const map = new Map<string, number>();

  for (const row of rows) {
    const key = row.delivery_city || "Не указан";
    map.set(key, (map.get(key) || 0) + 1);
  }

  return Array.from(map.entries())
    .map(([city, orders]) => ({ city, orders }))
    .sort((a, b) => b.orders - a.orders)
    .slice(0, 8);
}

export default function OrdersChartPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadOrders() {
    if (!supabase) {
      setError("Не заданы NEXT_PUBLIC_SUPABASE_URL или NEXT_PUBLIC_SUPABASE_ANON_KEY");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(
        "external_id, number, status, total_sum, order_sum, created_at_crm, synced_at, first_name, last_name, phone, email, delivery_city"
      )
      .order("created_at_crm", { ascending: true, nullsFirst: false });

    if (error) {
      setError(error.message);
      setOrders([]);
      setLoading(false);
      return;
    }

    setOrders((data as OrderRow[]) || []);
    setLoading(false);
  }

  useEffect(() => {
    loadOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;

    return orders.filter((row) => {
      const haystack = [
        row.number,
        row.status,
        row.first_name,
        row.last_name,
        row.phone,
        row.email,
        row.delivery_city,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [orders, search]);

  const stats = useMemo(() => {
    const totalOrders = filteredOrders.length;
    const totalRevenue = filteredOrders.reduce(
      (sum, row) => sum + Number(row.total_sum || row.order_sum || 0),
      0
    );
    const avgCheck = totalOrders ? totalRevenue / totalOrders : 0;

    return { totalOrders, totalRevenue, avgCheck };
  }, [filteredOrders]);

  const dailyData = useMemo(() => groupByDay(filteredOrders), [filteredOrders]);
  const statusData = useMemo(() => groupByStatus(filteredOrders), [filteredOrders]);
  const cityData = useMemo(() => groupByCity(filteredOrders), [filteredOrders]);

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Заказы из Supabase</h1>
            <p className="mt-1 text-sm text-slate-600">
              Страница для Vercel / Next.js с графиками заказов из таблицы retailcrm_orders.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск по имени, телефону, статусу..."
                className="pl-9"
              />
            </div>
            <Button onClick={loadOrders} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Обновить
            </Button>
          </div>
        </div>

        <Alert className="border-slate-200 bg-white">
          <Database className="h-4 w-4" />
          <AlertDescription>
            Для Vercel добавь переменные окружения <code>NEXT_PUBLIC_SUPABASE_URL</code> и <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>. На клиенте используй только anon key.
          </AlertDescription>
        </Alert>

        {error ? (
          <Alert className="border-red-200 bg-red-50 text-red-700">
            <AlertDescription>Ошибка загрузки: {error}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-slate-500">
                <ShoppingCart className="h-4 w-4" />
                Всего заказов
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">{loading ? "..." : stats.totalOrders}</div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium text-slate-500">
                <TrendingUp className="h-4 w-4" />
                Общая выручка
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">{loading ? "..." : formatMoney(stats.totalRevenue)}</div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">Средний чек</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-semibold">{loading ? "..." : formatMoney(stats.avgCheck)}</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle>Количество заказов по дням</CardTitle>
            </CardHeader>
            <CardContent className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={formatDateLabel} />
                  <YAxis allowDecimals={false} />
                  <Tooltip labelFormatter={formatDateLabel} />
                  <Line type="monotone" dataKey="orders" strokeWidth={3} dot={false} stroke="#0f172a" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle>Выручка по дням</CardTitle>
            </CardHeader>
            <CardContent className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={formatDateLabel} />
                  <YAxis tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip formatter={(value) => formatMoney(value as number)} labelFormatter={formatDateLabel} />
                  <Bar dataKey="revenue" radius={[10, 10, 0, 0]} fill="#334155" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle>Статусы заказов</CardTitle>
            </CardHeader>
            <CardContent className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={statusData} dataKey="value" nameKey="name" outerRadius={100} label>
                    {statusData.map((entry, index) => (
                      <Cell key={`${entry.name}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle>Топ городов</CardTitle>
            </CardHeader>
            <CardContent className="h-[320px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cityData} layout="vertical" margin={{ left: 12, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="city" width={90} />
                  <Tooltip />
                  <Bar dataKey="orders" radius={[0, 10, 10, 0]} fill="#64748b" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-2xl shadow-sm">
          <CardHeader>
            <CardTitle>Последние заказы</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-slate-500">
                    <th className="px-3 py-2">Номер</th>
                    <th className="px-3 py-2">Клиент</th>
                    <th className="px-3 py-2">Город</th>
                    <th className="px-3 py-2">Статус</th>
                    <th className="px-3 py-2">Сумма</th>
                    <th className="px-3 py-2">Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders
                    .slice()
                    .sort(
                      (a, b) =>
                        new Date(b.created_at_crm || b.synced_at || 0).getTime() -
                        new Date(a.created_at_crm || a.synced_at || 0).getTime()
                    )
                    .slice(0, 10)
                    .map((row) => (
                      <tr key={row.external_id || row.number || Math.random()} className="border-b last:border-0">
                        <td className="px-3 py-3 font-medium">{row.number || "—"}</td>
                        <td className="px-3 py-3">{[row.first_name, row.last_name].filter(Boolean).join(" ") || "—"}</td>
                        <td className="px-3 py-3">{row.delivery_city || "—"}</td>
                        <td className="px-3 py-3">{row.status || "—"}</td>
                        <td className="px-3 py-3">{formatMoney(row.total_sum || row.order_sum)}</td>
                        <td className="px-3 py-3">
                          {row.created_at_crm ? new Date(row.created_at_crm).toLocaleString("ru-RU") : "—"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
