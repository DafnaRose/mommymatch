/**
 * dataService.js — שכבת הנתונים והסנכרון מול Firebase Realtime Database
 * שומרת כרטיסים, חלונות זמן, החלטות מאץ׳ ומנויי פוש (pushSubscriptions) בענן.
 */

const DataService = (() => {
  const listeners = new Set();
  let channel = null;
  let cloudSyncStatus = 'idle';

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel('mommymatch_sync');
      channel.onmessage = () => notifyListeners();
    }
  } catch (e) {
    channel = null;
  }

  function getFirebaseEndpoint() {
    const raw = (AppConfig.FIREBASE_DB_URL || '').trim().replace(/\/+$/, '');
    if (!raw || !raw.startsWith('https://')) return null;
    return `${raw}/mammy_match_state.json`;
  }

  function isCloudMode() {
    return Boolean(getFirebaseEndpoint());
  }

  function createEmptyState() {
    return {
      moms: [],
      slots: [],
      matchDecisions: {},
      pushSubscriptions: {},
      lastUpdatedAt: Date.now()
    };
  }

  let memoryCache = null;

  function normalizeState(raw) {
    if (!raw || typeof raw !== 'object') return createEmptyState();
    // שומרים רק את 3 סוגי החלונות המוגדרים באפיון
    const validTypes = new Set(['need', 'offer', 'cowork', 'social']);
    const slots = Array.isArray(raw.slots)
      ? raw.slots.filter((s) => s && validTypes.has(s.type))
      : [];
    return {
      moms: Array.isArray(raw.moms) ? raw.moms : [],
      slots,
      matchDecisions:
        raw.matchDecisions && typeof raw.matchDecisions === 'object'
          ? raw.matchDecisions
          : {},
      pushSubscriptions:
        raw.pushSubscriptions && typeof raw.pushSubscriptions === 'object'
          ? raw.pushSubscriptions
          : {},
      lastUpdatedAt: raw.lastUpdatedAt || 0
    };
  }

  function loadState() {
    if (memoryCache) return memoryCache;
    if (isCloudMode()) {
      memoryCache = createEmptyState();
      return memoryCache;
    }
    try {
      const raw = localStorage.getItem(AppConfig.STORAGE_KEY);
      if (raw) {
        memoryCache = normalizeState(JSON.parse(raw));
        return memoryCache;
      }
    } catch (e) {
      // ignore
    }
    memoryCache = createEmptyState();
    saveState(memoryCache, false);
    return memoryCache;
  }

  async function pushToCloud(state) {
    const endpoint = getFirebaseEndpoint();
    if (!endpoint) return;
    try {
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state)
      });
      cloudSyncStatus = res.ok ? 'synced' : 'error';
    } catch (e) {
      cloudSyncStatus = 'error';
    }
  }

  async function syncFromCloud() {
    const endpoint = getFirebaseEndpoint();
    if (!endpoint) return false;
    try {
      const res = await fetch(endpoint, { cache: 'no-store' });
      if (!res.ok) {
        cloudSyncStatus = 'error';
        return false;
      }
      const remote = await res.json();
      cloudSyncStatus = 'synced';
      if (remote) {
        const normalized = normalizeState(remote);
        if (!memoryCache || normalized.lastUpdatedAt !== memoryCache.lastUpdatedAt) {
          memoryCache = normalized;
          notifyListeners();
          return true;
        }
      }
    } catch (e) {
      cloudSyncStatus = 'error';
    }
    return false;
  }

  function saveState(state, broadcast = true) {
    state.lastUpdatedAt = Date.now();
    memoryCache = state;

    if (isCloudMode()) {
      pushToCloud(state);
    } else {
      try {
        localStorage.setItem(AppConfig.STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        // ignore
      }
    }

    if (broadcast) {
      try {
        if (channel) channel.postMessage({ type: 'sync', ts: state.lastUpdatedAt });
      } catch (e) {
        // ignore
      }
      notifyListeners();
    }
  }

  function notifyListeners() {
    const state = loadState();
    listeners.forEach((fn) => fn(state));
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (ev) => {
      if (ev.key === AppConfig.STORAGE_KEY && !isCloudMode()) {
        memoryCache = null;
        notifyListeners();
      }
    });
  }

  return {
    isCloudMode,
    getCloudSyncStatus() {
      return cloudSyncStatus;
    },
    syncFromCloud,
    getState() {
      return loadState();
    },

    getActiveMomId() {
      const state = loadState();
      try {
        const saved = localStorage.getItem(AppConfig.ACTIVE_MOM_KEY);
        if (saved && state.moms.some((m) => m.id === saved)) {
          return saved;
        }
      } catch (e) {
        // ignore
      }
      return null;
    },

    setActiveMomId(momId) {
      try {
        localStorage.setItem(AppConfig.ACTIVE_MOM_KEY, momId);
      } catch (e) {
        // ignore
      }
      notifyListeners();
    },

    clearActiveMomId() {
      try {
        localStorage.removeItem(AppConfig.ACTIVE_MOM_KEY);
      } catch (e) {
        // ignore
      }
      notifyListeners();
    },

    /**
     * שמירה/עדכון כרטיס אמא ותינוק — רק האמא הפעילה יכולה לערוך את הכרטיס שלה
     */
    saveMomProfile(profileData, requesterMomId = null) {
      const state = loadState();
      if (profileData.id) {
        const idx = state.moms.findIndex((m) => m.id === profileData.id);
        if (idx >= 0) {
          if (requesterMomId && profileData.id !== requesterMomId) return null;
          state.moms[idx] = {
            id: state.moms[idx].id,
            name: profileData.name,
            babyName: profileData.babyName,
            babyBirthDate: profileData.babyBirthDate,
            usesPacifier: Boolean(profileData.usesPacifier),
            allergies: profileData.allergies || '',
            notes: profileData.notes || '',
            phone: profileData.phone || '',
            babyPhoto: profileData.babyPhoto || ''
          };
          saveState(state);
          return state.moms[idx];
        }
      }

      const newMom = {
        id: AppUtils.createId('mom'),
        name: profileData.name,
        babyName: profileData.babyName,
        babyBirthDate: profileData.babyBirthDate,
        usesPacifier: Boolean(profileData.usesPacifier),
        allergies: profileData.allergies || '',
        notes: profileData.notes || '',
        phone: profileData.phone || '',
        babyPhoto: profileData.babyPhoto || ''
      };
      state.moms.push(newMom);
      this.setActiveMomId(newMom.id);
      saveState(state);
      return newMom;
    },

    /**
     * שמירת מנוי הפוש של האמא במסד הנתונים
     */
    async savePushSubscription(momId, subscriptionJson) {
      if (!momId || !subscriptionJson) return false;
      const state = loadState();
      state.pushSubscriptions = state.pushSubscriptions || {};
      state.pushSubscriptions[momId] = {
        ...subscriptionJson,
        updatedAt: Date.now()
      };
      state.lastUpdatedAt = Date.now();
      memoryCache = state;
      if (isCloudMode()) {
        await pushToCloud(state);
        return cloudSyncStatus === 'synced';
      }
      saveState(state, false);
      return true;
    },

    deleteMomProfile(momId) {
      if (!momId) return false;
      const state = loadState();
      const exists = state.moms.some((m) => m.id === momId);
      if (!exists) return false;

      const momSlotIds = new Set(
        state.slots.filter((s) => s.momId === momId).map((s) => s.id)
      );
      state.moms = state.moms.filter((m) => m.id !== momId);
      state.slots = state.slots.filter((s) => s.momId !== momId);

      Object.keys(state.matchDecisions || {}).forEach((mId) => {
        const referencesMomSlot = Array.from(momSlotIds).some((sId) => mId.includes(sId));
        if (referencesMomSlot) {
          delete state.matchDecisions[mId];
          return;
        }
        const dec = state.matchDecisions[mId];
        if (dec) {
          if (Array.isArray(dec.approvals)) {
            dec.approvals = dec.approvals.filter((id) => id !== momId);
          }
          if (Array.isArray(dec.skippedBy)) {
            dec.skippedBy = dec.skippedBy.filter((id) => id !== momId);
          }
          if (Array.isArray(dec.joinedMomIds)) {
            dec.joinedMomIds = dec.joinedMomIds.filter((id) => id !== momId);
          }
        }
      });

      if (state.pushSubscriptions && state.pushSubscriptions[momId]) {
        delete state.pushSubscriptions[momId];
      }

      if (this.getActiveMomId() === momId) {
        try {
          localStorage.removeItem(AppConfig.ACTIVE_MOM_KEY);
        } catch (e) {
          // ignore
        }
      }

      saveState(state);
      return true;
    },

    addSlot({ momId, weekKey, dayIndex, type, startTime, endTime }) {
      const state = loadState();
      const newSlot = {
        id: AppUtils.createId('slot'),
        momId,
        weekKey,
        dayIndex: Number(dayIndex),
        type,
        startTime,
        endTime,
        createdAt: Date.now()
      };
      state.slots.push(newSlot);
      saveState(state);
      return newSlot;
    },

    deleteSlot(slotId, requesterMomId) {
      const state = loadState();
      const target = state.slots.find((s) => s.id === slotId);
      if (!target || target.momId !== requesterMomId) return false;

      state.slots = state.slots.filter((s) => s.id !== slotId);
      Object.keys(state.matchDecisions).forEach((mId) => {
        if (mId.includes(slotId)) {
          delete state.matchDecisions[mId];
        }
      });
      saveState(state);
      return true;
    },

    approveMatch(matchId, momId) {
      const state = loadState();
      const current = state.matchDecisions[matchId] || { approvals: [], skippedBy: [] };
      if (!current.approvals.includes(momId)) {
        current.approvals.push(momId);
      }
      current.skippedBy = (current.skippedBy || []).filter((id) => id !== momId);
      state.matchDecisions[matchId] = current;
      saveState(state);
      return current;
    },

    withdrawApproval(matchId, momId) {
      const state = loadState();
      const current = state.matchDecisions[matchId];
      if (!current) return;
      current.approvals = (current.approvals || []).filter((id) => id !== momId);
      state.matchDecisions[matchId] = current;
      saveState(state);
    },

    skipMatch(matchId, momId) {
      const state = loadState();
      const current = state.matchDecisions[matchId] || { approvals: [], skippedBy: [] };
      if (!current.skippedBy.includes(momId)) {
        current.skippedBy.push(momId);
      }
      state.matchDecisions[matchId] = current;
      saveState(state);
    },

    resetSkipsForMom(momId) {
      const state = loadState();
      Object.keys(state.matchDecisions).forEach((mId) => {
        const dec = state.matchDecisions[mId];
        if (dec && Array.isArray(dec.skippedBy)) {
          dec.skippedBy = dec.skippedBy.filter((id) => id !== momId);
        }
      });
      saveState(state);
    },

    joinMatch(matchId, momId) {
      if (!matchId || !momId) return null;
      const state = loadState();
      const current = state.matchDecisions[matchId] || { approvals: [], skippedBy: [], joinedMomIds: [] };
      current.joinedMomIds = Array.isArray(current.joinedMomIds) ? current.joinedMomIds : [];
      if (!current.joinedMomIds.includes(momId)) {
        current.joinedMomIds.push(momId);
      }
      state.matchDecisions[matchId] = current;
      saveState(state);
      return current;
    },

    leaveMatch(matchId, momId) {
      if (!matchId || !momId) return;
      const state = loadState();
      const current = state.matchDecisions[matchId];
      if (!current || !Array.isArray(current.joinedMomIds)) return;
      current.joinedMomIds = current.joinedMomIds.filter((id) => id !== momId);
      state.matchDecisions[matchId] = current;
      saveState(state);
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
})();
