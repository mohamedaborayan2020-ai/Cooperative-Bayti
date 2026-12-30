'use strict';

const FIREBASE_PROJECT_ID = 'gen-lang-client-0217466779';
const FIREBASE_DATABASE_ID = 'ai-studio-android-02ba27c1-cb61-4e7a-bdd2-27b780c98da2';
const FIREBASE_API_KEY = 'AIzaSyB-nFvrb7qauC2-ZwGtQE1LLUQOr5W7UPI';

const CACHE_STORAGE_KEY = 'bayti_card_cached_data_v7';
const SESSION_STORAGE_KEY = 'bayti_active_session_v7';
const KEY_HEX_RE = /^[a-f0-9]{24,64}$/i;

// Exact palettes mirroring FannedGiftTierDeck.kt & CardColorPalette
const STAGE_PALETTES = [
  {
    code: 'EMERALD_ATLAS',
    shortAr: 'العادي',
    fullAr: 'المستوى العادي',
    bg: 'linear-gradient(135deg, #0A6648 0%, #064E3B 52%, #032C22 100%)',
    border: '#34D399',
    accent: '#A7F3D0',
    badgeBg: 'rgba(4,58,44,0.82)',
    badgeBorder: '#34D399',
    badgeText: '#A7F3D0',
    primaryHex: '#0A6648'
  },
  {
    code: 'BRONZE_COPPER',
    shortAr: 'البرونزي',
    fullAr: 'المستوى البرونزي',
    bg: 'linear-gradient(135deg, #C2640E 0%, #8A4407 52%, #5A2A03 100%)',
    border: '#FBBF24',
    accent: '#FEF3C7',
    badgeBg: 'rgba(107,52,5,0.82)',
    badgeBorder: '#FBBF24',
    badgeText: '#FEF3C7',
    primaryHex: '#C2640E'
  },
  {
    code: 'SILVER_SLATE',
    shortAr: 'الفضي',
    fullAr: 'المستوى الفضي',
    bg: 'linear-gradient(135deg, #566579 0%, #334155 52%, #0F172A 100%)',
    border: '#E2E8F0',
    accent: '#F8FAFC',
    badgeBg: 'rgba(30,41,59,0.82)',
    badgeBorder: '#E2E8F0',
    badgeText: '#F8FAFC',
    primaryHex: '#566579'
  },
  {
    code: 'ROYAL_GOLD',
    shortAr: 'الذهبي',
    fullAr: 'المستوى الذهبي',
    bg: 'linear-gradient(135deg, #D97706 0%, #92400E 52%, #451A03 100%)',
    border: '#FDE047',
    accent: '#FEF08A',
    badgeBg: 'rgba(92,40,4,0.82)',
    badgeBorder: '#FDE047',
    badgeText: '#FEF08A',
    primaryHex: '#D97706'
  }
];

const CARD_THEME_PALETTES = {
  EMERALD_ATLAS: { startHex: '#065F46', midHex: '#064E3B', endHex: '#022C22', borderHex: '#D4AF37' },
  CEDAR_FOREST: { startHex: '#0F766E', midHex: '#115E59', endHex: '#042F2E', borderHex: '#2DD4BF' },
  SAHARAN_GOLD: { startHex: '#854D0E', midHex: '#B45309', endHex: '#451A03', borderHex: '#FACC15' },
  OLIVE_HERITAGE: { startHex: '#1E3A2F', midHex: '#14532D', endHex: '#052E16', borderHex: '#34D399' }
};

const GIFT_HIGHLIGHT_PALETTES = {
  PEARL_GIFT_CHAMPAGNE: { startHex: '#FFFDF7', midHex: '#F7EBD2', endHex: '#EAD39C', borderHex: '#C59B27', isLightSurface: true },
  IVORY_EMERALD_LUXE: { startHex: '#F0FDF4', midHex: '#DCFCE7', endHex: '#BBF7D0', borderHex: '#D97706', isLightSurface: true }
};

