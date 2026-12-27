/**
 * soundService.js — צלילי חגיגה כשנסגר מצ׳ינג (מבוסס Web Audio API, בלי קבצים חיצוניים)
 *
 * ברירת המחדל: "תינוק צוחק + טינגגג" (baby_ting).
 * ניתן לשנות העדפה או להשתיק בכל רגע (למשל כשהתינוק ישן לידך).
 */

const SoundService = (() => {
  const PREF_KEY = 'matching_imahot_sound_pref_v1';
  let audioCtx = null;

  const PRESETS = [
    { id: 'baby_ting', label: 'תינוק צוחק + טינגגג', emoji: '👶✨', desc: 'ברירת מחדל — צחקוק חמוד ופעמון נוצץ' },
    { id: 'gentle_chime', label: 'פעמון עדין', emoji: '🔔', desc: 'צליל רגוע ונעים לאוזן' },
    { id: 'happy_pop', label: 'בועות שמחות', emoji: '🫧', desc: 'קפיצות קטנות ושמחות' },
    { id: 'lullaby', label: 'תיבת נגינה', emoji: '🎵', desc: 'מנגינה רכה של 4 תווים' },
    { id: 'silent', label: 'שקט (ללא צליל)', emoji: '🔇', desc: 'מצוין כשהתינוק ישן' }
  ];

  function getContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function getPreference() {
    try {
      const saved = localStorage.getItem(PREF_KEY);
      if (saved && PRESETS.some((p) => p.id === saved)) {
        return saved;
      }
    } catch (e) {
      // ignore
    }
    return 'baby_ting';
  }

  function setPreference(presetId) {
    if (!PRESETS.some((p) => p.id === presetId)) return;
    try {
      localStorage.setItem(PREF_KEY, presetId);
    } catch (e) {
      // ignore
    }
  }

  /**
   * ניגון "תינוק צוחק + טינגגג":
   * סדרת צחקוקים קצרים ועגולים (פורמנטים רכים עולים-יורדים) ואחריהם טינג קריסטלי נוצץ.
   */
  function playBabyTing(ctx, now) {
    const giggles = [
      { t: 0.0, f1: 540, f2: 760, dur: 0.095 },
      { t: 0.115, f1: 600, f2: 860, dur: 0.095 },
      { t: 0.23, f1: 660, f2: 960, dur: 0.105 },
      { t: 0.355, f1: 720, f2: 1080, dur: 0.12 }
    ];

    giggles.forEach((g) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(g.f1, now + g.t);
      osc.frequency.exponentialRampToValueAtTime(g.f2, now + g.t + g.dur * 0.55);
      osc.frequency.exponentialRampToValueAtTime(g.f1 * 0.92, now + g.t + g.dur);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1150, now + g.t);
      filter.Q.setValueAtTime(2.2, now + g.t);

      gain.gain.setValueAtTime(0.001, now + g.t);
      gain.gain.linearRampToValueAtTime(0.24, now + g.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + g.t + g.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + g.t);
      osc.stop(now + g.t + g.dur + 0.02);
    });

    // טינגגג נוצץ מיד בסוף הצחקוק
    const tingStart = now + 0.49;
    [
      { freq: 1567.98, vol: 0.22, decay: 0.95 }, // G6
      { freq: 2093.0, vol: 0.16, decay: 1.15 },  // C7
      { freq: 3135.96, vol: 0.07, decay: 0.7 }   // G7 shimmer
    ].forEach((tone) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(tone.freq, tingStart);

      gain.gain.setValueAtTime(0.001, tingStart);
      gain.gain.linearRampToValueAtTime(tone.vol, tingStart + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, tingStart + tone.decay);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(tingStart);
      osc.stop(tingStart + tone.decay + 0.04);
    });
  }

  function playGentleChime(ctx, now) {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.75);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.8);
    });
  }

  function playHappyPop(ctx, now) {
    const pops = [
      { t: 0.0, f1: 380, f2: 720 },
      { t: 0.12, f1: 480, f2: 920 },
      { t: 0.24, f1: 640, f2: 1280 }
    ];
    pops.forEach((p) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.f1, now + p.t);
      osc.frequency.exponentialRampToValueAtTime(p.f2, now + p.t + 0.09);

      gain.gain.setValueAtTime(0.001, now + p.t);
      gain.gain.linearRampToValueAtTime(0.2, now + p.t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.t + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + p.t);
      osc.stop(now + p.t + 0.14);
    });
  }

  function playLullaby(ctx, now) {
    const melody = [
      { t: 0.0, f: 783.99 },  // G5
      { t: 0.16, f: 659.25 }, // E5
      { t: 0.32, f: 880.0 },  // A5
      { t: 0.48, f: 1046.5 }  // C6
    ];
    melody.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);

      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(0.15, now + n.t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + n.t + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + n.t);
      osc.stop(now + n.t + 0.55);
    });
  }

  /**
   * השמעת צליל המצ׳ינג (לפי ההעדפה השמורה או לפי preset ספציפי להשמעת ניסיון)
   */
  function playMatchSound(overridePresetId = null) {
    const preset = overridePresetId || getPreference();
    if (preset === 'silent') return;

    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;

    if (preset === 'baby_ting') playBabyTing(ctx, now);
    else if (preset === 'gentle_chime') playGentleChime(ctx, now);
    else if (preset === 'happy_pop') playHappyPop(ctx, now);
    else if (preset === 'lullaby') playLullaby(ctx, now);
  }

  /**
   * צליל עדין וקצר לאישור ראשוני (לפני שהצד השני אישר)
   */
  function playSoftTap() {
    if (getPreference() === 'silent') return;
    const ctx = getContext();
    if (!ctx) return;
    const now = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function isMuted() {
    return getPreference() === 'silent';
  }

  function toggleMute() {
    if (isMuted()) {
      setPreference('baby_ting');
      playSoftTap();
      return false;
    } else {
      setPreference('silent');
      return true;
    }
  }

  return {
    PRESETS,
    getOptions: () => PRESETS,
    getSelectedId: getPreference,
    setSelectedId: setPreference,
    getPreference,
    setPreference,
    playMatchSound,
    playSoftTap,
    isMuted,
    toggleMute
  };
})();
