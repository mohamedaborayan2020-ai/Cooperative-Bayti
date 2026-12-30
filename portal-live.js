'use strict';
// Open QR Modal with real scannable QR image (+ offline canvas fallback)
function openQrModal() {
  const card = currentActiveCard;
  if (!card) return;
  const code = card.memberCode || 'BAYTI-MEMBER';
  document.getElementById('modalCustomerName').textContent = card.fullName || 'عضو بيتي';
  document.getElementById('modalMemberCode').textContent = code;
  const img = document.getElementById('qrImg');
  const canvas = document.getElementById('qrCanvas');
  renderQrFallbackCanvas(canvas, code);
  canvas.style.display = 'block';
  img.style.display = 'none';
  img.onload = () => {
    img.style.display = 'block';
    canvas.style.display = 'none';
  };
  img.onerror = () => {
    img.style.display = 'none';
    canvas.style.display = 'block';
  };
  img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=' + encodeURIComponent(code);
  document.getElementById('qrModal').classList.add('open');
}

function closeQrModal() {
  document.getElementById('qrModal').classList.remove('open');
}

// Pure-JS SHA-256 for ?d= compact encrypted token decryption
function sha256Bytes(msgBytes) {
  const K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);
  const H = new Uint32Array([
    0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19
  ]);
  const len = msgBytes.length;
  const bitLenHi = Math.floor((len * 8) / 4294967296);
  const bitLenLo = (len * 8) >>> 0;
  const padLen = ((len + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(msgBytes, 0);
  padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padLen - 8, bitLenHi, false);
  dv.setUint32(padLen - 4, bitLenLo, false);

  const W = new Uint32Array(64);
  for (let i = 0; i < padLen; i += 64) {
    for (let t = 0; t < 16; t++) W[t] = dv.getUint32(i + t * 4, false);
    for (let t = 16; t < 64; t++) {
      const s0 = ((W[t-15]>>>7)|(W[t-15]<<25)) ^ ((W[t-15]>>>18)|(W[t-15]<<14)) ^ (W[t-15]>>>3);
      const s1 = ((W[t-2]>>>17)|(W[t-2]<<15)) ^ ((W[t-2]>>>19)|(W[t-2]<<13)) ^ (W[t-2]>>>10);
      W[t] = (W[t-16] + s0 + W[t-7] + s1) >>> 0;
    }
    let a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for (let t = 0; t < 64; t++) {
      const S1 = ((e>>>6)|(e<<26)) ^ ((e>>>11)|(e<<21)) ^ ((e>>>25)|(e<<7));
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
      const S0 = ((a>>>2)|(a<<30)) ^ ((a>>>13)|(a<<19)) ^ ((a>>>22)|(a<<10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h=g; g=f; f=e; e=(d+temp1)>>>0; d=c; c=b; b=a; a=(temp1+temp2)>>>0;
    }
    H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
    H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i], false);
  return out;
}

function asciiBytes(str) {
  const b = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) b[i] = str.charCodeAt(i) & 0xFF;
  return b;
}
function concatBytes(parts) {
  let total = 0;
  parts.forEach((p) => { total += p.length; });
  const out = new Uint8Array(total);
  let pos = 0;
  parts.forEach((p) => { out.set(p, pos); pos += p.length; });
  return out;
}
function base64UrlDecodeBytes(str) {
  let b64 = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToHex(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0');
  return s;
}

// Supports both legacy v1 tokens and v1+0x04 stageCurrentPoints/lifetimePoints tokens
function decodeCompactCardToken(token) {
  try {
    if (!token || token.length < 12) return null;
    const packet = base64UrlDecodeBytes(token);
    if (packet.length < 12) return null;
    const nonce = packet.subarray(0, 2);
    const cipher = packet.subarray(2, packet.length - 2);
    const mac0 = packet[packet.length - 2];
    const mac1 = packet[packet.length - 1];
    const macExpected = sha256Bytes(concatBytes([asciiBytes('BAYTI_D1_MC:'), nonce, cipher]));
    if (mac0 !== macExpected[0] || mac1 !== macExpected[1]) return null;

    const plain = new Uint8Array(cipher.length);
    const ksPrefix = asciiBytes('BAYTI_D1_KS:');
    let offset = 0;
    let blockIdx = 0;
    while (offset < cipher.length) {
      const block = sha256Bytes(concatBytes([ksPrefix, nonce, new Uint8Array([blockIdx & 0xFF])]));
      const take = Math.min(block.length, cipher.length - offset);
      for (let i = 0; i < take; i++) plain[offset + i] = cipher[offset + i] ^ block[i];
      offset += take;
      blockIdx++;
    }

    if (plain.length < 1) return null;
    let pos = 0;
    const flags = plain[pos++];
    const version = (flags >> 4) & 0x0F;
    if (version !== 1) return null;
    const hasBaytiPrefix = (flags & 0x01) !== 0;
    const hasKeys = (flags & 0x02) !== 0;
    const hasStageMeta = (flags & 0x04) !== 0;

    let storeKey = '';
    let cardKey = '';
    if (hasKeys) {
      if (pos + 32 > plain.length) return null;
      storeKey = bytesToHex(plain.subarray(pos, pos + 16));
      pos += 16;
      cardKey = bytesToHex(plain.subarray(pos, pos + 16));
      pos += 16;
    }
    if (pos + 6 > plain.length) return null;
    const pts = ((plain[pos] << 24) | (plain[pos+1] << 16) | (plain[pos+2] << 8) | plain[pos+3]) >>> 0;
    pos += 4;
    const tierInt = plain[pos++];
    const codeLen = plain[pos++];
    if (pos + codeLen + 1 > plain.length) return null;
    const utf8 = new TextDecoder('utf-8');
    const rawCode = utf8.decode(plain.subarray(pos, pos + codeLen));
    pos += codeLen;
    const nameLen = plain[pos++];
    if (pos + nameLen > plain.length) return null;
    const nameStr = nameLen > 0 ? utf8.decode(plain.subarray(pos, pos + nameLen)) : '';
    pos += nameLen;
    let stageCurrentPoints = null;
    let lifetimePoints = null;
    if (hasStageMeta && pos + 8 <= plain.length) {
      stageCurrentPoints = ((plain[pos] << 24) | (plain[pos+1] << 16) | (plain[pos+2] << 8) | plain[pos+3]) >>> 0;
      pos += 4;
      lifetimePoints = ((plain[pos] << 24) | (plain[pos+1] << 16) | (plain[pos+2] << 8) | plain[pos+3]) >>> 0;
    }
    return {
      storeKey: storeKey.toLowerCase(),
      cardKey: cardKey.toLowerCase(),
      memberCode: (hasBaytiPrefix ? ('BAYTI-' + rawCode) : rawCode).toUpperCase(),
      fullName: nameStr,
      pointsBalance: pts,
      tier: tierInt,
      stageCurrentPoints: stageCurrentPoints,
      lifetimePoints: lifetimePoints
    };
  } catch (_) {
    return null;
  }
}

async function initializeLoyaltyCard() {
  const compactD = getUrlParam(['d']);
  const decodedD = compactD ? decodeCompactCardToken(compactD) : null;

  const urlCode = (decodedD && decodedD.memberCode) || getUrlParam(['code', 'memberCode', 'cCode']);
  const urlName = (decodedD && decodedD.fullName) || getUrlParam(['name', 'fullName', 'customerName']);
  const urlPts = (decodedD && typeof decodedD.pointsBalance === 'number')
    ? String(decodedD.pointsBalance)
    : getUrlParam(['pts', 'points', 'balance']);
  const urlTier = (decodedD && decodedD.tier)
    ? String(decodedD.tier)
    : getUrlParam(['tier', 'stage', 'tierCode']);
  const urlStoreKey = ((decodedD && decodedD.storeKey) || getUrlParam(['s', 'storeKey'])).toLowerCase();
  const urlCardKey = ((decodedD && decodedD.cardKey) || getUrlParam(['c', 'cardKey'])).toLowerCase();
  const urlStagePts = (decodedD && typeof decodedD.stageCurrentPoints === 'number') ? decodedD.stageCurrentPoints : null;
  const urlLifePts = (decodedD && typeof decodedD.lifetimePoints === 'number') ? decodedD.lifetimePoints : null;

  let cached = null;
  try {
    cached = JSON.parse(lsGet(CACHE_STORAGE_KEY) || 'null');
  } catch (_) {}

  if (urlCode && cached && cached.card && cached.card.memberCode && cached.card.memberCode.toUpperCase() !== urlCode.toUpperCase()) {
    lsRemove(CACHE_STORAGE_KEY);
    lsRemove(SESSION_STORAGE_KEY);
    cached = null;
  }

  let activeCard = null;
  let activeStore = (cached && cached.store) || {
    storeNameAr: 'تعاونية بيتي',
    pointValueMad: 1,
    defaultRedeemThreshold: 50,
    showGiftTierMiniCards: true
  };

  if (urlCode || urlName || urlPts || urlCardKey) {
    const parsedPts = urlPts ? Math.max(0, parseInt(urlPts, 10)) : ((cached && cached.card && cached.card.pointsBalance) || 0);
    activeCard = {
      memberCode: urlCode || (cached && cached.card && cached.card.memberCode) || 'BAYTI-MEMBER',
      fullName: urlName || (cached && cached.card && cached.card.fullName) || 'عضو بيتي',
      pointsBalance: parsedPts,
      lifetimePoints: urlLifePts !== null ? urlLifePts : ((cached && cached.card && cached.card.lifetimePoints) || parsedPts),
      stageCurrentPoints: urlStagePts !== null ? urlStagePts : null,
      completedGiftStage: urlTier ? Math.max(0, parseInt(urlTier, 10) - 1) : ((cached && cached.card && cached.card.completedGiftStage) || 0),
      vouchers: (cached && cached.card && cached.card.vouchers) || [],
      cardDispatches: (cached && cached.card && cached.card.cardDispatches) || [],
      wheelPrizes: (cached && cached.card && cached.card.wheelPrizes) || []
    };
    renderBundle(activeStore, activeCard);
  } else if (cached && cached.card) {
    renderBundle(cached.store, cached.card);
  } else {
    renderBundle(activeStore, {
      memberCode: 'BAYTI-MEMBER',
      fullName: 'عضو بيتي',
      pointsBalance: 0,
      lifetimePoints: 0,
      stageCurrentPoints: 0,
      completedGiftStage: 0,
      vouchers: [],
      cardDispatches: [],
      wheelPrizes: []
    });
    document.getElementById('manualLandingPanel').classList.remove('hidden');
  }

  let sKey = KEY_HEX_RE.test(urlStoreKey) ? urlStoreKey : '';
  let cKey = KEY_HEX_RE.test(urlCardKey) ? urlCardKey : '';

  if (!sKey || !cKey) {
    try {
      const savedSession = JSON.parse(lsGet(SESSION_STORAGE_KEY) || 'null');
      if (savedSession && KEY_HEX_RE.test(savedSession.storeKey) && KEY_HEX_RE.test(savedSession.cardKey)) {
        if (!sKey) sKey = savedSession.storeKey;
        if (!cKey) cKey = savedSession.cardKey;
      }
    } catch (_) {}
  }

  if (sKey || cKey) {
    activeStoreKey = sKey;
    activeCardKey = cKey;
    if (sKey && cKey) {
      lsSet(SESSION_STORAGE_KEY, JSON.stringify({ storeKey: sKey, cardKey: cKey }));
    }
    await refreshLiveFromFirestore(true);
    startLivePolling();
  }
}

async function refreshLiveFromFirestore(silent) {
  if ((!activeStoreKey && !activeCardKey) || isLiveFetchInFlight) {
    if (!activeStoreKey && !activeCardKey) {
      updateSyncStatusPill('بوابة بيتي ' + PORTAL_VERSION + ' • افتح رابط بطاقتك المرسل من واتساب للتحديث المباشر', 'warn');
    }
    if (!silent && !activeStoreKey && !activeCardKey) {
      showToast('افتح رابط بطاقتك المرسل عبر واتساب أولاً لتحميل البيانات ومواقع التواصل');
      const mlp = document.getElementById('manualLandingPanel');
      if (mlp) {
        mlp.classList.remove('hidden');
        mlp.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    return;
  }
  isLiveFetchInFlight = true;
  try {
    const base = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(FIREBASE_PROJECT_ID) +
      '/databases/' + encodeURIComponent(FIREBASE_DATABASE_ID) + '/documents';
    const authKeyQuery = '?key=' + encodeURIComponent(FIREBASE_API_KEY);

    const stPromise = activeStoreKey
      ? fetch(base + '/public_stores/' + encodeURIComponent(activeStoreKey) + authKeyQuery, { cache: 'no-store' })
      : Promise.resolve(null);
    const cdPromise = activeCardKey
      ? fetch(base + '/public_cards/' + encodeURIComponent(activeCardKey) + authKeyQuery, { cache: 'no-store' })
      : Promise.resolve(null);

    const [stRes, cdRes] = await Promise.all([stPromise, cdPromise]);
    const fsStore = (stRes && stRes.ok) ? parseFsDoc(await stRes.json()) : null;
    const fsCard = (cdRes && cdRes.ok) ? parseFsDoc(await cdRes.json()) : null;

    const nowTime = (() => {
      try { return new Date().toLocaleTimeString('en-GB', { hour12: false }); }
      catch (_) { return ''; }
    })();

    if (fsStore || (fsCard && (fsCard.memberCode || fsCard.fullName))) {
      const nextSig = JSON.stringify({ st: fsStore || null, cd: fsCard || null });
      const changed = nextSig !== lastRenderedSignature;
      const nextStore = fsStore ? Object.assign({}, currentActiveStore || {}, fsStore) : (currentActiveStore || {});
      const nextCard = (fsCard && (fsCard.memberCode || fsCard.fullName))
        ? Object.assign({}, currentActiveCard || {}, fsCard, { stageCurrentPoints: null })
        : (currentActiveCard || {
            memberCode: 'BAYTI-MEMBER',
            fullName: 'عضو بيتي',
            pointsBalance: 0,
            lifetimePoints: 0,
            stageCurrentPoints: 0,
            completedGiftStage: 0,
            vouchers: [],
            cardDispatches: [],
            wheelPrizes: []
          });

      if (changed) {
        try {
          renderBundle(nextStore, nextCard);
        } catch (renderErr) {
          console.error('renderBundle error:', renderErr);
          updateSyncStatusPill('خطأ في عرض البطاقة (' + PORTAL_VERSION + '): ' + ((renderErr && renderErr.message) || 'غير معروف'), 'error');
          if (!silent) showToast('تعذر تحديث واجهة البطاقة — اضغط لإعادة المحاولة');
          return;
        }
        lastRenderedSignature = nextSig;
        if (activeStoreKey && activeCardKey && fsCard) {
          lsSet(CACHE_STORAGE_KEY, JSON.stringify({
            storeKey: activeStoreKey,
            cardKey: activeCardKey,
            store: stripHeavyDataUrlsForCache(nextStore),
            card: stripHeavyDataUrlsForCache(nextCard),
            savedAt: Date.now()
          }));
        }
        livePollErrorCount = 0;
        if (fsStore && fsCard) {
          updateSyncStatusPill('✓ محدّث مباشرة (' + PORTAL_VERSION + ') • ' + nowTime, 'ok');
          if (!silent) showToast('تم تحديث البطاقة ومواقع التواصل مباشرة ✓');
        } else if (fsStore) {
          updateSyncStatusPill('✓ إعدادات المتجر محدّثة (' + PORTAL_VERSION + ') • ' + nowTime, 'ok');
          if (!silent) showToast('تم تحديث إعدادات المتجر ومواقع التواصل ✓');
        } else {
          updateSyncStatusPill('⚠️ الرصيد محدّث (' + PORTAL_VERSION + ') • اضغط «مزامنة» من التطبيق لرفع الإعدادات', 'warn');
          if (!silent) showToast('تم تحديث رصيد البطاقة ✓ (اضغط مزامنة في تطبيق المالك لرفع الإعدادات)');
        }
      } else {
        livePollErrorCount = 0;
        updateSyncStatusPill('✓ متصل بالسحابة (' + PORTAL_VERSION + ') • آخر فحص ' + nowTime, 'ok');
        if (!silent) showToast('البطاقة محدّثة لآخر نسخة من السحابة ✓');
      }
    } else {
      livePollErrorCount = Math.min(livePollErrorCount + 1, 5);
      const stCode = stRes ? stRes.status : 0;
      const cdCode = cdRes ? cdRes.status : 0;
      if (stCode === 404 || cdCode === 404) {
        updateSyncStatusPill('⚠️ البيانات غير مرفوعة للسحابة (' + PORTAL_VERSION + ') — اضغط «مزامنة» في التطبيق', 'warn');
        if (!silent) showToast('البيانات غير مرفوعة للسحابة بعد — اضغط «مزامنة» من تطبيق المالك');
      } else if (stCode === 403 || cdCode === 403) {
        updateSyncStatusPill('⚠️ تعذر قراءة البطاقة (403) — تحقق من قواعد السحابة (' + PORTAL_VERSION + ')', 'error');
        if (!silent) showToast('تعذر قراءة البطاقة من السحابة (403) — تحقق من قواعد Firestore');
      } else {
        updateSyncStatusPill('⚠️ تعذر التحديث (' + (stCode || cdCode || 'شبكة') + ') • ' + PORTAL_VERSION, 'error');
        if (!silent) showToast('تعذر تحديث البطاقة حالياً (رمز ' + (stCode || cdCode || 'شبكة') + ')');
      }
    }
  } catch (netErr) {
    livePollErrorCount = Math.min(livePollErrorCount + 1, 5);
    console.error('refreshLiveFromFirestore network error:', netErr);
    updateSyncStatusPill('⚠️ تعذر الاتصال بالإنترنت (' + PORTAL_VERSION + ') — اضغط لإعادة المحاولة', 'error');
    if (!silent) showToast('تعذر الاتصال بالخادم — تحقق من الإنترنت وحاول مجدداً');
  } finally {
    isLiveFetchInFlight = false;
    lastLiveFetchAtMs = Date.now();
  }
}

let livePollListenersBound = false;
function scheduleNextLivePoll() {
  if (livePollTimer) {
    clearTimeout(livePollTimer);
    livePollTimer = null;
  }
  if (document.hidden || (!activeStoreKey && !activeCardKey)) return;
  const delayMs = Math.min(60000, 10000 * Math.pow(2, livePollErrorCount));
  livePollTimer = setTimeout(async () => {
    livePollTimer = null;
    if (document.hidden || (!activeStoreKey && !activeCardKey)) return;
    await refreshLiveFromFirestore(true);
    scheduleNextLivePoll();
  }, delayMs);
}

function debouncedLiveRefresh() {
  if (document.hidden || (!activeStoreKey && !activeCardKey)) return;
  if (Date.now() - lastLiveFetchAtMs < 2000) return;
  lastLiveFetchAtMs = Date.now();
  refreshLiveFromFirestore(true).finally(() => scheduleNextLivePoll());
}

function startLivePolling() {
  if (!livePollListenersBound) {
    livePollListenersBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (livePollTimer) {
          clearTimeout(livePollTimer);
          livePollTimer = null;
        }
      } else {
        debouncedLiveRefresh();
      }
    });
    window.addEventListener('focus', () => {
      debouncedLiveRefresh();
    });
  }
  scheduleNextLivePoll();
}