const DEFAULT_STAGES = [
  { stageNumber: 1, labelAr: 'المستوى العادي', targetGiftMad: 50, slotPoints: 5, slotValueMad: 5, targetPoints: 50 },
  { stageNumber: 2, labelAr: 'المستوى البرونزي', targetGiftMad: 100, slotPoints: 10, slotValueMad: 10, targetPoints: 100 },
  { stageNumber: 3, labelAr: 'المستوى الفضي', targetGiftMad: 150, slotPoints: 15, slotValueMad: 20, targetPoints: 150 },
  { stageNumber: 4, labelAr: 'المستوى الذهبي', targetGiftMad: 200, slotPoints: 20, slotValueMad: 20, targetPoints: 200 }
];

let deferredPrompt = null;
let currentActiveCard = null;
let currentActiveStore = null;
let showStarsOverride = false;
let selectedFanIdx = -1;
let starUidSeq = 0;
let activeStoreKey = '';
let activeCardKey = '';
let lastRenderedSignature = '';
let isLiveFetchInFlight = false;
let livePollTimer = null;
let livePollErrorCount = 0;
let lastLiveFetchAtMs = 0;
let activeSelectedOffer = null;
let lastRenderedOffersSig = '';
let lastRenderedWinnersSig = '';

function lsGet(key) {
  try { return localStorage.getItem(key); } catch (_) { return null; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, val); return true; } catch (_) { return false; }
}
function lsRemove(key) {
  try { localStorage.removeItem(key); } catch (_) {}
}
function stripHeavyDataUrlsForCache(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(stripHeavyDataUrlsForCache);
  const out = {};
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'string' && v.startsWith('data:image/') && v.length > 8192) {
      out[k] = '';
    } else if (v && typeof v === 'object') {
      out[k] = stripHeavyDataUrlsForCache(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

// Drop stale cached payloads while migrating saved session keys so returning phones never lose their linked card
if (!lsGet(SESSION_STORAGE_KEY)) {
  const legacySess =
    lsGet('bayti_active_session_v6') ||
    lsGet('bayti_active_session_v5') ||
    lsGet('bayti_active_session_v4') ||
    lsGet('bayti_active_session_v3') ||
    lsGet('bayti_active_session_v2') ||
    lsGet('bayti_active_session_v1') ||
    lsGet('bayti_active_session');
  if (legacySess) {
    lsSet(SESSION_STORAGE_KEY, legacySess);
  }
}
['v1', 'v2', 'v3', 'v4', 'v5', 'v6'].forEach((v) => {
  lsRemove('bayti_card_cached_data_' + v);
  lsRemove('bayti_active_session_' + v);
});

function shortLabelAr(stageNumber, fallbackLabel) {
  if (stageNumber === 1) return 'المستوى العادي';
  if (stageNumber === 2) return 'المستوى البرونزي';
  if (stageNumber === 3) return 'المستوى الفضي';
  if (stageNumber === 4) return 'المستوى الذهبي';
  return fallbackLabel || ('المستوى ' + stageNumber);
}

function shortChipAr(stageNumber) {
  if (stageNumber === 1) return 'العادي';
  if (stageNumber === 2) return 'البرونزي';
  if (stageNumber === 3) return 'الفضي';
  if (stageNumber === 4) return 'الذهبي';
  return 'م' + stageNumber;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => { t.classList.remove('show'); }, 3000);
}

function getUrlParam(names) {
  const sp = new URLSearchParams(window.location.search);
  for (const name of names) {
    const val = sp.get(name);
    if (val && val.trim().length > 0) return val.trim();
  }
  return '';
}

function parseFsValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(parseFsValue);
  if ('mapValue' in v) {
    const out = {};
    const f = (v.mapValue && v.mapValue.fields) || {};
    Object.keys(f).forEach((k) => { out[k] = parseFsValue(f[k]); });
    return out;
  }
  return null;
}

