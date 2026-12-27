# mommymatch — העלאה ל-Cloudflare Pages

## מבנה הפרויקט (מודולרי)
- `index.html`, `styles/theme.css` — שלד ועיצוב מובייל RTL
- `manifest.json`, `sw.js`, `_headers` — תמיכת PWA והתראות פוש ברקע
- `js/config.js` — קבועים, סוגי חלונות (3 בלבד) וכתובת Firebase
- `js/dataService.js` — גישה ל-Firebase Realtime Database ושמירת מנויי פוש
- `js/matchingEngine.js` — לוגיקת מאץ׳ טהורה (חפיפה של 60+ דקות, אישור דו-צדדי)
- `js/pushService.js` — בקשת התראות חד-פעמית ושליחת פוש על מאץ׳ים בלבד
- `js/utils.js` — חישוב גיל, המרת טלפון ישראלי ל-`wa.me/972...`, יומן
- `js/screens/*.js` — מסכי הממשק (`profile`, `weeklyBoard`, `addSlot`, `matches`, `cupid`)
- `functions/api/vapid-key.js` + `functions/api/send-push.js` — Cloudflare Pages Functions לשליחת Web Push אמיתי

## משתני סביבה נדרשים ב-Cloudflare Pages
בלוח הבקרה של Cloudflare Pages:
`Workers & Pages` → הפרויקט `mommymatch` → `Settings` → `Variables and Secrets` → הוסיפי (עבור Production):

1. `VAPID_PUBLIC_KEY` — המפתח הציבורי
2. `VAPID_PRIVATE_KEY` — המפתח הפרטי (סמני כ-Secret / Encrypt)
3. `VAPID_SUBJECT` — למשל `mailto:your-email@gmail.com`
4. `FIREBASE_DB_URL` — `https://mammymatch-default-rtdb.firebaseio.com`

ליצירת זוג מפתחות VAPID בחינם בשורה אחת (בטרמינל עם Node.js):
```bash
npx web-push generate-vapid-keys
```
(או באמצעות מחולל אונליין של VAPID keys, למשל vapidkeys.com).
