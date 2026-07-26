/* ============================================================
   store.js — 학습 진도/상태 저장 (localStorage)
   - 개념 학습 여부, 북마크
   - 암기카드 간격반복(SM-2)
   - 객관식 통계 및 오답노트
   - 서술형 초안 및 자기평가
   - 학습 연속일(streak)
   ============================================================ */
(function () {
  "use strict";

  var KEY = "nps.v1";
  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      studied: {},        // "sid:cid": true
      bookmarks: {},      // "concept:sid:cid": true
      srs: {},            // "sid:cardId": { ef, interval, reps, due, lastQ }
      quiz: {},           // sid: { attempted, correct }
      wrong: {},          // "sid:qid": { count, ts }
      essays: {},         // "sid:eid": { text, self }
      streak: { last: null, count: 0, best: 0 },
      activity: {},       // "YYYY-MM-DD": count
      today: { date: null, cards: 0, quiz: 0, concepts: 0 }, // 오늘의 학습 플랜 진행량
      settings: { theme: "dark" }
    };
  }

  var saveTimer = null;
  function save() {
    if (saveTimer) return;
    saveTimer = setTimeout(function () {
      saveTimer = null;
      state.updatedAt = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
      if (window.Sync) window.Sync.markDirty();
    }, 120);
  }
  function saveNow() {
    state.updatedAt = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    if (window.Sync) window.Sync.markDirty();
  }
  function getUpdatedAt() { return state.updatedAt || 0; }

  // ---------- 날짜 유틸 ----------
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function startOfToday() {
    var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime();
  }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }

  // ---------- 활동/연속일 ----------
  function touchActivity() {
    var t = todayStr();
    state.activity[t] = (state.activity[t] || 0) + 1;
    var last = state.streak.last;
    if (last !== t) {
      if (last) {
        var diff = daysBetween(new Date(last + "T00:00:00").getTime(), new Date(t + "T00:00:00").getTime());
        state.streak.count = diff === 1 ? state.streak.count + 1 : 1;
      } else {
        state.streak.count = 1;
      }
      state.streak.last = t;
      state.streak.best = Math.max(state.streak.best || 0, state.streak.count);
    }
    save();
  }

  // ---------- 오늘의 학습 플랜 진행량 ----------
  function ensureToday() {
    var t = todayStr();
    if (!state.today || state.today.date !== t) state.today = { date: t, cards: 0, quiz: 0, concepts: 0 };
  }
  function todayStats() {
    ensureToday();
    return { cards: state.today.cards, quiz: state.today.quiz, concepts: state.today.concepts };
  }

  // ---------- 시험 D-day ----------
  function getExamDate() { return (state.settings && state.settings.examDate) || null; }
  function setExamDate(d) {
    state.settings = state.settings || {};
    state.settings.examDate = d || null;
    saveNow();
  }
  function daysToExam() {
    var d = getExamDate();
    if (!d) return null;
    var diff = Math.ceil((new Date(d + "T00:00:00").getTime() - startOfToday()) / 86400000);
    return diff;
  }

  // ---------- 복습 예보 (앞으로 N일간 만기 카드 수) ----------
  function dueForecast(subjectsArr, days) {
    var counts = [];
    for (var i = 0; i < days; i++) counts.push(0);
    var t0 = startOfToday();
    subjectsArr.forEach(function (s) {
      s.flashcards.forEach(function (f) {
        var c = getCard(s.id, f.id);
        if (!c) return; // 새 카드는 일정에 없음
        var off = Math.max(0, Math.round((c.due - t0) / 86400000));
        if (off < days) counts[off]++;
      });
    });
    return counts;
  }

  // ---------- 개념 학습 ----------
  function conceptKey(sid, cid) { return sid + ":" + cid; }
  function isStudied(sid, cid) { return !!state.studied[conceptKey(sid, cid)]; }
  function setStudied(sid, cid, v) {
    var k = conceptKey(sid, cid);
    if (v) {
      if (!state.studied[k]) { ensureToday(); state.today.concepts += 1; }
      state.studied[k] = true; touchActivity();
    }
    else delete state.studied[k];
    save();
  }
  function studiedCount(sid) {
    var n = 0, p = sid + ":";
    for (var k in state.studied) if (k.indexOf(p) === 0) n++;
    return n;
  }

  // ---------- 북마크 ----------
  function bmKey(kind, sid, id) { return kind + ":" + sid + ":" + id; }
  function isBookmarked(kind, sid, id) { return !!state.bookmarks[bmKey(kind, sid, id)]; }
  function toggleBookmark(kind, sid, id) {
    var k = bmKey(kind, sid, id);
    if (state.bookmarks[k]) delete state.bookmarks[k];
    else state.bookmarks[k] = true;
    save();
    return !!state.bookmarks[k];
  }
  function allBookmarks() { return Object.keys(state.bookmarks); }

  // ---------- 간격 반복 (SM-2) ----------
  // quality: 0=again, 3=hard, 4=good, 5=easy
  function srsKey(sid, id) { return sid + ":" + id; }
  function getCard(sid, id) { return state.srs[srsKey(sid, id)] || null; }
  function isDue(sid, id) {
    var c = getCard(sid, id);
    if (!c) return true; // 새 카드
    return c.due <= startOfToday();
  }
  function cardStatus(sid, id) {
    var c = getCard(sid, id);
    if (!c) return "new";
    if (c.due <= startOfToday()) return "due";
    return "later";
  }
  function reviewCard(sid, id, quality) {
    var k = srsKey(sid, id);
    var c = state.srs[k] || { ef: 2.5, interval: 0, reps: 0, due: 0, lastQ: 0 };
    if (quality < 3) {
      c.reps = 0;
      c.interval = 1;
    } else {
      c.reps += 1;
      if (c.reps === 1) c.interval = 1;
      else if (c.reps === 2) c.interval = 6;
      else c.interval = Math.round(c.interval * c.ef);
      c.ef = c.ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
      if (c.ef < 1.3) c.ef = 1.3;
    }
    c.lastQ = quality;
    c.due = startOfToday() + c.interval * 86400000;
    state.srs[k] = c;
    ensureToday(); state.today.cards += 1;
    touchActivity();
    save();
    return c;
  }
  function dueCountForSubject(subject) {
    var n = 0;
    subject.flashcards.forEach(function (f) { if (isDue(subject.id, f.id)) n++; });
    return n;
  }
  function newCountForSubject(subject) {
    var n = 0;
    subject.flashcards.forEach(function (f) { if (!getCard(subject.id, f.id)) n++; });
    return n;
  }

  // ---------- 객관식 ----------
  function recordQuiz(sid, qid, correct) {
    var q = state.quiz[sid] || { attempted: 0, correct: 0 };
    q.attempted += 1;
    ensureToday(); state.today.quiz += 1;
    if (correct) q.correct += 1;
    state.quiz[sid] = q;
    var wk = sid + ":" + qid;
    if (correct) { delete state.wrong[wk]; }
    else {
      var w = state.wrong[wk] || { count: 0 };
      w.count += 1; w.ts = Date.now();
      state.wrong[wk] = w;
    }
    touchActivity();
    save();
    // AI 지식추적 모델 갱신 (model.js가 로드된 경우)
    if (window.Model) window.Model.onAnswer(sid, qid, correct);
  }
  function quizStat(sid) { return state.quiz[sid] || { attempted: 0, correct: 0 }; }
  function wrongList() { return Object.keys(state.wrong); }
  function isWrong(sid, qid) { return !!state.wrong[sid + ":" + qid]; }
  function clearWrong(sid, qid) { delete state.wrong[sid + ":" + qid]; save(); }

  // ---------- 서술형 ----------
  function essayKey(sid, eid) { return sid + ":" + eid; }
  function getEssay(sid, eid) { return state.essays[essayKey(sid, eid)] || { text: "", self: null }; }
  function saveEssayText(sid, eid, text) {
    var k = essayKey(sid, eid);
    var e = state.essays[k] || {};
    e.text = text;
    state.essays[k] = e;
    save();
  }
  function setEssaySelf(sid, eid, score) {
    var k = essayKey(sid, eid);
    var e = state.essays[k] || { text: "" };
    e.self = score;
    state.essays[k] = e;
    touchActivity();
    save();
  }

  // ---------- AI 모델 상태 (model.js에서 사용, 백업/복원에 포함됨) ----------
  function getModelState() {
    if (!state.model) state.model = { theta: {}, items: {}, n: {}, seen: [], total: 0, diagDone: false };
    if (!state.model.seen) state.model.seen = [];
    return state.model;
  }
  function saveModelState() { save(); }

  // ---------- 설정 ----------
  function getTheme() { return (state.settings && state.settings.theme) || "dark"; }
  function setTheme(t) { state.settings.theme = t; saveNow(); }

  // ---------- 전체 통계 ----------
  function overall(subjects) {
    var tot = { concepts: 0, cards: 0, quiz: 0, essays: 0 };
    var done = { concepts: 0, cardsSeen: 0 };
    var due = 0, newCards = 0;
    var qAtt = 0, qCor = 0;
    subjects.forEach(function (s) {
      tot.concepts += s.concepts.length;
      tot.cards += s.flashcards.length;
      tot.quiz += s.quiz.length;
      tot.essays += s.essays.length;
      done.concepts += studiedCount(s.id);
      s.flashcards.forEach(function (f) {
        if (getCard(s.id, f.id)) done.cardsSeen++;
        if (isDue(s.id, f.id)) due++;
        if (!getCard(s.id, f.id)) newCards++;
      });
      var q = quizStat(s.id);
      qAtt += q.attempted; qCor += q.correct;
    });
    return {
      tot: tot, done: done, due: due, newCards: newCards,
      quizAttempted: qAtt, quizCorrect: qCor,
      accuracy: qAtt ? Math.round((qCor / qAtt) * 100) : null,
      conceptPct: tot.concepts ? Math.round((done.concepts / tot.concepts) * 100) : 0,
      cardPct: tot.cards ? Math.round((done.cardsSeen / tot.cards) * 100) : 0,
      streak: state.streak,
      wrongCount: Object.keys(state.wrong).length,
      bookmarkCount: Object.keys(state.bookmarks).length,
      activity: state.activity
    };
  }

  function resetAll() {
    if (typeof localStorage !== "undefined") localStorage.removeItem(KEY);
    state = load();
  }
  function exportData() { return JSON.stringify(state, null, 2); }
  function importData(json) {
    try { state = JSON.parse(json); saveNow(); return true; } catch (e) { return false; }
  }

  window.Store = {
    todayStr: todayStr,
    isStudied: isStudied, setStudied: setStudied, studiedCount: studiedCount,
    isBookmarked: isBookmarked, toggleBookmark: toggleBookmark, allBookmarks: allBookmarks,
    getCard: getCard, isDue: isDue, cardStatus: cardStatus, reviewCard: reviewCard,
    dueCountForSubject: dueCountForSubject, newCountForSubject: newCountForSubject,
    recordQuiz: recordQuiz, quizStat: quizStat, wrongList: wrongList, isWrong: isWrong, clearWrong: clearWrong,
    getEssay: getEssay, saveEssayText: saveEssayText, setEssaySelf: setEssaySelf,
    getTheme: getTheme, setTheme: setTheme,
    getModelState: getModelState, saveModelState: saveModelState, getUpdatedAt: getUpdatedAt,
    todayStats: todayStats, getExamDate: getExamDate, setExamDate: setExamDate, daysToExam: daysToExam,
    dueForecast: dueForecast,
    overall: overall, touchActivity: touchActivity,
    resetAll: resetAll, exportData: exportData, importData: importData
  };
})();