function parseFsDoc(json) {
  const out = {};
  const fields = (json && json.fields) || {};
  Object.keys(fields).forEach((k) => { out[k] = parseFsValue(fields[k]); });
  return out;
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PORTAL_VERSION = 'v23';

function updateSyncStatusPill(text, tone) {
  const el = document.getElementById('portalSyncStatusBtn');
  if (!el) return;
  const span = el.querySelector ? el.querySelector('span') : null;
  if (span) span.textContent = text;
  else el.textContent = text;
  if (tone === 'ok') {
    el.style.background = '#ECFDF5';
    el.style.borderColor = '#6EE7B7';
    el.style.color = '#065F46';
  } else if (tone === 'warn') {
    el.style.background = '#FFFBEB';
    el.style.borderColor = '#FCD34D';
    el.style.color = '#92400E';
  } else if (tone === 'error') {
    el.style.background = '#FEF2F2';
    el.style.borderColor = '#FCA5A5';
    el.style.color = '#991B1B';
  } else {
    el.style.background = '#F8FAFC';
    el.style.borderColor = '#CBD5E1';
    el.style.color = '#334155';
  }
}

function sanitizeRefCode(raw) {
  const clean = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);
  return clean.length >= 3 ? clean : '';
}

function normalizeWaDigits(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00212')) return d.slice(2);
  if (d.startsWith('212') && d.length >= 11) return d;
  if (d.startsWith('0') && d.length === 10) return '212' + d.slice(1);
  return d.length >= 9 && d.length <= 15 ? d : '';
}

function getStoreWaDigits(storeObj, fallbackWa) {
  const st = storeObj || {};
  return normalizeWaDigits(st.customerInquiryWhatsAppPhone || st.socialWhatsAppPhone || fallbackWa || '');
}

function copyToClipboardSafe(text, okMsg) {
  if (!text) return;
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).then(() => showToast(okMsg)).catch(() => showToast(text));
  } else {
    showToast(okMsg);
  }
}

// Deterministic offline QR fallback canvas
function renderQrFallbackCanvas(canvas, text) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  const N = 25;
  const m = [];
  for (let i = 0; i < N; i++) m.push(new Array(N).fill(0));
  function drawFinder(r0, c0) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
          m[r0 + r][c0 + c] = 1;
        }
      }
    }
  }
  drawFinder(0, 0);
  drawFinder(0, N - 7);
  drawFinder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) {
    m[6][i] = (i % 2 === 0) ? 1 : 0;
    m[i][6] = (i % 2 === 0) ? 1 : 0;
  }
  let hash = 0;
  const s = String(text || 'BAYTI');
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash) + s.charCodeAt(i);
    hash |= 0;
  }
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const inFinder = (r < 8 && c < 8) || (r < 8 && c >= N - 8) || (r >= N - 8 && c < 8);
      const inTiming = (r === 6 || c === 6);
      if (!inFinder && !inTiming) {
        m[r][c] = (Math.sin((r * 31) + (c * 17) + hash) > 0) ? 1 : 0;
      }
    }
  }
  const cell = size / N;
  ctx.fillStyle = '#0B2419';
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (m[r][c]) ctx.fillRect(c * cell, r * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
}

// Exact SVG helper
function createSvgEl(tag, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.keys(attrs || {}).forEach((k) => el.setAttribute(k, String(attrs[k])));
  return el;
}

