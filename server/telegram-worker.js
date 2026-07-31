/* ============================================================
   Обработчик заявок для Cloudflare Workers.
   Принимает заявку с сайта и пересылает её в Telegram.

   Токен бота лежит в настройках воркера, а не в коде сайта —
   поэтому его нельзя подсмотреть в браузере.

   Как поставить — в README.md, раздел «Заявки в Telegram».
   ============================================================ */

// Домены, с которых разрешено принимать заявки.
// Добавьте сюда адрес сайта, когда он появится.
const ALLOWED = [
  'https://nadirzhon.github.io',
  // когда появится свой домен — впишите его сюда, вместе с вариантом на www
  // 'https://stroyflex.ru',
  // 'https://www.stroyflex.ru',
  'http://localhost:8777',
];

const cors = (origin) => ({
  'Access-Control-Allow-Origin': ALLOWED.includes(origin) ? origin : ALLOWED[0],
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = cors(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response('Только POST', { status: 405, headers });
    }
    if (ALLOWED.length && origin && !ALLOWED.includes(origin)) {
      return new Response('Чужой домен', { status: 403, headers });
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return new Response('Не разобрал запрос', { status: 400, headers });
    }

    const name = String(data.name || '').slice(0, 120).trim();
    const phone = String(data.phone || '').slice(0, 60).trim();
    const text = String(data.text || '').slice(0, 3800).trim();

    if (!name || !phone || !text) {
      return new Response('Не хватает имени, телефона или списка', { status: 400, headers });
    }

    const tg = await fetch(
      `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: env.CHAT_ID,
          text,
          disable_web_page_preview: true,
        }),
      }
    );

    if (!tg.ok) {
      const detail = await tg.text();
      console.log('Telegram отказал:', detail);
      return new Response('Telegram не принял сообщение', { status: 502, headers });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  },
};
