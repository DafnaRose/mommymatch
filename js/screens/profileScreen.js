/**
 * profileScreen.js — מסך כרטיס האמא והתינוק (מינימלי, 7 שדות בלבד) + התראות פוש + צליל מאץ׳
 */

const ProfileScreen = {
  render({ mom, onSave, onSwitchMom, onEnablePush, onTestPush, onDeleteMom, onShowToast }) {
    const safe = AppUtils.escapeHtml;
    const isNew = !mom;
    const data = mom || {
      name: '',
      babyName: '',
      babyBirthDate: '',
      usesPacifier: true,
      allergies: '',
      notes: '',
      phone: '',
      babyPhoto: ''
    };

    const currentAgeText = data.babyBirthDate
      ? AppUtils.formatBabyAge(data.babyBirthDate)
      : 'יוצג אוטומטית לפי תאריך הלידה';

    const pushSupported = PushService.isSupported();
    const pushPerm = PushService.getPermissionStatus();
    const isStandalone = PushService.isStandalonePwa();

    let pushStatusBadge = '';
    let pushActionHtml = '';

    if (!pushSupported) {
      pushStatusBadge = `<span class="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">נדרש הוספה למסך הבית / HTTPS</span>`;
      pushActionHtml = `
        <p class="text-xs text-[#6B645C] leading-relaxed">
          באייפון: לחצי על כפתור השיתוף <span class="font-bold">⬆️</span> בדפדפן ספארי ואז ״הוסף למסך הבית״, ופתחי את <span class="font-num">mommymatch</span> מהאייקון.
        </p>`;
    } else if (pushPerm === 'granted') {
      pushStatusBadge = `<span class="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold">פעיל ✓</span>`;
      pushActionHtml = `
        <p class="text-xs text-[#6B645C]">תקבלי התראת פוש כשנוצר מאץ׳ חדש או כשצד אחד מאשר מאץ׳ — גם כשהאפליקציה סגורה.</p>
        <div class="flex flex-wrap gap-2 mt-2.5">
          <button type="button" id="btn-test-push" class="px-3.5 py-2 rounded-xl bg-[#D97757] text-white text-xs font-bold shadow-sm hover:opacity-95 transition">
            🔔 שלחי לי פוש בדיקה
          </button>
          <button type="button" id="btn-refresh-push" class="px-3 py-2 rounded-xl bg-white border border-[#E5DDD5] text-xs font-semibold text-[#2E2A27] hover:bg-[#FAF6F2]">
            רענון חיבור
          </button>
        </div>`;
    } else if (pushPerm === 'denied') {
      pushStatusBadge = `<span class="text-xs px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-semibold">חסום בדפדפן</span>`;
      pushActionHtml = `
        <p class="text-xs text-[#6B645C]">התראות נחסמו בהגדרות הדפדפן. כדי לקבל התראות מאץ׳, אפשרי התראות לאתר בהגדרות המכשיר.</p>`;
    } else {
      pushStatusBadge = `<span class="text-xs px-2.5 py-1 rounded-full bg-[#EFE7DF] text-[#5C534B] font-semibold">כבוי</span>`;
      pushActionHtml = `
        <p class="text-xs text-[#6B645C] mb-2.5">שולחים פוש <strong>רק</strong> על מאץ׳ חדש או אישור מאץ׳ — לא על כל חלון בלוח.</p>
        <div class="space-y-2">
          <button type="button" id="btn-enable-push-profile" class="w-full py-2.5 rounded-xl bg-[#D97757] text-white font-semibold text-sm shadow-sm hover:opacity-95 transition">
            🔔 הפעלת התראות פוש למאץ׳ים
          </button>
          <button type="button" id="btn-test-push" class="w-full py-2 rounded-xl bg-white border border-[#E5DDD5] text-xs font-bold text-[#2E2A27] hover:bg-[#FAF6F2] transition">
            🔔 שלחי לי פוש בדיקה
          </button>
        </div>
        ${
          !isStandalone
            ? `<p class="text-[11px] text-[#7A7168] mt-2">באייפון: הוסיפי קודם למסך הבית (שתף → הוסף למסך הבית) ופתחי משם.</p>`
            : ''
        }`;
    }

    const soundOptions = typeof SoundService !== 'undefined' ? SoundService.getOptions() : [];
    const selectedSoundId = typeof SoundService !== 'undefined' ? SoundService.getSelectedId() : '';

    const html = `
      <div class="space-y-4 fade-in pb-4">
        <div class="soft-card p-5">
          <div class="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 class="text-lg font-extrabold text-[#2E2A27]">
                ${isNew ? 'יצירת כרטיס אמא ותינוק' : 'הכרטיס שלי'}
              </h2>
              <p class="text-xs text-[#6B645C] mt-0.5">
                מינימלי ומהיר — רק מה שבאמת חשוב כדי שנכיר ונעזור בשקט.
              </p>
            </div>
            ${
              !isNew
                ? `<button type="button" id="btn-switch-mom" class="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#F4ECE4] text-[#5C534B] hover:bg-[#EADFD4] transition">
                    החלפת שם
                  </button>`
                : ''
            }
          </div>

          <form id="profile-form" class="space-y-3.5" novalidate>
            <!-- תמונת התינוק/ת (אופציונלי) -->
            <div class="p-3.5 rounded-2xl bg-[#FCF9F6] border border-[#EAE0D5] flex items-center gap-3.5">
              <div id="baby-photo-preview" class="shrink-0">
                ${AppUtils.renderMomAvatar(data, 'w-14 h-14 text-lg')}
              </div>
              <div class="min-w-0 flex-1 space-y-1.5">
                <div class="text-xs font-bold text-[#3E3833]">תמונת התינוק / תינוקת <span class="text-[#8A8076] font-normal">(אופציונלי)</span></div>
                <div class="text-[11px] text-[#7A7168]">תופיע בלוח השבועי ובמאץ׳ים שקובעים.</div>
                <div class="flex flex-wrap items-center gap-2 pt-0.5">
                  <label class="cursor-pointer inline-flex items-center px-3 py-1.5 rounded-xl bg-white border border-[#E5DDD5] text-xs font-bold text-[#2E2A27] hover:bg-[#F5EFE9] transition">
                    <span>📷 ${data.babyPhoto ? 'החלפת תמונה' : 'העלאת תמונה'}</span>
                    <input id="inp-baby-photo" type="file" accept="image/*" class="sr-only" />
                  </label>
                  <button
                    type="button"
                    id="btn-remove-baby-photo"
                    class="${data.babyPhoto ? '' : 'hidden'} text-xs font-semibold text-rose-700 hover:underline px-1.5 py-1"
                  >
                    הסרה
                  </button>
                </div>
              </div>
            </div>

            <!-- 1. שם האמא -->
            <div>
              <label for="inp-mom-name" class="block text-xs font-bold text-[#3E3833] mb-1">
                שם האמא <span class="text-[#D97757]">*</span>
              </label>
              <input
                id="inp-mom-name"
                name="name"
                type="text"
                required
                value="${safe(data.name)}"
                placeholder="למשל: דפנה"
                class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3.5 py-2.5 text-sm text-[#2E2A27] focus:outline-none focus:border-[#D97757]"
              />
            </div>

            <!-- 2. שם התינוק/ת -->
            <div>
              <label for="inp-baby-name" class="block text-xs font-bold text-[#3E3833] mb-1">
                שם התינוק / תינוקת <span class="text-[#D97757]">*</span>
              </label>
              <input
                id="inp-baby-name"
                name="babyName"
                type="text"
                required
                value="${safe(data.babyName)}"
                placeholder="למשל: יואב"
                class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3.5 py-2.5 text-sm text-[#2E2A27] focus:outline-none focus:border-[#D97757]"
              />
            </div>

            <!-- 3. תאריך לידה + גיל מחושב אוטומטית -->
            <div>
              <div class="flex items-center justify-between mb-1">
                <label for="inp-birth-date" class="block text-xs font-bold text-[#3E3833]">
                  תאריך לידה <span class="text-[#D97757]">*</span>
                </label>
                <span id="live-age-preview" class="text-xs font-semibold text-[#D97757]">
                  ${currentAgeText}
                </span>
              </div>
              <input
                id="inp-birth-date"
                name="babyBirthDate"
                type="date"
                required
                value="${safe(data.babyBirthDate)}"
                class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3.5 py-2.5 text-sm text-[#2E2A27] font-num focus:outline-none focus:border-[#D97757]"
              />
            </div>

            <!-- 4. מוצץ / בלי מוצץ -->
            <div>
              <span class="block text-xs font-bold text-[#3E3833] mb-1.5">מוצץ</span>
              <div class="grid grid-cols-2 gap-2">
                <label class="cursor-pointer">
                  <input type="radio" name="usesPacifier" value="yes" ${data.usesPacifier ? 'checked' : ''} class="peer sr-only" />
                  <div class="text-center py-2.5 px-3 rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] text-xs font-bold text-[#5C534B] peer-checked:bg-[#FDECE4] peer-checked:border-[#D97757] peer-checked:text-[#A34B2D] transition">
                    🍼 עם מוצץ
                  </div>
                </label>
                <label class="cursor-pointer">
                  <input type="radio" name="usesPacifier" value="no" ${!data.usesPacifier ? 'checked' : ''} class="peer sr-only" />
                  <div class="text-center py-2.5 px-3 rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] text-xs font-bold text-[#5C534B] peer-checked:bg-[#EBF4EE] peer-checked:border-[#4F8A68] peer-checked:text-[#2F5E43] transition">
                    בלי מוצץ
                  </div>
                </label>
              </div>
            </div>

            <!-- 5. אלרגיות -->
            <div>
              <label for="inp-allergies" class="block text-xs font-bold text-[#3E3833] mb-1">
                אלרגיות / רגישויות
              </label>
              <input
                id="inp-allergies"
                name="allergies"
                type="text"
                value="${safe(data.allergies)}"
                placeholder="למשל: אין / רגישות לחלב"
                class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3.5 py-2.5 text-sm text-[#2E2A27] focus:outline-none focus:border-[#D97757]"
              />
            </div>

            <!-- 6. דברים חשובים לדעת -->
            <div>
              <label for="inp-notes" class="block text-xs font-bold text-[#3E3833] mb-1">
                דברים חשובים לדעת
              </label>
              <textarea
                id="inp-notes"
                name="notes"
                rows="2"
                placeholder="למשל: נרדם בקלות במנשא, אוהב טיול בעגלה..."
                class="w-full rounded-xl border border-[#E5DDD5] bg-[#FCF9F6] px-3.5 py-2.5 text-sm text-[#2E2A27] focus:outline-none focus:border-[#D97757]"
              >${safe(data.notes)}</textarea>
            </div>

            <!-- 7. מספר טלפון לוואטסאפ (חובה + פרטי) -->
            <div class="p-3.5 rounded-2xl bg-[#F4F9F5] border border-[#CFE4D5]">
              <label for="inp-phone" class="block text-xs font-bold text-[#264E36] mb-1">
                מספר טלפון נייד לוואטסאפ <span class="text-[#D97757]">*</span>
              </label>
              <input
                id="inp-phone"
                name="phone"
                type="tel"
                inputmode="tel"
                dir="ltr"
                required
                value="${safe(data.phone)}"
                placeholder="050-1234567"
                class="w-full rounded-xl border border-[#BBD8C4] bg-white px-3.5 py-2.5 text-sm font-num text-left text-[#2E2A27] focus:outline-none focus:border-[#2E7D4F]"
              />
              <p class="text-[11px] text-[#3B6B4D] mt-1.5 leading-snug">
                💬 המספר נשמר לנוחות הקבוצה בכרטיס ובמאץ׳ים, לפתיחת שיחת וואטסאפ ישירה בלחיצה.
              </p>
            </div>

            <div id="profile-error" class="hidden text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"></div>

            <button
              type="submit"
              class="w-full py-3 rounded-2xl bg-[#D97757] text-white font-bold text-sm shadow-sm hover:opacity-95 active:scale-[0.99] transition"
            >
              ${isNew ? 'שמירת הכרטיס וכניסה ללוח' : 'שמירת שינויים'}
            </button>
          </form>
        </div>

        ${
          !isNew
            ? `
          <!-- כרטיס התראות פוש -->
          <div class="soft-card p-4">
            <div class="flex items-center justify-between gap-2 mb-2">
              <h3 class="text-sm font-extrabold text-[#2E2A27]">🔔 התראות פוש על מאץ׳</h3>
              ${pushStatusBadge}
            </div>
            ${pushActionHtml}
          </div>

          <!-- כרטיס צליל מאץ׳ -->
          ${
            soundOptions.length
              ? `
            <div class="soft-card p-4">
              <h3 class="text-sm font-extrabold text-[#2E2A27] mb-1">🎵 צליל כשנסגר מאץ׳</h3>
              <p class="text-xs text-[#6B645C] mb-3">נשמע כששתיכן מאשרות מאץ׳</p>
              <div class="space-y-2">
                ${soundOptions
                  .map(
                    (opt) => `
                  <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl border ${
                    opt.id === selectedSoundId
                      ? 'border-[#D97757] bg-[#FFF4EE]'
                      : 'border-[#ECE4DC] bg-[#FCF9F6]'
                  }">
                    <label class="flex items-center gap-2.5 cursor-pointer flex-1">
                      <input type="radio" name="matchSound" value="${safe(opt.id)}" ${
                        opt.id === selectedSoundId ? 'checked' : ''
                      } class="accent-[#D97757]" />
                      <span class="text-xs font-semibold text-[#2E2A27]">${safe(opt.label)}</span>
                    </label>
                    <button type="button" data-preview-sound="${safe(opt.id)}" class="text-xs font-bold px-2.5 py-1 rounded-lg bg-white border border-[#E5DDD5] text-[#5C534B] hover:bg-[#FAF6F2]">
                      ▶ נסי
                    </button>
                  </div>`
                  )
                  .join('')}
              </div>
            </div>`
              : ''
          }

          <!-- מחיקת כרטיס (עם אישור) -->
          <div class="pt-1 text-center">
            <button type="button" id="btn-delete-mom" class="text-xs font-semibold text-rose-700 hover:underline px-3 py-1.5">
              מחיקת הכרטיס של ${safe(data.name)}
            </button>
          </div>
        `
            : ''
        }
      </div>
    `;

    return {
      html,
      bind(container) {
        let currentBabyPhoto = data.babyPhoto || '';
        const photoInput = container.querySelector('#inp-baby-photo');
        const photoPreview = container.querySelector('#baby-photo-preview');
        const removePhotoBtn = container.querySelector('#btn-remove-baby-photo');

        const refreshPhotoPreview = () => {
          if (!photoPreview) return;
          photoPreview.innerHTML = AppUtils.renderMomAvatar(
            { ...data, babyPhoto: currentBabyPhoto },
            'w-14 h-14 text-lg'
          );
          if (removePhotoBtn) {
            removePhotoBtn.classList.toggle('hidden', !currentBabyPhoto);
          }
        };

        if (photoInput) {
          photoInput.addEventListener('change', async () => {
            const file = photoInput.files && photoInput.files[0];
            if (!file) return;
            try {
              currentBabyPhoto = await AppUtils.compressImageToDataUrl(file, 180, 0.78);
              refreshPhotoPreview();
              if (onShowToast) onShowToast('התמונה נטענה — לחצי שמירה למטה ✓');
            } catch (err) {
              if (onShowToast) onShowToast('לא הצלחנו לטעון את התמונה, נסי קובץ אחר.');
            }
          });
        }

        if (removePhotoBtn) {
          removePhotoBtn.addEventListener('click', () => {
            currentBabyPhoto = '';
            if (photoInput) photoInput.value = '';
            refreshPhotoPreview();
          });
        }

        const birthInput = container.querySelector('#inp-birth-date');
        const agePreview = container.querySelector('#live-age-preview');
        if (birthInput && agePreview) {
          birthInput.addEventListener('input', () => {
            agePreview.innerHTML = birthInput.value
              ? AppUtils.formatBabyAge(birthInput.value)
              : 'יוצג אוטומטית לפי תאריך הלידה';
          });
        }

        const form = container.querySelector('#profile-form');
        const errBox = container.querySelector('#profile-error');
        if (form) {
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const name = String(fd.get('name') || '').trim();
            const babyName = String(fd.get('babyName') || '').trim();
            const babyBirthDate = String(fd.get('babyBirthDate') || '').trim();
            const usesPacifier = fd.get('usesPacifier') !== 'no';
            const allergies = String(fd.get('allergies') || '').trim();
            const notes = String(fd.get('notes') || '').trim();
            const phone = String(fd.get('phone') || '').trim();

            if (!name || !babyName || !babyBirthDate) {
              errBox.textContent = 'נא למלא שם אמא, שם תינוק/ת ותאריך לידה.';
              errBox.classList.remove('hidden');
              return;
            }
            if (!phone || !AppUtils.isValidIsraeliMobile(phone)) {
              errBox.textContent = 'נא להזין מספר טלפון נייד ישראלי תקין (למשל 050-1234567).';
              errBox.classList.remove('hidden');
              return;
            }
            errBox.classList.add('hidden');
            onSave({
              id: mom ? mom.id : undefined,
              name,
              babyName,
              babyBirthDate,
              usesPacifier,
              allergies,
              notes,
              phone,
              babyPhoto: currentBabyPhoto
            });
          });
        }

        const switchBtn = container.querySelector('#btn-switch-mom');
        if (switchBtn && onSwitchMom) {
          switchBtn.addEventListener('click', onSwitchMom);
        }

        const pushBtn = container.querySelector('#btn-enable-push-profile') || container.querySelector('#btn-refresh-push');
        if (pushBtn && onEnablePush) {
          pushBtn.addEventListener('click', onEnablePush);
        }

        const testPushBtn = container.querySelector('#btn-test-push');
        if (testPushBtn && onTestPush) {
          testPushBtn.addEventListener('click', () => onTestPush(testPushBtn));
        }

        const deleteMomBtn = container.querySelector('#btn-delete-mom');
        if (deleteMomBtn && onDeleteMom && mom) {
          deleteMomBtn.addEventListener('click', () => onDeleteMom(mom.id));
        }

        container.querySelectorAll('input[name="matchSound"]').forEach((radio) => {
          radio.addEventListener('change', () => {
            if (typeof SoundService !== 'undefined') {
              SoundService.setSelectedId(radio.value);
              SoundService.playMatchSound(radio.value);
              if (onShowToast) onShowToast('צליל המאץ׳ נשמר ✓');
            }
          });
        });

        container.querySelectorAll('[data-preview-sound]').forEach((btn) => {
          btn.addEventListener('click', () => {
            if (typeof SoundService !== 'undefined') {
              SoundService.playMatchSound(btn.dataset.previewSound);
            }
          });
        });
      }
    };
  }
};
