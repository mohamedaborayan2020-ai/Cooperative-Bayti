'use strict';
// Main Render Function
function renderBundle(store, card) {
  if (!card) return;
  currentActiveCard = card;
  currentActiveStore = store || {};

  // 1. Top Card Dispatch Notification Banner
  const dispatches = Array.isArray(card.cardDispatches) ? card.cardDispatches : [];
  const dispBanner = document.getElementById('dispatchBanner');
  if (dispBanner) {
    if (dispatches.length > 0) {
      const latest = dispatches[0];
      document.getElementById('dispatchTitle').textContent = '🪪 ' + (latest.title || 'بطاقة الوفاء الخاصة بك جاهزة ومحدّثة');
      const bp = document.getElementById('dispatchBonusPill');
      if (Number(latest.bonusPointsAdded) > 0) {
        bp.textContent = '+' + Number(latest.bonusPointsAdded) + ' نقطة';
        bp.classList.remove('hidden');
      } else {
        bp.classList.add('hidden');
      }
      const bodyEl = document.getElementById('dispatchBody');
      if (latest.message && String(latest.message).trim()) {
        bodyEl.textContent = String(latest.message).trim();
        bodyEl.classList.remove('hidden');
      } else {
        bodyEl.classList.add('hidden');
      }
      const senderRow = document.getElementById('dispatchSender');
      const senderPhoneEl = document.getElementById('dispatchSenderPhone');
      if (latest.senderPhone && String(latest.senderPhone).trim()) {
        senderPhoneEl.textContent = String(latest.senderPhone).trim();
        senderRow.classList.remove('hidden');
      } else {
        senderRow.classList.add('hidden');
      }
      dispBanner.classList.remove('hidden');
    } else {
      dispBanner.classList.add('hidden');
    }
  }

  // 2. Glory Header (respect both showStoreBrandingHeader and BRAND_HEADER section toggle)
  const rawSectionsList = Array.isArray(store.customerSections) && store.customerSections.length > 0
    ? store.customerSections
    : null;
  const isSectionEnabled = (kind, fallbackBool) => {
    if (!rawSectionsList) return fallbackBool !== false;
    const found = rawSectionsList.find((sec) => sec && String(sec.kind || '').toUpperCase() === kind);
    if (!found) return fallbackBool !== false;
    return found.enabled !== false && (fallbackBool !== false);
  };
  const getSectionObj = (kind) => rawSectionsList
    ? rawSectionsList.find((sec) => sec && String(sec.kind || '').toUpperCase() === kind) || null
    : null;

  const header = document.getElementById('gloryHeader');
  const brandHeaderVisible = isSectionEnabled('BRAND_HEADER', store.showStoreBrandingHeader);
  if (header) header.classList.toggle('hidden', !brandHeaderVisible);
  const storeName = store.storeNameAr || 'تعاونية بيتي';
  document.getElementById('storeNameEl').textContent = storeName;
  document.title = 'بطاقة الوفاء — ' + (card.fullName || 'بيتي');
  const bellBtn = document.getElementById('bellBtn');
  if (bellBtn) bellBtn.classList.toggle('hidden', store.showCustomerNotificationBell === false);

  renderInbox(store, card);

  // Stages configuration — always merge with DEFAULT_STAGES so all 4 loyalty levels remain visible
  const incomingStages = Array.isArray(store.giftStages) ? store.giftStages : [];
  const stages = DEFAULT_STAGES.map((defSt) => {
    const match = incomingStages.find((it) => it && Number(it.stageNumber) === defSt.stageNumber);
    return match ? Object.assign({}, defSt, match) : defSt;
  }).sort((a, b) => (a.stageNumber || 0) - (b.stageNumber || 0));

  const completedStageCount = Math.max(0, Math.min(stages.length - 1, Number(card.completedGiftStage) || 0));
  const activeStageIndex = completedStageCount;
  const activeStage = stages[activeStageIndex];
  const basePalette = STAGE_PALETTES[activeStageIndex % STAGE_PALETTES.length];
  const customTierDesign = Array.isArray(store.tierDesigns)
    ? store.tierDesigns.find((td) => Number(td && td.stageNumber) === (activeStageIndex + 1))
    : null;
  let palette = basePalette;
  if (store.cardGiftHighlightBg === true) {
    const hl = (store.giftMiniCardPaletteStyle && store.giftMiniCardPaletteStyle.startHex)
      ? store.giftMiniCardPaletteStyle
      : (GIFT_HIGHLIGHT_PALETTES[String(store.giftMiniCardPalette || 'PEARL_GIFT_CHAMPAGNE').toUpperCase()] || GIFT_HIGHLIGHT_PALETTES.PEARL_GIFT_CHAMPAGNE);
    palette = Object.assign({}, basePalette, {
      bg: 'linear-gradient(135deg, ' + hl.startHex + ' 0%, ' + (hl.midHex || hl.startHex) + ' 52%, ' + hl.endHex + ' 100%)',
      border: hl.borderHex || '#C59B27',
      isLightSurface: hl.isLightSurface !== false,
      badgeBg: 'rgba(11,36,25,0.09)',
      badgeBorder: hl.borderHex || '#C59B27',
      badgeText: '#0B2419'
    });
  } else if (customTierDesign && customTierDesign.isDefaultCardColor === false && customTierDesign.startHex && customTierDesign.endHex) {
    const tdLight = !!customTierDesign.isLightSurface;
    palette = Object.assign({}, basePalette, {
      bg: 'linear-gradient(135deg, ' + customTierDesign.startHex + ' 0%, ' + (customTierDesign.midHex || customTierDesign.startHex) + ' 52%, ' + customTierDesign.endHex + ' 100%)',
      border: customTierDesign.borderHex || basePalette.border,
      isLightSurface: tdLight,
      badgeBg: tdLight ? 'rgba(11,36,25,0.09)' : 'rgba(0,0,0,0.28)',
      badgeBorder: customTierDesign.borderHex || basePalette.border,
      badgeText: tdLight ? '#0B2419' : '#FFFBEB'
    });
  } else if (store.cardTheme && String(store.cardTheme).toUpperCase() !== 'EMERALD_ATLAS') {
    const tm = (store.themeStartHex && store.themeEndHex)
      ? { startHex: store.themeStartHex, midHex: store.themeMidHex || store.themeStartHex, endHex: store.themeEndHex, borderHex: store.themeBorderHex }
      : CARD_THEME_PALETTES[String(store.cardTheme).toUpperCase()];
    if (tm && tm.startHex && tm.endHex) {
      palette = Object.assign({}, basePalette, {
        bg: 'linear-gradient(135deg, ' + tm.startHex + ' 0%, ' + (tm.midHex || tm.startHex) + ' 52%, ' + tm.endHex + ' 100%)',
        border: tm.borderHex || basePalette.border,
        isLightSurface: false,
        badgeBg: 'rgba(0,0,0,0.28)',
        badgeBorder: tm.borderHex || basePalette.border,
        badgeText: '#FFFBEB'
      });
    }
  } else if (!store.giftStagesEnabled && customTierDesign && customTierDesign.startHex && customTierDesign.endHex) {
    const tdLight2 = !!customTierDesign.isLightSurface;
    palette = Object.assign({}, basePalette, {
      bg: 'linear-gradient(135deg, ' + customTierDesign.startHex + ' 0%, ' + (customTierDesign.midHex || customTierDesign.startHex) + ' 52%, ' + customTierDesign.endHex + ' 100%)',
      border: customTierDesign.borderHex || basePalette.border,
      isLightSurface: tdLight2,
      badgeBg: tdLight2 ? 'rgba(11,36,25,0.09)' : 'rgba(0,0,0,0.28)',
      badgeBorder: customTierDesign.borderHex || basePalette.border,
      badgeText: tdLight2 ? '#0B2419' : '#FFFBEB'
    });
  }

  // Accurate points computation (mirrors BaytiModels.kt & DigitalLoyaltyCard.kt)
  const ptsBalance = Math.max(0, Number(card.pointsBalance) || 0);
  const stageTargetPts = Math.max(1, Number(activeStage.targetPoints) || 50);
  const slotPts = Math.max(1, Number(activeStage.slotPoints) || Math.ceil(stageTargetPts / 10));
  const completedPtsSum = stages.slice(0, activeStageIndex)
    .reduce((acc, st) => acc + Math.max(1, Number(st.targetPoints) || 50), 0);

  let stageProgressPts;
  if (typeof card.stageCurrentPoints === 'number' && Number.isFinite(card.stageCurrentPoints)) {
    stageProgressPts = Math.max(0, Math.round(card.stageCurrentPoints));
  } else {
    const lifePts = Math.max(0, Number(card.lifetimePoints) || ptsBalance);
    if (activeStageIndex > 0 && lifePts < completedPtsSum) {
      stageProgressPts = Math.min(stageTargetPts, ptsBalance);
    } else {
      stageProgressPts = Math.max(0, lifePts - completedPtsSum);
    }
  }
  const displayStagePts = Math.min(stageTargetPts, stageProgressPts);
  const filledSlotsCount = Math.min(10, Math.floor(stageProgressPts / slotPts));
  const isGiftReady = filledSlotsCount >= 10 || stageProgressPts >= stageTargetPts;
  const redeemThreshold = Math.max(1, Number(store.defaultRedeemThreshold) || 50);

  const stageModeActive = store.giftStagesEnabled !== false;
  const allStagesDone = stageModeActive && (Number(card.completedGiftStage) || 0) >= stages.length;

  // 3. Green Eligibility / Near-Reward Banner
  const statusBanner = document.getElementById('statusBanner');
  const statusText = document.getElementById('statusText');
  const statusIcon = document.getElementById('statusIcon');
  if (statusBanner && statusText && statusIcon) {
    const showNear = store.showCustomerNearRewardAlert !== false;
    const targetForBanner = stageModeActive
      ? (allStagesDone ? Math.max(stageTargetPts, redeemThreshold) : stageTargetPts)
      : redeemThreshold;
    const currentForBanner = stageModeActive
      ? (allStagesDone ? ptsBalance : displayStagePts)
      : ptsBalance;
    const remaining = Math.max(0, targetForBanner - currentForBanner);
    const eligible = stageModeActive
      ? (allStagesDone ? (ptsBalance >= targetForBanner) : isGiftReady)
      : (ptsBalance >= targetForBanner);
    if (!showNear) {
      statusBanner.classList.add('hidden');
    } else if (eligible) {
      statusBanner.className = 'eligibility-banner';
      statusIcon.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 6L9 17l-5-5" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      statusText.textContent = (isGiftReady && !allStagesDone)
        ? ('مبروك! أكملت ' + shortLabelAr(activeStage.stageNumber, activeStage.labelAr) + ' وهديتك (' + (activeStage.targetGiftMad || 50) + ' درهم) جاهزة للاستبدال')
        : 'مبروك! رصيدك مؤهل لاستبدال مكافأة من الكونتوار';
      statusBanner.classList.remove('hidden');
    } else if (remaining > 0 && remaining <= 15) {
      statusBanner.className = 'eligibility-banner warn';
      statusIcon.innerHTML = '⭐';
      statusText.textContent = 'تبقّى لك ' + remaining + ' نقطة فقط لاستبدال مكافأتك القادمة!';
      statusBanner.classList.remove('hidden');
    } else {
      statusBanner.classList.add('hidden');
    }
  }

  // 4. Hero Loyalty Card Palette & Content
  const hero = document.getElementById('heroCard');
  const isLightHero = !!palette.isLightSurface;
  if (hero) {
    hero.style.background = palette.bg;
    hero.style.borderColor = palette.border;
    hero.style.color = isLightHero ? '#0B2419' : '#FFFFFF';
  }
  const cardNameEl = document.getElementById('cardName');
  cardNameEl.textContent = card.fullName || 'عضو بيتي';
  cardNameEl.style.color = isLightHero ? '#0B2419' : '#FFFFFF';
  const tierPill = document.getElementById('cardTierPill');
  if (tierPill) {
    tierPill.textContent = shortLabelAr(activeStage.stageNumber || (activeStageIndex + 1), activeStage.labelAr);
    tierPill.style.background = palette.badgeBg;
    tierPill.style.borderColor = palette.badgeBorder;
    tierPill.style.color = palette.badgeText;
    tierPill.classList.toggle('hidden', store.showCardTierBadge === false);
  }

  // Stage Progress Points & Formula
  const ptsValEl = document.getElementById('cardPointsVal');
  const ptsTgtEl = document.getElementById('cardPointsTarget');
  const formulaEl = document.getElementById('rateFormulaPill');
  const goalValEl = document.getElementById('goalAmountVal');
  ptsValEl.textContent = String(displayStagePts);
  ptsValEl.style.color = isLightHero ? '#0B2419' : '#FFFFFF';
  ptsTgtEl.textContent = '/ ' + stageTargetPts + ' نقطة';
  ptsTgtEl.style.color = isLightHero ? '#3F4E46' : '';
  const slotMadVal = Number(activeStage.slotValueMad) > 0
    ? Number(activeStage.slotValueMad)
    : Math.round(slotPts * (Number(store.pointValueMad) > 0 ? Number(store.pointValueMad) : 1));
  formulaEl.textContent = 'كل نجمة = ' + slotMadVal + ' دراهم';
  formulaEl.style.color = isLightHero ? '#0B2419' : '';
  formulaEl.style.background = isLightHero ? 'rgba(11,36,25,0.08)' : '';
  goalValEl.textContent = (activeStage.targetGiftMad || 50) + ' درهم';
  goalValEl.style.color = isLightHero ? '#991B1B' : '';

  // Stage-Complete Takeover toggle
  const normalBody = document.getElementById('heroNormalBody');
  const giftReadyBody = document.getElementById('heroGiftReadyBody');
  if (normalBody && giftReadyBody) {
    if (isGiftReady && !showStarsOverride) {
      normalBody.classList.add('hidden');
      giftReadyBody.classList.remove('hidden');
      document.getElementById('giftReadyAmount').textContent = (activeStage.targetGiftMad || 50) + ' درهم';
    } else {
      giftReadyBody.classList.add('hidden');
      normalBody.classList.remove('hidden');
    }
  }

  // 10-Slot Progress Tracker (BAR / STAMPS / CIRCLES / STARS, respecting tier & global overrides)
  const grid = document.getElementById('starsGrid');
  const barWrap = document.getElementById('cardProgressBarWrap');
  const barFill = document.getElementById('cardProgressBarFill');
  const trackerVisible = store.showCardProgressTracker !== false;
  const activeProgStyle = (customTierDesign && customTierDesign.isDefaultProgressStyle === false && customTierDesign.progressStyle)
    ? String(customTierDesign.progressStyle).toUpperCase()
    : String(store.progressStyle || 'STARS').toUpperCase();
  const activeProgFill = (customTierDesign && customTierDesign.isDefaultProgressColor === false && customTierDesign.progressFillHex)
    ? customTierDesign.progressFillHex
    : '#F59E0B';
  const activeProgText = (customTierDesign && customTierDesign.isDefaultProgressColor === false && customTierDesign.progressTextHex)
    ? customTierDesign.progressTextHex
    : '#451A03';
  const useBarStyle = trackerVisible && activeProgStyle === 'BAR';
  if (barWrap && barFill) {
    barWrap.classList.toggle('hidden', !useBarStyle);
    if (useBarStyle) {
      const barPct = stageTargetPts > 0 ? Math.round((displayStagePts / stageTargetPts) * 100) : Math.round((filledSlotsCount / 10) * 100);
      barFill.style.width = Math.min(100, Math.max(0, barPct)) + '%';
      barFill.style.background = 'linear-gradient(90deg, ' + activeProgFill + ', #FDE68A)';
    }
  }
  if (grid) {
    grid.classList.toggle('hidden', !trackerVisible || useBarStyle);
    grid.innerHTML = '';
    const slotOrder = [5, 4, 3, 2, 1, 10, 9, 8, 7, 6];
    slotOrder.forEach((slotNum) => {
      const cell = document.createElement('div');
      cell.className = 'star-cell';
      const isFilled = slotNum <= filledSlotsCount;
      if (slotNum === 10) {
        if (isGiftReady || isFilled) cell.classList.add('unlocked-gift');
        const img = document.createElement('img');
        img.src = './gift-box.png';
        img.alt = 'هدية';
        img.className = 'slot-gift-img';
        cell.appendChild(img);
      } else if (activeProgStyle === 'STAMPS') {
        cell.innerHTML = isFilled
          ? '<div style="width:42px;height:42px;border-radius:50%;background:' + activeProgFill + ';border:2px solid #FFFBEB;box-shadow:0 3px 10px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 6L9 17l-5-5" stroke="' + activeProgText + '" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
          : '<div style="width:40px;height:40px;border-radius:50%;background:' + (isLightHero ? 'rgba(11,36,25,0.08)' : 'rgba(255,255,255,0.09)') + ';border:1.5px dashed ' + (isLightHero ? 'rgba(11,36,25,0.38)' : 'rgba(255,255,255,0.48)') + ';display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;color:' + (isLightHero ? '#0B2419' : 'rgba(255,255,255,0.88)') + ';">' + slotNum + '</div>';
      } else if (activeProgStyle === 'CIRCLES') {
        cell.innerHTML = isFilled
          ? '<div style="width:42px;height:42px;border-radius:50%;background:' + activeProgFill + ';border:2px solid rgba(255,255,255,0.88);box-shadow:0 3px 10px rgba(0,0,0,0.26);display:flex;align-items:center;justify-content:center;font-weight:900;font-size:14px;color:' + activeProgText + ';">' + slotNum + '</div>'
          : '<div style="width:40px;height:40px;border-radius:50%;background:' + (isLightHero ? 'rgba(11,36,25,0.08)' : 'rgba(0,0,0,0.22)') + ';border:1.6px solid ' + (isLightHero ? 'rgba(11,36,25,0.34)' : 'rgba(255,255,255,0.38)') + ';display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:' + (isLightHero ? '#0B2419' : 'rgba(255,255,255,0.90)') + ';">' + slotNum + '</div>';
      } else {
        cell.appendChild(buildStarSvg(isFilled));
        const numOverlay = document.createElement('span');
        numOverlay.className = 'star-num-overlay';
        numOverlay.style.color = isFilled ? '#451A03' : (isLightHero ? '#0B2419' : '#FFFFFF');
        numOverlay.style.textShadow = (isFilled || isLightHero) ? 'none' : '0 1px 3px rgba(0,0,0,0.65)';
        numOverlay.textContent = String(slotNum);
        cell.appendChild(numOverlay);
      }
      grid.appendChild(cell);
    });
  }

  // Optional extra card metadata (MAD value + Next Tier hint) matching DigitalLoyaltyCard toggles
  const extraRow = document.getElementById('cardExtraMetaRow');
  const madPill = document.getElementById('cardMadValuePill');
  const nextPill = document.getElementById('cardNextTierPill');
  if (extraRow && madPill && nextPill) {
    const pValMad = Number(store.pointValueMad) > 0 ? Number(store.pointValueMad) : 1;
    const totalMadVal = Math.round(ptsBalance * pValMad * 100) / 100;
    const showMad = store.showCardPointsMadValue === true && ptsBalance > 0;
    const nextStage = activeStageIndex + 1 < stages.length ? stages[activeStageIndex + 1] : null;
    const ptsLeft = Math.max(0, stageTargetPts - displayStagePts);
    const showNext = store.showCardNextTierHint === true && nextStage && ptsLeft > 0;
    madPill.classList.toggle('hidden', !showMad);
    if (showMad) madPill.textContent = '≈ ' + totalMadVal + ' درهم • الزيارات: ' + (Number(card.visitCount) || 0);
    nextPill.classList.toggle('hidden', !showNext);
    if (showNext) nextPill.textContent = 'باقي ' + ptsLeft + ' نقطة لهدية ' + (activeStage.targetGiftMad || 50) + ' درهم';
    extraRow.classList.toggle('hidden', !showMad && !showNext);
  }

  // Card Action Buttons
  const openQrBtn = document.getElementById('openQrBtn');
  if (openQrBtn) openQrBtn.classList.toggle('hidden', store.showCardQrSection === false);

  const mapBtn = document.getElementById('cardMapBtn');
  const mapAddr = document.getElementById('cardMapAddress');
  const mapUrl = String(store.storeMapUrl || '').trim();
  if (mapBtn) {
    if (mapUrl.length > 5 && store.showStoreLocationButtonOnCard !== false) {
      mapBtn.href = mapUrl;
      mapBtn.classList.remove('hidden');
      if (mapAddr && store.storeAddress && String(store.storeAddress).trim()) {
        mapAddr.textContent = String(store.storeAddress).trim();
        mapAddr.classList.remove('hidden');
      } else if (mapAddr) {
        mapAddr.classList.add('hidden');
      }
    } else {
      mapBtn.classList.add('hidden');
      if (mapAddr) mapAddr.classList.add('hidden');
    }
  }

  // 5. Fanned 4 Mini-Cards Deck (Stars only — zero gift box image)
  const fanSec = document.getElementById('fanDeckSection');
  if (fanSec) {
    if (store.showGiftTierMiniCards === false) {
      fanSec.classList.add('hidden');
    } else {
      fanSec.classList.remove('hidden');
      renderFanDeck(stages, activeStageIndex, card.fullName || 'عضو بيتي', filledSlotsCount, store.tierDesigns);
    }
  }

  // Tier Perks Panel
  const perksPanel = document.getElementById('tierPerksPanel');
  const perksList = document.getElementById('tierPerksList');
  const perksBadge = document.getElementById('tierPerksBadge');
  if (perksPanel && perksList) {
    const items = Array.isArray(store.tierPerksItems) && store.tierPerksItems.length > 0
      ? store.tierPerksItems.filter((t) => String(t || '').trim().length > 0)
      : (store.customTierPerksTextAr && String(store.customTierPerksTextAr).trim()
          ? String(store.customTierPerksTextAr).split(/\n+/).filter((t) => t.trim().length > 0)
          : []);
    if (store.showCardTierPerksCard === false || items.length === 0) {
      perksPanel.classList.add('hidden');
    } else {
      if (perksBadge) {
        perksBadge.textContent = store.tierPerksBadgeOverrideAr || shortLabelAr(activeStage.stageNumber, activeStage.labelAr);
      }
      perksList.innerHTML = '';
      items.forEach((txt) => {
        const r = document.createElement('div');
        r.className = 'perk-row';
        r.innerHTML = '<span>✦</span><span>' + escapeHtml(txt) + '</span>';
        perksList.appendChild(r);
      });
      perksPanel.classList.remove('hidden');
    }
  }

  // Catalog Panel (delegated to interactive gift redemption handler in portal-live.js)
  const catAllowed = isSectionEnabled('CATALOG_REDEEM', true);
  if (typeof window.renderWebGiftCatalogPanel === 'function') {
    window.renderWebGiftCatalogPanel(store, card, activeStage, isGiftReady && !allStagesDone, stageTargetPts, catAllowed);
  } else {
    const catItems = (Array.isArray(store.catalogProducts) && store.catalogProducts.length > 0)
      ? store.catalogProducts
      : (Array.isArray(store.rewards) ? store.rewards : []);
    renderPanelList('catalogPanel', 'catalogList', catItems, (p) => {
      const row = document.createElement('div');
      row.className = 'panel-item';
      const title = p.titleAr || '';
      row.innerHTML = '<div class="panel-item-title">' + escapeHtml((p.emoji || '🎁') + ' ' + title) + '</div>';
      return row;
    });
  }

  // Wheel Prizes Panel
  if (store.showCardWheelPrizesCard === false) {
    document.getElementById('prizesPanel').classList.add('hidden');
  } else {
    renderPanelList('prizesPanel', 'prizesList', card.wheelPrizes, (wp) => {
      const row = document.createElement('div');
      row.className = 'panel-item';
      row.innerHTML =
        '<div>' +
          '<div class="panel-item-title">🎁 ' + escapeHtml(wp.prizeLabel || 'جائزة') + (wp.claimedFlag ? ' (تم الاستلام)' : '') + '</div>' +
          '<div class="panel-item-sub">' + (wp.claimedFlag ? 'مستلمة ✓' : 'جاهزة للاستلام من المحل') + '</div>' +
        '</div>';
      return row;
    });
  }

  // Vouchers Panel
  renderPanelList('vouchersPanel', 'vouchersList', card.vouchers, (v) => {
    const row = document.createElement('div');
    row.className = 'panel-item';
    row.innerHTML =
      '<div>' +
        '<div class="panel-item-title">🎟️ ' + escapeHtml(v.title || v.couponName || 'قسيمة تخفيض') + (v.couponCode ? (' — ' + escapeHtml(v.couponCode)) : '') + '</div>' +
        '<div class="panel-item-sub">' + escapeHtml(v.message || '') + (v.usedFlag ? ' (مستخدمة)' : ' صالحة للاستخدام') + '</div>' +
      '</div>';
    return row;
  });

  // Store Offers Panel
  renderPanelList('offersPanel', 'offersList', store.offers, (o) => {
    const row = document.createElement('div');
    row.className = 'panel-item';
    row.innerHTML =
      '<div style="min-width:0;flex:1;">' +
        '<div class="panel-item-title">' + escapeHtml((o.emoji || '🌿') + ' ' + (o.titleAr || '')) + '</div>' +
        (o.noteAr ? '<div class="panel-item-sub">' + escapeHtml(o.noteAr) + '</div>' : '') +
      '</div>' +
      (Number(o.priceMad) > 0 ? '<span class="panel-price-tag">' + escapeHtml(o.priceMad + ' درهم') + '</span>' : '');
    return row;
  });

  // Social Section (1:1 Match with Android SocialFollowComponents.kt: raised white capsule pills + SVG brand badges + progress bar + unified/image banners)
  const socSec = document.getElementById('socialSection');
  const socRow = document.getElementById('socialCirclesRow');
  if (socSec && socRow) {
    const headerBox = socSec.querySelector('.social-banner-header');
    if (headerBox) headerBox.style.display = (store.socialShowHeaderBanner === false) ? 'none' : '';
    const titleEl = document.getElementById('socialTitle');
    const rawSocTitle = (store.socialSectionTitleAr && store.socialSectionTitleAr.trim())
      ? store.socialSectionTitleAr.trim()
      : 'تابعنا على مواقع التواصل الاجتماعي واحصل على 20 نقطة كهدية تضاف الى رصيدك';
    if (titleEl) titleEl.textContent = rawSocTitle.startsWith('🎁') ? rawSocTitle : ('🎁 ' + rawSocTitle);
    const subEl = document.getElementById('socialSub');
    const rawSocSub = (store.socialSectionSubtitleAr && store.socialSectionSubtitleAr.trim())
      ? store.socialSectionSubtitleAr.trim()
      : 'فقط بالدخول الى صفحتنا وعمل "متابعة + قلب + تعليق" وخذ سكرين للشاشة وابعتها عبر الواتساب بمجرد تأكدنا منها تحصل مباشرة على هديتك';
    if (subEl) subEl.textContent = rawSocSub;

    const platforms = Array.isArray(store.socialPlatforms)
      ? store.socialPlatforms.filter((sp) => sp && sp.enabled !== false && sp.code !== 'GOOGLE_MAPS')
      : [];
    const approvedCodes = new Set(
      (Array.isArray(card.approvedSocialPlatforms) ? card.approvedSocialPlatforms : [])
        .map((c) => String(c || '').toUpperCase())
    );
    const approvedCount = platforms.filter((sp) => approvedCodes.has(String(sp.code || '').toUpperCase())).length;
    const showProg = store.socialShowProgressBar !== false && platforms.length > 0;
    const progPill = document.getElementById('socialProgressPill');
    const progTrack = document.getElementById('socialProgressTrack');
    const progFill = document.getElementById('socialProgressFill');
    if (progPill) {
      progPill.textContent = 'الإنجاز: ' + approvedCount + ' / ' + platforms.length;
      progPill.classList.toggle('hidden', !showProg);
    }
    if (progTrack && progFill) {
      progTrack.classList.toggle('hidden', !showProg);
      const pct = platforms.length > 0 ? Math.min(100, Math.round((approvedCount / platforms.length) * 100)) : 0;
      progFill.style.width = pct + '%';
    }

    const getSocialBrandMeta = (code) => {
      const c = String(code || '').toUpperCase();
      if (c === 'FACEBOOK') return {
        label: 'فيسبوك',
        followSub: 'تابعنا على الفيسبوك',
        bg: 'linear-gradient(135deg, #3B9BFF 0%, #1877F2 55%, #0E4FA8 100%)',
        borderColor: 'rgba(255,255,255,0.78)',
        glyph: '<span style="font-size:34px;font-weight:900;color:#FFFFFF;line-height:1;font-family:Arial,Helvetica,sans-serif;margin-top:2px;">f</span>'
      };
      if (c === 'INSTAGRAM') return {
        label: 'إنستغرام',
        followSub: 'تابعنا على إنستغرام',
        bg: 'linear-gradient(135deg, #5851DB 0%, #C13584 32%, #E1306C 55%, #F77737 80%, #FCAF45 100%)',
        borderColor: 'rgba(255,255,255,0.78)',
        glyph: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.2" stroke="#FFFFFF" stroke-width="2.2"/><circle cx="12" cy="12" r="4.1" stroke="#FFFFFF" stroke-width="2.2"/><circle cx="17.2" cy="6.8" r="1.4" fill="#FFFFFF"/></svg>'
      };
      if (c === 'YOUTUBE') return {
        label: 'يوتيوب',
        followSub: 'تابعنا على يوتيوب',
        bg: 'linear-gradient(135deg, #FF1A1A 0%, #CC0000 55%, #990000 100%)',
        borderColor: 'rgba(255,255,255,0.78)',
        glyph: '<svg width="32" height="24" viewBox="0 0 32 24" aria-hidden="true"><rect x="0" y="0" width="32" height="24" rx="6.5" fill="#FFFFFF"/><path d="M12.8 6.4L22.2 12L12.8 17.6V6.4Z" fill="#CC0000"/></svg>'
      };
      if (c === 'TIKTOK') return {
        label: 'تيك توك',
        followSub: 'تابعنا على تيك توك',
        bg: 'linear-gradient(135deg, #1E293B 0%, #0B0F19 55%, #020617 100%)',
        borderColor: '#25F4EE',
        glyph: '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 3.2v11.6a4.8 4.8 0 1 1-4.9-4.6h1v2.8h-.9a2 2 0 1 0 2 1.9V3.2h2.8c.6 2.6 2.4 4.4 5.1 4.6v2.8c-2-.1-3.8-.9-5.1-2V3.2z" fill="#25F4EE" transform="translate(-1.2,-0.7)"/><path d="M14.5 3.2v11.6a4.8 4.8 0 1 1-4.9-4.6h1v2.8h-.9a2 2 0 1 0 2 1.9V3.2h2.8c.6 2.6 2.4 4.4 5.1 4.6v2.8c-2-.1-3.8-.9-5.1-2V3.2z" fill="#FE2C55" transform="translate(1.2,0.7)"/><path d="M14.5 3.2v11.6a4.8 4.8 0 1 1-4.9-4.6h1v2.8h-.9a2 2 0 1 0 2 1.9V3.2h2.8c.6 2.6 2.4 4.4 5.1 4.6v2.8c-2-.1-3.8-.9-5.1-2V3.2z" fill="#FFFFFF"/></svg>'
      };
      return {
        label: c || 'متابعة',
        followSub: 'اضغط لمتابعة الصفحة',
        bg: 'linear-gradient(135deg, #0E4D36 0%, #0B2419 100%)',
        borderColor: '#D4AF37',
        glyph: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="#FFFFFF" stroke-width="2"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z" stroke="#FFFFFF" stroke-width="1.8"/></svg>'
      };
    };

    const waSmallSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" style="flex-shrink:0;" aria-hidden="true"><path d="M12 2.2C6.6 2.2 2.2 6.5 2.2 11.9c0 1.8.5 3.6 1.4 5.1L2.2 21.8l5-1.3c1.5.8 3.1 1.2 4.8 1.2 5.4 0 9.8-4.4 9.8-9.8S17.4 2.2 12 2.2z" fill="none" stroke="#FFFFFF" stroke-width="1.9"/><path d="M8.6 7.6c-.4 0-1 .6-1 1.5 0 1.2.9 3 2.6 4.7 1.7 1.7 3.5 2.6 4.7 2.6.9 0 1.5-.6 1.5-1.2v-1.1c0-.3-.3-.5-.6-.6l-1.8-.5c-.3-.1-.6 0-.8.2l-.6.6c-1-.5-1.9-1.4-2.4-2.4l.6-.6c.2-.2.3-.5.2-.8l-.5-1.8c-.1-.3-.4-.6-.7-.6H8.6z" fill="#FFFFFF"/></svg>';

    const rawWa = String(store.socialWhatsAppPhone || '').replace(/\D/g, '');
    const normWa = rawWa.startsWith('00212')
      ? rawWa.slice(2)
      : ((rawWa.startsWith('0') && rawWa.length === 10) ? ('212' + rawWa.slice(1)) : rawWa);
    const buildBannerCardHtmlEl = (imgUrl, heightPx, waLabel, waPos, showWaBtn, isPageLink, isElastic, topBadge, ptsText, targetUrl, waHref) => {
      const box = document.createElement('div');
      const h = Math.max(110, Math.min(360, Number(heightPx) || 185));
      const elasticMode = (isElastic !== false) && !!imgUrl;
      const hStyle = elasticMode ? 'height:auto; min-height:68px;' : ('height:' + (imgUrl ? h : 140) + 'px;');
      box.style.cssText = 'position:relative; width:100%; ' + hStyle + ' border-radius:16px; overflow:hidden; background:linear-gradient(135deg,#0B2419,#14532D); border:1.2px solid rgba(255,255,255,0.8); box-shadow:0 8px 18px rgba(0,0,0,0.22); cursor:pointer;';
      if (targetUrl && targetUrl !== '#') {
        box.onclick = (ev) => {
          if (!isPageLink && ev.target && ev.target.closest && ev.target.closest('a[data-wa-overlay="1"]')) return;
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        };
      }
      if (imgUrl) {
        const img = document.createElement('img');
        img.src = imgUrl;
        img.alt = waLabel || 'صورة التواصل';
        img.style.cssText = elasticMode
          ? 'width:100%; height:auto; display:block;'
          : 'width:100%; height:100%; object-fit:cover; display:block;';
        box.appendChild(img);
      }
      const scrim = document.createElement('div');
      scrim.style.cssText = 'position:absolute; left:0; right:0; bottom:0; height:42%; max-height:78px; background:linear-gradient(to top, rgba(0,0,0,0.52), transparent); pointer-events:none;';
      box.appendChild(scrim);

      if (topBadge || ptsText) {
        const tRow = document.createElement('div');
        tRow.style.cssText = 'position:absolute; top:10px; left:10px; right:10px; display:flex; justify-content:space-between; align-items:center; pointer-events:none;';
        if (topBadge) {
          const tb = document.createElement('span');
          tb.style.cssText = 'background:rgba(0,0,0,0.55); color:#FFFFFF; border:1px solid rgba(255,255,255,0.55); border-radius:999px; padding:4px 10px; font-size:11px; font-weight:700;';
          tb.textContent = topBadge;
          tRow.appendChild(tb);
        } else {
          tRow.appendChild(document.createElement('span'));
        }
        if (ptsText) {
          const pb = document.createElement('span');
          pb.style.cssText = 'background:rgba(11,36,25,0.88); color:#FEF08A; border:1px solid #D4AF37; border-radius:999px; padding:4px 10px; font-size:11px; font-weight:900;';
          pb.textContent = ptsText;
          tRow.appendChild(pb);
        }
        box.appendChild(tRow);
      }

      if (showWaBtn !== false) {
        const waA = document.createElement('a');
        waA.setAttribute('data-wa-overlay', '1');
        waA.href = isPageLink ? (targetUrl || '#') : waHref;
        waA.target = '_blank';
        waA.rel = 'noopener noreferrer';
        const posU = String(waPos || 'BOTTOM_CENTER').toUpperCase();
        let posCss = 'bottom:12px; left:50%; transform:translateX(-50%);';
        if (posU === 'CENTER') posCss = 'top:50%; left:50%; transform:translate(-50%,-50%);';
        else if (posU === 'BOTTOM_END') posCss = 'bottom:12px; left:12px;';
        const svg = isPageLink
          ? '<svg width="17" height="17" viewBox="0 0 24 24" style="flex-shrink:0;" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" fill="none" stroke="#FDE68A" stroke-width="2" stroke-linecap="round"/><polyline points="15 3 21 3 21 9" fill="none" stroke="#FDE68A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><line x1="10" y1="14" x2="21" y2="3" stroke="#FDE68A" stroke-width="2" stroke-linecap="round"/></svg>'
          : waSmallSvg;
        waA.innerHTML = svg + '<span></span>';
        waA.querySelector('span').textContent = waLabel || (isPageLink ? 'اضغط هنا' : 'تواصل معنا عبر الواتساب');
        const bgCss = isPageLink
          ? 'background:linear-gradient(135deg,#0B2419,#14532D); border:1.5px solid #D4AF37;'
          : 'background:linear-gradient(135deg,#25D366,#128C7E); border:1.5px solid #FFFFFF;';
        waA.style.cssText = 'position:absolute; ' + posCss + ' min-height:44px; padding:9px 20px; border-radius:999px; ' + bgCss + ' color:#FFFFFF; text-decoration:none; font-weight:800; font-size:13.5px; display:inline-flex; align-items:center; justify-content:center; gap:8px; box-shadow:0 8px 18px rgba(0,0,0,0.42); white-space:nowrap; z-index:4;';
        box.appendChild(waA);
      }
      return box;
    };

    if (store.socialTasksEnabled !== false && (store.socialUnifiedImageMode === true || platforms.length > 0)) {
      socRow.innerHTML = '';
      if (store.socialUnifiedImageMode === true) {
        const msg = 'سلام، أنا ' + (card.fullName || '') + ' (' + (card.memberCode || '') + '). أرغب في التواصل معكم.';
        const waHref = normWa ? ('https://wa.me/' + normWa + '?text=' + encodeURIComponent(msg)) : ('https://wa.me/?text=' + encodeURIComponent(msg));
        const isUnifiedLink = String(store.socialUnifiedActionType || 'WHATSAPP').toUpperCase() === 'PAGE_LINK';
        const uLabel = isUnifiedLink ? (store.socialUnifiedWhatsappLabelAr || 'اضغط هنا') : (store.socialUnifiedWhatsappLabelAr || 'تواصل معنا عبر الواتساب');
        socRow.appendChild(
          buildBannerCardHtmlEl(
            store.socialUnifiedImageUrl || '',
            store.socialUnifiedBannerHeightDp || 200,
            uLabel,
            store.socialUnifiedWhatsappPosition || 'BOTTOM_CENTER',
            store.socialUnifiedOverlayButtonEnabled !== false,
            isUnifiedLink,
            store.socialUnifiedElasticHeight !== false,
            store.socialUnifiedOverlayFollowTextAr || '',
            '',
            store.socialUnifiedTargetUrl || '',
            waHref
          )
        );
      } else {
        platforms.forEach((sp) => {
          const brand = getSocialBrandMeta(sp.code);
          const spLabel = (sp.customLabelAr && sp.customLabelAr.trim()) ? sp.customLabelAr.trim() : brand.label;
          const spBtnSub = (sp.buttonLabelAr && sp.buttonLabelAr.trim()) ? sp.buttonLabelAr.trim() : brand.followSub;
          const spUrl = sp.pageUrl || sp.targetUrl || '#';
          const spPts = Number(sp.rewardPoints || sp.bonusPoints || 10);
          const isApproved = approvedCodes.has(String(sp.code || '').toUpperCase());
          const msg = 'سلام، أنا ' + (card.fullName || '') + ' (' + (card.memberCode || '') + '). قمت بمتابعة ' + spLabel + ' للحصول على +' + spPts + ' نقطة.';
          const waHref = normWa ? ('https://wa.me/' + normWa + '?text=' + encodeURIComponent(msg)) : ('https://wa.me/?text=' + encodeURIComponent(msg));
          const waBtnLabel = (sp.whatsappBtnLabelAr && sp.whatsappBtnLabelAr.trim()) ? sp.whatsappBtnLabelAr.trim() : 'تأكيد المتابعة بالواتساب';

          if (sp.displayMode === 'IMAGE_CARD') {
            const topBadge = (!sp.hideIcons && sp.showOverlayFollowBtn !== false) ? spLabel : '';
            const ptsBadge = (!sp.hideIcons && sp.showPointsBadge !== false) ? (isApproved ? '✓ مستلم' : ('+' + spPts + ' نقطة')) : '';
            const isPlatformLink = String(sp.overlayActionType || 'WHATSAPP').toUpperCase() === 'PAGE_LINK';
            const pOverlayLbl = isPlatformLink ? (sp.overlayButtonTextAr || 'اضغط هنا') : waBtnLabel;
            socRow.appendChild(
              buildBannerCardHtmlEl(
                sp.customBannerUrl || '',
                sp.bannerHeightDp || 185,
                pOverlayLbl,
                sp.overlayWhatsappPosition || 'BOTTOM_CENTER',
                sp.showOverlayCtaPill !== false,
                isPlatformLink,
                sp.elasticBannerHeight !== false,
                topBadge,
                ptsBadge,
                spUrl,
                waHref
              )
            );
          } else {
            const item = document.createElement('div');
            item.className = 'social-showcase-item';

            const stack = document.createElement('div');
            stack.className = 'social-pill-stack';

            const pill = document.createElement('a');
            pill.className = 'social-pill-bar' + (sp.hideIcons === true ? ' iconless' : '') + (isApproved ? ' approved' : '');
            pill.href = spUrl;
            pill.target = '_blank';
            pill.rel = 'noopener noreferrer';

            const texts = document.createElement('div');
            texts.className = 'social-pill-texts';
            const tEl = document.createElement('div');
            tEl.className = 'social-pill-title';
            tEl.textContent = spLabel;
            const sEl = document.createElement('div');
            sEl.className = 'social-pill-sub';
            sEl.textContent = spBtnSub;
            texts.appendChild(tEl);
            texts.appendChild(sEl);
            pill.appendChild(texts);

            if (sp.showPointsBadge !== false) {
              const pts = document.createElement('div');
              pts.className = 'social-pill-pts';
              pts.style.background = isApproved
                ? 'linear-gradient(135deg, #10B981, #047857)'
                : brand.bg;
              pts.style.borderColor = isApproved ? 'rgba(255,255,255,0.85)' : brand.borderColor;
              pts.innerHTML =
                '<span class="social-pill-pts-num">' + (isApproved ? '✓' : ('+' + spPts)) + '</span>' +
                '<span class="social-pill-pts-lbl">' + (isApproved ? 'مستلم' : 'نقطة') + '</span>';
              pill.appendChild(pts);
            }
            stack.appendChild(pill);

            if (sp.hideIcons !== true) {
              const outer = document.createElement('a');
              outer.className = 'social-pill-circle-outer';
              outer.href = spUrl;
              outer.target = '_blank';
              outer.rel = 'noopener noreferrer';
              outer.setAttribute('aria-label', spLabel);
              const inner = document.createElement('div');
              inner.className = 'social-pill-circle-inner';
              inner.style.background = brand.bg;
              if (sp.customLogoUrl && String(sp.customLogoUrl).trim()) {
                const img = document.createElement('img');
                img.src = sp.customLogoUrl;
                img.alt = spLabel;
                inner.appendChild(img);
              } else {
                inner.innerHTML = brand.glyph;
              }
              outer.appendChild(inner);
              stack.appendChild(outer);
            }
            item.appendChild(stack);

            if (sp.actionHintAr && String(sp.actionHintAr).trim()) {
              const hint = document.createElement('div');
              hint.className = 'social-action-hint';
              hint.textContent = String(sp.actionHintAr).trim();
              item.appendChild(hint);
            }

            if (isApproved) {
              const chip = document.createElement('div');
              chip.className = 'social-status-chip';
              chip.textContent = 'تمت الموافقة وإضافة +' + spPts + ' نقطة ✓';
              item.appendChild(chip);
            } else {
              const waBtn = document.createElement('a');
              waBtn.className = 'social-wa-pill';
              waBtn.href = waHref;
              waBtn.target = '_blank';
              waBtn.rel = 'noopener noreferrer';
              waBtn.innerHTML = waSmallSvg + '<span></span>';
              waBtn.querySelector('span').textContent = waBtnLabel;
              item.appendChild(waBtn);
            }

            socRow.appendChild(item);
          }
        });
      }
      socSec.classList.remove('hidden');
    } else {
      socSec.classList.add('hidden');
    }
  }

  // Inquiry Box (strictly governed by both flag & CUSTOMER_INQUIRY section toggle)
  const inquiryBox = document.getElementById('inquiryBox');
  const inquirySecObj = getSectionObj('CUSTOMER_INQUIRY');
  const inquiryAllowed = isSectionEnabled('CUSTOMER_INQUIRY', store.showCustomerInquirySection);
  if (inquiryBox) inquiryBox.classList.toggle('hidden', !inquiryAllowed);
  const inquiryPrompt = document.getElementById('inquiryPromptText');
  const promptTxt = (inquirySecObj && inquirySecObj.bodyAr) || store.customerInquiryPromptAr;
  if (inquiryPrompt && promptTxt) inquiryPrompt.textContent = promptTxt;
  const inquiryBtnText = document.getElementById('inquirySendBtnText');
  if (inquiryBtnText && store.customerInquiryButtonLabelAr) inquiryBtnText.textContent = store.customerInquiryButtonLabelAr;

  // Social Section visibility check against SOCIAL_FOLLOW section toggle
  const socialAllowed = isSectionEnabled('SOCIAL_FOLLOW', store.socialTasksEnabled);
  if (!socialAllowed && socSec) socSec.classList.add('hidden');

  // Tier Perks visibility check against TIER_PERKS section toggle
  const perksAllowed = isSectionEnabled('TIER_PERKS', store.showCardTierPerksCard);
  if (!perksAllowed && perksPanel) perksPanel.classList.add('hidden');

  // Catalog visibility check (always keep accessible when stage gift is ready to claim)
  if (!catAllowed && !(isGiftReady && !allStagesDone)) {
    const cp = document.getElementById('catalogPanel');
    if (cp) cp.classList.add('hidden');
  }

  const offersAllowed = isSectionEnabled('COOP_OFFERS_TICKER', store.offersTickerEnabled && Array.isArray(store.offers) && store.offers.length > 0);
  const offersTickerShown = renderCoopOffersTicker(store, offersAllowed);
  const op = document.getElementById('offersPanel');
  if (op) op.classList.toggle('hidden', !offersAllowed || offersTickerShown || !Array.isArray(store.offers) || store.offers.length === 0);

  const winnersAllowed = isSectionEnabled('WINNERS_TICKER', store.winnersTickerEnabled !== false && Array.isArray(store.tierWinners) && store.tierWinners.length > 0);
  renderWinnersTicker(store, winnersAllowed);

  // Invite Friend Panel (strictly controlled by customerSections INVITE_FRIEND.enabled)
  const invitePanel = document.getElementById('invitePanel');
  const inviteAllowed = isSectionEnabled('INVITE_FRIEND', true);
  if (invitePanel) {
    if (!rawSectionsList || !inviteAllowed) {
      invitePanel.classList.add('hidden');
    } else {
      const invSec = getSectionObj('INVITE_FRIEND');
      const refPts = Math.max(0, Number(store.referralBonusPoints != null ? store.referralBonusPoints : 30));
      const refMad = Math.max(0, Number(store.referralDiscountMad != null ? store.referralDiscountMad : 20));
      document.getElementById('inviteTitle').textContent = (invSec && invSec.titleAr) || '🤝 ادعُ صديقاً واكسب نقاطاً';
      document.getElementById('inviteDesc').textContent = (invSec && invSec.bodyAr)
        || ('شارك رابط دعوتك مع أصدقائك: يحصل صديقك على خصم ' + refMad + ' درهم وتحصل أنت على +' + refPts + ' نقطة فور أول شراء!');
      const myCodeEl = document.getElementById('inviteMyCodeVal');
      if (myCodeEl) myCodeEl.textContent = sanitizeRefCode(card.memberCode) || 'BAYTI-MEMBER';
      invitePanel.classList.remove('hidden');
    }
  }

  // Rewards Panel (strictly controlled by customerSections REWARDS.enabled)
  const rewardsAllowed = isSectionEnabled('REWARDS', true);
  if (!rewardsAllowed) {
    document.getElementById('rewardsPanel').classList.add('hidden');
  } else {
    const rewSec = getSectionObj('REWARDS');
    if (rewSec && rewSec.titleAr) document.getElementById('rewardsTitle').textContent = rewSec.titleAr;
    renderPanelList('rewardsPanel', 'rewardsList', store.rewards, (r) => {
      const row = document.createElement('div');
      row.className = 'panel-item';
      row.innerHTML =
        '<div style="min-width:0;flex:1;">' +
          '<div class="panel-item-title">' + escapeHtml((r.categoryEmoji || '🏆') + ' ' + (r.titleAr || '')) + '</div>' +
          (r.descriptionAr ? '<div class="panel-item-sub">' + escapeHtml(r.descriptionAr) + '</div>' : '') +
        '</div>' +
        (Number(r.pointsCost) > 0 ? '<span class="panel-price-tag">' + escapeHtml(r.pointsCost + ' نقطة') + '</span>' : '');
      return row;
    });
  }

  // Messages Panel (strictly controlled by customerSections MESSAGES.enabled)
  const msgsAllowed = isSectionEnabled('MESSAGES', true);
  if (!msgsAllowed) {
    document.getElementById('messagesPanel').classList.add('hidden');
  } else {
    const msgSec = getSectionObj('MESSAGES');
    if (msgSec && msgSec.titleAr) document.getElementById('messagesTitle').textContent = msgSec.titleAr;
    renderPanelList('messagesPanel', 'messagesList', store.messages, (m) => {
      const row = document.createElement('div');
      row.className = 'panel-item';
      row.style.flexDirection = 'column';
      row.style.alignItems = 'stretch';
      row.innerHTML =
        '<div class="panel-item-title">📢 ' + escapeHtml(m.titleAr || 'رسالة من التعاونية') + '</div>' +
        (m.bodyAr ? '<div class="panel-item-sub" style="white-space:pre-wrap;">' + escapeHtml(m.bodyAr) + '</div>' : '');
      return row;
    });
  }

  // Loyalty card & Push notification visibility flags governed by customerSections
  const loyaltyCardGroup = document.getElementById('loyaltyCardSectionGroup');
  const loyaltyCardAllowed = isSectionEnabled('LOYALTY_CARD', true);
  if (loyaltyCardGroup) loyaltyCardGroup.classList.toggle('hidden', !loyaltyCardAllowed);

  const pushAllowed = isSectionEnabled('PUSH_NOTIFICATIONS', store.showCustomerPushBanner);
  const dispBannerEl = document.getElementById('dispatchBanner');
  if (!pushAllowed && dispBannerEl) dispBannerEl.classList.add('hidden');

  // Reorder ALL visible sections inside #dynamicSections to match Owner's exact customerSections order
  const dyn = document.getElementById('dynamicSections');
  if (dyn) {
    dyn.querySelectorAll('[data-custom-note="1"], [data-cumulative-summary="1"]').forEach((n) => n.remove());
    const panelMap = {
      BRAND_HEADER: document.getElementById('gloryHeader'),
      COOP_OFFERS_TICKER: document.getElementById('coopTickerShell'),
      WINNERS_TICKER: document.getElementById('winnersTickerShell'),
      PUSH_NOTIFICATIONS: document.getElementById('dispatchBanner'),
      LOYALTY_CARD: document.getElementById('loyaltyCardSectionGroup'),
      TIER_PERKS: document.getElementById('tierPerksPanel'),
      CATALOG_REDEEM: document.getElementById('catalogPanel'),
      REWARDS: document.getElementById('rewardsPanel'),
      SOCIAL_FOLLOW: document.getElementById('socialSection'),
      CUSTOMER_INQUIRY: document.getElementById('inquiryBox'),
      INVITE_FRIEND: document.getElementById('invitePanel'),
      MESSAGES: document.getElementById('messagesPanel')
    };
    const buildCumulativeSummaryNode = (secObj) => {
      const hexOk = (v, fb) => (typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v.trim())) ? v.trim() : fb;
      let cfg = {};
      try { cfg = secObj && secObj.metaJson ? JSON.parse(secObj.metaJson) : {}; } catch (_) { cfg = {}; }
      const fwMap = { NORMAL: 400, MEDIUM: 500, BOLD: 700, BLACK: 900 };
      const fw = fwMap[String(cfg.fw || 'BOLD').toUpperCase()] || 700;
      const tfs = Math.max(11, Math.min(30, Number(cfg.tfs) || 15));
      const bfs = Math.max(10, Math.min(24, Number(cfg.bfs) || 12));
      const totfs = Math.max(12, Math.min(34, Number(cfg.totfs) || 18));
      const tc = hexOk(cfg.tc, '#FDE68A');
      const bc = hexOk(cfg.bc, '#E2E8F0');
      const totc = hexOk(cfg.totc, '#FFFFFF');
      const bbg = hexOk(cfg.bbg, '#F59E0B');
      const btx = hexOk(cfg.btx, '#1F122B');
      const bgs = hexOk(cfg.bgs, '#092317');
      const bge = hexOk(cfg.bge, '#0F3624');
      const brd = hexOk(cfg.brd, '#D4AF37');
      const pvm = (Number(cfg.pvm) > 0 && Number.isFinite(Number(cfg.pvm))) ? Number(cfg.pvm) : 1.0;

      const doneCount = Math.max(0, Math.min(stages.length, Number(card.completedGiftStage) || 0));
      const doneStages = stages.slice(0, doneCount);
      const levelNames = doneStages.length > 0
        ? doneStages.map((st, idx) => shortLabelAr(st.stageNumber || (idx + 1), st.labelAr)).join(' + ')
        : ('قيد الإنجاز: ' + shortLabelAr(activeStage.stageNumber || (activeStageIndex + 1), activeStage.labelAr));
      const ptsPerLevel = (cfg.ppl != null && isFinite(Number(cfg.ppl)) && Number(cfg.ppl) >= 0) ? Number(cfg.ppl) : 10;
      const stagePts = stageModeActive
        ? (doneStages.length * ptsPerLevel)
        : 0;

      const refPts = Math.max(0, Number(card.referralPoints) || 0);
      let socPts = Math.max(0, Number(card.socialPoints) || 0);
      if (socPts === 0) {
        const apprArr = Array.isArray(card.approvedSocialPlatforms) ? card.approvedSocialPlatforms : [];
        if (apprArr.length > 0) {
          const apprSet = new Set(apprArr.map((x) => String(x)));
          const allPlats = Array.isArray(store.socialPlatforms) ? store.socialPlatforms : [];
          allPlats.forEach((p) => {
            const code = String(p.code || p.platform || '');
            if (apprSet.has(code)) socPts += Math.max(0, Number(p.points || p.rewardPoints) || 0);
          });
          const enabledPlats = allPlats.filter((p) => p && p.enabled !== false && String(p.code || p.platform || '') !== 'GOOGLE_MAPS');
          if (enabledPlats.length > 0 && enabledPlats.every((p) => apprSet.has(String(p.code || p.platform || '')))) {
            socPts += Math.max(0, Number(store.socialCompletionBonusPoints) || 0);
          }
        }
      }

      const rawItems = Array.isArray(cfg.items) ? cfg.items : [];
      const activeItems = rawItems.filter((it) => it && it.enabled !== false && Number(it.points) > 0);
      const prodPts = activeItems.reduce((acc, it) => acc + Math.max(0, Number(it.points) || 0), 0);
      const totalPts = stagePts + refPts + socPts + prodPts;
      const totalMad = Math.round(totalPts * pvm * 100) / 100;
      const rateClean = (pvm % 1 === 0) ? String(pvm) : pvm.toFixed(2);

      const secEl = document.createElement('section');
      secEl.setAttribute('data-cumulative-summary', '1');
      secEl.style.background = 'linear-gradient(135deg, ' + bgs + ' 0%, ' + bge + ' 100%)';
      secEl.style.border = '1.5px solid ' + brd;
      secEl.style.color = totc;
      secEl.style.padding = '14px 16px';
      secEl.style.borderRadius = '20px';
      secEl.style.boxShadow = '0 8px 22px rgba(0,0,0,0.14)';

      const rawTitle = (secObj && secObj.titleAr) ? String(secObj.titleAr).trim() : '';
      const titleText = (!rawTitle || rawTitle.indexOf('مجموع رصيد النقط (') === 0) ? 'مجموع رصيد النقط' : rawTitle;
      const rawBody = (secObj && secObj.bodyAr) ? String(secObj.bodyAr).trim() : '';
      const bodyText = (!rawBody || rawBody.indexOf('مجموع النقاط والدرهم') === 0 || rawBody.indexOf('مجموع رصيد النقاط والدرهم') === 0) ? '' : rawBody;
      let rowsHtml = '';
      if (cfg.sl !== false) {
        rowsHtml += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:' + bfs + 'px;font-weight:' + fw + ';color:' + bc + ';"><span>🏆 استكمال المستويات (' + escapeHtml(levelNames) + ')</span><span style="color:' + tc + ';font-weight:800;white-space:nowrap;">+' + stagePts + ' نقطة</span></div>';
      }
      if (cfg.sr !== false) {
        rowsHtml += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:' + bfs + 'px;font-weight:' + fw + ';color:' + bc + ';"><span>🤝 نقط «ادعُ صديقاً»</span><span style="color:' + tc + ';font-weight:800;white-space:nowrap;">+' + refPts + ' نقطة</span></div>';
      }
      if (cfg.ss !== false) {
        rowsHtml += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:' + bfs + 'px;font-weight:' + fw + ';color:' + bc + ';"><span>📱 نقط التواصل الاجتماعي</span><span style="color:' + tc + ';font-weight:800;white-space:nowrap;">+' + socPts + ' نقطة</span></div>';
      }
      if (cfg.sp !== false && (prodPts > 0 || activeItems.length > 0)) {
        const namesStr = activeItems.map((it) => String(it.nameAr || '') + ' (+' + Number(it.points || 0) + ')').join('، ');
        rowsHtml += '<div style="display:flex;justify-content:space-between;gap:8px;font-size:' + bfs + 'px;font-weight:' + fw + ';color:' + bc + ';"><span>🛍️ المنتوجات الترويجية' + (namesStr ? (' (' + escapeHtml(namesStr) + ')') : '') + '</span><span style="color:' + tc + ';font-weight:800;white-space:nowrap;">+' + prodPts + ' نقطة</span></div>';
      }

      const detailsId = 'cumDetails_' + String((secObj && secObj.id) || 'main').replace(/[^A-Za-z0-9_]/g, '');
      window.__cumDetailsOpenState = window.__cumDetailsOpenState || {};
      window.__cumDetailsTimers = window.__cumDetailsTimers || {};
      const isDetailsOpen = !!window.__cumDetailsOpenState[detailsId];

      const scheduleAutoCollapse = (id) => {
        if (window.__cumDetailsTimers[id]) {
          clearTimeout(window.__cumDetailsTimers[id]);
          window.__cumDetailsTimers[id] = null;
        }
        window.__cumDetailsTimers[id] = setTimeout(() => {
          window.__cumDetailsOpenState[id] = false;
          const p = document.getElementById(id);
          if (p) p.style.display = 'none';
          const b = document.querySelector('[data-cum-toggle="' + id + '"]');
          if (b) {
            b.setAttribute('aria-expanded', 'false');
            const a = b.querySelector('[data-cum-arrow]');
            if (a) a.textContent = '▾';
          }
          window.__cumDetailsTimers[id] = null;
        }, 10000);
      };

      if (isDetailsOpen && !window.__cumDetailsTimers[detailsId]) {
        scheduleAutoCollapse(detailsId);
      }

      secEl.innerHTML =
        '<div id="' + detailsId + '" style="display:' + (isDetailsOpen ? 'block' : 'none') + ';margin-bottom:8px;border-bottom:1px solid rgba(255,255,255,0.2);padding-bottom:8px;">' +
          '<div style="font-size:' + tfs + 'px;font-weight:' + fw + ';color:' + tc + ';margin-bottom:' + (bodyText ? '4px' : '8px') + ';line-height:1.35;">' + escapeHtml(titleText) + '</div>' +
          (bodyText ? '<div style="font-size:' + bfs + 'px;font-weight:' + fw + ';color:' + bc + ';opacity:0.92;margin-bottom:8px;line-height:1.35;">' + escapeHtml(bodyText) + '</div>' : '') +
          (rowsHtml ? '<div style="display:flex;flex-direction:column;gap:5px;">' + rowsHtml + '</div>' : '') +
        '</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
          '<div style="flex:1;min-width:0;"><div style="font-size:' + totfs + 'px;font-weight:900;color:' + totc + ';line-height:1.2;">مجموع النقط: ' + totalPts + ' نقطة</div>' +
          '<div style="font-size:10.5px;color:' + bc + ';opacity:0.85;">كل 1 نقطة = ' + rateClean + ' درهم</div></div>' +
          '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">' +
            '<div style="background:' + bbg + ';color:' + btx + ';padding:5px 12px;border-radius:999px;font-weight:900;font-size:' + Math.max(12, totfs - 2) + 'px;white-space:nowrap;">≈ ' + totalMad + ' درهم</div>' +
            '<button type="button" data-cum-toggle="' + detailsId + '" aria-expanded="' + (isDetailsOpen ? 'true' : 'false') + '" style="background:transparent;border:none;color:' + tc + ';font-size:' + Math.max(11, bfs) + 'px;font-weight:700;cursor:pointer;padding:6px 4px;min-height:40px;display:inline-flex;align-items:center;gap:4px;"><span>التفاصيل</span><span data-cum-arrow="1">' + (isDetailsOpen ? '▴' : '▾') + '</span></button>' +
          '</div>' +
        '</div>';
      const toggleBtn = secEl.querySelector('[data-cum-toggle]');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
          if (e) { e.preventDefault(); e.stopPropagation(); }
          const panel = secEl.querySelector('#' + detailsId);
          const arrow = toggleBtn.querySelector('[data-cum-arrow]');
          if (!panel) return;
          const nowOpen = panel.style.display === 'none';
          panel.style.display = nowOpen ? 'block' : 'none';
          window.__cumDetailsOpenState[detailsId] = nowOpen;
          toggleBtn.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
          if (arrow) arrow.textContent = nowOpen ? '▴' : '▾';
          if (nowOpen) {
            scheduleAutoCollapse(detailsId);
          } else if (window.__cumDetailsTimers[detailsId]) {
            clearTimeout(window.__cumDetailsTimers[detailsId]);
            window.__cumDetailsTimers[detailsId] = null;
          }
        });
      }
      return secEl;
    };
    const placed = new Set();
    const orderedList = rawSectionsList || [
      { kind: 'BRAND_HEADER', enabled: true },
      { kind: 'COOP_OFFERS_TICKER', enabled: true },
      { kind: 'WINNERS_TICKER', enabled: true },
      { kind: 'PUSH_NOTIFICATIONS', enabled: true },
      { kind: 'CUMULATIVE_POINTS_SUMMARY', enabled: true },
      { kind: 'LOYALTY_CARD', enabled: true },
      { kind: 'TIER_PERKS', enabled: true },
      { kind: 'SOCIAL_FOLLOW', enabled: true },
      { kind: 'CUSTOMER_INQUIRY', enabled: true },
      { kind: 'CATALOG_REDEEM', enabled: true },
      { kind: 'REWARDS', enabled: true },
      { kind: 'INVITE_FRIEND', enabled: true },
      { kind: 'MESSAGES', enabled: true }
    ];
    const hasCumEntry = orderedList.some((s) => s && String(s.kind || '').toUpperCase() === 'CUMULATIVE_POINTS_SUMMARY');
    orderedList.forEach((sec) => {
      if (!sec || sec.enabled === false) return;
      const kind = String(sec.kind || '').toUpperCase();
      if (kind === 'CUSTOM_NOTE') {
        const note = document.createElement('section');
        note.className = 'content-panel';
        note.setAttribute('data-custom-note', '1');
        note.innerHTML =
          (sec.titleAr ? '<div class="section-title"><span>' + escapeHtml(sec.titleAr) + '</span></div>' : '') +
          (sec.bodyAr ? '<p style="font-size:13px;color:#334155;margin:0;line-height:1.5;white-space:pre-wrap;">' + escapeHtml(sec.bodyAr) + '</p>' : '');
        dyn.appendChild(note);
      } else if (kind === 'CUMULATIVE_POINTS_SUMMARY' && !placed.has(kind)) {
        placed.add(kind);
        dyn.appendChild(buildCumulativeSummaryNode(sec));
      } else if (panelMap[kind] && !placed.has(kind)) {
        if (kind === 'LOYALTY_CARD' && !hasCumEntry && !placed.has('CUMULATIVE_POINTS_SUMMARY')) {
          placed.add('CUMULATIVE_POINTS_SUMMARY');
          dyn.appendChild(buildCumulativeSummaryNode(null));
        }
        placed.add(kind);
        dyn.appendChild(panelMap[kind]);
        if (kind === 'COOP_OFFERS_TICKER') {
          const offersEl = document.getElementById('offersPanel');
          if (offersEl) dyn.appendChild(offersEl);
        } else if (kind === 'LOYALTY_CARD') {
          const vouchersEl = document.getElementById('vouchersPanel');
          const prizesEl = document.getElementById('prizesPanel');
          if (vouchersEl) dyn.appendChild(vouchersEl);
          if (prizesEl) dyn.appendChild(prizesEl);
        }
      }
    });
    // Ensure inbox stays accessible right under header (or at top of dynamicSections if header hidden)
    const inboxEl = document.getElementById('inboxPanel');
    if (inboxEl) {
      const hdrEl = document.getElementById('gloryHeader');
      if (hdrEl && hdrEl.parentElement === dyn) {
        hdrEl.insertAdjacentElement('afterend', inboxEl);
      } else {
        dyn.prepend(inboxEl);
      }
    }
    // Ensure fallback panels stay attached inside #dynamicSections in clean order if omitted by old store snapshots
    if (!placed.has('LOYALTY_CARD') && loyaltyCardGroup && loyaltyCardAllowed) {
      dyn.appendChild(loyaltyCardGroup);
    }
  }

  // Install button & top auto-install banner sync
  if (typeof window.syncWebInstallUi === 'function') {
    window.syncWebInstallUi(store);
  } else {
    const instBtn = document.getElementById('installBtn');
    if (instBtn && store.showCardInstallButton === false) {
      instBtn.classList.add('hidden');
    }
  }
}