// EXACT 10-Facet 3D Golden Star mirroring GoldenStar3D() in LoyaltyCardComponents.kt
function buildStarSvg(filled) {
  const uid = ++starUidSeq;
  const svg = createSvgEl('svg', { viewBox: '0 0 60 60', 'aria-hidden': 'true' });
  const cx = 30, cy = 30, outerR = 27.6, innerR = outerR * 0.40;
  const outer = [], inner = [];
  for (let i = 0; i < 5; i++) {
    const aOut = -Math.PI / 2 + i * (2 * Math.PI / 5);
    const aIn = aOut + Math.PI / 5;
    outer.push([cx + outerR * Math.cos(aOut), cy + outerR * Math.sin(aOut)]);
    inner.push([cx + innerR * Math.cos(aIn), cy + innerR * Math.sin(aIn)]);
  }
  const starPtsStr = (dy) => {
    const pts = [];
    for (let i = 0; i < 5; i++) {
      pts.push(outer[i][0].toFixed(2) + ',' + (outer[i][1] + dy).toFixed(2));
      pts.push(inner[i][0].toFixed(2) + ',' + (inner[i][1] + dy).toFixed(2));
    }
    return pts.join(' ');
  };

  if (filled) {
    svg.appendChild(createSvgEl('polygon', { points: starPtsStr(2.4), fill: 'rgba(0,0,0,0.44)' }));
    const lightFacets = ['#FFFDE7', '#FFEA79', '#FDE047', '#FFD54F', '#FFF9C4'];
    const shadowFacets = ['#D97706', '#B45309', '#78350F', '#92400E', '#D97706'];
    for (let i = 0; i < 5; i++) {
      const pOut = outer[i];
      const prevIn = inner[(i + 4) % 5];
      const currIn = inner[i];
      svg.appendChild(createSvgEl('polygon', {
        points: `${cx},${cy} ${pOut[0].toFixed(2)},${pOut[1].toFixed(2)} ${prevIn[0].toFixed(2)},${prevIn[1].toFixed(2)}`,
        fill: lightFacets[i]
      }));
      svg.appendChild(createSvgEl('polygon', {
        points: `${cx},${cy} ${pOut[0].toFixed(2)},${pOut[1].toFixed(2)} ${currIn[0].toFixed(2)},${currIn[1].toFixed(2)}`,
        fill: shadowFacets[i]
      }));
    }
    svg.appendChild(createSvgEl('polygon', {
      points: starPtsStr(0),
      fill: 'none',
      stroke: '#FEF9C3',
      'stroke-width': '1.2',
      'stroke-linejoin': 'round'
    }));
    svg.appendChild(createSvgEl('circle', { cx: cx, cy: cy, r: '2.1', fill: '#FFFFFF' }));
  } else {
    const rimId = 'srim_' + uid;
    const defs = createSvgEl('defs');
    const lg = createSvgEl('linearGradient', {
      id: rimId,
      gradientUnits: 'userSpaceOnUse',
      x1: outer[4][0].toFixed(1),
      y1: outer[4][1].toFixed(1),
      x2: outer[2][0].toFixed(1),
      y2: outer[2][1].toFixed(1)
    });
    lg.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#FDE047' }));
    lg.appendChild(createSvgEl('stop', { offset: '50%', 'stop-color': '#F59E0B' }));
    lg.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#B45309' }));
    defs.appendChild(lg);
    svg.appendChild(defs);

    svg.appendChild(createSvgEl('polygon', { points: starPtsStr(1.8), fill: 'rgba(0,0,0,0.22)' }));
    svg.appendChild(createSvgEl('polygon', { points: starPtsStr(0), fill: 'rgba(0,0,0,0.20)' }));
    for (let i = 0; i < 5; i++) {
      const pOut = outer[i];
      const prevIn = inner[(i + 4) % 5];
      const currIn = inner[i];
      svg.appendChild(createSvgEl('polygon', {
        points: `${cx},${cy} ${pOut[0].toFixed(2)},${pOut[1].toFixed(2)} ${prevIn[0].toFixed(2)},${prevIn[1].toFixed(2)}`,
        fill: 'rgba(253,224,71,0.34)'
      }));
      svg.appendChild(createSvgEl('polygon', {
        points: `${cx},${cy} ${pOut[0].toFixed(2)},${pOut[1].toFixed(2)} ${currIn[0].toFixed(2)},${currIn[1].toFixed(2)}`,
        fill: 'rgba(180,83,9,0.22)'
      }));
    }
    svg.appendChild(createSvgEl('polygon', {
      points: starPtsStr(0),
      fill: 'none',
      stroke: 'url(#' + rimId + ')',
      'stroke-width': '1.8',
      'stroke-linejoin': 'round'
    }));
    svg.appendChild(createSvgEl('circle', { cx: cx, cy: cy, r: '1.6', fill: 'rgba(253,224,71,0.55)' }));
  }
  return svg;
}

