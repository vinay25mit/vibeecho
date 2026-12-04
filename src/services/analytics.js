import { SITE_CONFIG } from '../config/siteConfig';

const ABACUS_API = 'https://abacus.jasoncameron.dev';
const COUNT_API = 'https://countapi.mileshilliard.com/api/v1';
const VISIT_COOLDOWN_MS = 30_000;

export function getTodayKey(date = new Date()) {
  return `day-${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function safeKey(value) {
  return String(value || 'unknown').toLowerCase().replace(/[^a-z0-9-_]/g, '-').slice(0, 64);
}

function safeNamespace() {
  return String(SITE_CONFIG.analytics.counterNamespace || 'vibeecho-global-v1')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-');
}

async function fetchWithTimeout(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

async function hitCounter(key, increment = true) {
  const endpoint = increment ? 'hit' : 'get';
  const ns = safeNamespace();
  const cleanKey = safeKey(key);
  try {
    const response = await fetchWithTimeout(`${ABACUS_API}/${endpoint}/${encodeURIComponent(ns)}/${encodeURIComponent(cleanKey)}`);
    if (!increment && response.status === 404) return 0;
    if (response.ok) {
      const data = await response.json();
      return Number(data?.value ?? data?.count ?? 0) || 0;
    }
  } catch {
    // Use the backup counter below.
  }

  const combinedKey = `${ns}_${cleanKey}`.replace(/[^a-z0-9_-]/gi, '_');
  const response = await fetchWithTimeout(`${COUNT_API}/${endpoint}/${encodeURIComponent(combinedKey)}`);
  if (!increment && response.status === 404) return 0;
  if (!response.ok) throw new Error(`Counter request failed (${response.status}).`);
  const data = await response.json();
  return Number(data?.value ?? data?.count ?? 0) || 0;
}

function localValue(key) {
  try {
    return Number(localStorage.getItem(`ve_analytics_${key}`) || 0);
  } catch {
    return 0;
  }
}

function incrementLocal(key) {
  try {
    const next = localValue(key) + 1;
    localStorage.setItem(`ve_analytics_${key}`, String(next));
    return next;
  } catch {
    return 0;
  }
}

export function initExternalAnalytics() {
  if (typeof document === 'undefined') return;
  const measurementId = String(SITE_CONFIG.analytics.googleAnalyticsId || '').trim();
  if (!measurementId || document.getElementById('ve-ga4-script')) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', measurementId);

  const script = document.createElement('script');
  script.id = 've-ga4-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

export async function trackSiteVisit() {
  const now = Date.now();
  let lastVisit = 0;
  try {
    lastVisit = Number(sessionStorage.getItem('ve_last_site_visit') || 0);
  } catch {
    // Tracking can continue when browser storage is unavailable.
  }
  const countVisit = !lastVisit || now - lastVisit >= VISIT_COOLDOWN_MS;
  if (countVisit) {
    try { sessionStorage.setItem('ve_last_site_visit', String(now)); } catch { /* ignore */ }
    incrementLocal('total-visits');
    incrementLocal(getTodayKey());
  }

  try {
    const [totalVisits, todayVisits] = await Promise.all([
      hitCounter('total-visits', countVisit),
      hitCounter(getTodayKey(), countVisit),
    ]);
    return { totalVisits, todayVisits, online: true };
  } catch {
    return {
      totalVisits: localValue('total-visits'),
      todayVisits: localValue(getTodayKey()),
      online: false,
    };
  }
}

export async function trackSection(sectionId) {
  const section = safeKey(sectionId || 'random');
  const now = Date.now();
  const storageKey = `ve_last_section_${section}`;
  let lastTracked = 0;
  try { lastTracked = Number(sessionStorage.getItem(storageKey) || 0); } catch { /* ignore */ }
  const shouldCount = !lastTracked || now - lastTracked >= VISIT_COOLDOWN_MS;
  if (shouldCount) {
    try { sessionStorage.setItem(storageKey, String(now)); } catch { /* ignore */ }
    incrementLocal(`tool-${section}`);
    hitCounter(`tool-${section}`, true).catch(() => {});
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'section_view', { section_id: section });
    }
  }
}

export async function fetchAnalyticsSnapshot(sectionIds = []) {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const keys = ['total-visits', getTodayKey(), getTodayKey(yesterday)];
  let online = true;
  const [totalVisits, todayVisits, yesterdayVisits] = await Promise.all(keys.map(async (key) => {
    try { return await hitCounter(key, false); } catch { online = false; return localValue(key); }
  }));

  const sectionCounts = {};
  await Promise.all(sectionIds.map(async (id) => {
    const key = `tool-${safeKey(id)}`;
    try { sectionCounts[id] = await hitCounter(key, false); } catch { online = false; sectionCounts[id] = localValue(key); }
  }));
  return { totalVisits, todayVisits, yesterdayVisits, sectionCounts, online };
}
