/**
 * matchesScreen.js — מסך המאץ׳ים
 *
 * המקום היחיד שבו מספר הטלפון של האמא השנייה מוצג (לשני הצדדים של המאץ׳ בלבד),
 * עם כפתור בולט "דברי איתה בוואטסאפ" + הודעה מוכנה מראש + הוספה ליומן.
 */

const MatchesScreen = {
  render({
    state,
    activeMomId,
    weekOffset,
    matches,
    onApprove,
    onWithdraw,
    onOpenMomCard,
    onGoBoard
  }) {
    const safe = AppUtils.escapeHtml;
    const momsById = Object.fromEntries(state.moms.map((m) => [m.id, m]));

    const myMatches = matches
      .map((m) => MatchingEngine.forMom(m, activeMomId))
      .filter(Boolean);

    const confirmed = myMatches.filter((m) => m.status === 'confirmed');
    const pending = myMatches.filter((m) => m.status !== 'confirmed');

    const buildWhatsAppMessage = (item, otherMom) => {
      const dayFull = (AppConfig.DAYS[item.dayIndex] || {}).full || '';
      return `היי ${otherMom.name}, ראיתי שיש לנו מאץ׳ ב־mommymatch ב${dayFull} ${item.overlap.startTime}–${item.overlap.endTime}, מתאים לך?`;
    };

    const renderMatchCard = (item) => {
      const otherMom = momsById[item.otherMomId];
      if (!otherMom) return '';
      const dayObj = AppConfig.DAYS[item.dayIndex] || { full: '' };
      const dateStr = AppUtils.formatDayDate(weekOffset, item.dayIndex);
      const isConfirmed = item.status === 'confirmed';
      const babyAge = AppUtils.formatBabyAge(otherMom.babyBirthDate);
      const otherPhone = (otherMom.phone || '').trim();

      let statusBanner = '';
      if (isConfirmed) {
        statusBanner = `<span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">🎉 מאץ׳ סגור!</span>`;
      } else if (item.iApproved) {
        statusBanner = `<span class="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">⏳ ממתין לאישור של ${safe(otherMom.name)}</span>`;
      } else if (item.otherApproved) {
        statusBanner = `<span class="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FFE8DC] text-[#A34B2D]">✨ ${safe(otherMom.name)} כבר אישרה!</span>`;
      } else {
        statusBanner = `<span class="text-xs font-bold px-2.5 py-1 rounded-full bg-[#EFE7DF] text-[#5C534B]">הצעת מאץ׳</span>`;
      }

      const calPayload = {
        title: `mommymatch עם ${otherMom.name} (${item.roleSummary})`,
        description: `מאץ׳ דרך mommymatch — ${item.roleSummary} עם ${otherMom.name} ו${otherMom.babyName}.`,
        weekKey: item.weekKey,
        dayIndex: item.dayIndex,
        startTime: item.overlap.startTime,
        endTime: item.overlap.endTime
      };
      const gcalUrl = AppUtils.getGoogleCalendarUrl(calPayload);

      return `
        <div class="soft-card p-4 space-y-3 ${
          isConfirmed ? 'border-[#9FD4B3] bg-[#F8FCF9]' : ''
        }">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            ${statusBanner}
            <span class="font-num text-xs font-bold text-[#6B645C]" dir="ltr">
              ${dayObj.full} (${dateStr}) · ${safe(item.overlap.startTime)}–${safe(item.overlap.endTime)}
            </span>
          </div>

          <div class="flex items-center justify-between gap-2">
            <button type="button" data-open-mom="${safe(otherMom.id)}" class="flex items-center gap-2.5 text-right group">
              <div class="w-10 h-10 rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold text-sm flex items-center justify-center shrink-0">
                ${safe((otherMom.name || '?').charAt(0))}
              </div>
              <div>
                <div class="text-sm font-extrabold text-[#2E2A27] group-hover:text-[#D97757]">
                  ${safe(otherMom.name)}
                </div>
                <div class="text-xs text-[#6B645C]">
                  ${safe(item.roleSummary)} · ${safe(otherMom.babyName)} (${babyAge})
                </div>
              </div>
            </button>
          </div>

          <!-- כפתור אישור דו-צדדי -->
          ${
            !isConfirmed
              ? item.iApproved
                ? `<div class="flex items-center justify-between gap-2 bg-white/80 rounded-xl px-3 py-2 border border-[#EAE2DA]">
                    <span class="text-xs font-semibold text-[#5C534B]">אישרת שמתאים לך ✓</span>
                    <button type="button" data-withdraw-match="${safe(item.id)}" class="text-xs font-bold text-[#8A8076] hover:text-rose-700">
                      ביטול אישור
                    </button>
                  </div>`
                : `<button
                    type="button"
                    data-approve-match="${safe(item.id)}"
                    class="w-full py-2.5 rounded-xl bg-[#D97757] text-white font-bold text-sm shadow-sm hover:opacity-95 active:scale-[0.99] transition"
                  >
                    ✓ מתאים לי
                  </button>`
              : ''
          }

          <!-- כפתור וואטסאפ בולט + מספר טלפון (נחשף רק כאן במסך המאץ׳) -->
          <button
            type="button"
            data-wa-match="${safe(item.id)}"
            class="w-full py-2.5 px-3.5 rounded-xl bg-[#25D366] text-white font-extrabold text-sm shadow-sm hover:opacity-95 active:scale-[0.99] transition flex items-center justify-center gap-2"
          >
            <span>💬 דברי איתה בוואטסאפ</span>
            ${
              otherPhone
                ? `<span class="font-num text-xs bg-white/20 px-2 py-0.5 rounded-lg" dir="ltr">${safe(otherPhone)}</span>`
                : ''
            }
          </button>

          <!-- הוספה ליומן (במאץ׳ים סגורים) -->
          ${
            isConfirmed
              ? `
            <div class="grid grid-cols-2 gap-2 pt-0.5">
              <a
                href="${safe(gcalUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                class="text-center py-2 px-2.5 rounded-xl bg-white border border-[#DCE8E0] text-xs font-bold text-[#2F5E43] hover:bg-[#F1F8F3] transition"
              >
                📅 Google Calendar
              </a>
              <button
                type="button"
                data-ics-match="${safe(item.id)}"
                class="py-2 px-2.5 rounded-xl bg-white border border-[#DCE8E0] text-xs font-bold text-[#2F5E43] hover:bg-[#F1F8F3] transition"
              >
                ⬇️ הורדה ליומן (.ics)
              </button>
            </div>`
              : ''
          }
        </div>
      `;
    };

    const html = `
      <div class="space-y-5 fade-in pb-4">
        ${
          myMatches.length === 0
            ? `
          <div class="soft-card p-6 text-center space-y-3">
            <div class="text-3xl">✨</div>
            <h2 class="text-base font-extrabold text-[#2E2A27]">עדיין אין מאץ׳ים בשבוע הזה</h2>
            <p class="text-xs text-[#6B645C] leading-relaxed max-w-xs mx-auto">
              ברגע שיהיה חלון שלך שחופף לפחות 60 דקות עם אמא אחרת, המאץ׳ יופיע כאן ותוכלו לאשר ולדבר בוואטסאפ.
            </p>
            <button type="button" id="btn-matches-go-board" class="px-5 py-2.5 rounded-2xl bg-[#D97757] text-white text-sm font-bold shadow-sm">
              חזרה ללוח השבועי
            </button>
          </div>`
            : `
          ${
            confirmed.length > 0
              ? `
            <section class="space-y-2.5">
              <h2 class="text-sm font-extrabold text-[#2F5E43] px-1">
                מאץ׳ים סגורים (<span class="font-num">${confirmed.length}</span>)
              </h2>
              ${confirmed.map(renderMatchCard).join('')}
            </section>`
              : ''
          }

          ${
            pending.length > 0
              ? `
            <section class="space-y-2.5">
              <h2 class="text-sm font-extrabold text-[#5C534B] px-1">
                הצעות מאץ׳ שמחכות לאישור (<span class="font-num">${pending.length}</span>)
              </h2>
              ${pending.map(renderMatchCard).join('')}
            </section>`
              : ''
          }
        `
        }
      </div>
    `;

    return {
      html,
      bind(container) {
        container.querySelectorAll('[data-approve-match]').forEach((btn) => {
          btn.addEventListener('click', () => onApprove(btn.dataset.approveMatch));
        });

        container.querySelectorAll('[data-withdraw-match]').forEach((btn) => {
          btn.addEventListener('click', () => onWithdraw(btn.dataset.withdrawMatch));
        });

        container.querySelectorAll('[data-open-mom]').forEach((btn) => {
          btn.addEventListener('click', () => onOpenMomCard(btn.dataset.openMom));
        });

        container.querySelectorAll('[data-wa-match]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const item = myMatches.find((m) => m.id === btn.dataset.waMatch);
            if (!item) return;
            const otherMom = momsById[item.otherMomId];
            if (!otherMom) return;
            AppUtils.openWhatsAppShare(buildWhatsAppMessage(item, otherMom), otherMom.phone);
          });
        });

        container.querySelectorAll('[data-ics-match]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const item = myMatches.find((m) => m.id === btn.dataset.icsMatch);
            if (!item) return;
            const otherMom = momsById[item.otherMomId];
            if (!otherMom) return;
            AppUtils.downloadCalendarIcs({
              title: `mommymatch עם ${otherMom.name} (${item.roleSummary})`,
              description: `מאץ׳ דרך mommymatch — ${item.roleSummary} עם ${otherMom.name} ו${otherMom.babyName}.`,
              weekKey: item.weekKey,
              dayIndex: item.dayIndex,
              startTime: item.overlap.startTime,
              endTime: item.overlap.endTime
            });
          });
        });

        const goBoard = container.querySelector('#btn-matches-go-board');
        if (goBoard) goBoard.addEventListener('click', onGoBoard);
      }
    };
  }
};