function renderPanelList(panelId, listId, items, itemRenderer) {
  const panel = document.getElementById(panelId);
  const list = document.getElementById(listId);
  if (!panel || !list) return;
  list.innerHTML = '';
  if (!Array.isArray(items) || items.length === 0) {
    panel.classList.add('hidden');
    return;
  }
  items.forEach((it) => {
    const el = itemRenderer(it);
    if (el) list.appendChild(el);
  });
  panel.classList.remove('hidden');
}

function renderInbox(store, card) {
  const list = document.getElementById('inboxList');
  const badge = document.getElementById('bellBadge');
  if (!list) return;
  const dispatches = Array.isArray(card.cardDispatches) ? card.cardDispatches : [];
  const messages = Array.isArray(store.messages) ? store.messages : [];
  const totalCount = dispatches.length + messages.length;
  if (badge) {
    if (totalCount > 0) {
      badge.textContent = String(totalCount > 99 ? '99+' : totalCount);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
  list.innerHTML = '';
  if (totalCount === 0) {
    const empty = document.createElement('div');
    empty.className = 'panel-item';
    empty.innerHTML = '<div class="panel-item-sub">لا توجد إشعارات جديدة حالياً.</div>';
    list.appendChild(empty);
    return;
  }
  dispatches.forEach((d) => {
    const row = document.createElement('div');
    row.className = 'panel-item';
    row.style.flexDirection = 'column';
    row.style.alignItems = 'stretch';
    const bonusHtml = Number(d.bonusPointsAdded) > 0
      ? '<span class="dispatch-bonus-pill">+' + Number(d.bonusPointsAdded) + ' نقطة</span>'
      : '';
    const phoneHtml = d.senderPhone
      ? '<div class="panel-item-sub" style="color:#0F3624;font-weight:700;">📞 هاتف المرسل: <span dir="ltr">' + escapeHtml(d.senderPhone) + '</span></div>'
      : '';
    row.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
        '<div class="panel-item-title">🪪 ' + escapeHtml(d.title || 'بطاقة الوفاء الخاصة بك جاهزة ومحدّثة') + '</div>' +
        bonusHtml +
      '</div>' +
      (d.message ? '<div class="panel-item-sub" style="white-space:pre-wrap;">' + escapeHtml(d.message) + '</div>' : '') +
      phoneHtml;
    list.appendChild(row);
  });
  messages.forEach((m) => {
    const row = document.createElement('div');
    row.className = 'panel-item';
    row.style.flexDirection = 'column';
    row.style.alignItems = 'stretch';
    row.innerHTML =
      '<div class="panel-item-title">📢 ' + escapeHtml(m.titleAr || 'رسالة من التعاونية') + '</div>' +
      (m.bodyAr ? '<div class="panel-item-sub" style="white-space:pre-wrap;">' + escapeHtml(m.bodyAr) + '</div>' : '');
    list.appendChild(row);
  });
}

function makeMiniStarSvg(filled) {
  const uid = ++starUidSeq;
  const svg = createSvgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
  const cx = 12, cy = 12, outer = 10.8, inner = 5.1;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = (i % 2 === 0) ? outer : inner;
    const a = (i * 36 - 90) * Math.PI / 180;
    pts.push((cx + Math.cos(a) * r).toFixed(2) + ',' + (cy + Math.sin(a) * r).toFixed(2));
  }
  if (filled) {
    const gid = 'mg_' + uid;
    const defs = createSvgEl('defs');
    const lg = createSvgEl('linearGradient', { id: gid, x1: '0', y1: '0', x2: '1', y2: '1' });
    lg.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#FEF08A' }));
    lg.appendChild(createSvgEl('stop', { offset: '55%', 'stop-color': '#FBBF24' }));
    lg.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#D97706' }));
    defs.appendChild(lg);
    svg.appendChild(defs);
    svg.appendChild(createSvgEl('polygon', {
      points: pts.join(' '),
      fill: 'url(#' + gid + ')',
      stroke: '#FFFBEB',
      'stroke-width': '0.8'
    }));
  } else {
    svg.appendChild(createSvgEl('polygon', {
      points: pts.join(' '),
      fill: 'rgba(31,22,12,0.86)',
      stroke: 'rgba(245,158,11,0.58)',
      'stroke-width': '0.9'
    }));
  }
  return svg;
}

function openOfferModal(offer) {
  activeSelectedOffer = offer;
  const modal = document.getElementById('offerModal');
  if (!modal || !offer) return;
  document.getElementById('offerModalEmoji').textContent = offer.emoji || '🌿';
  const badgeEl = document.getElementById('offerModalBadge');
  if (offer.badgeText && String(offer.badgeText).trim()) {
    badgeEl.textContent = String(offer.badgeText).trim();
    badgeEl.classList.remove('hidden');
  } else {
    badgeEl.classList.add('hidden');
  }
  document.getElementById('offerModalTitle').textContent = offer.titleAr || 'عرض التعاونية';
  let priceTxt = '';
  if (Number(offer.priceMad) > 0) {
    priceTxt = Math.round(Number(offer.priceMad)) + ' درهم';
  }
  if (Number(offer.originalPriceMad) > Number(offer.priceMad)) {
    priceTxt += (priceTxt ? '  •  ' : '') + 'بدلاً من ' + Math.round(Number(offer.originalPriceMad)) + ' درهم';
  }
  document.getElementById('offerModalPriceRow').textContent = priceTxt;
  document.getElementById('offerModalNote').textContent = offer.noteAr || 'متوفر الآن في التعاونية — أظهر بطاقة الوفاء عند الشراء لكسب النقاط!';
  modal.classList.add('open');
}

function closeOfferModal() {
  const modal = document.getElementById('offerModal');
  if (modal) modal.classList.remove('open');
}

function renderCoopOffersTicker(store, allowed) {
  const shell = document.getElementById('coopTickerShell');
  const track = document.getElementById('coopTickerTrack');
  if (!shell || !track) return;
  const offers = Array.isArray(store.offers) ? store.offers : [];
  const show = allowed && store.offersTickerEnabled !== false && offers.length > 0;
  shell.classList.toggle('hidden', !show);
  if (!show) return false;

  const widthPct = Math.max(50, Math.min(100, Number(store.offersTickerWidthPercent) || 100));
  shell.style.width = widthPct + '%';
  const speedSec = Math.max(4, Math.min(120, Number(store.offersTickerSpeedSec) || 20));
  track.style.setProperty('--ticker-dur', speedSec + 's');

  const sig = offers.map((o) => (o.offerId || o.id || '') + ':' + (o.priceMad || 0) + ':' + (o.titleAr || '') + ':' + (o.badgeText || '')).join('|');
  if (sig === lastRenderedOffersSig) return true;
  lastRenderedOffersSig = sig;

  track.innerHTML = '';
  const buildPill = (o) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'coop-offer-pill';
    btn.onclick = () => openOfferModal(o);
    const em = document.createElement('span');
    em.textContent = o.emoji || '🌿';
    btn.appendChild(em);
    if (o.badgeText) {
      const b = document.createElement('span');
      b.className = 'coop-offer-badge';
      b.textContent = o.badgeText;
      btn.appendChild(b);
    }
    const t = document.createElement('span');
    t.textContent = o.titleAr || '';
    btn.appendChild(t);
    if (Number(o.priceMad) > 0) {
      const p = document.createElement('span');
      p.className = 'coop-offer-price';
      p.textContent = Math.round(Number(o.priceMad)) + ' درهم';
      btn.appendChild(p);
    }
    if (Number(o.originalPriceMad) > Number(o.priceMad)) {
      const op = document.createElement('span');
      op.className = 'coop-offer-old';
      op.textContent = Math.round(Number(o.originalPriceMad));
      btn.appendChild(op);
    }
    return btn;
  };
  for (let pass = 0; pass < 2; pass++) {
    offers.forEach((o) => track.appendChild(buildPill(o)));
  }
  return true;
}

