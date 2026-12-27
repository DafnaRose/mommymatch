/**
 * weeklyBoardScreen.js — הלוח השבועי המשותף
 *
 * - 4 סוגי חלונות: צריכה עזרה / יכולה לעזור / לעבוד יחד / מפגש־קפה.
 * - שורת מסננים מסודרת בגריד נקי שלא נחתכת ולא נשברת במובייל.
 * - מצב ריק ברור כשהמסנן מסתיר חלונות קיימים, עם כפתור "הציגי הכול".
 * - כל ימי השבוע מוצגים בלוח, כולל ימים ריקים.
 * - מאץ׳ סגור מוצג ככרטיס מאוחד אחד (ללא כפילות של שני החלונות שנסגרו בו).
 */

const WeeklyBoardScreen = {
  render({
    state,
    activeMomId,
    weekOffset,
    filterType,
    closedSlotIds,
    matches = [],
    onChangeWeek,
    onChangeFilter,
    onOpenMomCard,
    onQuickReply,
    onJoinMatch,
    onLeaveMatch,
    onDeleteSlot,
    onGoAddSlot,
    onAddSlotForDay
  }) {
    const safe = AppUtils.escapeHtml;
    const weekKey = AppUtils.getWeekKey(weekOffset);
    const weekRange = AppUtils.formatWeekRange(weekOffset);
    const weekLabel =
      weekOffset === 0
        ? 'השבוע'
        : weekOffset === 1
        ? 'שבוע הבא'
        : weekOffset === -1
        ? 'שבוע שעבר'
        : `בעוד ${weekOffset} שבועות`;

    const momsById = Object.fromEntries(state.moms.map((m) => [m.id, m]));

    const allWeekSlots = state.slots
      .filter((s) => s.weekKey === weekKey && AppConfig.SLOT_TYPES[s.type])
      .sort((a, b) => {
        if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
        return AppUtils.timeToMinutes(a.startTime) - AppUtils.timeToMinutes(b.startTime);
      });

    const weekSlots = allWeekSlots.filter((s) =>
      filterType === 'all' ? true : s.type === filterType
    );

    const filterPills = [
      { id: 'all', label: 'הכול', fullRow: true },
      { id: 'need', label: '💛 צריכה עזרה' },
      { id: 'offer', label: '🌿 יכולה לעזור' },
      { id: 'cowork', label: '💻 לעבוד יחד' },
      { id: 'social', label: '☕ מפגש־קפה' }
    ];

    const slotsByDay = {};
    weekSlots.forEach((slot) => {
      if (!slotsByDay[slot.dayIndex]) slotsByDay[slot.dayIndex] = [];
      slotsByDay[slot.dayIndex].push(slot);
    });

    const confirmedMatchBySlotId = {};
    (matches || [])
      .filter((m) => m.status === 'confirmed')
      .forEach((m) => {
        confirmedMatchBySlotId[m.slotA.id] = m;
        confirmedMatchBySlotId[m.slotB.id] = m;
      });

    const renderConfirmedMatchCard = (confirmedMatch) => {
      const participants = (confirmedMatch.participantMomIds || [])
        .map((id) => momsById[id])
        .filter(Boolean);
      if (participants.length === 0) return '';

      const mySlotInMatch =
        confirmedMatch.slotA.momId === activeMomId
          ? confirmedMatch.slotA
          : confirmedMatch.slotB.momId === activeMomId
          ? confirmedMatch.slotB
          : null;

      const isParticipant = (confirmedMatch.participantMomIds || []).includes(activeMomId);
      const iJoinedThis = Boolean(
        Array.isArray(confirmedMatch.joinedMomIds) &&
          confirmedMatch.joinedMomIds.includes(activeMomId)
      );
      const canJoin = !isParticipant;

      let badgeEmoji = '💻';
      let badgeLabel = 'לעבוד יחד';
      let badgeClass = 'badge-cowork';
      if (confirmedMatch.overlap.kind === 'social') {
        badgeEmoji = '☕';
        badgeLabel = 'מפגש־קפה';
        badgeClass = 'badge-social';
      } else if (confirmedMatch.overlap.kind === 'help') {
        badgeEmoji = '💛';
        badgeLabel = 'עזרה הדדית';
        badgeClass = 'badge-need';
      }

      return `
        <div class="soft-card p-3.5 bg-[#F8FCF9] border-[#CBE5D4] ${
          isParticipant ? 'ring-1 ring-[#CBE5D4]' : ''
        }">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="badge ${badgeClass}">
                ${badgeEmoji} ${badgeLabel}
              </span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                ✓ במאץ׳ (${participants.length} אימהות)
              </span>
              ${
                mySlotInMatch
                  ? `<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F5EAE2] text-[#9A553B]">שלי</span>`
                  : iJoinedThis
                  ? `<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FFE8DC] text-[#A34B2D]">הצטרפת ✓</span>`
                  : ''
              }
            </div>
            <span class="font-num text-sm font-extrabold text-[#2E2A27] shrink-0" dir="ltr">
              ${safe(confirmedMatch.overlap.startTime)}–${safe(confirmedMatch.overlap.endTime)}
            </span>
          </div>

          <div class="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
            <div class="flex flex-wrap gap-1.5 min-w-0">
              ${participants
                .map(
                  (m) => `
                <button
                  type="button"
                  data-open-mom="${safe(m.id)}"
                  class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#DCE8E0] text-xs font-bold text-[#2E2A27] hover:border-[#D97757] transition"
                >
                  <span class="w-5 h-5 rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-[10px] flex items-center justify-center shrink-0">
                    ${safe((m.name || '?').charAt(0))}
                  </span>
                  <span>${safe(m.name)}</span>
                  <span class="text-[11px] text-[#7A7168] font-normal">(${safe(m.babyName)})</span>
                </button>`
                )
                .join('')}
            </div>

            <div class="shrink-0">
              ${
                mySlotInMatch
                  ? `<button
                      type="button"
                      data-delete-slot="${safe(mySlotInMatch.id)}"
                      class="text-xs font-semibold px-2.5 py-1.5 rounded-xl text-rose-700 bg-rose-50 hover:bg-rose-100 transition"
                    >
                      מחיקה
                    </button>`
                  : canJoin
                  ? `<button
                      type="button"
                      data-join-match="${safe(confirmedMatch.id)}"
                      class="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-600 text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition"
                    >
                      + הצטרפי למאץ׳
                    </button>`
                  : iJoinedThis
                  ? `<button
                      type="button"
                      data-leave-match="${safe(confirmedMatch.id)}"
                      class="text-xs font-semibold px-2.5 py-1.5 rounded-xl text-[#6B645C] bg-[#EFE7DF] hover:bg-rose-50 hover:text-rose-700 transition"
                    >
                      עזבי מאץ׳
                    </button>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;
    };

    const renderSlotCard = (slot) => {
      const mom = momsById[slot.momId];
      if (!mom) return '';
      const meta = AppConfig.SLOT_TYPES[slot.type];
      const isMine = slot.momId === activeMomId;
      const babyAge = AppUtils.formatBabyAge(mom.babyBirthDate);

      return `
        <div class="soft-card p-3.5 ${isMine ? 'border-[#E6C5B4]' : ''}">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="badge ${meta.badgeClass}">
                ${meta.emoji} ${meta.label}
              </span>
              ${
                isMine
                  ? `<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F5EAE2] text-[#9A553B]">שלי</span>`
                  : ''
              }
            </div>
            <span class="font-num text-sm font-extrabold text-[#2E2A27] shrink-0" dir="ltr">
              ${safe(slot.startTime)}–${safe(slot.endTime)}
            </span>
          </div>

          <div class="mt-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              data-open-mom="${safe(mom.id)}"
              class="text-right group flex items-center gap-2 min-w-0"
            >
              <div class="w-8 h-8 rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-xs flex items-center justify-center shrink-0">
                ${safe((mom.name || '?').charAt(0))}
              </div>
              <div class="min-w-0">
                <div class="text-sm font-bold text-[#2E2A27] group-hover:text-[#D97757] transition truncate">
                  ${safe(mom.name)}
                </div>
                <div class="text-[11px] text-[#7A7168] truncate">
                  ${safe(mom.babyName)} · ${babyAge}
                </div>
              </div>
            </button>

            <div class="shrink-0">
              ${
                isMine
                  ? `<button
                      type="button"
                      data-delete-slot="${safe(slot.id)}"
                      class="text-xs font-semibold px-2.5 py-1.5 rounded-xl text-rose-700 bg-rose-50 hover:bg-rose-100 transition"
                    >
                      מחיקה
                    </button>`
                  : `<button
                      type="button"
                      data-quick-reply="${safe(slot.id)}"
                      class="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#D97757] text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition"
                    >
                      ${safe(meta.quickReplyLabel)}
                    </button>`
              }
            </div>
          </div>
        </div>
      `;
    };

    const renderDayItems = (daySlots) => {
      const renderedMatchIds = new Set();
      const cards = [];
      daySlots.forEach((slot) => {
        const confirmedMatch = confirmedMatchBySlotId[slot.id];
        if (confirmedMatch) {
          if (renderedMatchIds.has(confirmedMatch.id)) return;
          renderedMatchIds.add(confirmedMatch.id);
          cards.push(renderConfirmedMatchCard(confirmedMatch));
        } else {
          cards.push(renderSlotCard(slot));
        }
      });
      return cards.join('');
    };

    const renderAllDaysHtml = () =>
      AppConfig.DAYS.map((dayObj) => {
        const daySlots = slotsByDay[dayObj.index] || [];
        const dateStr = AppUtils.formatDayDate(weekOffset, dayObj.index);
        return `
          <section class="space-y-2">
            <div class="flex items-center justify-between px-1">
              <h3 class="text-xs font-extrabold text-[#5C534B]">
                ${dayObj.full}
              </h3>
              <span class="font-num text-xs font-semibold text-[#8A8076]">${dateStr}</span>
            </div>
            ${
              daySlots.length > 0
                ? `<div class="space-y-2.5">${renderDayItems(daySlots)}</div>`
                : `<div class="rounded-2xl border border-dashed border-[#E5DDD5] bg-white/60 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span class="text-xs text-[#8A8076]">אין חלונות ביום זה</span>
                    <button
                      type="button"
                      data-add-for-day="${dayObj.index}"
                      class="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-[#F5EFE9] text-[#6B645C] hover:bg-[#EADFD4] hover:text-[#2E2A27] transition"
                    >
                      + הוסיפי
                    </button>
                  </div>`
            }
          </section>
        `;
      }).join('');

    let boardBodyHtml = '';
    if (filterType !== 'all' && weekSlots.length === 0 && allWeekSlots.length > 0) {
      const filterMeta = AppConfig.SLOT_TYPES[filterType];
      const filterLabel = filterMeta ? filterMeta.label : '';
      boardBodyHtml = `
        <div class="soft-card p-6 text-center space-y-3">
          <div class="text-2xl">${filterMeta ? filterMeta.emoji : '🔍'}</div>
          <h3 class="text-base font-extrabold text-[#2E2A27]">אין חלונות מסוג ${safe(filterLabel)} השבוע</h3>
          <p class="text-xs text-[#6B645C]">
            יש <span class="font-num font-bold">${allWeekSlots.length}</span> חלונות מסוגים אחרים בלוח השבועי.
          </p>
          <button
            type="button"
            id="btn-reset-filter"
            class="px-5 py-2.5 rounded-2xl bg-[#2E2A27] text-white text-sm font-bold shadow-sm hover:opacity-95 transition"
          >
            הציגי הכול
          </button>
        </div>
      `;
    } else if (allWeekSlots.length === 0) {
      boardBodyHtml = `
        <div class="soft-card p-5 text-center space-y-2.5">
          <div class="text-2xl">🗓️</div>
          <h3 class="text-sm font-extrabold text-[#2E2A27]">עדיין אין חלונות בשבוע הזה</h3>
          <p class="text-xs text-[#6B645C] leading-relaxed max-w-xs mx-auto">
            הוסיפי חלון ללוח — ברגע שיש חפיפה של 60 דקות לפחות עם אמא אחרת, ייווצר לכן מאץ׳.
          </p>
          <button
            type="button"
            id="btn-empty-add-slot"
            class="px-5 py-2 rounded-2xl bg-[#D97757] text-white text-xs font-bold shadow-sm hover:opacity-95 transition"
          >
            + הוספת חלון ראשון לשבוע
          </button>
        </div>
        ${renderAllDaysHtml()}
      `;
    } else {
      boardBodyHtml = renderAllDaysHtml();
    }

    const html = `
      <div class="space-y-4 fade-in pb-4">
        <!-- ניווט שבועות -->
        <div class="soft-card p-3 flex items-center justify-between gap-2">
          <button type="button" id="btn-prev-week" class="px-3 py-1.5 rounded-xl bg-[#F7F1EB] text-xs font-bold text-[#5C534B] hover:bg-[#EFE6DD]">
            → קודם
          </button>
          <div class="text-center">
            <div class="text-sm font-extrabold text-[#2E2A27]">${weekLabel}</div>
            <div class="font-num text-xs text-[#7A7168]" dir="ltr">${weekRange}</div>
          </div>
          <button type="button" id="btn-next-week" class="px-3 py-1.5 rounded-xl bg-[#F7F1EB] text-xs font-bold text-[#5C534B] hover:bg-[#EFE6DD]">
            הבא ←
          </button>
        </div>

        <!-- שורת מסננים מאוזנת למובייל (לא נחתכת ולא נשברת בצורה מבלבלת) -->
        <div class="grid grid-cols-2 gap-1.5" role="group" aria-label="סינון סוג חלון">
          ${filterPills
            .map(
              (p) => `
            <button
              type="button"
              data-filter="${p.id}"
              class="${p.fullRow ? 'col-span-2' : ''} w-full px-3 py-2 rounded-xl text-xs font-bold border whitespace-nowrap text-center transition ${
                filterType === p.id
                  ? 'bg-[#2E2A27] text-white border-[#2E2A27] shadow-sm'
                  : 'bg-white text-[#5C534B] border-[#E5DDD5] hover:bg-[#FAF6F2]'
              }"
            >
              ${p.label}
            </button>`
            )
            .join('')}
        </div>

        <!-- רשימת חלונות -->
        <div class="space-y-4">
          ${boardBodyHtml}
        </div>
      </div>
    `;

    return {
      html,
      bind(container) {
        const prevBtn = container.querySelector('#btn-prev-week');
        const nextBtn = container.querySelector('#btn-next-week');
        if (prevBtn) prevBtn.addEventListener('click', () => onChangeWeek(weekOffset - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => onChangeWeek(weekOffset + 1));

        container.querySelectorAll('[data-filter]').forEach((btn) => {
          btn.addEventListener('click', () => onChangeFilter(btn.dataset.filter));
        });

        const resetFilterBtn = container.querySelector('#btn-reset-filter');
        if (resetFilterBtn) {
          resetFilterBtn.addEventListener('click', () => onChangeFilter('all'));
        }

        container.querySelectorAll('[data-open-mom]').forEach((btn) => {
          btn.addEventListener('click', () => onOpenMomCard(btn.dataset.openMom));
        });

        container.querySelectorAll('[data-quick-reply]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const slot = state.slots.find((s) => s.id === btn.dataset.quickReply);
            if (slot) onQuickReply(slot);
          });
        });

        container.querySelectorAll('[data-delete-slot]').forEach((btn) => {
          btn.addEventListener('click', () => onDeleteSlot(btn.dataset.deleteSlot));
        });

        container.querySelectorAll('[data-join-match]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (onJoinMatch) onJoinMatch(btn.dataset.joinMatch);
          });
        });

        container.querySelectorAll('[data-leave-match]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (onLeaveMatch) onLeaveMatch(btn.dataset.leaveMatch);
          });
        });

        container.querySelectorAll('[data-add-for-day]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const dayIdx = Number(btn.dataset.addForDay);
            if (onAddSlotForDay) onAddSlotForDay(dayIdx);
            else if (onGoAddSlot) onGoAddSlot();
          });
        });

        const emptyAdd = container.querySelector('#btn-empty-add-slot');
        if (emptyAdd) emptyAdd.addEventListener('click', onGoAddSlot);
      }
    };
  }
};
