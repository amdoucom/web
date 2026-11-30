const DEFAULT_TO = 'ykltinazhang@zohomail.cn';
const DEFAULT_FROM = 'onboarding@resend.dev';
const MAX_FIELD_LENGTH = 500;
const MIN_ELAPSED_MS = 2000;

const LIMITS = {
  name: 100,
  company: 150,
  customer_phone: 50,
  customer_email: 150,
  country: 80,
  equipment_brand: 100,
  equipment_model: 100,
  oem_part: 100,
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

function clean(value, key) {
  if (value === null || value === undefined) return '';
  const limit = LIMITS[key] || MAX_FIELD_LENGTH;
  return String(value).trim().slice(0, limit);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function buildBody(fields) {
  return [
    '姓名 / Name: ' + (fields.name || '未填写'),
    '公司 / Company: ' + (fields.company || '未填写'),
    '客户联系电话 / Contact number: ' + fields.customer_phone,
    '客户邮箱 / Customer email: ' + fields.customer_email,
    '国家地区 / Country: ' + (fields.country || '未填写'),
    '设备品牌 / Equipment brand: ' + (fields.equipment_brand || '未填写'),
    '设备型号 / Equipment model: ' + (fields.equipment_model || '未填写'),
    'OEM 配件编号 / OEM part: ' + (fields.oem_part || '未填写'),
    '产品型号需求 / Product model: ' + (fields.model || '未填写'),
    '采购数量 / Quantity: ' + (fields.quantity || '未填写'),
    '备注 / Notes: ' + (fields.note || '无')
  ].join('\n');
}

export async function onRequestPost({ request, env }) {
  let payload;
  try {
    payload = await request.json();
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

  const fields = {};
  for (const key of Object.keys(LIMITS)) {
    fields[key] = clean(payload[key], key);
  }

  if (!fields.name || !fields.customer_phone || !fields.customer_email) {
    return json({ ok: false, error: 'missing_required_fields' }, 400);
  }
  if (!isEmail(fields.customer_email)) {
    return json({ ok: false, error: 'invalid_email' }, 400);
  }
  if (!env.RESEND_API_KEY) {
    return json({ ok: false, error: 'email_service_not_configured' }, 503);
  }

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + env.RESEND_API_KEY,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        from: env.QUOTE_FROM || DEFAULT_FROM,
        to: [env.QUOTE_TO || DEFAULT_TO],
        reply_to: fields.customer_email,
        subject: '液压产品报价需求 / Quote request - ' + fields.name,
        text: buildBody(fields)
      })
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
