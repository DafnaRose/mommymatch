/**
 * utils.js — פונקציות עזר לחישוב גיל, זמנים, המרת טלפון ישראלי לוואטסאפ ויומן
 */

const AppUtils = {
  /**
   * חישוב גיל התינוק בחודשים מתאריך הלידה (מתעדכן אוטומטית)
   */
  calculateAgeInMonths(birthDateStr) {
    if (!birthDateStr) return null;
    const birth = new Date(birthDateStr + 'T00:00:00');
    if (isNaN(birth.getTime())) return null;

    const today = new Date();
    let months =
      (today.getFullYear() - birth.getFullYear()) * 12 +
      (today.getMonth() - birth.getMonth());
    if (today.getDate() < birth.getDate()) {
      months -= 1;
    }
    return Math.max(0, months);
  },

  formatBabyAge(birthDateStr) {
    const months = this.calculateAgeInMonths(birthDateStr);
    if (months === null) return 'גיל לא הוזן';
    if (months === 0) return 'פחות מחודש';
    if (months === 1) return 'חודש אחד';
    return `<span class="font-num">${months}</span> חודשים`;
  },

  formatBabyAgePlain(birthDateStr) {
    const months = this.calculateAgeInMonths(birthDateStr);
    if (months === null) return 'גיל לא הוזן';
    if (months === 0) return 'פחות מחודש';
    if (months === 1) return 'חודש אחד';
    return `${months} חודשים`;
  },

  timeToMinutes(timeStr) {
    const [h, m] = (timeStr || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  },

  minutesToTime(totalMinutes) {
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },

  formatDuration(minutes) {
    if (minutes === 60) return 'שעה';
    if (minutes === 90) return 'שעה וחצי';
    if (minutes === 120) return 'שעתיים';
    const hours = (minutes / 60).toFixed(minutes % 60 === 0 ? 0 : 1);
    return `${hours} שעות`;
  },

  getSundayOfWeek(weekOffset = 0) {
    const now = new Date();
    const day = now.getDay();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - day + weekOffset * 7);
  },

  getWeekKey(weekOffset = 0) {
    const sun = this.getSundayOfWeek(weekOffset);
    const y = sun.getFullYear();
    const m = String(sun.getMonth() + 1).padStart(2, '0');
    const d = String(sun.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  },

  formatWeekRange(weekOffset = 0) {
    const sun = this.getSundayOfWeek(weekOffset);
    const sat = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + 6);
    const fmt = (dt) => `${dt.getDate()}.${dt.getMonth() + 1}`;
    return `${fmt(sun)} – ${fmt(sat)}`;
  },

  formatDayDate(weekOffset, dayIndex) {
    const sun = this.getSundayOfWeek(weekOffset);
    const dt = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + dayIndex);
    return `${dt.getDate()}.${dt.getMonth() + 1}`;
  },

  monthsAgoDateString(monthsAgo) {
    const d = new Date();
    d.setMonth(d.getMonth() - monthsAgo);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(Math.min(d.getDate(), 28)).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  createId(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  },

  /**
   * המרת מספר טלפון ישראלי לפורמט בינלאומי של wa.me
   * לדוגמה: 050-1234567 -> 972501234567
   */
  formatPhoneForWhatsApp(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('972')) return digits;
    if (digits.startsWith('0') && digits.length >= 9) return '972' + digits.slice(1);
    return digits;
  },

  /**
   * בדיקת תקינות בסיסית למספר נייד ישראלי
   */
  isValidIsraeliMobile(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    return /^05\d{8}$/.test(digits) || /^9725\d{8}$/.test(digits);
  },

  openWhatsAppShare(message, phone = '') {
    const intl = this.formatPhoneForWhatsApp(phone);
    const base = intl ? `https://wa.me/${intl}` : 'https://wa.me/';
    const url = `${base}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  },

  getGoogleCalendarUrl({ title, description, weekKey, dayIndex, startTime, endTime }) {
    const [y, m, d] = (weekKey || '').split('-').map(Number);
    if (!y || !m || !d) return 'https://calendar.google.com/';
    const eventDate = new Date(y, m - 1, d + Number(dayIndex || 0));
    const pad = (n) => String(n).padStart(2, '0');
    const datePart = `${eventDate.getFullYear()}${pad(eventDate.getMonth() + 1)}${pad(eventDate.getDate())}`;
    const [sh, sm] = (startTime || '09:00').split(':').map(Number);
    const [eh, em] = (endTime || '10:00').split(':').map(Number);
    const dates = `${datePart}T${pad(sh)}${pad(sm)}00/${datePart}T${pad(eh)}${pad(em)}00`;
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: title || 'mommymatch',
      dates,
      details: description || ''
    });
    return `https://calendar.google.com/calendar/render?${params.toString()}`;
  },

  downloadCalendarIcs({ title, description, weekKey, dayIndex, startTime, endTime }) {
    const [y, m, d] = (weekKey || '').split('-').map(Number);
    if (!y || !m || !d) return;

    const eventDate = new Date(y, m - 1, d + Number(dayIndex || 0));
    const pad = (n) => String(n).padStart(2, '0');
    const datePart = `${eventDate.getFullYear()}${pad(eventDate.getMonth() + 1)}${pad(eventDate.getDate())}`;
    const [sh, sm] = (startTime || '09:00').split(':').map(Number);
    const [eh, em] = (endTime || '10:00').split(':').map(Number);
    const dtStart = `${datePart}T${pad(sh)}${pad(sm)}00`;
    const dtEnd = `${datePart}T${pad(eh)}${pad(em)}00`;

    const now = new Date();
    const dtStamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;

    const escIcs = (txt) =>
      String(txt || '')
        .replace(/\\/g, '\\\\')
        .replace(/\n/g, '\\n')
        .replace(/,/g, '\\,')
        .replace(/;/g, '\\;');

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//mommymatch//HE',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${this.createId('evt')}@mommymatch`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escIcs(title)}`,
      `DESCRIPTION:${escIcs(description)}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mommymatch-${datePart}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  /**
   * דחיסת תמונה בצד הלקוח לריבוע קטן (JPEG Data URL) לשמירה מהירה ב-Firebase
   */
  compressImageToDataUrl(file, size = 180, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('not_image'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read_failed'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('img_failed'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          try {
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch (e) {
            reject(e);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  /**
   * תצוגת אווטאר אחידה: תמונת התינוק אם הועלתה, או אות ראשונה של שם האמא
   */
  renderMomAvatar(mom, sizeClasses = 'w-10 h-10 text-sm') {
    const photo = mom && typeof mom.babyPhoto === 'string' ? mom.babyPhoto.trim() : '';
    if (photo && photo.startsWith('data:image/')) {
      const altText = this.escapeHtml((mom && (mom.babyName || mom.name)) || 'תינוק');
      return `<img src="${photo}" alt="${altText}" class="${sizeClasses} rounded-full object-cover border border-[#E5DDD5] bg-[#F5E6DC] shrink-0" />`;
    }
    const initial = this.escapeHtml(((mom && mom.name) || '?').charAt(0));
    return `<div class="${sizeClasses} rounded-full bg-[#F5E6DC] text-[#A34B2D] font-extrabold flex items-center justify-center shrink-0">${initial}</div>`;
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
};
