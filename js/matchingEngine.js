/**
 * matchingEngine.js — לוגיקת המאץ׳ הטהורה (מופרדת לחלוטין מהממשק ומהנתונים)
 *
 * כללים:
 * 1. ארבעה סוגי חלונות: need (צריכה עזרה), offer (יכולה לעזור), cowork (לעבוד יחד), social (מפגש־קפה).
 * 2. חפיפה מינימלית של 60 דקות בין need ל-offer או בין שני cowork של אימהות שונות.
 * 3. מאץ׳ נסגר רק כששני הצדדים לוחצים "מתאים לי".
 * 4. חלון שנסגר במאץ׳ מאושר מסומן "סגור" בלוח ולא מייצר הצעות פתוחות נוספות.
 */

const MatchingEngine = {
  getMatchId(slotIdA, slotIdB) {
    return [slotIdA, slotIdB].sort().join('__');
  },

  computeOverlap(slotA, slotB) {
    if (slotA.momId === slotB.momId) return null;
    if (slotA.weekKey !== slotB.weekKey) return null;
    if (slotA.dayIndex !== slotB.dayIndex) return null;

    const isNeedOffer =
      (slotA.type === 'need' && slotB.type === 'offer') ||
      (slotA.type === 'offer' && slotB.type === 'need');
    const isCowork = slotA.type === 'cowork' && slotB.type === 'cowork';
    const isSocial = slotA.type === 'social' && slotB.type === 'social';

    if (!isNeedOffer && !isCowork && !isSocial) return null;

    const startA = AppUtils.timeToMinutes(slotA.startTime);
    const endA = AppUtils.timeToMinutes(slotA.endTime);
    const startB = AppUtils.timeToMinutes(slotB.startTime);
    const endB = AppUtils.timeToMinutes(slotB.endTime);

    const overlapStart = Math.max(startA, startB);
    const overlapEnd = Math.min(endA, endB);
    const overlapMinutes = overlapEnd - overlapStart;

    if (overlapMinutes < AppConfig.MIN_OVERLAP_MINUTES) return null;

    return {
      startTime: AppUtils.minutesToTime(overlapStart),
      endTime: AppUtils.minutesToTime(overlapEnd),
      durationMinutes: overlapMinutes,
      kind: isSocial ? 'social' : isCowork ? 'cowork' : 'help'
    };
  },

  evaluateWeek(weekSlots, matchDecisions) {
    const rawPairs = [];

    for (let i = 0; i < weekSlots.length; i++) {
      for (let j = i + 1; j < weekSlots.length; j++) {
        const slotA = weekSlots[i];
        const slotB = weekSlots[j];
        const overlap = this.computeOverlap(slotA, slotB);
        if (!overlap) continue;

        const matchId = this.getMatchId(slotA.id, slotB.id);
        const decision = matchDecisions[matchId] || { approvals: [], skippedBy: [], joinedMomIds: [] };
        const approvals = decision.approvals || [];
        const joinedMomIds = Array.isArray(decision.joinedMomIds) ? decision.joinedMomIds : [];
        const isConfirmed =
          approvals.includes(slotA.momId) && approvals.includes(slotB.momId);
        const participantMomIds = Array.from(
          new Set([slotA.momId, slotB.momId, ...(isConfirmed ? joinedMomIds : [])])
        );

        rawPairs.push({
          id: matchId,
          slotA,
          slotB,
          weekKey: slotA.weekKey,
          dayIndex: slotA.dayIndex,
          overlap,
          approvals,
          skippedBy: decision.skippedBy || [],
          joinedMomIds: isConfirmed ? joinedMomIds : [],
          participantMomIds,
          status: isConfirmed ? 'confirmed' : 'pending'
        });
      }
    }

    const closedSlotIds = new Set();
    rawPairs
      .filter((m) => m.status === 'confirmed')
      .forEach((m) => {
        closedSlotIds.add(m.slotA.id);
        closedSlotIds.add(m.slotB.id);
      });

    const activeMatches = rawPairs.filter((m) => {
      if (m.status === 'confirmed') return true;
      return !closedSlotIds.has(m.slotA.id) && !closedSlotIds.has(m.slotB.id);
    });

    activeMatches.sort((a, b) => {
      if (a.dayIndex !== b.dayIndex) return a.dayIndex - b.dayIndex;
      return (
        AppUtils.timeToMinutes(a.overlap.startTime) -
        AppUtils.timeToMinutes(b.overlap.startTime)
      );
    });

    return {
      matches: activeMatches,
      closedSlotIds
    };
  },

  forMom(match, currentMomId) {
    const isA = match.slotA.momId === currentMomId;
    const isB = match.slotB.momId === currentMomId;
    const isJoinedExtra =
      !isA && !isB && Array.isArray(match.joinedMomIds) && match.joinedMomIds.includes(currentMomId);
    if (!isA && !isB && !isJoinedExtra) return null;

    const otherMomIds = (match.participantMomIds || []).filter((id) => id !== currentMomId);

    if (isJoinedExtra) {
      let roleSummary = 'עבודה משותפת';
      if (match.overlap.kind === 'social') {
        roleSummary = 'מפגש חברתי / קפה ☕';
      } else if (match.overlap.kind === 'help') {
        roleSummary = 'עזרה הדדית';
      }
      return {
        ...match,
        mySlot: null,
        otherSlot: match.slotA,
        otherMomId: match.slotA.momId,
        otherMomIds,
        iApproved: true,
        otherApproved: true,
        iSkipped: false,
        isJoinedExtra: true,
        roleSummary: `${roleSummary} · הצטרפת למאץ׳`
      };
    }

    const mySlot = isA ? match.slotA : match.slotB;
    const otherSlot = isA ? match.slotB : match.slotA;
    const iApproved = match.approvals.includes(currentMomId);
    const otherApproved = match.approvals.includes(otherSlot.momId);
    const iSkipped = match.skippedBy.includes(currentMomId);

    let roleSummary = 'עבודה משותפת';
    if (mySlot.type === 'social' && otherSlot.type === 'social') {
      roleSummary = 'מפגש חברתי / קפה ☕';
    } else if (mySlot.type === 'need' && otherSlot.type === 'offer') {
      roleSummary = 'עזרה עם התינוק שלך';
    } else if (mySlot.type === 'offer' && otherSlot.type === 'need') {
      roleSummary = 'את עוזרת עם התינוק שלה';
    }

    return {
      ...match,
      mySlot,
      otherSlot,
      otherMomId: otherSlot.momId,
      otherMomIds,
      iApproved,
      otherApproved,
      iSkipped,
      isJoinedExtra: false,
      roleSummary
    };
  }
};
