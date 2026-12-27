/**
 * pushService.js — ניהול PWA, בקשת התראות חד-פעמית, שמירת מנוי ושליחת פוש על מאץ׳ בלבד
 *
 * עובד מול שתי פונקציות Cloudflare Pages:
 *   GET  /api/vapid-key  — מחזירה את מפתח ה-VAPID הציבורי
 *   POST /api/send-push  — שולחת Web Push אמיתי לאימהות (גם כשהאפליקציה סגורה)
 */

const PushService = (() => {
  let swRegistration = null;
  let cachedVapidPublicKey = null;
  let promptDismissedInMemory = false;

  function isHostedHttp() {
    try {
      return window.location.protocol === 'https:' || window.location.hostname === 'localhost';
    } catch (e) {
      return false;
    }
  }

  function isSupported() {
    return (
      isHostedHttp() &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  function isStandalonePwa() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  /**
   * רישום ה-Service Worker בעליית האפליקציה
   */
  async function registerServiceWorker() {
    if (!isHostedHttp() || !('serviceWorker' in navigator)) return null;
    try {
      swRegistration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      return swRegistration;
    } catch (e) {
      return null;
    }
  }

  async function fetchVapidPublicKey() {
    if (cachedVapidPublicKey) return cachedVapidPublicKey;
    if (!isHostedHttp()) return '';
    try {
      const res = await fetch('/api/vapid-key', { cache: 'no-store' });
      if (!res.ok) return '';
      const data = await res.json();
      cachedVapidPublicKey = (data && data.publicKey) || '';
      return cachedVapidPublicKey;
    } catch (e) {
      return '';
    }
  }

  function getPermissionStatus() {
    if (!('Notification' in window)) return 'unsupported';
    return Notification.permission; // 'default' | 'granted' | 'denied'
  }

  function hasDismissedCookie() {
    try {
      return document.cookie
        .split(';')
        .some((c) => c.trim().startsWith(`${AppConfig.PUSH_PROMPT_DISMISSED_KEY}=1`));
    } catch (e) {
      return false;
    }
  }

  function shouldShowOneTimePrompt(momId) {
    if (!momId || !isSupported()) return false;
    if (Notification.permission !== 'default') return false;
    if (promptDismissedInMemory || hasDismissedCookie()) return false;
    try {
      if (localStorage.getItem(AppConfig.PUSH_PROMPT_DISMISSED_KEY) === '1') return false;
      if (sessionStorage.getItem(AppConfig.PUSH_PROMPT_DISMISSED_KEY) === '1') return false;
    } catch (e) {
      // ignore
    }
    return true;
  }

  function markPromptSeen() {
    promptDismissedInMemory = true;
    try {
      localStorage.setItem(AppConfig.PUSH_PROMPT_DISMISSED_KEY, '1');
    } catch (e) {
      // ignore
    }
    try {
      sessionStorage.setItem(AppConfig.PUSH_PROMPT_DISMISSED_KEY, '1');
    } catch (e) {
      // ignore
    }
    try {
      document.cookie = `${AppConfig.PUSH_PROMPT_DISMISSED_KEY}=1; max-age=31536000; path=/; SameSite=Lax`;
    } catch (e) {
      // ignore
    }
  }

  /**
   * בקשת אישור התראות + יצירת מנוי Web Push ושמירתו במסד הנתונים תחת האמא
   */
  async function enableNotificationsForMom(momId) {
    markPromptSeen();
    if (!isSupported()) {
      return { ok: false, reason: 'unsupported' };
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        return { ok: false, reason: 'denied' };
      }

      const reg = swRegistration || (await navigator.serviceWorker.ready);
      const vapidKey = await fetchVapidPublicKey();
      if (!vapidKey) {
        return { ok: false, reason: 'missing_vapid' };
      }

      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey)
        });
      }

      const subJson = subscription.toJSON();
      await DataService.savePushSubscription(momId, subJson);
      return { ok: true, subscription: subJson };
    } catch (e) {
      return { ok: false, reason: 'error' };
    }
  }

  /**
   * סנכרון שקט של מנוי פוש קיים אם ההרשאה כבר אושרה בעבר
   */
  async function syncExistingSubscription(momId) {
    if (!momId || !isSupported() || Notification.permission !== 'granted') return;
    try {
      const reg = swRegistration || (await navigator.serviceWorker.ready);
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        DataService.savePushSubscription(momId, sub.toJSON());
      }
    } catch (e) {
      // ignore
    }
  }

  /**
   * שליחת פוש אמיתי לשתי האימהות — רק כשנוצר מאץ׳ חדש או כשצד אחד מאשר מאץ׳
   */
  async function notifyMatchEvent({ recipientMomIds, title, body }) {
    if (!isHostedHttp() || !Array.isArray(recipientMomIds) || recipientMomIds.length === 0) {
      return { ok: false, sent: 0 };
    }
    try {
      const res = await fetch('/api/send-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientMomIds,
          title,
          body,
          url: '/?screen=matches'
        })
      });
      if (!res.ok) return { ok: false, sent: 0 };
      return await res.json();
    } catch (e) {
      return { ok: false, sent: 0 };
    }
  }

  async function sendTestPush(momId) {
    if (!momId) return { ok: false, reason: 'no_mom' };
    if (!isSupported()) return { ok: false, reason: 'unsupported' };

    const enabled = await enableNotificationsForMom(momId);
    if (!enabled.ok) return enabled;

    try {
      const res = await fetch('/api/send-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientMomIds: [momId],
          directSubscription: enabled.subscription,
          title: 'mommymatch · בדיקת התראות 🔔',
          body: 'מעולה! התראות הפוש עובדות אצלך — תקבלי עדכון על מאץ׳ים גם כשהאפליקציה סגורה.',
          url: '/?screen=matches'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        return { ok: false, reason: data.error || 'server_error' };
      }
      const sentCount = Array.isArray(data.results)
        ? data.results.filter((r) => r.ok).length
        : 0;
      return sentCount > 0 ? { ok: true, sent: sentCount } : { ok: false, reason: 'delivery_failed' };
    } catch (e) {
      return { ok: false, reason: 'network_error' };
    }
  }

  return {
    registerServiceWorker,
    isSupported,
    isStandalonePwa,
    getPermissionStatus,
    shouldShowOneTimePrompt,
    markPromptSeen,
    enableNotificationsForMom,
    syncExistingSubscription,
    notifyMatchEvent,
    sendTestPush
  };
})();