function renderWinnersTicker(store, allowed) {
  const shell = document.getElementById('winnersTickerShell');
  const track = document.getElementById('winnersTickerTrack');
  if (!shell || !track) return;
  const winners = Array.isArray(store.tierWinners) ? store.tierWinners : [];
  const show = allowed && store.winnersTickerEnabled !== false && winners.length > 0;
  shell.classList.toggle('hidden', !show);
  if (!show) return false;

  const widthPct = Math.max(50, Math.min(100, Number(store.winnersTickerWidthPercent) || 100));
  shell.style.width = widthPct + '%';
  const speedSec = Math.max(4, Math.min(120, Number(store.winnersTickerSpeedSec) || 22));
  track.style.setProperty('--ticker-dur', speedSec + 's');

  const sig = winners.map((w) => (w.id || '') + ':' + (w.customerName || '') + ':' + (w.levelNumber || 0) + ':' + (w.timeBadgeAr || '')).join('|');
  if (sig === lastRenderedWinnersSig) return true;
  lastRenderedWinnersSig = sig;

  track.innerHTML = '';
  const buildPill = (w) => {
    const pill = document.createElement('div');
    pill.className = 'winner-pill';
    const ico = document.createElement('span');
    const lvl = Number(w.levelNumber) || 2;
    ico.textContent = lvl >= 4 ? '💎' : (lvl === 3 ? '🥇' : '🥉');
    pill.appendChild(ico);
    const nm = document.createElement('span');
    nm.textContent = w.customerName || '';
    pill.appendChild(nm);
    const lv = document.createElement('span');
    lv.className = 'winner-lvl-badge';
    lv.textContent = w.tierLabelAr || ('المستوى ' + lvl);
    pill.appendChild(lv);
    if (w.timeBadgeAr) {
      const tb = document.createElement('span');
      tb.style.opacity = '0.86';
      tb.style.fontSize = '11px';
      tb.textContent = '• ' + w.timeBadgeAr;
      pill.appendChild(tb);
    }
    return pill;
  };
  for (let pass = 0; pass < 2; pass++) {
    winners.forEach((w) => track.appendChild(buildPill(w)));
  }
  return true;
}

