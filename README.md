# testing
Не использовал Claude Code, пользуюсь Chat GPT Pro [model 5.4]/режим Thinking.

Promts:
1) Есть json файл с заказами, нужно их загрузить в мой CRM через API
2) Нужен скрипт, который забирает заказы из RetailCRM API и кладёт в Supabase
3) Нужна веб-страница с графиком заказов (данные из Supabase) с адаптацией под Vercel.
   Ответ ИИ: Вариант 1 на html / Вариант 2 на React/Next.js. (Сделай на react/next.js)
   Страница запустилась с ошибкой: Forbidden use of secret API key in browser
   Следуя советам ИИ, выяснил что по ошибке использовал не тот ключ из Supabase, а именно secret key, а нужно publishable key. После замены ключа всё заработало.
4) Теперь страницу нужно задеплоить на Vercel.
   Ошибка при деплое: 404: Not found. Следуя советам ИИ создал новый Vercel project из этого же репозитория и указал Root Directory = webapp. Redeploy, всё заработало.
5) Теперь нужно настроить уведомление в Telegram когда в RetailCRM появляется заказ на сумму больше 50,000 ₸

Готово.
