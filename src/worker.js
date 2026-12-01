import { onRequestPost } from '../functions/api/quote.js';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 旧 workers.dev 域名 301 到自定义域名，保留已有收录
    if (url.hostname.endsWith('.workers.dev')) {
      return Response.redirect('https://yakelihyd.com' + url.pathname + url.search, 301);
    }

    if (url.pathname === '/api/quote') {
      if (request.method !== 'POST') {
        return json({ ok: false, error: 'method_not_allowed' }, 405);
      }
      return onRequestPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
