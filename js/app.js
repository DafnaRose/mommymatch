/**
 * app.js — מתזמר האפליקציה הראשי של mommymatch
 * מחבר בין שכבת הנתונים (DataService), לוגיקת המאץ׳ (MatchingEngine),
 * שירות ההתראות (PushService) ומסכי הממשק.
 */

const App = (() => {
  const ui = {
    currentScreen: 'board', // 'board' | 'cupid' | 'matches' | 'add' | 'profile'
    weekOffset: 0,
    filterType: 'all',
    prefillSlot: null,
    skippedBoardSlotIds: new Set(),
    creatingNewMom: false,
    bootLoading: true,
    toastTimer: null
  };

  function getInitialScreenFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const s = params.get('screen');
      if (['board', 'cupid', 'matches', 'add', 'profile'].includes(s)) {
        return s;
      }
    } catch (e) {
      // ignore
    }
    return 'board';
  }

  function showToast(msg) {
    const el = document.getElementById('toast-banner');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden', 'opacity-0');
    el.classList.add('opacity-100');
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => {
      el.classList.remove('opacity-100');
      el.classList.add('opacity-0');
      setTimeout(() => el.classList.add('hidden'), 250);
    }, 2800);
  }

  function getWeekEvaluation(state, weekOffset = ui.weekOffset) {
    const weekKey = AppUtils.getWeekKey(weekOffset);
    const weekSlots = state.slots.filter((s) => s.weekKey === weekKey);
    return MatchingEngine.evaluateWeek(weekSlots, state.matchDecisions || {});
  }

  /**
   * מודאל כרטיס אמא ותינוק — לעולם אינו מציג מספר טלפון (פרטיות מלאה!)
   */
  function openMomModal(momId) {
    const state = DataService.getState();
    const mom = state.moms.find((m) => m.id === momId);
    if (!mom) return;

    const safe = AppUtils.escapeHtml;
    const modal = document.getElementById('mom-modal');
    const body = document.getElementById('mom-modal-body');
    if (!modal || !body) return;

    body.innerHTML = `
      <div class="space-y-4">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-lg flex items-center justify-center shrink-0">
            ${safe((mom.name || '?').charAt(0))}
          </div>
          <div>
            <h3 class="text-lg font-extrabold text-[#2E2A27]">${safe(mom.name)}</h3>
            <p class="text-xs text-[#6B645C]">
              אמא של <strong>${safe(mom.babyName)}</strong> · ${AppUtils.formatBabyAge(mom.babyBirthDate)}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="p-3 rounded-xl bg-[#FCF9F6] border border-[#ECE4DC]">
            <div class="text-[#8A8076] mb-0.5">מוצץ</div>
            <div class="font-bold text-[#2E2A27]">${mom.usesPacifier ? '🍼 עם מוצץ' : 'בלי מוצץ'}</div>
          </div>
          <div class="p-3 rounded-xl bg-[#FCF9F6] border border-[#ECE4DC]">
            <div class="text-[#8A8076] mb-0.5">אלרגיות</div>
            <div class="font-bold text-[#2E2A27]">${safe(mom.allergies || 'אין')}</div>
          </div>
        </div>

        ${
          mom.notes
            ? `
          <div class="p-3.5 rounded-xl bg-[#FCF9F6] border border-[#ECE4DC] text-xs text-[#3E3833]">
            <div class="font-bold text-[#6B645C] mb-1">דברים חשובים לדעת</div>
            <p class="leading-relaxed">${safe(mom.notes)}</p>
          </div>`
            : ''
        }

        ${
          mom.phone
            ? `
          <button
            type="button"
            id="btn-modal-wa"
            class="w-full py-2.5 px-3.5 rounded-xl bg-[#25D366] text-white font-extrabold text-sm shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2"
          >
            <span>💬 דברי איתה בוואטסאפ</span>
            <span class="font-num text-xs bg-white/20 px-2 py-0.5 rounded-lg" dir="ltr">${safe(mom.phone)}</span>
          </button>`
            : ''
        }
      </div>
    `;

    const waBtn = body.querySelector('#btn-modal-wa');
    if (waBtn && mom.phone) {
      waBtn.addEventListener('click', () => {
        AppUtils.openWhatsAppShare(`היי ${mom.name}, ראיתי את הכרטיס שלך ב־mommymatch 💛`, mom.phone);
      });
    }

    modal.classList.remove('hidden');
  }

  let confirmCallback = null;

  function openConfirmModal({ title, message, confirmLabel = 'כן, למחוק', onConfirm }) {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-modal-title');
    const msgEl = document.getElementById('confirm-modal-message');
    const okBtn = document.getElementById('confirm-modal-ok');
    if (!modal || !titleEl || !msgEl || !okBtn) {
      if (window.confirm(message)) onConfirm();
      return;
    }
    titleEl.textContent = title || 'אישור מחיקה';
    msgEl.textContent = message || '';
    okBtn.textContent = confirmLabel;
    confirmCallback = onConfirm;
    modal.classList.remove('hidden');
  }

  function closeConfirmModal() {
    const modal = document.getElementById('confirm-modal');
    if (modal) modal.classList.add('hidden');
    confirmCallback = null;
  }

  function closeMomModal() {
    const modal = document.getElementById('mom-modal');
    if (modal) modal.classList.add('hidden');
  }

  /**
   * מודאל חגיגת מאץ׳ סגור — כולל כפתור וואטסאפ עם המספר + הוספה ליומן
   */
  function openMatchCelebrationModal(matchForMom, otherMom) {
    const safe = AppUtils.escapeHtml;
    const modal = document.getElementById('celebration-modal');
    const body = document.getElementById('celebration-modal-body');
    if (!modal || !body || !otherMom) return;

    const dayObj = AppConfig.DAYS[matchForMom.dayIndex] || { full: '' };
    const dateStr = AppUtils.formatDayDate(ui.weekOffset, matchForMom.dayIndex);
    const waMsg = `היי ${otherMom.name}, ראיתי שיש לנו מאץ׳ ב־mommymatch ב${dayObj.full} ${matchForMom.overlap.startTime}–${matchForMom.overlap.endTime}, מתאים לך?`;
    const calPayload = {
      title: `mommymatch עם ${otherMom.name} (${matchForMom.roleSummary})`,
      description: `מאץ׳ סגור דרך mommymatch עם ${otherMom.name} ו${otherMom.babyName}.`,
      weekKey: matchForMom.weekKey,
      dayIndex: matchForMom.dayIndex,
      startTime: matchForMom.overlap.startTime,
      endTime: matchForMom.overlap.endTime
    };

    body.innerHTML = `
      <div class="text-center space-y-4">
        <div class="text-4xl">🎉</div>
        <div>
          <h3 class="text-xl font-extrabold text-[#2E2A27]">יש לנו מאץ׳!</h3>
          <p class="text-xs text-[#6B645C] mt-1">
            שתיכן אישרתן · ${dayObj.full} (${dateStr}) · <span class="font-num font-bold" dir="ltr">${safe(matchForMom.overlap.startTime)}–${safe(matchForMom.overlap.endTime)}</span>
          </p>
        </div>

        <div class="p-3.5 rounded-2xl bg-[#FCF9F6] border border-[#ECE4DC] text-xs text-[#3E3833]">
          <div class="font-extrabold text-sm text-[#2E2A27]">${safe(otherMom.name)} (אמא של ${safe(otherMom.babyName)})</div>
          <div class="text-[#6B645C] mt-0.5">${safe(matchForMom.roleSummary)}</div>
        </div>

        <button
          type="button"
          id="btn-celebration-wa"
          class="w-full py-3 px-4 rounded-2xl bg-[#25D366] text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-2"
        >
          <span>💬 דברי איתה בוואטסאפ</span>
          ${
            otherMom.phone
              ? `<span class="font-num text-xs bg-white/20 px-2 py-0.5 rounded-lg" dir="ltr">${safe(otherMom.phone)}</span>`
              : ''
          }
        </button>

        <div class="grid grid-cols-2 gap-2">
          <a
            href="${safe(AppUtils.getGoogleCalendarUrl(calPayload))}"
            target="_blank"
            rel="noopener noreferrer"
            class="py-2.5 px-2 rounded-xl bg-[#F4F9F5] border border-[#CFE4D5] text-xs font-bold text-[#2F5E43]"
          >
            📅 Google Calendar
          </a>
          <button
            type="button"
            id="btn-celebration-ics"
            class="py-2.5 px-2 rounded-xl bg-[#F4F9F5] border border-[#CFE4D5] text-xs font-bold text-[#2F5E43]"
          >
            ⬇️ הורדה ליומן (.ics)
          </button>
        </div>

        <button type="button" id="btn-celebration-close" class="text-xs font-bold text-[#8A8076] hover:text-[#2E2A27] pt-1">
          סגירה
        </button>
      </div>
    `;

    modal.classList.remove('hidden');

    body.querySelector('#btn-celebration-wa').addEventListener('click', () => {
      AppUtils.openWhatsAppShare(waMsg, otherMom.phone);
    });
    body.querySelector('#btn-celebration-ics').addEventListener('click', () => {
      AppUtils.downloadCalendarIcs(calPayload);
    });
    body.querySelector('#btn-celebration-close').addEventListener('click', () => {
      modal.classList.add('hidden');
    });
  }

  /**
   * מסך כניסה פשוט (לעולם לא נכנס אוטומטית כדפנה)
   */
  function renderWelcomeScreen(state) {
    const safe = AppUtils.escapeHtml;
    const container = document.getElementById('app-content');
    const nav = document.getElementById('bottom-nav');
    const topAction = document.getElementById('btn-top-add-slot');
    const pushBanner = document.getElementById('push-prompt-banner');

    if (nav) nav.classList.add('hidden');
    if (topAction) topAction.classList.add('hidden');
    if (pushBanner) pushBanner.classList.add('hidden');

    if (ui.creatingNewMom) {
      const view = ProfileScreen.render({
        mom: null,
        onSave: (profileData) => {
          const saved = DataService.saveMomProfile(profileData);
          if (saved) {
            ui.creatingNewMom = false;
            ui.currentScreen = 'board';
            showToast(`ברוכה הבאה, ${saved.name}! 💛`);
            render();
          }
        }
      });

      container.innerHTML = `
        <div class="mb-3">
          <button type="button" id="btn-back-welcome" class="text-xs font-bold text-[#6B645C] hover:text-[#2E2A27]">
            → חזרה לבחירת שם
          </button>
        </div>
        ${view.html}
      `;
      container.querySelector('#btn-back-welcome').addEventListener('click', () => {
        ui.creatingNewMom = false;
        render();
      });
      view.bind(container);
      return;
    }

    const momsListHtml =
      state.moms.length > 0
        ? `
        <div class="space-y-2">
          <div class="text-xs font-bold text-[#6B645C]">בחרי את השם שלך מהרשימה:</div>
          <div class="grid grid-cols-1 gap-2">
            ${state.moms
              .map(
                (m) => `
              <button
                type="button"
                data-pick-mom="${safe(m.id)}"
                class="w-full flex items-center justify-between p-3.5 rounded-2xl bg-[#FCF9F6] border border-[#E5DDD5] hover:border-[#D97757] hover:bg-[#FFF6F1] transition text-right"
              >
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-sm flex items-center justify-center">
                    ${safe((m.name || '?').charAt(0))}
                  </div>
                  <div>
                    <div class="text-sm font-extrabold text-[#2E2A27]">${safe(m.name)}</div>
                    <div class="text-[11px] text-[#7A7168]">אמא של ${safe(m.babyName)}</div>
                  </div>
                </div>
                <span class="text-xs font-bold text-[#D97757]">כניסה ←</span>
              </button>`
              )
              .join('')}
          </div>
        </div>`
        : `
        <p class="text-xs text-[#6B645C] text-center py-2">
          עדיין אין כרטיסים בלוח — צרי את הכרטיס הראשון תוך חצי דקה!
        </p>`;

    container.innerHTML = `
      <div class="space-y-5 py-4 fade-in">
        <div class="soft-card p-6 text-center space-y-2">
          <img src="assets/icon-192.png" alt="mommymatch" class="w-16 h-16 mx-auto rounded-2xl shadow-sm object-cover" />
          <h1 class="font-num text-2xl font-extrabold text-[#2E2A27] tracking-tight">mommymatch</h1>
          <p class="text-xs text-[#6B645C] leading-relaxed max-w-xs mx-auto">
            לוח שבועי משותף לאימהות בחופשת לידה — צריכה עזרה, יכולה לעזור, לעבוד יחד או להיפגש לקפה.
          </p>
        </div>

        <div class="soft-card p-5 space-y-4">
          ${momsListHtml}

          <div class="pt-1">
            <button
              type="button"
              id="btn-create-new-mom"
              class="w-full py-3 rounded-2xl bg-[#D97757] text-white font-extrabold text-sm shadow-sm hover:opacity-95 transition"
            >
              + יצירת כרטיס חדש
            </button>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-pick-mom]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const momId = btn.dataset.pickMom;
        DataService.setActiveMomId(momId);
        const picked = state.moms.find((m) => m.id === momId);
        PushService.syncExistingSubscription(momId);
        if (picked && !AppUtils.isValidIsraeliMobile(picked.phone)) {
          ui.currentScreen = 'profile';
          showToast('נא להוסיף מספר טלפון נייד לוואטסאפ כדי לקבל מאץ׳ים 📱');
        } else {
          ui.currentScreen = getInitialScreenFromUrl();
          showToast(`היי ${picked ? picked.name : ''}! 💛`);
        }
        render();
      });
    });

    const createBtn = container.querySelector('#btn-create-new-mom');
    if (createBtn) {
      createBtn.addEventListener('click', () => {
        ui.creatingNewMom = true;
        render();
      });
    }
  }

  /**
   * באנר חד-פעמי לבקשת אישור התראות פוש
   */
  function renderPushPromptBanner(activeMomId) {
    const banner = document.getElementById('push-prompt-banner');
    if (!banner) return;

    if (!PushService.shouldShowOneTimePrompt(activeMomId)) {
      banner.classList.add('hidden');
      return;
    }

    banner.classList.remove('hidden');
    banner.innerHTML = `
      <div class="soft-card p-3.5 border-[#F2CDBB] bg-[#FFF8F3] flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-[#2E2A27]">🔔 רוצה לקבל פוש כשיש מאץ׳?</div>
          <div class="text-[11px] text-[#6B645C] mt-0.5">שולחים התראה רק על מאץ׳ חדש או אישור — אף פעם לא על כל חלון.</div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" id="btn-banner-allow-push" class="px-3 py-1.5 rounded-xl bg-[#D97757] text-white text-xs font-bold">
            כן, אשמח
          </button>
          <button type="button" id="btn-banner-dismiss-push" class="px-2 py-1.5 rounded-xl text-xs font-semibold text-[#7A7168] hover:text-[#2E2A27]">
            לא עכשיו
          </button>
        </div>
      </div>
    `;

    banner.querySelector('#btn-banner-allow-push').addEventListener('click', () => {
      handleEnablePush(activeMomId);
    });
    banner.querySelector('#btn-banner-dismiss-push').addEventListener('click', () => {
      PushService.markPromptSeen();
      banner.classList.add('hidden');
    });
  }

  async function handleEnablePush(activeMomId) {
    const res = await PushService.enableNotificationsForMom(activeMomId);
    if (res.ok) {
      showToast('התראות הפוש הופעלו! תקבלי עדכון כשיש מאץ׳ 🔔');
    } else if (res.reason === 'denied') {
      showToast('הרשאת ההתראות נדחתה בדפדפן.');
    } else if (res.reason === 'missing_vapid') {
      showToast('ההתראות יהיו פעילות לאחר הגדרת מפתחות VAPID ב-Cloudflare.');
    } else {
      showToast('כדי להפעיל פוש באייפון, הוסיפי קודם למסך הבית.');
    }
    render();
  }

  async function handleSendTestPush(activeMomId, btnEl) {
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = 'שולח פוש בדיקה...';
    }
    const res = await PushService.sendTestPush(activeMomId);
    if (res.ok) {
      showToast('פוש בדיקה נשלח! בדקי את ההתראות במכשיר 🔔');
    } else if (res.reason === 'denied') {
      showToast('הרשאת ההתראות חסומה בדפדפן.');
    } else if (res.reason === 'missing_vapid') {
      showToast('חסרים מפתחות VAPID במשתני הסביבה של Cloudflare.');
    } else if (res.reason === 'unsupported') {
      showToast('באייפון יש להוסיף קודם למסך הבית ולפתוח משם.');
    } else {
      showToast('לא הצלחנו לשלוח פוש בדיקה — ודאי שהתראות מאושרות.');
    }
    render();
  }

  /**
   * הוספת חלון חדש + שליחת פוש רק אם נוצר מאץ׳ חדש!
   */
  function handleSubmitNewSlot(activeMomId, slotInput) {
    const stateBefore = DataService.getState();
    const evalBefore = getWeekEvaluation(stateBefore, ui.weekOffset);
    const existingMatchIds = new Set(evalBefore.matches.map((m) => m.id));

    const weekKey = AppUtils.getWeekKey(ui.weekOffset);
    const addedSlot = DataService.addSlot({
      momId: activeMomId,
      weekKey,
      dayIndex: slotInput.dayIndex,
      type: slotInput.type,
      startTime: slotInput.startTime,
      endTime: slotInput.endTime
    });

    const stateAfter = DataService.getState();
    const evalAfter = getWeekEvaluation(stateAfter, ui.weekOffset);
    const newMatches = evalAfter.matches.filter(
      (m) => !existingMatchIds.has(m.id) && (m.slotA.id === addedSlot.id || m.slotB.id === addedSlot.id)
    );

    // שליחת פוש לשתי האימהות רק אם נוצר מאץ׳ חדש!
    newMatches.forEach((match) => {
      const dayFull = (AppConfig.DAYS[match.dayIndex] || {}).full || '';
      PushService.notifyMatchEvent({
        recipientMomIds: match.participantMomIds,
        title: 'mommymatch · יש לך מאץ׳ חדש! ✨',
        body: `יש לך מאץ׳ חדש ב${dayFull} ${match.overlap.startTime}–${match.overlap.endTime}`
      });
    });

    ui.prefillSlot = null;
    if (newMatches.length > 0) {
      ui.currentScreen = 'matches';
      showToast(`החלון נשמר ונוצר מאץ׳ חדש! ✨`);
    } else {
      ui.currentScreen = 'board';
      showToast('החלון נוסף ללוח השבועי ✓');
    }
    render();
  }

  /**
   * אישור מאץ׳ + שליחת פוש לשתי האימהות + חגיגה אם שתיכן אישרתן
   */
  function handleJoinMatch(activeMomId, matchId) {
    DataService.joinMatch(matchId, activeMomId);
    const state = DataService.getState();
    const { matches } = getWeekEvaluation(state, ui.weekOffset);
    const match = matches.find((m) => m.id === matchId);
    const activeMom = state.moms.find((m) => m.id === activeMomId);

    if (match && activeMom) {
      const dayFull = (AppConfig.DAYS[match.dayIndex] || {}).full || '';
      const otherIds = (match.participantMomIds || []).filter((id) => id !== activeMomId);
      if (otherIds.length > 0) {
        PushService.notifyMatchEvent({
          recipientMomIds: otherIds,
          title: 'mommymatch · אמא נוספת הצטרפה! 🎉',
          body: `${activeMom.name} הצטרפה למאץ׳ שלכן ב${dayFull} ${match.overlap.startTime}–${match.overlap.endTime}`
        });
      }
    }

    if (typeof SoundService !== 'undefined') {
      SoundService.playMatchSound();
    }
    showToast('הצטרפת למאץ׳! עכשיו אפשר לדבר בוואטסאפ 💬');
    ui.currentScreen = 'matches';
    render();
  }

  function handleLeaveMatch(activeMomId, matchId) {
    DataService.leaveMatch(matchId, activeMomId);
    showToast('ההצטרפות למאץ׳ בוטלה.');
    render();
  }

  function handleApproveMatch(activeMomId, matchId) {
    DataService.approveMatch(matchId, activeMomId);
    const state = DataService.getState();
    const { matches } = getWeekEvaluation(state, ui.weekOffset);
    const match = matches.find((m) => m.id === matchId);
    const activeMom = state.moms.find((m) => m.id === activeMomId);

    if (match) {
      const dayFull = (AppConfig.DAYS[match.dayIndex] || {}).full || '';
      const forMe = MatchingEngine.forMom(match, activeMomId);
      const otherMom = state.moms.find((m) => m.id === forMe.otherMomId);

      if (match.status === 'confirmed') {
        if (typeof SoundService !== 'undefined') {
          SoundService.playMatchSound();
        }
        PushService.notifyMatchEvent({
          recipientMomIds: match.participantMomIds,
          title: 'mommymatch · המאץ׳ נסגר! 🎉',
          body: `שתיכן אישרתן מאץ׳ ב${dayFull} ${match.overlap.startTime}–${match.overlap.endTime}`
        });
        render();
        openMatchCelebrationModal(forMe, otherMom);
        return;
      } else {
        PushService.notifyMatchEvent({
          recipientMomIds: match.participantMomIds,
          title: 'mommymatch · אישור מאץ׳ 💛',
          body: `${activeMom ? activeMom.name : 'אמא'} אישרה מאץ׳ ב${dayFull} ${match.overlap.startTime}–${match.overlap.endTime}`
        });
        showToast('אישרת! ממתינות לאישור מהצד השני 💛');
      }
    }
    render();
  }

  function updateHeaderAndNav(state, activeMom, myMatchesCount) {
    const nav = document.getElementById('bottom-nav');
    const topAction = document.getElementById('btn-top-add-slot');
    const momPill = document.getElementById('header-mom-pill');
    const syncDot = document.getElementById('header-sync-indicator');
    const matchBadge = document.getElementById('nav-matches-badge');

    if (nav) nav.classList.remove('hidden');
    if (topAction) topAction.classList.remove('hidden');

    if (momPill && activeMom) {
      momPill.textContent = activeMom.name;
      momPill.classList.remove('hidden');
    }

    if (syncDot) {
      const status = DataService.getCloudSyncStatus();
      syncDot.title = DataService.isCloudMode()
        ? status === 'error'
          ? 'שגיאת חיבור לענן'
          : 'מסונכרן בזמן אמת'
        : 'מצב מקומי';
      syncDot.className = `w-2 h-2 rounded-full ${
        DataService.isCloudMode()
          ? status === 'error'
            ? 'bg-rose-500'
            : 'bg-emerald-500'
          : 'bg-amber-400'
      }`;
    }

    if (matchBadge) {
      if (myMatchesCount > 0) {
        matchBadge.textContent = String(myMatchesCount);
        matchBadge.classList.remove('hidden');
      } else {
        matchBadge.classList.add('hidden');
      }
    }

    document.querySelectorAll('[data-nav-screen]').forEach((btn) => {
      const isActive = btn.dataset.navScreen === ui.currentScreen;
      btn.classList.toggle('text-[#D97757]', isActive);
      btn.classList.toggle('font-extrabold', isActive);
      btn.classList.toggle('text-[#7A7168]', !isActive);
    });
  }

  function render() {
    const container = document.getElementById('app-content');
    if (!container) return;

    if (ui.bootLoading) {
      container.innerHTML = `
        <div class="py-16 text-center space-y-3">
          <div class="w-10 h-10 mx-auto rounded-full border-4 border-[#F2CDBB] border-t-[#D97757] animate-spin"></div>
          <p class="text-xs font-semibold text-[#7A7168]">טוען את הלוח המשותף...</p>
        </div>
      `;
      return;
    }

    const state = DataService.getState();
    const activeMomId = DataService.getActiveMomId();
    const activeMom = state.moms.find((m) => m.id === activeMomId) || null;

    if (!activeMom) {
      const momPill = document.getElementById('header-mom-pill');
      if (momPill) momPill.classList.add('hidden');
      renderWelcomeScreen(state);
      return;
    }

    const { matches, closedSlotIds } = getWeekEvaluation(state, ui.weekOffset);
    const myMatchesCount = matches.filter((m) =>
      m.participantMomIds.includes(activeMomId)
    ).length;

    updateHeaderAndNav(state, activeMom, myMatchesCount);
    renderPushPromptBanner(activeMomId);

    let view = null;

    if (ui.currentScreen === 'board') {
      view = WeeklyBoardScreen.render({
        state,
        activeMomId,
        weekOffset: ui.weekOffset,
        filterType: ui.filterType,
        closedSlotIds,
        matches,
        onJoinMatch: (matchId) => handleJoinMatch(activeMomId, matchId),
        onLeaveMatch: (matchId) => handleLeaveMatch(activeMomId, matchId),
        onChangeWeek: (newOffset) => {
          ui.weekOffset = newOffset;
          render();
        },
        onChangeFilter: (newFilter) => {
          ui.filterType = newFilter;
          render();
        },
        onOpenMomCard: openMomModal,
        onQuickReply: (slot) => {
          const meta = AppConfig.SLOT_TYPES[slot.type];
          const sourceMom = state.moms.find((m) => m.id === slot.momId);
          ui.prefillSlot = {
            type: meta ? meta.quickReplyType : 'offer',
            dayIndex: slot.dayIndex,
            startTime: slot.startTime,
            endTime: slot.endTime,
            sourceMomName: sourceMom ? sourceMom.name : ''
          };
          ui.currentScreen = 'add';
          render();
        },
        onDeleteSlot: (slotId) => {
          const targetSlot = state.slots.find((s) => s.id === slotId);
          if (!targetSlot) return;
          const dayFull = (AppConfig.DAYS[targetSlot.dayIndex] || {}).full || '';
          const typeLabel = (AppConfig.SLOT_TYPES[targetSlot.type] || {}).label || '';
          openConfirmModal({
            title: `למחוק את החלון של ${activeMom.name}?`,
            message: `${typeLabel} · ${dayFull} ${targetSlot.startTime}–${targetSlot.endTime}. אם נכנסת בטעות בשם של אמא אחרת, לחצי ביטול.`,
            confirmLabel: 'כן, למחוק חלון',
            onConfirm: () => {
              if (DataService.deleteSlot(slotId, activeMomId)) {
                showToast('החלון נמחק מהלוח.');
                render();
              }
            }
          });
        },
        onGoAddSlot: () => {
          ui.prefillSlot = null;
          ui.currentScreen = 'add';
          render();
        },
        onAddSlotForDay: (dayIndex) => {
          ui.prefillSlot = { dayIndex };
          ui.currentScreen = 'add';
          render();
        }
      });
    } else if (ui.currentScreen === 'add') {
      view = AddSlotScreen.render({
        weekOffset: ui.weekOffset,
        prefill: ui.prefillSlot,
        onSubmit: (slotInput) => handleSubmitNewSlot(activeMomId, slotInput),
        onCancel: () => {
          ui.prefillSlot = null;
          ui.currentScreen = 'board';
          render();
        }
      });
    } else if (ui.currentScreen === 'matches') {
      view = MatchesScreen.render({
        state,
        activeMomId,
        weekOffset: ui.weekOffset,
        matches,
        onApprove: (matchId) => handleApproveMatch(activeMomId, matchId),
        onWithdraw: (matchId) => {
          DataService.withdrawApproval(matchId, activeMomId);
          showToast('האישור בוטל.');
          render();
        },
        onJoinMatch: (matchId) => handleJoinMatch(activeMomId, matchId),
        onLeaveMatch: (matchId) => handleLeaveMatch(activeMomId, matchId),
        onOpenMomCard: openMomModal,
        onGoBoard: () => {
          ui.currentScreen = 'board';
          render();
        }
      });
    } else if (ui.currentScreen === 'cupid') {
      view = CupidScreen.render({
        state,
        activeMomId,
        weekOffset: ui.weekOffset,
        matches,
        closedSlotIds,
        skippedBoardSlotIds: ui.skippedBoardSlotIds,
        onApproveMatch: (matchId) => handleApproveMatch(activeMomId, matchId),
        onSkipMatch: (matchId) => {
          DataService.skipMatch(matchId, activeMomId);
          render();
        },
        onQuickReplySlot: (slot) => {
          const meta = AppConfig.SLOT_TYPES[slot.type];
          const sourceMom = state.moms.find((m) => m.id === slot.momId);
          ui.prefillSlot = {
            type: meta ? meta.quickReplyType : 'offer',
            dayIndex: slot.dayIndex,
            startTime: slot.startTime,
            endTime: slot.endTime,
            sourceMomName: sourceMom ? sourceMom.name : ''
          };
          ui.currentScreen = 'add';
          render();
        },
        onSkipBoardSlot: (slotId) => {
          ui.skippedBoardSlotIds.add(slotId);
          render();
        },
        onResetSkips: () => {
          ui.skippedBoardSlotIds.clear();
          DataService.resetSkipsForMom(activeMomId);
          render();
        },
        onOpenMomCard: openMomModal
      });
    } else if (ui.currentScreen === 'profile') {
      view = ProfileScreen.render({
        mom: activeMom,
        onSave: (profileData) => {
          const updated = DataService.saveMomProfile(profileData, activeMomId);
          if (updated) {
            showToast('הכרטיס עודכן ונשמר ✓');
            ui.currentScreen = 'board';
            render();
          }
        },
        onSwitchMom: () => {
          DataService.clearActiveMomId();
          ui.creatingNewMom = false;
          render();
        },
        onEnablePush: () => handleEnablePush(activeMomId),
        onTestPush: (btnEl) => handleSendTestPush(activeMomId, btnEl),
        onDeleteMom: (momId) => {
          const targetMom = state.moms.find((m) => m.id === momId);
          if (!targetMom) return;
          openConfirmModal({
            title: `למחוק את הכרטיס של ${targetMom.name}?`,
            message: `הכרטיס של ${targetMom.name} וכל החלונות שלה יימחקו מהלוח. אם נכנסת בטעות בשם של אמא אחרת, לחצי ביטול.`,
            confirmLabel: 'כן, למחוק כרטיס',
            onConfirm: () => {
              if (DataService.deleteMomProfile(momId)) {
                showToast(`הכרטיס של ${targetMom.name} נמחק.`);
                ui.creatingNewMom = false;
                render();
              }
            }
          });
        },
        onShowToast: showToast
      });
    }

    if (view) {
      container.innerHTML = view.html;
      view.bind(container);
    }
  }

  async function init() {
    ui.currentScreen = getInitialScreenFromUrl();

    // חיבור כפתורי ניווט קבועים
    document.querySelectorAll('[data-nav-screen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.prefillSlot = null;
        ui.currentScreen = btn.dataset.navScreen;
        render();
      });
    });

    const topAddBtn = document.getElementById('btn-top-add-slot');
    if (topAddBtn) {
      topAddBtn.addEventListener('click', () => {
        ui.prefillSlot = null;
        ui.currentScreen = 'add';
        render();
      });
    }

    const headerMomPill = document.getElementById('header-mom-pill');
    if (headerMomPill) {
      headerMomPill.addEventListener('click', () => {
        ui.currentScreen = 'profile';
        render();
      });
    }

    const momModalClose = document.getElementById('mom-modal-close');
    const momModalOverlay = document.getElementById('mom-modal');
    if (momModalClose) momModalClose.addEventListener('click', closeMomModal);
    if (momModalOverlay) {
      momModalOverlay.addEventListener('click', (e) => {
        if (e.target === momModalOverlay) closeMomModal();
      });
    }

    const celOverlay = document.getElementById('celebration-modal');
    if (celOverlay) {
      celOverlay.addEventListener('click', (e) => {
        if (e.target === celOverlay) celOverlay.classList.add('hidden');
      });
    }

    const confirmOverlay = document.getElementById('confirm-modal');
    const confirmCancel = document.getElementById('confirm-modal-cancel');
    const confirmOk = document.getElementById('confirm-modal-ok');
    if (confirmCancel) confirmCancel.addEventListener('click', closeConfirmModal);
    if (confirmOk) {
      confirmOk.addEventListener('click', () => {
        const cb = confirmCallback;
        closeConfirmModal();
        if (typeof cb === 'function') cb();
      });
    }
    if (confirmOverlay) {
      confirmOverlay.addEventListener('click', (e) => {
        if (e.target === confirmOverlay) closeConfirmModal();
      });
    }

    DataService.subscribe(() => {
      if (!ui.bootLoading) render();
    });

    render();

    // רישום Service Worker ל-PWA ופושים
    PushService.registerServiceWorker();

    // טעינה ראשונית מהענן (Firebase Realtime Database)
    await DataService.syncFromCloud();
    ui.bootLoading = false;

    const activeMomId = DataService.getActiveMomId();
    if (activeMomId) {
      PushService.syncExistingSubscription(activeMomId);
    }

    render();

    // סנכרון שוטף מהענן כל 4 שניות
    if (DataService.isCloudMode()) {
      setInterval(() => {
        DataService.syncFromCloud();
      }, AppConfig.SYNC_INTERVAL_MS);
    }
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