function renderFanDeck(stages, activeStageIndex, customerName, activeFilledStars, tierDesigns) {
  const sec = document.getElementById('fanDeckSection');
  const deckWrap = document.getElementById('fanDeckWrapper');
  const chipsRow = document.getElementById('fanChipsRow');
  if (!sec || !deckWrap || !chipsRow) return;

  const currentSelected = selectedFanIdx >= 0 ? selectedFanIdx : activeStageIndex;
  deckWrap.innerHTML = '';
  chipsRow.innerHTML = '';

  const count = Math.min(4, stages.length);
  const stepPercent = count > 1 ? 56 / (count - 1) : 0;

  const updateSelection = (idx) => {
    selectedFanIdx = idx;
    deckWrap.querySelectorAll('.fanned-card').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
    chipsRow.querySelectorAll('.fan-chip').forEach((el, i) => {
      el.classList.toggle('active', i === idx);
    });
  };

  stages.slice(0, 4).forEach((st, idx) => {
    const stNum = Number(st.stageNumber) || (idx + 1);
    const baseP = STAGE_PALETTES[idx % STAGE_PALETTES.length];
    const customTd = Array.isArray(tierDesigns)
      ? tierDesigns.find((td) => Number(td && td.stageNumber) === stNum)
      : null;
    const p = (customTd && customTd.startHex && customTd.endHex)
      ? Object.assign({}, baseP, {
          bg: 'linear-gradient(135deg, ' + customTd.startHex + ' 0%, ' + (customTd.midHex || customTd.startHex) + ' 52%, ' + customTd.endHex + ' 100%)',
          border: customTd.borderHex || baseP.border,
          primaryHex: customTd.startHex || baseP.primaryHex
        })
      : baseP;

    const isCompleted = idx < activeStageIndex;
    const isCurrent = idx === activeStageIndex;
    const filledStars = isCompleted ? 10 : (isCurrent ? Math.max(0, Math.min(10, activeFilledStars || 0)) : 0);
    const statusText = isCompleted ? '✓ تم' : (isCurrent ? 'الحالية' : 'قادمة');
    const statusClass = isCompleted ? 'done' : (isCurrent ? 'current' : '');

    const cardEl = document.createElement('div');
    cardEl.className = 'fanned-card' + (idx === currentSelected ? ' active' : '');
    cardEl.style.background = p.bg;
    cardEl.style.borderColor = p.border;
    cardEl.style.left = (idx * stepPercent) + '%';
    cardEl.style.top = (12 - idx * 3) + 'px';
    cardEl.style.transform = 'rotate(-7deg)';
    cardEl.style.zIndex = String(idx + 5);

    // Row 1: Customer Name + Tier Pill (NO gift box image!)
    const topRow = document.createElement('div');
    topRow.className = 'fan-top-row';
    const nameSpan = document.createElement('span');
    nameSpan.className = 'fan-name-txt';
    nameSpan.textContent = customerName || 'عميلنا';
    const badgeSpan = document.createElement('span');
    badgeSpan.className = 'fan-tier-badge';
    badgeSpan.style.borderColor = p.border;
    badgeSpan.style.color = p.accent;
    badgeSpan.style.background = p.badgeBg;
    badgeSpan.textContent = shortLabelAr(stNum, st.labelAr);
    topRow.appendChild(nameSpan);
    topRow.appendChild(badgeSpan);

    // Row 2: Amount + Status pill
    const midRow = document.createElement('div');
    midRow.className = 'fan-mid-row';
    const amtSpan = document.createElement('span');
    amtSpan.className = 'fan-reward-amt';
    amtSpan.style.color = p.accent;
    amtSpan.textContent = (st.targetGiftMad || 50) + ' درهم';
    const stSpan = document.createElement('span');
    stSpan.className = 'fan-status-badge ' + statusClass;
    stSpan.textContent = statusText;
    midRow.appendChild(amtSpan);
    midRow.appendChild(stSpan);

    // Row 3: 10-star mini grid (stars 1..5 top, 6..10 bottom — zero gift box image!)
    const starsWrap = document.createElement('div');
    starsWrap.className = 'fan-mini-stars';
    for (let n = 1; n <= 10; n++) {
      const filled = n <= filledStars;
      const sc = document.createElement('div');
      sc.className = 'fan-mini-star-cell';
      sc.appendChild(makeMiniStarSvg(filled));
      const numEl = document.createElement('span');
      numEl.className = 'fan-mini-star-num';
      numEl.style.color = filled ? '#451A03' : '#FEF3C7';
      numEl.textContent = String(n);
      sc.appendChild(numEl);
      starsWrap.appendChild(sc);
    }

    cardEl.appendChild(topRow);
    cardEl.appendChild(midRow);
    cardEl.appendChild(starsWrap);
    cardEl.addEventListener('click', () => updateSelection(idx));
    deckWrap.appendChild(cardEl);

    // Aligned label chip beneath fanned deck matching FannedGiftTierDeck.kt
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'fan-chip' + (isCompleted ? ' done' : '') + (isCurrent ? ' current' : '') + (idx === currentSelected ? ' active' : '');
    if (isCurrent || idx === currentSelected) {
      chip.style.borderColor = p.primaryHex;
    }
    const cName = document.createElement('span');
    cName.className = 'fan-chip-name';
    cName.textContent = shortChipAr(stNum);
    const cAmt = document.createElement('span');
    cAmt.className = 'fan-chip-amt';
    cAmt.style.color = p.primaryHex;
    cAmt.textContent = (st.targetGiftMad || 50) + ' د.م';
    const cSt = document.createElement('span');
    cSt.className = 'fan-chip-status';
    cSt.textContent = isCompleted ? '✓ تم' : (isCurrent ? '★ الحالية' : 'قادمة');
    if (isCurrent) cSt.style.color = p.primaryHex;
    chip.appendChild(cName);
    chip.appendChild(cAmt);
    chip.appendChild(cSt);
    chip.addEventListener('click', () => updateSelection(idx));
    chipsRow.appendChild(chip);
  });
}

