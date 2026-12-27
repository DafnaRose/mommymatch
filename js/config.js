/**
 * config.js — קבועים והגדרות מרכזיות של mommymatch
 * כאן משנים בקלות כתובת מסד נתונים, חפיפה מינימלית או כללי מאץ׳ במקום אחד.
 */

const AppConfig = {
  APP_NAME: 'mommymatch',

  // חיבור למסד הנתונים המשותף ב-Firebase Realtime Database
  FIREBASE_DB_URL: 'https://mammymatch-default-rtdb.firebaseio.com',

  // אם הכתובת ריקה, האפליקציה רצה במצב מקומי לבדיקה
  USE_DEMO_DATA: false,
  GROUP_PASSCODE: '',

  // כללי מאץ׳ וסנכרון
  MIN_OVERLAP_MINUTES: 60, // חפיפה מינימלית של 60 דקות
  SYNC_INTERVAL_MS: 4000,  // רענון אוטומטי מהענן כל 4 שניות
  STORAGE_KEY: 'mammy_match_data_v2',
  ACTIVE_MOM_KEY: 'mammy_match_active_mom_v2',
  PASSCODE_UNLOCK_KEY: 'mammy_match_unlocked_v2',
  PUSH_PROMPT_DISMISSED_KEY: 'mommymatch_push_prompt_seen_v1',

  // ימי השבוע לפי לוח ישראלי (ראשון עד שבת)
  DAYS: [
    { index: 0, short: 'א׳', full: 'יום ראשון' },
    { index: 1, short: 'ב׳', full: 'יום שני' },
    { index: 2, short: 'ג׳', full: 'יום שלישי' },
    { index: 3, short: 'ד׳', full: 'יום רביעי' },
    { index: 4, short: 'ה׳', full: 'יום חמישי' },
    { index: 5, short: 'ו׳', full: 'יום שישי' },
    { index: 6, short: 'ש׳', full: 'יום שבת' }
  ],

  // ארבעה סוגי חלונות: עזרה, עבודה משותפת ומפגש חברתי / קפה
  SLOT_TYPES: {
    need: {
      id: 'need',
      label: 'צריכה עזרה',
      shortLabel: 'צריכה עזרה',
      badgeClass: 'badge-need',
      quickReplyLabel: 'אני יכולה לעזור כאן',
      quickReplyType: 'offer',
      emoji: '💛'
    },
    offer: {
      id: 'offer',
      label: 'יכולה לעזור',
      shortLabel: 'יכולה לעזור',
      badgeClass: 'badge-offer',
      quickReplyLabel: 'אני צריכה עזרה כאן',
      quickReplyType: 'need',
      emoji: '🌿'
    },
    cowork: {
      id: 'cowork',
      label: 'לעבוד יחד',
      shortLabel: 'לעבוד יחד',
      badgeClass: 'badge-cowork',
      quickReplyLabel: 'מצטרפת לעבוד יחד',
      quickReplyType: 'cowork',
      emoji: '💻'
    },
    social: {
      id: 'social',
      label: 'מפגש חברתי / קפה',
      shortLabel: 'מפגש / קפה',
      badgeClass: 'badge-social',
      quickReplyLabel: 'מצטרפת לקפה ☕',
      quickReplyType: 'social',
      emoji: '☕'
    }
  }
};