document.addEventListener('DOMContentLoaded', () => {
  const toggleInbox = (forceOpen) => {
    const panel = document.getElementById('inboxPanel');
    if (!panel) return;
    const willOpen = (typeof forceOpen === 'boolean') ? forceOpen : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !willOpen);
    if (willOpen) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const bellBtn = document.getElementById('bellBtn');
  if (bellBtn) {
    bellBtn.addEventListener('click', () => {
      if (activeStoreKey || activeCardKey) {
        refreshLiveFromFirestore(false);
      } else {
        initializeLoyaltyCard();
      }
      toggleInbox();
    });
  }
  const dispBanner = document.getElementById('dispatchBanner');
  if (dispBanner) {
    dispBanner.addEventListener('click', () => toggleInbox(true));
  }
  const closeInboxBtn = document.getElementById('closeInboxBtn');
  if (closeInboxBtn) closeInboxBtn.addEventListener('click', () => toggleInbox(false));

  document.getElementById('openQrBtn').addEventListener('click', openQrModal);
  document.getElementById('modalCloseBtn').addEventListener('click', closeQrModal);
  document.getElementById('qrModal').addEventListener('click', (e) => {
    if (e.target.id === 'qrModal') closeQrModal();
  });

  const offerModalCloseBtn = document.getElementById('offerModalCloseBtn');
  if (offerModalCloseBtn) offerModalCloseBtn.addEventListener('click', closeOfferModal);
  const offerModal = document.getElementById('offerModal');
  if (offerModal) {
    offerModal.addEventListener('click', (e) => {
      if (e.target.id === 'offerModal') closeOfferModal();
    });
  }
  const offerModalWaBtn = document.getElementById('offerModalWaBtn');
  if (offerModalWaBtn) {
    offerModalWaBtn.addEventListener('click', () => {
      const o = activeSelectedOffer;
      if (!o) return;
      const phone = (currentActiveStore && (currentActiveStore.customerInquiryWhatsAppPhone || currentActiveStore.socialWhatsAppPhone)) || '212600000000';
      const cleanPhone = String(phone).replace(/\D/g, '');
      const storeTitle = (currentActiveStore && currentActiveStore.storeNameAr) || 'تعاونية بيتي';
      const card = currentActiveCard || {};
      const msg = '🌿 *' + storeTitle + '* — طلب / استفسار عن عرض\n\n' +
        (o.emoji || '🛒') + ' ' + (o.titleAr || '') +
        (Number(o.priceMad) > 0 ? (' — ' + Math.round(Number(o.priceMad)) + ' درهم') : '') + '\n' +
        '👤 العميل: ' + (card.fullName || 'عضو') + (card.memberCode ? (' (' + card.memberCode + ')') : '');
      window.open('https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(msg), '_blank');
    });
  }

  document.getElementById('chooseGiftBtn').addEventListener('click', () => {
    const cat = document.getElementById('catalogPanel');
    if (cat && !cat.classList.contains('hidden')) {
      cat.scrollIntoView({ behavior: 'smooth', block: 'start' });
      cat.classList.add('highlight-pulse');
      setTimeout(() => cat.classList.remove('highlight-pulse'), 2400);
    } else {
      showToast('أظهر رمز QR الخاص بك للكاشير لاستبدال هديتك فوراً!');
      openQrModal();
    }
  });
  document.getElementById('toggleStarsViewBtn').addEventListener('click', () => {
    showStarsOverride = true;
    if (currentActiveCard) renderBundle(currentActiveStore, currentActiveCard);
  });

  document.getElementById('modalCodePill').addEventListener('click', () => {
    const text = (currentActiveCard && currentActiveCard.memberCode) || 'BAYTI-MEMBER';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('تم نسخ رمز البطاقة: ' + text + ' ✓'));
    } else {
      window.prompt('رمز البطاقة:', text);
    }
  });

  document.getElementById('copyShareBtn').addEventListener('click', () => {
    const link = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(() => showToast('تم نسخ رابط البطاقة ✓'));
    } else {
      window.prompt('انسخ رابط بطاقتك:', link);
    }
  });

  document.getElementById('refreshBtn').addEventListener('click', () => {
    showStarsOverride = false;
    if (activeStoreKey || activeCardKey) {
      showToast('جاري التحديث المباشر من السحابة...');
      refreshLiveFromFirestore(false);
    } else {
      refreshLiveFromFirestore(false);
    }
  });

  const syncPillBtn = document.getElementById('portalSyncStatusBtn');
  if (syncPillBtn) {
    syncPillBtn.addEventListener('click', () => {
      showStarsOverride = false;
      showToast('جاري فحص التحديثات المباشرة...');
      refreshLiveFromFirestore(false);
    });
  }

  document.getElementById('inquirySendBtn').addEventListener('click', () => {
    const text = String(document.getElementById('inquiryInput').value || '').trim();
    const phone = (currentActiveStore && (currentActiveStore.customerInquiryWhatsAppPhone || currentActiveStore.socialWhatsAppPhone)) || '212600000000';
    const cleanPhone = String(phone).replace(/\D/g, '');
    const storeTitle = (currentActiveStore && currentActiveStore.storeNameAr) || 'تعاونية بيتي';
    const card = currentActiveCard || {};
    const msgLines = [
      '🌿 *' + storeTitle + '* — استفسار عميل',
      '',
      text || 'مرحباً، لدي استفسار بخصوص بطاقة الوفاء وأود التواصل معكم.',
      '',
      '👤 العميل: ' + (card.fullName || 'عضو') + (card.memberCode ? (' (' + card.memberCode + ')') : ''),
      '💳 الرصيد الحالي: ' + (card.pointsBalance || 0) + ' نقطة'
    ];
    window.open('https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(msgLines.join('\n')), '_blank');
  });

  document.getElementById('manualOpenBtn').addEventListener('click', () => {
    const raw = String(document.getElementById('manualInput').value || '').trim();
    if (!raw) return;
    try {
      const url = new URL(raw.replace(/^bayti:\/\//i, 'https://bayti.local/'), window.location.origin);
      window.location.search = url.search;
    } catch (_) {
      window.location.search = '?code=' + encodeURIComponent(raw);
    }
  });

  // PWA Install handling
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isAndroid = /Android/i.test(navigator.userAgent || '');
  const installBtn = document.getElementById('installBtn');
  const openChromeBtn = document.getElementById('openChromeBtn');

  if (!isStandalone && isAndroid && /WhatsApp/i.test(navigator.userAgent || '')) {
    openChromeBtn.classList.remove('hidden');
    openChromeBtn.addEventListener('click', () => {
      const rest = window.location.href.replace(/^https?:\/\//i, '');
      window.location.href = 'intent://' + rest + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(window.location.href) + ';end';
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone) {
      installBtn.classList.remove('hidden');
      installBtn.onclick = async () => {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        installBtn.classList.add('hidden');
      };
    }
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => { try { reg.update(); } catch (_) {} })
      .catch(() => {});
  }

  // ===== Invite a Friend (Sender Card + QR + Link) & Receiver Landing + Cashier Voucher =====
  const FRIEND_VOUCHER_KEY = 'bayti_friend_voucher_v1';
  let activeInviteLanding = null;
  let currentPreviewBlob = null;
  let currentPreviewFilename = 'bayti-invite.png';
  let currentPreviewShareUrl = '';
  let currentPreviewWaText = '';
  let currentPreviewWaPhone = '';

  function buildInviteShareUrl(card, store) {
    const st = store || {};
    const cd = card || {};
    const refCode = sanitizeRefCode(cd.memberCode) || 'BAYTI-MEMBER';
    const refPts = Math.max(0, Math.min(10000, Math.round(Number(st.referralBonusPoints != null ? st.referralBonusPoints : 30))));
    const refMad = Math.max(0, Math.min(10000, Math.round(Number(st.referralDiscountMad != null ? st.referralDiscountMad : 20))));
    const base = window.location.origin + window.location.pathname;
    const sp = new URLSearchParams();
    sp.set('ref', refCode);
    if (activeStoreKey && KEY_HEX_RE.test(activeStoreKey)) sp.set('s', activeStoreKey);
    const invName = String(cd.fullName || '').trim().slice(0, 48);
    if (invName) sp.set('inv', invName);
    const sn = String(st.storeNameAr || '').trim().slice(0, 60);
    if (sn) sp.set('sn', sn);
    sp.set('dMad', String(refMad));
    sp.set('bPts', String(refPts));
    const wa = getStoreWaDigits(st, '');
    if (wa) sp.set('wa', wa);
    return base + '?' + sp.toString();
  }

  function buildInviteShareMessage(card, store, shareUrl) {
    const st = store || {};
    const cd = card || {};
    const refCode = sanitizeRefCode(cd.memberCode) || '';
    const refPts = Math.max(0, Math.round(Number(st.referralBonusPoints != null ? st.referralBonusPoints : 30)));
    const refMad = Math.max(0, Math.round(Number(st.referralDiscountMad != null ? st.referralDiscountMad : 20)));
    const storeTitle = st.storeNameAr || 'تعاونية بيتي';
    return '🌿 أدعوك للانضمام إلى بطاقة الوفاء في *' + storeTitle + '*!\n' +
      '🎁 احصل على خصم *' + refMad + ' درهم* عند أول شراء.\n' +
      '🔑 رمز الدعوة: ' + refCode + '\n' +
      '⭐ مكافأة الإحالة: +' + refPts + ' نقطة.\n\n' +
      '👇 افتح رابط الدعوة واحصل على قسيمة الكاشير ورمز QR فوراً:\n' + shareUrl;
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function loadQrImageCors(dataText, size) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(null); } }, 4000);
      img.onload = () => { if (!done) { done = true; clearTimeout(timer); resolve(img); } };
      img.onerror = () => { if (!done) { done = true; clearTimeout(timer); resolve(null); } };
      img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&margin=6&data=' + encodeURIComponent(dataText);
    });
  }

  function paintQrToBox(imgEl, canvasEl, dataText, size) {
    if (canvasEl) {
      renderQrFallbackCanvas(canvasEl, dataText);
      canvasEl.style.display = 'block';
    }
    if (!imgEl || !dataText) return;
    imgEl.style.display = 'none';
    const tester = new Image();
    tester.onload = () => {
      imgEl.src = tester.src;
      imgEl.style.display = 'block';
      if (canvasEl) canvasEl.style.display = 'none';
    };
    tester.onerror = () => {
      imgEl.style.display = 'none';
      if (canvasEl) canvasEl.style.display = 'block';
    };
    tester.src = 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size + '&margin=6&data=' + encodeURIComponent(dataText);
  }

  async function generateCardPngBlob(opts) {
    const canvas = document.getElementById('invPreviewCanvas');
    if (!canvas) return { dataUrl: '', blob: null };
    const W = 900;
    const H = 1280;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const isVoucher = opts.mode === 'voucher';

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (isVoucher) {
      bg.addColorStop(0, '#0B3A28');
      bg.addColorStop(0.55, '#07271B');
      bg.addColorStop(1, '#041810');
    } else {
      bg.addColorStop(0, '#065F46');
      bg.addColorStop(0.52, '#0D3D2A');
      bg.addColorStop(1, '#071F15');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Decorative translucent circles
    ctx.fillStyle = 'rgba(212, 175, 55, 0.08)';
    ctx.beginPath(); ctx.arc(820, 120, 240, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(90, 1180, 260, 0, Math.PI * 2); ctx.fill();

    // Gold frame
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 6;
    drawRoundRect(ctx, 28, 28, W - 56, H - 56, 40);
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'center';

    // Top badge pill
    const pillGrad = ctx.createLinearGradient(250, 74, 650, 134);
    pillGrad.addColorStop(0, '#FDE68A');
    pillGrad.addColorStop(1, '#D4AF37');
    ctx.fillStyle = pillGrad;
    drawRoundRect(ctx, 230, 74, 440, 62, 31);
    ctx.fill();
    ctx.fillStyle = '#3B2304';
    ctx.font = '900 28px Cairo, sans-serif';
    ctx.fillText(isVoucher ? '🎟️ قسيمة الكاشير • دعوة صديق' : '🎁 بطاقة دعوة خاصة', W / 2, 116);

    // Store name
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 44px Cairo, sans-serif';
    ctx.fillText(String(opts.storeName || 'تعاونية بيتي').slice(0, 32), W / 2, 206);

    // Subtitle / headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px Cairo, sans-serif';
    const headline = isVoucher
      ? ('العميل الجديد: ' + String(opts.friendName || 'زائر جديد').slice(0, 28))
      : (opts.inviterName ? ('دعاك ' + String(opts.inviterName).slice(0, 24) + ' للانضمام') : 'دعوة للانضمام إلى بطاقة الوفاء');
    ctx.fillText(headline, W / 2, 268);

    if (isVoucher && opts.friendPhone) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '700 26px Cairo, sans-serif';
      ctx.direction = 'ltr';
      ctx.fillText(String(opts.friendPhone), W / 2, 312);
      ctx.direction = 'rtl';
    }

    // Discount highlight box
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    drawRoundRect(ctx, 84, 344, W - 168, 128, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253,230,138,0.6)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#FDE68A';
    ctx.font = '900 50px Cairo, sans-serif';
    ctx.fillText('خصم ' + opts.discountMad + ' درهم', W / 2, 408);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 25px Cairo, sans-serif';
    ctx.fillText('عند أول عملية شراء • مكافأة الإحالة +' + opts.bonusPts + ' نقطة', W / 2, 452);

    // White QR Card Box
    const qrBoxSize = 440;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = 516;
    ctx.fillStyle = '#FFFFFF';
    drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 34);
    ctx.fill();

    const qrImg = await loadQrImageCors(opts.qrData, 360);
    if (qrImg) {
      try { ctx.drawImage(qrImg, qrBoxX + 34, qrBoxY + 34, qrBoxSize - 68, qrBoxSize - 68); } catch (_) {}
    } else {
      const tempC = document.createElement('canvas');
      tempC.width = 372; tempC.height = 372;
      renderQrFallbackCanvas(tempC, opts.qrData);
      ctx.drawImage(tempC, qrBoxX + 34, qrBoxY + 34);
    }

    // Code caption box
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    drawRoundRect(ctx, 130, 1004, W - 260, 100, 22);
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 22px Cairo, sans-serif';
    ctx.fillText('رمز الدعوة', W / 2, 1040);
    ctx.fillStyle = '#FEF08A';
    ctx.direction = 'ltr';
    ctx.font = '900 40px monospace';
    ctx.fillText(String(opts.refCode || 'BAYTI-MEMBER'), W / 2, 1086);
    ctx.direction = 'rtl';

    // Footer instruction
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '700 24px Cairo, sans-serif';
    ctx.fillText(
      isVoucher
        ? 'أظهر هذه القسيمة للكاشير عند أول شراء لتفعيل الخصم والمكافأة'
        : 'امسح الرمز أو افتح رابط الدعوة لتحصل على قسيمة الخصم فوراً',
      W / 2,
      1164
    );
    if (opts.dateLabel) {
      ctx.fillStyle = 'rgba(253,230,138,0.8)';
      ctx.font = '700 20px Cairo, sans-serif';
      ctx.fillText(opts.dateLabel, W / 2, 1210);
    }

    let dataUrl = '';
    let blob = null;
    try {
      dataUrl = canvas.toDataURL('image/png');
      blob = await new Promise((res) => {
        try { canvas.toBlob((b) => res(b), 'image/png'); } catch (_) { res(null); }
      });
    } catch (_) {}
    return { dataUrl, blob };
  }

  async function openInvitePreviewModal(opts) {
    const modal = document.getElementById('inviteCardPreviewModal');
    const img = document.getElementById('invPreviewImg');
    const titleEl = document.getElementById('invPreviewTitle');
    const subEl = document.getElementById('invPreviewSub');
    const waTextBtn = document.getElementById('invModalWaBtnText');
    const copyBtn = document.getElementById('invCopyLinkBtn');
    if (!modal) return;
    titleEl.textContent = opts.modalTitle || 'بطاقة الدعوة';
    subEl.textContent = opts.modalSub || 'احفظ الصورة أو شاركها مباشرة';
    if (waTextBtn) waTextBtn.textContent = opts.waBtnLabel || 'إرسال عبر واتساب';
    if (copyBtn) copyBtn.classList.toggle('hidden', !opts.shareUrl);
    currentPreviewShareUrl = opts.shareUrl || '';
    currentPreviewWaText = opts.waText || '';
    currentPreviewWaPhone = opts.waPhone || '';
    currentPreviewFilename = opts.filename || 'bayti-invite.png';
    currentPreviewBlob = null;
    img.classList.add('hidden');
    modal.classList.add('open');
    showToast('جاري تجهيز الصورة مع رمز QR...');

    const result = await generateCardPngBlob(opts);
    currentPreviewBlob = result.blob;
    if (result.dataUrl) {
      img.src = result.dataUrl;
      img.classList.remove('hidden');
    }
  }

  // Sender UI bindings
  const inviteCodeCopyRow = document.getElementById('inviteCodeCopyRow');
  if (inviteCodeCopyRow) {
    inviteCodeCopyRow.addEventListener('click', () => {
      const code = sanitizeRefCode((currentActiveCard || {}).memberCode);
      if (code) copyToClipboardSafe(code, 'تم نسخ رمز الدعوة: ' + code + ' ✓');
    });
  }

  const inviteShareBtn = document.getElementById('inviteShareBtn');
  if (inviteShareBtn) {
    inviteShareBtn.addEventListener('click', async () => {
      const card = currentActiveCard || {};
      const st = currentActiveStore || {};
      const refCode = sanitizeRefCode(card.memberCode) || 'BAYTI-MEMBER';
      const refPts = Math.max(0, Number(st.referralBonusPoints != null ? st.referralBonusPoints : 30));
      const refMad = Math.max(0, Number(st.referralDiscountMad != null ? st.referralDiscountMad : 20));
      const storeTitle = st.storeNameAr || 'تعاونية بيتي';
      const shareUrl = buildInviteShareUrl(card, st);
      const msg = buildInviteShareMessage(card, st, shareUrl);

      // Best mobile UX: generate PNG card + QR and invoke Web Share sheet (sends image + text + link to WhatsApp!)
      if (navigator.share && typeof File === 'function') {
        try {
          showToast('جاري تجهيز بطاقة الدعوة بالصورة والرابط...');
          const { blob } = await generateCardPngBlob({
            mode: 'invite',
            storeName: storeTitle,
            inviterName: card.fullName || '',
            refCode: refCode,
            discountMad: refMad,
            bonusPts: refPts,
            qrData: shareUrl
          });
          if (blob) {
            const file = new File([blob], 'bayti-invite-' + refCode + '.png', { type: 'image/png' });
            if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
              await navigator.share({ title: 'دعوة من ' + storeTitle, text: msg, files: [file] });
              return;
            }
          }
          await navigator.share({ title: 'دعوة من ' + storeTitle, text: msg, url: shareUrl });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
    });
  }

  const invitePreviewBtn = document.getElementById('invitePreviewBtn');
  if (invitePreviewBtn) {
    invitePreviewBtn.addEventListener('click', () => {
      const card = currentActiveCard || {};
      const st = currentActiveStore || {};
      const refCode = sanitizeRefCode(card.memberCode) || 'BAYTI-MEMBER';
      const refPts = Math.max(0, Number(st.referralBonusPoints != null ? st.referralBonusPoints : 30));
      const refMad = Math.max(0, Number(st.referralDiscountMad != null ? st.referralDiscountMad : 20));
      const storeTitle = st.storeNameAr || 'تعاونية بيتي';
      const shareUrl = buildInviteShareUrl(card, st);
      const msg = buildInviteShareMessage(card, st, shareUrl);
      openInvitePreviewModal({
        mode: 'invite',
        modalTitle: 'بطاقة الدعوة + QR',
        modalSub: 'شارك الصورة مع الرابط أو احفظها وأرسلها عبر واتساب',
        waBtnLabel: 'إرسال رسالة + رابط عبر واتساب',
        storeName: storeTitle,
        inviterName: card.fullName || '',
        refCode: refCode,
        discountMad: refMad,
        bonusPts: refPts,
        qrData: shareUrl,
        shareUrl: shareUrl,
        waText: msg,
        waPhone: '',
        filename: 'bayti-invite-' + refCode + '.png'
      });
    });
  }

  // Preview modal bindings
  const invPreviewCloseBtn = document.getElementById('invPreviewCloseBtn');
  const inviteCardPreviewModal = document.getElementById('inviteCardPreviewModal');
  if (invPreviewCloseBtn && inviteCardPreviewModal) {
    invPreviewCloseBtn.addEventListener('click', () => inviteCardPreviewModal.classList.remove('open'));
    inviteCardPreviewModal.addEventListener('click', (e) => {
      if (e.target === inviteCardPreviewModal) inviteCardPreviewModal.classList.remove('open');
    });
  }
  const invDownloadPngBtn = document.getElementById('invDownloadPngBtn');
  if (invDownloadPngBtn) {
    invDownloadPngBtn.addEventListener('click', () => {
      const img = document.getElementById('invPreviewImg');
      if (!img || !img.src) { showToast('انتظر لحظة حتى تجهز الصورة'); return; }
      const a = document.createElement('a');
      a.href = img.src;
      a.download = currentPreviewFilename || 'bayti-invite.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('تم حفظ صورة البطاقة على هاتفك ✓');
    });
  }
  const invCopyLinkBtn = document.getElementById('invCopyLinkBtn');
  if (invCopyLinkBtn) {
    invCopyLinkBtn.addEventListener('click', () => {
      if (currentPreviewShareUrl) copyToClipboardSafe(currentPreviewShareUrl, 'تم نسخ رابط الدعوة ✓');
    });
  }
  const invModalWaBtn = document.getElementById('invModalWaBtn');
  if (invModalWaBtn) {
    invModalWaBtn.addEventListener('click', () => {
      if (!currentPreviewWaText) return;
      const target = currentPreviewWaPhone ? ('https://wa.me/' + currentPreviewWaPhone) : 'https://wa.me/';
      window.open(target + '?text=' + encodeURIComponent(currentPreviewWaText), '_blank');
    });
  }

  // Receiver Landing Flow (?ref=...)
  function updateLandingVoucherPreview() {
    if (!activeInviteLanding) return;
    const nameEl = document.getElementById('invFriendName');
    const phoneEl = document.getElementById('invFriendPhone');
    const fName = nameEl ? nameEl.value.trim() : '';
    const fPhone = phoneEl ? phoneEl.value.trim() : '';
    document.getElementById('invVoucherFriendLine').textContent = 'الاسم: ' + (fName || '—');
    document.getElementById('invVoucherPhoneLine').textContent = 'الهاتف: ' + (fPhone || '—');
    document.getElementById('invVoucherCodeLine').textContent = activeInviteLanding.refCode;
    document.getElementById('invVoucherDiscountLine').textContent = 'خصم ' + activeInviteLanding.discountMad + ' درهم على أول شراء';
    lsSet(FRIEND_VOUCHER_KEY, JSON.stringify({
      refCode: activeInviteLanding.refCode,
      name: fName,
      phone: fPhone
    }));
  }

  function renderInviteLandingState() {
    if (!activeInviteLanding) return;
    const stName = activeInviteLanding.storeName || 'تعاونية بيتي';
    document.title = 'دعوة صديق — ' + stName;
    document.getElementById('invLandingStoreName').textContent = stName;
    document.getElementById('invLandingHeroTitle').textContent = activeInviteLanding.inviterName
      ? ('دعاك ' + activeInviteLanding.inviterName + ' للانضمام إلى ' + stName + '!')
      : ('أنت مدعو للانضمام إلى ' + stName + '!');
    document.getElementById('invLandingDiscountVal').textContent = activeInviteLanding.discountMad + ' درهم';
    document.getElementById('invLandingBonusVal').textContent = '+' + activeInviteLanding.bonusPts + ' نقطة';
    document.getElementById('invLandingRefCode').textContent = activeInviteLanding.refCode;
    paintQrToBox(
      document.getElementById('invVoucherQrImg'),
      document.getElementById('invVoucherQrCanvas'),
      activeInviteLanding.refCode,
      240
    );
    updateLandingVoucherPreview();
  }

  function buildFriendWaRegistrationMsg(fName, fPhone) {
    const d = activeInviteLanding || {};
    return 'مرحباً ' + (d.storeName || 'تعاونية بيتي') + '! 🤝\n' +
      'أرغب في تفعيل بطاقة الوفاء الجديدة عبر دعوة صديق:\n' +
      '👤 الاسم: ' + fName + '\n' +
      '📞 الهاتف: ' + fPhone + '\n' +
      '🎁 خصم أول شراء: ' + (d.discountMad || 20) + ' درهم\n' +
      '🔑 رمز الدعوة: ' + (d.refCode || '');
  }

  async function setupInviteLandingIfPresent() {
    const rawRef = getUrlParam(['ref', 'invite', 'refCode']);
    const hasCardKey = KEY_HEX_RE.test(getUrlParam(['c', 'cardKey']).toLowerCase());
    const refCode = sanitizeRefCode(rawRef);
    if (!refCode || hasCardKey) return false;

    const sKey = getUrlParam(['s', 'storeKey']).toLowerCase();
    activeInviteLanding = {
      refCode: refCode,
      storeKey: KEY_HEX_RE.test(sKey) ? sKey : '',
      storeName: getUrlParam(['sn']).slice(0, 60) || 'تعاونية بيتي',
      inviterName: getUrlParam(['inv']).slice(0, 48),
      discountMad: Math.max(0, Math.min(10000, parseInt(getUrlParam(['dMad']) || '20', 10) || 20)),
      bonusPts: Math.max(0, Math.min(10000, parseInt(getUrlParam(['bPts']) || '30', 10) || 30)),
      waPhone: normalizeWaDigits(getUrlParam(['wa']))
    };

    // Restore saved friend name/phone for this exact referral code
    try {
      const saved = JSON.parse(lsGet(FRIEND_VOUCHER_KEY) || 'null');
      if (saved && saved.refCode === refCode) {
        if (saved.name) document.getElementById('invFriendName').value = String(saved.name).slice(0, 60);
        if (saved.phone) document.getElementById('invFriendPhone').value = String(saved.phone).slice(0, 20);
      }
    } catch (_) {}

    document.body.classList.add('invite-landing-mode');
    document.getElementById('inviteLandingShell').classList.remove('hidden');
    renderInviteLandingState();

    const fNameInput = document.getElementById('invFriendName');
    const fPhoneInput = document.getElementById('invFriendPhone');
    if (fNameInput) fNameInput.addEventListener('input', updateLandingVoucherPreview);
    if (fPhoneInput) fPhoneInput.addEventListener('input', updateLandingVoucherPreview);

    const codeBox = document.getElementById('invLandingCodeBox');
    if (codeBox) {
      codeBox.addEventListener('click', () => {
        copyToClipboardSafe(activeInviteLanding.refCode, 'تم نسخ رمز الدعوة: ' + activeInviteLanding.refCode + ' ✓');
      });
    }

    const waBtn = document.getElementById('invLandingWaBtn');
    if (waBtn) {
      waBtn.addEventListener('click', () => {
        const fName = (fNameInput && fNameInput.value.trim()) || '';
        const fPhone = (fPhoneInput && fPhoneInput.value.trim()) || '';
        if (!fName || !fPhone) {
          showToast('يرجى إدخال اسمك الكامل ورقم هاتفك أولاً');
          return;
        }
        updateLandingVoucherPreview();
        const msg = buildFriendWaRegistrationMsg(fName, fPhone);
        const waTarget = activeInviteLanding.waPhone
          ? ('https://wa.me/' + activeInviteLanding.waPhone)
          : 'https://wa.me/';
        window.open(waTarget + '?text=' + encodeURIComponent(msg), '_blank');
      });
    }

    const voucherBtn = document.getElementById('invLandingVoucherBtn');
    if (voucherBtn) {
      voucherBtn.addEventListener('click', () => {
        const fName = (fNameInput && fNameInput.value.trim()) || 'زائر جديد';
        const fPhone = (fPhoneInput && fPhoneInput.value.trim()) || '';
        updateLandingVoucherPreview();
        const dateStr = 'تاريخ الإصدار: ' + new Date().toLocaleDateString('ar-MA');
        const msg = buildFriendWaRegistrationMsg(fName, fPhone || 'غير محدد');
        openInvitePreviewModal({
          mode: 'voucher',
          modalTitle: 'قسيمة الكاشير + رمز QR',
          modalSub: 'أظهر هذه الصورة للكاشير عند أول شراء أو احفظها على هاتفك',
          waBtnLabel: 'إرسال القسيمة عبر واتساب التعاونية',
          storeName: activeInviteLanding.storeName,
          friendName: fName,
          friendPhone: fPhone,
          refCode: activeInviteLanding.refCode,
          discountMad: activeInviteLanding.discountMad,
          bonusPts: activeInviteLanding.bonusPts,
          qrData: activeInviteLanding.refCode,
          dateLabel: dateStr,
          shareUrl: '',
          waText: msg,
          waPhone: activeInviteLanding.waPhone,
          filename: 'bayti-voucher-' + activeInviteLanding.refCode + '.png'
        });
      });
    }

    const skipBtn = document.getElementById('invLandingSkipBtn');
    if (skipBtn) {
      skipBtn.addEventListener('click', () => {
        document.body.classList.remove('invite-landing-mode');
        document.getElementById('inviteLandingShell').classList.add('hidden');
        initializeLoyaltyCard();
      });
    }

    // Live sync store info from Firestore when storeKey is available
    if (activeInviteLanding.storeKey) {
      try {
        const base = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(FIREBASE_PROJECT_ID) +
          '/databases/' + encodeURIComponent(FIREBASE_DATABASE_ID) + '/documents';
        const res = await fetch(
          base + '/public_stores/' + encodeURIComponent(activeInviteLanding.storeKey) + '?key=' + encodeURIComponent(FIREBASE_API_KEY),
          { cache: 'no-store' }
        );
        if (res && res.ok) {
          const st = parseFsDoc(await res.json());
          if (st.storeNameAr) activeInviteLanding.storeName = st.storeNameAr;
          if (st.referralDiscountMad != null) activeInviteLanding.discountMad = Math.max(0, Number(st.referralDiscountMad));
          if (st.referralBonusPoints != null) activeInviteLanding.bonusPts = Math.max(0, Number(st.referralBonusPoints));
          const liveWa = getStoreWaDigits(st, activeInviteLanding.waPhone);
          if (liveWa) activeInviteLanding.waPhone = liveWa;
          renderInviteLandingState();
        }
      } catch (_) {}
    }
    return true;
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !activeInviteLanding && (activeStoreKey || activeCardKey)) {
      refreshLiveFromFirestore(true);
    }
  });
  window.addEventListener('focus', () => {
    if (!activeInviteLanding && (activeStoreKey || activeCardKey)) {
      refreshLiveFromFirestore(true);
    }
  });

  setupInviteLandingIfPresent().then((handled) => {
    if (!handled) initializeLoyaltyCard();
  });
});
