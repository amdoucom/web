const DEFAULT_TO = 'ykltinazhang@zohomail.cn';
const DEFAULT_FROM = 'onboarding@resend.dev';
const MAX_FIELD_LENGTH = 500;
const MIN_ELAPSED_MS = 2000;
const MAX_ATTACHMENTS = 20;
const MAX_ATTACHMENT_BYTES = 6 * 1024 * 1024;
const MAX_BODY_BYTES = 12 * 1024 * 1024;

const LIMITS = {
  name: 100,
  company: 150,
  customer_phone: 50,
  customer_email: 120,
  customer_whatsapp: 50,
  country: 80,
  model: 150,
  quantity: 20,
  note: 2000
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

// 只接受本站页面发起的提交：要求 Sec-Fetch-Site 为同源，或 Origin 与本站一致
function isSameOrigin(request) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = request.headers.get('origin');
  if (!origin) return site === 'same-origin';
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch (error) {
    return false;
  }
}

// 去掉控制字符，避免邮件主题或正文被换行注入
function clean(value, key) {
  if (value === null || value === undefined) return '';
  const limit = LIMITS[key] || MAX_FIELD_LENGTH;
  return String(value).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit);
}

function buildAttachments(raw) {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const list = [];
  let totalBytes = 0;
  for (const item of raw.slice(0, MAX_ATTACHMENTS)) {
    if (!item || typeof item.content !== 'string') continue;
    const content = item.content.replace(/\s+/g, '');
    if (!content || !/^[A-Za-z0-9+/]+={0,2}$/.test(content)) continue;
    totalBytes += Math.floor((content.length * 3) / 4);
    if (totalBytes > MAX_ATTACHMENT_BYTES) return null;
    const filename = String(item.filename || 'photo.jpg')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim()
      .slice(0, 120) || 'photo.jpg';
    list.push({ filename, content });
  }
  return list;
}

function buildBody(fields, photoCount) {
  return [
    '姓名 / Name: ' + (fields.name || '未填写'),
    '公司 / Company: ' + (fields.company || '未填写'),
    '联系电话 / Contact number: ' + (fields.customer_phone || '未填写'),
    '客户邮箱 / Email: ' + (fields.customer_email || '未填写'),
    '客户 WhatsApp: ' + (fields.customer_whatsapp || '未填写'),
    '国家地区 / Country: ' + (fields.country || '未填写'),
    '产品型号需求 / Product model: ' + fields.model,
    '采购数量 / Quantity: ' + fields.quantity,
    '产品图片 / Photos: ' + (photoCount ? photoCount + ' 张（见附件）' : '无'),
    '备注 / Notes: ' + (fields.note || '无')
  ].join('\n');
}

export async function onRequestPost({ request, env }) {
  if (!isSameOrigin(request)) {
    return json({ ok: false, error: 'origin_not_allowed' }, 403);
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return json({ ok: false, error: 'unsupported_media_type' }, 415);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json({ ok: false, error: 'payload_too_large' }, 413);
  }

  let raw;
  try {
    raw = await request.text();
  } catch (error) {
    return json({ ok: false, error: 'invalid_body' }, 400);
  }
  if (raw.length > MAX_BODY_BYTES) {
    return json({ ok: false, error: 'payload_too_large' }, 413);
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (error) {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  // 反爬：蜜罐字段被填写，或提交速度快于真人填写下限，一律视为机器人
  if (payload.website) {
    return json({ ok: false, error: 'rejected' }, 400);
  }
  if (!(Number(payload.elapsed_ms) >= MIN_ELAPSED_MS)) {
    return json({ ok: false, error: 'rejected' }, 400);
  }

  const modelUnknown = payload.model_unknown === true || payload.model_unknown === '1' || payload.model_unknown === 'on';

  const fields = {};
  for (const key of Object.keys(LIMITS)) {
    fields[key] = clean(payload[key], key);
  }

  if (!fields.model) {
    if (!modelUnknown) {
      return json({ ok: false, error: 'missing_required_fields' }, 400);
    }
    fields.model = '未确定型号（按工况选型）';
  }
  if (!fields.quantity) {
    fields.quantity = '待确认';
  }

  // 手机号/微信、邮箱、WhatsApp 至少填写一项，否则销售无法联系客户
  if (!fields.customer_phone && !fields.customer_email && !fields.customer_whatsapp) {
    return json({ ok: false, error: 'missing_contact' }, 400);
  }
  if (fields.customer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.customer_email)) {
    return json({ ok: false, error: 'invalid_email' }, 400);
  }

  const attachments = buildAttachments(payload.attachments);
  if (!attachments) {
    return json({ ok: false, error: 'attachments_too_large' }, 400);
  }
  if (!env.RESEND_API_KEY) {
    return json({ ok: false, error: 'email_service_not_configured' }, 503);
  }

  const message = {
    from: env.QUOTE_FROM || DEFAULT_FROM,
    to: [env.QUOTE_TO || DEFAULT_TO],
    subject: '液压产品报价需求 / Quote request - ' + (fields.name || fields.model),
    text: buildBody(fields, attachments.length)
  };
  if (fields.customer_email) {
    message.reply_to = fields.customer_email;
  }
  if (attachments.length) {
    message.attachments = attachments;
  }

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + env.RESEND_API_KEY,
        'content-type': 'application/json'
      },
      body: JSON.stringify(message)
    });
  } catch (error) {
    return json({ ok: false, error: 'email_service_unreachable' }, 502);
  }

  if (!response.ok) {
    await response.text();
    return json({ ok: false, error: 'email_send_failed' }, 502);
  }

  return json({ ok: true });
}
