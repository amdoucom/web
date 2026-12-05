import { onRequestPost } from '../functions/api/quote.js';

// 带 .html 的旧路径 301 到无扩展路径，避免与 canonical 地址重复收录
const LEGACY_PATHS = {
  '/index.html': '/',
  '/index-zh.html': '/index-zh',
  '/privacy.html': '/privacy',
  '/privacy-en.html': '/privacy-en',
  '/products.html': '/products',
  '/products/index.html': '/products',
  '/products/index': '/products',
  '/products-zh.html': '/products-zh',
  '/about.html': '/about',
  '/about-zh.html': '/about-zh'
};

// 产品落地页：带 .html 或结尾斜杠的地址 301 到规范路径，
// 无扩展路径由静态资源层映射到 public/products/<slug>.html
const PRODUCT_PATH = /^\/products\/[a-z0-9-]+/;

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

    // 统一去掉尾斜杠，避免同一页面出现两个可访问地址
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      const target = new URL(url.pathname.replace(/\/+$/, ''), url);
      target.search = url.search;
      return Response.redirect(target.toString(), 301);
    }

    const legacy = LEGACY_PATHS[url.pathname];
    if (legacy) {
      const target = new URL(legacy, url);
      target.search = url.search;
      return Response.redirect(target.toString(), 301);
    }

    if (PRODUCT_PATH.test(url.pathname) && (url.pathname.endsWith('.html') || url.pathname.endsWith('/'))) {
      const cleanPath = url.pathname.replace(/\/$/, '').replace(/\.html$/, '');
      const target = new URL(cleanPath, url);
      target.search = url.search;
      return Response.redirect(target.toString(), 301);
    }

    if (url.pathname === '/api/quote') {
      if (request.method !== 'POST') {
        return json({ ok: false, error: 'method_not_allowed' }, 405);
      }
      // 每个 IP 每分钟最多 5 次提交，防止刷表单与消耗邮件配额
      if (env.QUOTE_RATE_LIMITER) {
        const ip = request.headers.get('cf-connecting-ip') || 'unknown';
        const result = await env.QUOTE_RATE_LIMITER.limit({ key: ip });
        if (!result.success) {
          return json({ ok: false, error: 'too_many_requests' }, 429);
        }
      }
      return onRequestPost({ request, env });
    }

    return env.ASSETS.fetch(request);
  }
};
