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

async function loadStaticStoreConfig() {
  try {
    const res = await fetch('./store-config.json?v=' + encodeURIComponent(PORTAL_VERSION), { cache: 'no-store' });
    if (!res || !res.ok) return null;
    const data = await res.json();
    return (data && typeof data === 'object') ? data : null;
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

  const defaultStore = {
    storeNameAr: 'تعاونية بيتي',
    pointValueMad: 1,
    defaultRedeemThreshold: 50,
    showGiftTierMiniCards: true
  };
  const bundledStore = await loadStaticStoreConfig();
  let activeCard = null;
  let activeStore = defaultStore;
  if (cached && cached.store && bundledStore) {
    const bundleTs = Number(bundledStore.generatedAtEpochMs || 0);
    const cacheTs = Number(cached.savedAt || 0);
    activeStore = bundleTs >= cacheTs
      ? Object.assign({}, defaultStore, cached.store, bundledStore)
      : Object.assign({}, defaultStore, bundledStore, cached.store);
  } else if (cached && cached.store) {
    activeStore = Object.assign({}, defaultStore, cached.store);
  } else if (bundledStore) {
    activeStore = Object.assign({}, defaultStore, bundledStore);
  }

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
    lsSet(CACHE_STORAGE_KEY, JSON.stringify({
      storeKey: urlStoreKey || (cached && cached.storeKey) || '',
      cardKey: urlCardKey || (cached && cached.cardKey) || '',
      store: stripHeavyDataUrlsForCache(activeStore),
      card: stripHeavyDataUrlsForCache(activeCard),
      savedAt: Date.now()
    }));
  } else if (cached && cached.card) {
    renderBundle(activeStore, cached.card);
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
      const nextStore = fsStore ? Object.assign({}, defaultStoreRef(), fsStore) : (currentActiveStore || {});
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
        if (activeStoreKey && (fsStore || fsCard)) {
          lsSet(CACHE_STORAGE_KEY, JSON.stringify({
            storeKey: activeStoreKey,
            cardKey: activeCardKey || '',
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

// ===== PWA Auto-Install & Persistent Install Controller =====
const INSTALL_DISMISS_KEY = 'bayti_auto_install_dismiss_ts';
let sessionPwaInstalled = false;

function isWebStandalone() {
  try {
    return window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: window-controls-overlay)').matches ||
      window.navigator.standalone === true;
  } catch (_) { return false; }
}
function isWebAndroid() { return /Android/i.test(navigator.userAgent || ''); }
function isWebIos() { return /iPhone|iPad|iPod/i.test(navigator.userAgent || ''); }
function isWebInAppWebView() {
  return /WhatsApp|FBAN|FBAV|Instagram|Messenger|Telegram|TikTok|BytedanceWebview|\bwv\b/i.test(navigator.userAgent || '');
}
function buildWebChromeIntentUrl() {
  const rest = window.location.href.replace(/^https?:\/\//i, '');
  return 'intent://' + rest + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
    encodeURIComponent(window.location.href) + ';end';
}
function isWebAutoInstallSnoozed() {
  const ts = parseInt(lsGet(INSTALL_DISMISS_KEY) || '0', 10);
  return ts > 0 && (Date.now() - ts) < 24 * 60 * 60 * 1000;
}

window.syncWebInstallUi = function(store) {
  const st = store || currentActiveStore || {};
  const ownerAllows = st.showCardInstallButton !== false;
  const isInviteView = document.body.classList.contains('invite-landing-mode');
  const standalone = isWebStandalone();
  const canOffer = ownerAllows && !standalone && !sessionPwaInstalled && !isInviteView;
  const inAppAndroid = canOffer && isWebAndroid() && isWebInAppWebView();
  const hasNativePrompt = !!(deferredPrompt || window.__baytiDeferredPrompt);

  const installBtn = document.getElementById('installBtn');
  if (installBtn) {
    installBtn.classList.toggle('hidden', !canOffer);
  }
  const openChromeBtn = document.getElementById('openChromeBtn');
  if (openChromeBtn) {
    openChromeBtn.classList.toggle('hidden', !inAppAndroid);
  }
  const pwaChromeLink = document.getElementById('pwaOpenChromeLink');
  if (pwaChromeLink) {
    pwaChromeLink.classList.toggle('hidden', !inAppAndroid);
    if (inAppAndroid) pwaChromeLink.href = buildWebChromeIntentUrl();
  }
  const pwaNativeBtn = document.getElementById('pwaNativeTriggerBtn');
  if (pwaNativeBtn) {
    pwaNativeBtn.classList.toggle('hidden', !hasNativePrompt);
  }

  const banner = document.getElementById('autoInstallBanner');
  if (banner) {
    const showBanner = canOffer && !isWebAutoInstallSnoozed();
    banner.classList.toggle('hidden', !showBanner);
    if (showBanner) {
      const subEl = document.getElementById('autoInstallSub');
      const ctaEl = document.getElementById('autoInstallActionBtn');
      if (subEl) {
        subEl.textContent = inAppAndroid
          ? 'افتح في Chrome لتثبيت البطاقة كأيقونة على شاشتك الرئيسية'
          : (isWebIos() ? 'أضفها لشاشة آيفون عبر زر المشاركة ⬆️ لفتحها فوراً' : 'ثبّت البطاقة على هاتفك للوصول لنقاطك وهداياك بلمسة واحدة');
      }
      if (ctaEl) {
        ctaEl.textContent = hasNativePrompt ? 'تثبيت الآن ⚡' : (inAppAndroid ? 'فتح في Chrome 📲' : 'تثبيت البطاقة 📲');
      }
    }
  }
};

function openPwaInstallModal() {
  window.syncWebInstallUi(currentActiveStore);
  const modal = document.getElementById('pwaInstallModal');
  if (modal) modal.classList.add('open');
}
function closePwaInstallModal() {
  const modal = document.getElementById('pwaInstallModal');
  if (modal) modal.classList.remove('open');
}

async function triggerWebInstall() {
  const promptEv = deferredPrompt || window.__baytiDeferredPrompt;
  if (promptEv && typeof promptEv.prompt === 'function') {
    try {
      promptEv.prompt();
      const choice = await promptEv.userChoice;
      deferredPrompt = null;
      window.__baytiDeferredPrompt = null;
      if (choice && choice.outcome === 'accepted') {
        sessionPwaInstalled = true;
        closePwaInstallModal();
        showToast('جاري تثبيت «بطاقة بيتي» على شاشتك الرئيسية ✓');
      }
      window.syncWebInstallUi(currentActiveStore);
      return;
    } catch (_) {}
  }
  openPwaInstallModal();
}

window.__onBaytiInstallPromptReady = function(e) {
  deferredPrompt = e;
  window.syncWebInstallUi(currentActiveStore);
};
window.__onBaytiAppInstalled = function() {
  sessionPwaInstalled = true;
  deferredPrompt = null;
  window.__baytiDeferredPrompt = null;
  closePwaInstallModal();
  window.syncWebInstallUi(currentActiveStore);
  showToast('تم تثبيت «بطاقة بيتي» على هاتفك بنجاح ✓');
};

// ===== Interactive Stage Gift & Catalog Controller =====
function defaultStoreRef() {
  return { storeNameAr: 'تعاونية بيتي', pointValueMad: 1, defaultRedeemThreshold: 50, showGiftTierMiniCards: true };
}
function safeCatImgUrl(u, titleAr, emoji) {
  const s = String(u || '').trim();
  if (/^https?:\/\//i.test(s) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s) || /^\.\/img-(argan|serum|cream|makeup|perfume)\.jpg$/i.test(s)) return s;
  const pm = /^preset:\/\/(argan|serum|cream|makeup|perfume)$/i.exec(s);
  if (pm) return './img-' + pm[1].toLowerCase() + '.jpg';
  const k = String(titleAr || '') + ' ' + String(emoji || '');
  if (/أركان|اركان|أرغان|argan/i.test(k)) return './img-argan.jpg';
  if (/سيروم|ماء الورد|serum|rose/i.test(k)) return './img-serum.jpg';
  if (/كريم|مرطب|cream|moist/i.test(k)) return './img-cream.jpg';
  if (/مكياج|بودرة|خدود|أحمر|lipstick|makeup|💄/i.test(k)) return './img-makeup.jpg';
  if (/عطر|مسك|perfume|parfum/i.test(k)) return './img-perfume.jpg';
  return '';
}
let activeGiftSelection = null;
let webCatFilterCode = 'ALL';

function closeWebGiftConfirm() {
  const m = document.getElementById('webGiftConfirmModal');
  if (m) m.classList.remove('open');
}

function openWebGiftConfirm(item) {
  activeGiftSelection = item;
  const m = document.getElementById('webGiftConfirmModal');
  if (!m) { openQrModal(); return; }
  const emojiEl = document.getElementById('giftConfirmEmoji');
  const titleEl = document.getElementById('giftConfirmTitle');
  const metaEl = document.getElementById('giftConfirmMeta');
  const descEl = document.getElementById('giftConfirmDesc');
  if (emojiEl) emojiEl.textContent = item.emoji || '🎁';
  if (titleEl) titleEl.textContent = item.isDirectStageGift ? 'استبدال هدية المستوى المكتمل' : ('استبدال: ' + (item.titleAr || 'هدية'));
  if (metaEl) {
    const parts = [];
    if (item.priceMad > 0) parts.push(item.priceMad + ' درهم');
    if (item.pointsCost > 0) parts.push(item.pointsCost + ' نقطة');
    metaEl.textContent = parts.join(' • ') || 'هدية جاهزة للاستلام';
  }
  if (descEl) {
    descEl.textContent = item.affordable === false
      ? ('يتبقى لك ' + item.missingPts + ' نقطة لهذا المنتج — يمكنك طلبه أو الاستفسار عبر الواتساب.')
      : 'أرسل طلب الاستبدال عبر واتساب التعاونية أو أظهر رمز QR للكاشير بالمحل لاستلام هديتك فوراً.';
  }
  m.classList.add('open');
}

window.renderWebGiftCatalogPanel = function(store, card, activeStage, isGiftReady, stageTargetPts, catAllowed) {
  const cp = document.getElementById('catalogPanel');
  const listEl = document.getElementById('catalogList');
  const titleEl = document.getElementById('catalogPanelTitle');
  const bannerEl = document.getElementById('catalogStageBanner');
  if (!cp || !listEl) return;

  const st = store || {};
  const cd = card || {};
  const rawItems = (Array.isArray(st.catalogProducts) && st.catalogProducts.length > 0)
    ? st.catalogProducts
    : (Array.isArray(st.rewards) ? st.rewards : []);
  const activeItems = rawItems.filter((p) => p && p.active !== false);

  if (!isGiftReady && (catAllowed === false || activeItems.length === 0)) {
    cp.classList.add('hidden');
    listEl.innerHTML = '';
    if (bannerEl) bannerEl.classList.add('hidden');
    return;
  }

  cp.classList.remove('hidden');
  if (titleEl) {
    titleEl.textContent = isGiftReady ? '🎁 اختر هديتك من الكتالوج الآن' : '🎁 كتالوج الهدايا والمكافآت';
  }

  const ptsBal = Math.max(0, Number(cd.pointsBalance) || 0);
  const stagePts = Math.max(1, Number(stageTargetPts) || 50);
  const stageMad = Math.max(0, Number(activeStage && activeStage.targetGiftMad) || 50);
  const stageName = (activeStage && activeStage.labelAr) || 'المستوى الحالي';
  const effPts = isGiftReady
    ? stagePts
    : (st.giftStagesEnabled !== false && ptsBal > stagePts ? stagePts : ptsBal);
  const extraPts = Math.max(0, ptsBal - effPts);
  const pointVal = Math.max(0.01, Number(st.pointValueMad) || 1);

  if (bannerEl) {
    if (isGiftReady) {
      bannerEl.classList.remove('hidden');
      bannerEl.innerHTML =
        '<div>🎉 <strong>مبروك! أكملت ' + escapeHtml(stageName) + '</strong> — هديتك بقيمة <strong>' + stageMad + ' درهم</strong> جاهزة! اختر من المنتجات بالأسفل أو استبدل هدية المستوى مباشرة:</div>' +
        '<button type="button" class="cat-stage-cta" id="webStageDirectClaimBtn">🎁 استبدال هدية المستوى (' + stageMad + ' درهم) الآن</button>';
      const directBtn = document.getElementById('webStageDirectClaimBtn');
      if (directBtn) {
        directBtn.addEventListener('click', () => {
          openWebGiftConfirm({
            isDirectStageGift: true,
            titleAr: 'هدية ' + stageName + ' (' + stageMad + ' درهم)',
            emoji: '🎁',
            pointsCost: Math.min(ptsBal, stagePts),
            priceMad: stageMad,
            affordable: true,
            missingPts: 0
          });
        });
      }
    } else {
      bannerEl.classList.add('hidden');
      bannerEl.innerHTML = '';
    }
  }

  const enriched = activeItems.map((p, idx) => {
    const rawPts = Number(p.pointsCost) || 0;
    const rawMad = Number(p.priceMad) || 0;
    const calcPts = rawPts > 0 ? Math.round(rawPts) : (rawMad > 0 ? Math.max(1, Math.round(rawMad / pointVal)) : 0);
    const affordable = calcPts <= 0 || effPts >= calcPts;
    return {
      raw: p,
      idx: idx,
      emoji: p.emoji || p.categoryEmoji || '🎁',
      titleAr: p.titleAr || 'منتج هدية',
      subAr: p.subtitleAr || p.descriptionAr || '',
      badgeText: p.badgeText || '',
      category: String(p.category || 'GIFT_POINTS').toUpperCase(),
      pointsEarn: Math.max(0, Number(p.pointsEarn) || 0),
      imageUrl: safeCatImgUrl(p.imageUrl || p.imageUri || '', p.titleAr, p.emoji || p.categoryEmoji),
      priceMad: Math.round(rawMad),
      pointsCost: calcPts,
      affordable: affordable,
      missingPts: affordable ? 0 : Math.max(1, calcPts - effPts)
    };
  }).sort((a, b) => (a.affordable !== b.affordable) ? (a.affordable ? -1 : 1) : ((a.pointsCost - b.pointsCost) || (a.idx - b.idx)));

  const readyCount = enriched.filter((it) => it.affordable).length;
  let balEl = document.getElementById('catBalStrip');
  if (!balEl) {
    balEl = document.createElement('div');
    balEl.id = 'catBalStrip';
    balEl.className = 'cat-bal-strip';
    listEl.parentNode.insertBefore(balEl, listEl);
  }
  balEl.innerHTML = '<div><div class="cat-bal-lbl">' + (isGiftReady ? 'قيمة هدية المستوى المتاحة' : 'رصيد نقاطك المتاح') + '</div><div class="cat-bal-val">' + effPts + ' نقطة ✨</div>' + (extraPts > 0 ? '<div class="cat-bal-extra">+' + extraPts + 'ن للمستوى القادم</div>' : '') + '</div>' +
    '<div class="cat-bal-sub">' + (readyCount > 0 ? ('✓ ' + readyCount + ' هدية متاحة الآن') : (enriched.length + ' منتج بالكتالوج')) + '</div>';

  let filtEl = document.getElementById('catFilterRow');
  if (!filtEl) {
    filtEl = document.createElement('div');
    filtEl.id = 'catFilterRow';
    filtEl.className = 'cat-filter-row';
    listEl.parentNode.insertBefore(filtEl, listEl);
  }
  filtEl.innerHTML = '';
  if (enriched.length > 0) {
    [['ALL', 'الكل'], ['READY', 'متاح الآن'], ['GIFT_POINTS', 'هدايا بنقاط'], ['SPECIAL_OFFER', 'العروض']].forEach(([code, lbl]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cat-filter-pill' + (webCatFilterCode === code ? ' active' : '');
      b.textContent = lbl;
      b.addEventListener('click', () => {
        webCatFilterCode = code;
        window.renderWebGiftCatalogPanel(st, cd, activeStage, isGiftReady, stageTargetPts, catAllowed);
      });
      filtEl.appendChild(b);
    });
    const eq = document.createElement('span');
    eq.className = 'cat-equiv-chip';
    eq.textContent = '1ن = ' + pointVal + ' د.م.';
    filtEl.appendChild(eq);
    filtEl.classList.remove('hidden');
  } else {
    filtEl.classList.add('hidden');
  }

  listEl.className = 'cat-grid';
  listEl.innerHTML = '';
  const visible = enriched.filter((it) => {
    if (webCatFilterCode === 'READY') return it.affordable;
    if (webCatFilterCode === 'GIFT_POINTS' || webCatFilterCode === 'SPECIAL_OFFER') return it.category === webCatFilterCode;
    return true;
  });
  if (visible.length === 0) {
    const note = document.createElement('div');
    note.className = 'cat-empty-note';
    note.textContent = enriched.length === 0
      ? 'لم يُضِف المتجر منتجات للكتالوج بعد — يمكنك استبدال هدية مستواك مباشرة عبر الزر الذهبي أعلاه أو رمز QR بالمحل.'
      : 'لا توجد منتجات في هذا التصنيف حالياً — جرّب اختيار «الكل».';
    listEl.appendChild(note);
    return;
  }

  visible.forEach((item) => {
    const cardEl = document.createElement('div');
    cardEl.className = 'cat-gift-card' + (item.affordable ? ' ready' : '');
    const thumbHtml = item.imageUrl
      ? '<img src="' + escapeHtml(item.imageUrl) + '" alt="' + escapeHtml(item.titleAr) + '" loading="lazy" />'
      : '<span class="cat-thumb-emoji">' + escapeHtml(item.emoji) + '</span>';
    const ptsTag = item.pointsCost > 0 ? ('🎁 ' + item.pointsCost + ' نقطة') : '🎁 مكافأة';
    const statusLbl = item.affordable ? '✓ متاح للاستبدال الآن' : ('يتبقى ' + item.missingPts + ' نقطة');
    cardEl.innerHTML =
      '<div class="cat-thumb-wrap">' + thumbHtml +
        (item.badgeText ? '<span class="cat-badge-pill">' + escapeHtml(item.badgeText) + '</span>' : '') +
        (item.pointsEarn > 0 ? '<span class="cat-earn-pill">+' + item.pointsEarn + 'ن</span>' : '') +
      '</div>' +
      '<div class="cat-gift-info">' +
        '<div class="cat-gift-title">' + escapeHtml(item.titleAr) + '</div>' +
        (item.subAr ? '<div class="cat-gift-sub">' + escapeHtml(item.subAr) + '</div>' : '') +
        (item.priceMad > 0 ? '<div class="cat-gift-price">' + item.priceMad + ' د.م.</div>' : '') +
        '<div class="cat-gift-pts-pill">' + escapeHtml(ptsTag) + '</div>' +
        '<div class="cat-gift-meta ' + (item.affordable ? 'ok' : 'wait') + '">' + escapeHtml(statusLbl) + '</div>' +
      '</div>' +
      '<button type="button" class="cat-gift-btn' + (item.affordable ? '' : ' locked') + '">' +
        (item.affordable ? '🎁 استبدله الآن' : 'استفسار') +
      '</button>';
    const btn = cardEl.querySelector('.cat-gift-btn');
    if (btn) btn.addEventListener('click', () => openWebGiftConfirm(item));
    const imgEl = cardEl.querySelector('img');
    if (imgEl) imgEl.addEventListener('error', () => { imgEl.replaceWith(Object.assign(document.createElement('span'), { className: 'cat-thumb-emoji', textContent: item.emoji })); });
    listEl.appendChild(cardEl);
  });
};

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
    if (cat) {
      cat.classList.remove('hidden');
      cat.scrollIntoView({ behavior: 'smooth', block: 'start' });
      cat.classList.remove('highlight-pulse');
      void cat.offsetWidth;
      cat.classList.add('highlight-pulse');
      setTimeout(() => cat.classList.remove('highlight-pulse'), 2400);
    } else {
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

  // PWA Install handling (auto-banner + persistent bottom button + WebView fallback)
  if (window.__baytiDeferredPrompt && !deferredPrompt) {
    deferredPrompt = window.__baytiDeferredPrompt;
  }
  const installBtn = document.getElementById('installBtn');
  const openChromeBtn = document.getElementById('openChromeBtn');
  const autoInstallActionBtn = document.getElementById('autoInstallActionBtn');
  const autoInstallCloseBtn = document.getElementById('autoInstallCloseBtn');
  const pwaInstallCloseBtn = document.getElementById('pwaInstallCloseBtn');
  const pwaInstallModal = document.getElementById('pwaInstallModal');
  const pwaNativeTriggerBtn = document.getElementById('pwaNativeTriggerBtn');
  const pwaCopyUrlBtn = document.getElementById('pwaCopyUrlBtn');

  if (installBtn) installBtn.addEventListener('click', triggerWebInstall);
  if (autoInstallActionBtn) autoInstallActionBtn.addEventListener('click', triggerWebInstall);
  if (pwaNativeTriggerBtn) pwaNativeTriggerBtn.addEventListener('click', triggerWebInstall);
  if (autoInstallCloseBtn) {
    autoInstallCloseBtn.addEventListener('click', () => {
      lsSet(INSTALL_DISMISS_KEY, String(Date.now()));
      const b = document.getElementById('autoInstallBanner');
      if (b) b.classList.add('hidden');
    });
  }
  if (openChromeBtn) {
    openChromeBtn.addEventListener('click', () => {
      window.location.href = buildWebChromeIntentUrl();
    });
  }
  if (pwaInstallCloseBtn && pwaInstallModal) {
    pwaInstallCloseBtn.addEventListener('click', closePwaInstallModal);
    pwaInstallModal.addEventListener('click', (e) => {
      if (e.target === pwaInstallModal) closePwaInstallModal();
    });
  }
  if (pwaCopyUrlBtn) {
    pwaCopyUrlBtn.addEventListener('click', () => {
      copyToClipboardSafe(window.location.href, 'تم نسخ رابط بطاقتك — الصقه في Chrome لتثبيت التطبيق ✓');
    });
  }

  // Gift Confirm Modal listeners
  const giftConfirmModal = document.getElementById('webGiftConfirmModal');
  const giftConfirmCloseBtn = document.getElementById('giftConfirmCloseBtn');
  const giftConfirmQrBtn = document.getElementById('giftConfirmQrBtn');
  const giftConfirmWaBtn = document.getElementById('giftConfirmWaBtn');
  if (giftConfirmCloseBtn && giftConfirmModal) {
    giftConfirmCloseBtn.addEventListener('click', closeWebGiftConfirm);
    giftConfirmModal.addEventListener('click', (e) => {
      if (e.target === giftConfirmModal) closeWebGiftConfirm();
    });
  }
  if (giftConfirmQrBtn) {
    giftConfirmQrBtn.addEventListener('click', () => {
      closeWebGiftConfirm();
      openQrModal();
    });
  }
  if (giftConfirmWaBtn) {
    giftConfirmWaBtn.addEventListener('click', async () => {
      const sel = activeGiftSelection;
      if (!sel) return;
      const st = currentActiveStore || {};
      const cd = currentActiveCard || {};
      const liveBase = String(st.liveApiBaseUrl || '').trim().replace(/\/+$/, '');
      const prodId = sel.isDirectStageGift
        ? -998
        : Number((sel.raw && (sel.raw.productId != null ? sel.raw.productId : sel.raw.id)) || 0);
      if (liveBase && /^https:\/\//i.test(liveBase) && cd.memberCode && (sel.isDirectStageGift || prodId > 0)) {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 3000) : null;
        try {
          const res = await fetch(liveBase + '/api/customer/redemption/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              memberCode: String(cd.memberCode),
              items: [{ productId: prodId, quantity: 1 }]
            }),
            signal: ctrl ? ctrl.signal : undefined
          });
          if (timer) clearTimeout(timer);
          if (res && res.ok) {
            showToast('تم إرسال طلب الهدية إلى الكونتوار مباشرة ✓');
            closeWebGiftConfirm();
            refreshLiveFromFirestore(true);
            return;
          }
        } catch (_) {
          if (timer) clearTimeout(timer);
        }
      }
      const cleanPhone = getStoreWaDigits(st, '212600000000');
      const storeTitle = st.storeNameAr || 'تعاونية بيتي';
      const msg = '🎁 *' + storeTitle + '* — طلب استبدال هدية\n\n' +
        '🎉 الاختيار: ' + (sel.emoji || '🎁') + ' ' + (sel.titleAr || '') + '\n' +
        (sel.priceMad > 0 ? ('💵 القيمة: ' + sel.priceMad + ' درهم\n') : '') +
        (sel.pointsCost > 0 ? ('⭐ النقاط: ' + sel.pointsCost + ' نقطة\n') : '') +
        '👤 العميل: ' + (cd.fullName || 'عضو') + (cd.memberCode ? (' (' + cd.memberCode + ')') : '') + '\n' +
        '💳 الرصيد الحالي: ' + (cd.pointsBalance || 0) + ' نقطة';
      window.open('https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(msg), '_blank');
    });
  }

  window.syncWebInstallUi(currentActiveStore);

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
    window.syncWebInstallUi(currentActiveStore);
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
        window.syncWebInstallUi(currentActiveStore);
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
