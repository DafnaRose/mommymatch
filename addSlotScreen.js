/**
 * addSlotScreen.js — מסך הוספת חלון זמן שבועי (3 סוגים בלבד + תמיכה במילוי מראש מהלוח)
 */

const AddSlotScreen = {
  render({ weekOffset, prefill, onSubmit, onCancel }) {
    const safe = AppUtils.escapeHtml;
    const weekRange = AppUtils.formatWeekRange(weekOffset);
    const initialType =
      prefill && AppConfig.SLOT_TYPES[prefill.type] ? prefill.type : 'need';
    const initialDay =
      prefill && typeof prefill.dayIndex === 'number'
        ? prefill.dayIndex
        : Math.min(new Date().getDay(), 6);
    const initialStart = (prefill && prefill.startTime) || '09:30';
    const initialEnd = (prefill && prefill.endTime) || '11:30';

    const typeCards = [
      {
        id: 'need',
        emoji: '💛',
        title: 'צריכה עזרה',
        sub: 'עזרה עם התינוק לזמן קצר'
      },
      {
        id: 'offer',
        emoji: '🌿',
        title: 'יכולה לעזור',
        sub: 'פנויה לשמור או לעזור לאמא אחרת'
      },
      {
        id: 'cowork',
        emoji: '💻',
        title: 'לעבוד יחד',
        sub: 'משלבות עבודה והשגחה יחד'
      },
      {
        id: 'social',
        emoji: '☕',
        title: 'מפגש חברתי / קפה',
        sub: 'קפה, טיול בעגלה או לשבת יחד'
      }
    ];

    const presets = [
      { label: '09:00–11:00', start: '09:00', end: '11:00' },
      { label: '10:00–12:00', start: '10:00', end: '12:00' },
      { label: '12:00–14:00', start: '12:00', end: '14:00' },
      { label: '15:00–17:00', start: '15:00', end: '17:00' }
    ];

    const html = `
      <div class="space-y-4 fade-in pb-4">
        <div class="soft-card p-5">
          <div class="flex items-center justify-between mb-3">
            <div>
              <h2 class="text-lg font-extrabold text-[#2E2A27]">הוספת חלון לשבוע</h2>
              <p class="font-num text-xs text-[#7A7168]" dir="ltr">${weekRange}</p>
            </div>
            <button type="button" id="btn-cancel-slot" class="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#F4ECE4] text-[#5C534B]">
              ביטול
            </button>
          </div>

          ${
            prefill && prefill.sourceMomName
              ? `
            <div class="mb-4 p-3 rounded-2xl bg-[#FFF4EE] border border-[#F2CDBB] text-xs text-[#8C4327]">
              מילאנו עבורך את היום והשעות לפי החלון של <strong>${safe(prefill.sourceMomName)}</strong> — אפשר לשנות כל פרט לפני השמירה.
            </div>`
              : ''
          }

          <form id="add-slot-form" class="space-y-4" novalidate>
            <!-- סוג חלון (3 בלבד) -->
            <div>
              <span class="block text-xs font-bold text-[#3E3833] mb-2">מה מתאים לך?</span>
              <div class="grid grid-cols-1 gap-2">
                ${typeCards
                  .map(
                    (c) => `
                  <label class="cursor-pointer">
                    <input type="radio" name="slotType" value="${c.id}" ${
                      initialType === c.id ? 'checked' : ''
                    } class="peer sr-only" />
                    <div class="flex items-center gap-3 p-3 rounded-2xl border border-[#E5DDD5] bg-[#FCF9F6] peer-checked:bg-[#FFF3EB] peer-checked:border-[#D97757] transition">
                      <span class="text-xl">${c.emoji}</span>
                      <div>
                        <div class="text-sm font-extrabold text-[#2E2A27]">${c.title}</div>
                        <div class="text-[11px] text-[#7A7168]">${c.sub}</div>
                      </div>
                    </div>
                  </label>`
                  )
                  .join('')}
              </div>
            </div>

            <!-- בחירת יום -->
            <div>
              <span class="block text-xs font-bold text-[#3E3833] mb-2">באיזה יום?</span>
              <div class="grid grid-cols-7 gap-1">
                ${AppConfig.DAYS.map((d) => {
                  const dateLabel = AppUtils.formatDayDate(weekOffset, d.index);
                  return `
                    <label class="cursor-pointer">
                      <input type="radio" name="dayIndex" value="${d.index}" ${
                        initialDay === d.index ? 'checked' : ''
                      } class="peer sr-only" />
                      <div class="flex flex-col items-center py-2 px-1 rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] text-[#5C534B] peer-checked:bg-[#2E2A27] peer-checked:text-white peer-checked:border-[#2E2A27] transition">
                        <span class="text-xs font-extrabold">${d.short}</span>
                        <span class="font-num text-[10px] opacity-75 mt-0.5">${dateLabel}</span>
                      </div>
                    </label>`;
                }).join('')}
              </div>
            </div>

            <!-- שעות -->
            <div>
              <span class="block text-xs font-bold text-[#3E3833] mb-2">שעות (חפיפה של שעה לפחות למאץ׳)</span>
              <div class="flex flex-wrap gap-1.5 mb-2.5">
                ${presets
                  .map(
                    (p) => `
                  <button
                    type="button"
                    data-preset-start="${p.start}"
                    data-preset-end="${p.end}"
                    class="font-num text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F5EFE9] text-[#5C534B] hover:bg-[#EADFD4]"
                    dir="ltr"
                  >
                    ${p.label}
                  </button>`
                  )
                  .join('')}
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label for="inp-start-time" class="block text-[11px] font-semibold text-[#6B645C] mb-1">משעה</label>
                  <input
                    id="inp-start-time"
                    name="startTime"
                    type="time"
                    value="${safe(initialStart)}"
                    required
                    class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3 py-2.5 text-sm font-num text-[#2E2A27] focus:outline-none focus:border-[#D97757]"
                  />
                </div>
                <div>
                  <label for="inp-end-time" class="block text-[11px] font-semibold text-[#6B645C] mb-1">עד שעה</label>
                  <input
                    id="inp-end-time"
                    name="endTime"
                    type="time"
                    value="${safe(initialEnd)}"
                    required
                    class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3 py-2.5 text-sm font-num text-[#2E2A27] focus:outline-none focus:border-[#D97757]"
                  />
                </div>
              </div>
            </div>

            <div id="slot-error" class="hidden text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"></div>

            <button
              type="submit"
              class="w-full py-3 rounded-2xl bg-[#D97757] text-white font-bold text-sm shadow-sm hover:opacity-95 active:scale-[0.99] transition"
            >
              שמירה והצגה בלוח
            </button>
          </form>
        </div>
      </div>
    `;

    return {
      html,
      bind(container) {
        const cancelBtn = container.querySelector('#btn-cancel-slot');
        if (cancelBtn) cancelBtn.addEventListener('click', onCancel);

        const startInput = container.querySelector('#inp-start-time');
        const endInput = container.querySelector('#inp-end-time');

        container.querySelectorAll('[data-preset-start]').forEach((btn) => {
          btn.addEventListener('click', () => {
            startInput.value = btn.dataset.presetStart;
            endInput.value = btn.dataset.presetEnd;
          });
        });

        const form = container.querySelector('#add-slot-form');
        const errBox = container.querySelector('#slot-error');
        if (form) {
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const type = String(fd.get('slotType') || 'need');
            const dayIndex = Number(fd.get('dayIndex'));
            const startTime = String(fd.get('startTime') || '');
            const endTime = String(fd.get('endTime') || '');

            const startMin = AppUtils.timeToMinutes(startTime);
            const endMin = AppUtils.timeToMinutes(endTime);
            if (!startTime || !endTime || endMin <= startMin) {
              errBox.textContent = 'שעת הסיום צריכה להיות אחרי שעת ההתחלה.';
              errBox.classList.remove('hidden');
              return;
            }
            if (endMin - startMin < AppConfig.MIN_OVERLAP_MINUTES) {
              errBox.textContent = 'אורך החלון צריך להיות לפחות שעה אחת (60 דקות).';
              errBox.classList.remove('hidden');
              return;
            }
            errBox.classList.add('hidden');
            onSubmit({ type, dayIndex, startTime, endTime });
          });
        }
      }
    };
  }
};
