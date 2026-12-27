/**
 * cupidScreen.js — מסך הכרטיסיות המהיר (הצעות מאץ׳ + חלונות פתוחים בלוח)
 */

const CupidScreen = {
  render({
    state,
    activeMomId,
    weekOffset,
    matches,
    closedSlotIds,
    skippedBoardSlotIds,
    onApproveMatch,
    onSkipMatch,
    onQuickReplySlot,
    onSkipBoardSlot,
    onResetSkips,
    onOpenMomCard
  }) {
    const safe = AppUtils.escapeHtml;
    const weekKey = AppUtils.getWeekKey(weekOffset);
    const momsById = Object.fromEntries(state.moms.map((m) => [m.id, m]));
    const otherMomsCount = state.moms.filter((m) => m.id !== activeMomId).length;

    // 0. מצב ריק ברור כשאין עדיין אימהות נוספות בקבוצה
    if (otherMomsCount === 0) {
      const html = `
        <div class="soft-card p-6 text-center space-y-3 fade-in">
          <div class="text-3xl">💌</div>
          <h2 class="text-base font-extrabold text-[#2E2A27]">עוד אין אימהות נוספות, הזמיני חברה מהקבוצה</h2>
          <p class="text-xs text-[#6B645C] leading-relaxed max-w-xs mx-auto">
            שלחי את הקישור ל־<span class="font-num font-bold">mommymatch.pages.dev</span> בקבוצת הוואטסאפ שלכן — ברגע שאימהות נוספות יצרו כרטיס ויוסיפו חלונות, הן יופיעו כאן.
          </p>
        </div>
      `;
      return { html, bind() {} };
    }

    // 1. הצעות מאץ׳ שמחכות לאישור שלי
    const allPendingForMe = matches
      .map((m) => MatchingEngine.forMom(m, activeMomId))
      .filter((m) => m && m.status !== 'confirmed' && !m.iApproved);

    const pendingMatches = allPendingForMe
      .filter((m) => !m.iSkipped)
      .map((m) => ({ kind: 'match', data: m }));

    // 2. חלונות פתוחים של אימהות אחרות בשבוע הנוכחי
    const allOpenOtherSlots = state.slots
      .filter(
        (s) =>
          s.weekKey === weekKey &&
          s.momId !== activeMomId &&
          AppConfig.SLOT_TYPES[s.type] &&
          !closedSlotIds.has(s.id)
      )
      .sort((a, b) => {
        if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
        return AppUtils.timeToMinutes(a.startTime) - AppUtils.timeToMinutes(b.startTime);
      });

    const openSlots = allOpenOtherSlots
      .filter((s) => !skippedBoardSlotIds.has(s.id))
      .map((s) => ({ kind: 'slot', data: s }));

    const queue = [...pendingMatches, ...openSlots];

    if (queue.length === 0) {
      const hasSkippedItems =
        allPendingForMe.some((m) => m.iSkipped) ||
        allOpenOtherSlots.some((s) => skippedBoardSlotIds.has(s.id));

      const html = hasSkippedItems
        ? `
        <div class="soft-card p-6 text-center space-y-3 fade-in">
          <div class="text-3xl">🌿</div>
          <h2 class="text-base font-extrabold text-[#2E2A27]">עברת על כל הכרטיסיות לשבוע הזה</h2>
          <p class="text-xs text-[#6B645C]">
            כשיצטרפו חלונות חדשים או הצעות מאץ׳ חדשות הם יופיעו כאן מיד.
          </p>
          <button type="button" id="btn-reset-skips" class="px-4 py-2 rounded-xl bg-[#F4ECE4] text-xs font-bold text-[#5C534B] hover:bg-[#EADFD4]">
            הצגה מחדש של כרטיסיות שדילגתי
          </button>
        </div>`
        : `
        <div class="soft-card p-6 text-center space-y-3 fade-in">
          <div class="text-3xl">🗓️</div>
          <h2 class="text-base font-extrabold text-[#2E2A27]">אין כרגע חלונות פתוחים של אימהות אחרות השבוע</h2>
          <p class="text-xs text-[#6B645C] leading-relaxed max-w-xs mx-auto">
            הוסיפי חלון בלוח או בדקי שוב כשאמא אחרת תוסיף חלון חדש.
          </p>
        </div>`;

      return {
        html,
        bind(container) {
          const btn = container.querySelector('#btn-reset-skips');
          if (btn) btn.addEventListener('click', onResetSkips);
        }
      };
    }

    const current = queue[0];
    const remainingCount = queue.length;

    let cardHtml = '';
    if (current.kind === 'match') {
      const m = current.data;
      const otherMom = momsById[m.otherMomId];
      const dayObj = AppConfig.DAYS[m.dayIndex] || { full: '' };
      const dateStr = AppUtils.formatDayDate(weekOffset, m.dayIndex);
      const babyAge = AppUtils.formatBabyAge(otherMom.babyBirthDate);

      cardHtml = `
        <div class="soft-card p-5 space-y-4 border-[#F2CDBB] bg-gradient-to-b from-[#FFF9F5] to-white">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#FFE8DC] text-[#A34B2D]">
              ✨ הצעת מאץ׳
            </span>
            <span class="font-num text-xs text-[#8A8076]">עוד ${remainingCount} בכרטיסיות</span>
          </div>

          <div class="text-center py-2 space-y-1.5">
            <div class="w-14 h-14 mx-auto rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-xl flex items-center justify-center">
              ${safe((otherMom.name || '?').charAt(0))}
            </div>
            <h3 class="text-lg font-extrabold text-[#2E2A27]">${safe(otherMom.name)}</h3>
            <p class="text-xs text-[#6B645C]">
              ${safe(otherMom.babyName)} · ${babyAge} · ${otherMom.usesPacifier ? 'עם מוצץ' : 'בלי מוצץ'}
            </p>
            <div class="inline-block mt-2 px-3.5 py-1.5 rounded-2xl bg-[#F7EFE8] text-xs font-bold text-[#2E2A27]">
              ${dayObj.full} (${dateStr}) · <span class="font-num" dir="ltr">${safe(m.overlap.startTime)}–${safe(m.overlap.endTime)}</span>
            </div>
            <p class="text-xs font-semibold text-[#D97757] pt-1">${safe(m.roleSummary)}</p>
          </div>

          ${
            otherMom.allergies || otherMom.notes
              ? `
            <div class="p-3 rounded-xl bg-[#FCF9F6] border border-[#ECE4DC] text-xs text-[#5C534B] space-y-1">
              ${otherMom.allergies ? `<div><strong>אלרגיות:</strong> ${safe(otherMom.allergies)}</div>` : ''}
              ${otherMom.notes ? `<div><strong>חשוב לדעת:</strong> ${safe(otherMom.notes)}</div>` : ''}
            </div>`
              : ''
          }

          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" id="btn-cupid-skip" class="py-3 rounded-2xl bg-[#F4ECE4] text-[#5C534B] font-bold text-sm hover:bg-[#EADFD4]">
              דלגי
            </button>
            <button type="button" id="btn-cupid-approve" class="py-3 rounded-2xl bg-[#D97757] text-white font-extrabold text-sm shadow-sm hover:opacity-95">
              ✓ מתאים לי
            </button>
          </div>
        </div>
      `;
    } else {
      const slot = current.data;
      const mom = momsById[slot.momId];
      const meta = AppConfig.SLOT_TYPES[slot.type];
      const dayObj = AppConfig.DAYS[slot.dayIndex] || { full: '' };
      const dateStr = AppUtils.formatDayDate(weekOffset, slot.dayIndex);
      const babyAge = AppUtils.formatBabyAge(mom.babyBirthDate);

      cardHtml = `
        <div class="soft-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <span class="badge ${meta.badgeClass}">${meta.emoji} ${meta.label}</span>
            <span class="font-num text-xs text-[#8A8076]">עוד ${remainingCount} בכרטיסיות</span>
          </div>

          <div class="text-center py-2 space-y-1.5">
            <button type="button" id="btn-cupid-mom" class="w-14 h-14 mx-auto rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-xl flex items-center justify-center">
              ${safe((mom.name || '?').charAt(0))}
            </button>
            <h3 class="text-lg font-extrabold text-[#2E2A27]">${safe(mom.name)}</h3>
            <p class="text-xs text-[#6B645C]">
              ${safe(mom.babyName)} · ${babyAge} · ${mom.usesPacifier ? 'עם מוצץ' : 'בלי מוצץ'}
            </p>
            <div class="inline-block mt-2 px-3.5 py-1.5 rounded-2xl bg-[#F7EFE8] text-xs font-bold text-[#2E2A27]">
              ${dayObj.full} (${dateStr}) · <span class="font-num" dir="ltr">${safe(slot.startTime)}–${safe(slot.endTime)}</span>
            </div>
          </div>

          ${
            mom.allergies || mom.notes
              ? `
            <div class="p-3 rounded-xl bg-[#FCF9F6] border border-[#ECE4DC] text-xs text-[#5C534B] space-y-1">
              ${mom.allergies ? `<div><strong>אלרגיות:</strong> ${safe(mom.allergies)}</div>` : ''}
              ${mom.notes ? `<div><strong>חשוב לדעת:</strong> ${safe(mom.notes)}</div>` : ''}
            </div>`
              : ''
          }

          <div class="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" id="btn-cupid-skip" class="py-3 rounded-2xl bg-[#F4ECE4] text-[#5C534B] font-bold text-sm hover:bg-[#EADFD4]">
              דלגי
            </button>
            <button type="button" id="btn-cupid-reply" class="py-3 rounded-2xl bg-[#D97757] text-white font-extrabold text-sm shadow-sm hover:opacity-95">
              ${safe(meta.quickReplyLabel)}
            </button>
          </div>
        </div>
      `;
    }

    return {
      html: `<div class="fade-in pb-4">${cardHtml}</div>`,
      bind(container) {
        const skipBtn = container.querySelector('#btn-cupid-skip');
        if (skipBtn) {
          skipBtn.addEventListener('click', () => {
            if (current.kind === 'match') onSkipMatch(current.data.id);
            else onSkipBoardSlot(current.data.id);
          });
        }
        const approveBtn = container.querySelector('#btn-cupid-approve');
        if (approveBtn && current.kind === 'match') {
          approveBtn.addEventListener('click', () => onApproveMatch(current.data.id));
        }
        const replyBtn = container.querySelector('#btn-cupid-reply');
        if (replyBtn && current.kind === 'slot') {
          replyBtn.addEventListener('click', () => onQuickReplySlot(current.data));
        }
        const momBtn = container.querySelector('#btn-cupid-mom');
        if (momBtn && current.kind === 'slot') {
          momBtn.addEventListener('click', () => onOpenMomCard(current.data.momId));
        }
      }
    };
  }
};
