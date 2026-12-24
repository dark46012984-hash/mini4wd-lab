/**
 * MINI 4WD LAB —— 全球搜索后端代理（兼容 EdgeOne Pages / Cloudflare Pages Functions）
 *
 * 作用：浏览器只请求本站 /api/search，由本函数向 Serper（Google 结果 JSON）发起请求，
 * API Key 只存在托管平台的环境变量里，不会出现在公开网页代码中。
 *
 * 路由：functions/api/search.js  ->  https://你的站点/api/search?q=关键词&lang=zh|en|ja|all
 *
 * 环境变量（在托管平台控制台配置，类型选 Secret / 变量）：
 *   SERPER_API_KEY   Serper 订阅令牌（注册即赠 2500 次，无需绑卡）
 *
 * 平台兼容：EdgeOne 与 Cloudflare Pages 的 onRequest 均收到 { request, env } 对象，
 * 这里统一通过 ctx.request / ctx.env 读取，两边均可运行。
 */

// ---------- 基础配置 ----------
const SERPER_ENDPOINT = 'https://google.serper.dev/search';
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 200;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 20;
const MAX_RESULTS = 10;
const MAX_QUERY_LEN = 80;

// 语言参数映射：前端传 zh / en / ja / all
const HL = { zh: 'zh-CN', en: 'en', ja: 'ja' };
const GL = { zh: 'cn', en: 'us', ja: 'jp' };

// 内存缓存（边缘实例内有效，实例重启即清空）
const cache = new Map();
const rateMap = new Map();

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=UTF-8', ...CORS_HEADERS },
  });
}

function normalizeQuery(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ').slice(0, MAX_QUERY_LEN);
}

function getClientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

function rateLimit(ip) {
  const now = Date.now();
  const list = (rateMap.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (list.length >= RATE_LIMIT_MAX) { rateMap.set(ip, list); return false; }
  list.push(now);
  rateMap.set(ip, list);
  return true;
}

function readCache(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.time > CACHE_TTL_MS) { cache.delete(key); return null; }
  return hit.value;
}

function writeCache(key, value) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { time: Date.now(), value });
}

function normalizeResult(item) {
  let source = '';
  try { source = new URL(item.link || '').hostname; } catch (_) { source = item.source || ''; }
  return {
    title: item.title || '(无标题)',
    url: item.link || '',
    description: item.snippet || '',
    source,
    age: item.date || '',
  };
}

async function callSerper(key, query, lang) {
  const body = { q: query, num: MAX_RESULTS };
  if (HL[lang]) body.hl = HL[lang];
  if (GL[lang]) body.gl = GL[lang];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const resp = await fetch(SERPER_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-KEY': key },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return { status: resp.status, error: `上游返回 ${resp.status}`, detail: text.slice(0, 200) };
    }

    const data = await resp.json();
    const results = (data.organic || []).map(normalizeResult);
    return { status: 200, results };
  } catch (err) {
    return { status: 502, error: err && err.name === 'AbortError' ? '上游请求超时' : '网络请求失败' };
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequest(ctx) {
  const request = ctx.request;
  const env = ctx.env;

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (request.method !== 'GET') return jsonResponse({ error: 'method_not_allowed', message: '仅支持 GET 请求' }, 405);

  const url = new URL(request.url);
  const query = normalizeQuery(url.searchParams.get('q'));
  const lang = ['zh', 'zh-TW', 'en', 'ja', 'all'].includes(url.searchParams.get('lang'))
    ? url.searchParams.get('lang')
    : 'all';

  if (!query) return jsonResponse({ error: 'empty_query', message: '请输入搜索关键词' }, 400);

  const key = env && env.SERPER_API_KEY;
  if (!key) {
    return jsonResponse(
      { error: 'no_key', message: '联网搜索未启用：请在托管平台环境变量中配置 SERPER_API_KEY' },
      503
    );
  }

  const ip = getClientIp(request);
  if (!rateLimit(ip)) return jsonResponse({ error: 'rate_limited', message: '请求过于频繁，请稍后再试' }, 429);

  const cacheKey = `${lang}::${query}`;
  const cached = readCache(cacheKey);
  if (cached) return jsonResponse({ query, lang, results: cached, cached: true });

  // 拼上四驱车语境，避免搜到无关内容
  const finalQuery = /4wd|ミニ四駆|mini 4/i.test(query) ? query : `mini 4wd ${query}`;

  const upstream = await callSerper(key, finalQuery, lang);
  if (upstream.status !== 200) {
    return jsonResponse(
      { error: 'upstream_failed', message: upstream.error, detail: upstream.detail || '' },
      upstream.status === 401 || upstream.status === 403 ? 502 : upstream.status
    );
  }

  writeCache(cacheKey, upstream.results);
  return jsonResponse({ query, lang, results: upstream.results, cached: false });
}
