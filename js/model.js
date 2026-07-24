/* ============================================================
   model.js — Riiid(산타토익) 스타일 적응형 학습 모델
   Elo/IRT(1모수) 기반 지식 추적(Knowledge Tracing):
   - 과목별 능력치 θ, 문항별 난이도 b를 답안마다 갱신
   - 정답 확률 P = 1/(1+e^-(θ-b)) 로
     예상 점수·합격 가능성·취약 과목·추천 문제를 계산
   모든 답안(일반 퀴즈·이해확인·진단·추천학습)이 Store.recordQuiz를
   거치므로 자동으로 모델에 반영됩니다.
   ============================================================ */
(function () {
  "use strict";

  function data() { return (window.NUCLEAR_DATA && window.NUCLEAR_DATA.subjects) || []; }
  function st() { return Store.getModelState(); }
  function itemKey(sid, qid) { return sid + ":" + qid; }

  // 중요도 기반 난이도 사전값: 필수(빈출)는 비교적 익숙, 참고(심화)는 어려움
  function priorB(imp) { return imp === "상" ? -0.2 : imp === "하" ? 0.3 : 0; }

  function getItem(sid, q) {
    var m = st();
    var k = itemKey(sid, q.id);
    if (!m.items[k]) m.items[k] = { b: priorB(q.importance), n: 0 };
    return m.items[k];
  }

  function theta(sid) { return st().theta[sid] || 0; }

  function pCorrect(sid, q) {
    var it = getItem(sid, q);
    return 1 / (1 + Math.exp(-(theta(sid) - it.b)));
  }

  // 답안 반영: 능력치·난이도 Elo 갱신 (학습률은 시도 수에 따라 감소)
  function onAnswer(sid, qid, correct) {
    var s = null, q = null;
    data().forEach(function (x) { if (x.id === sid) s = x; });
    if (!s) return;
    s.quiz.forEach(function (x) { if (x.id === qid) q = x; });
    if (!q) return;
    var m = st();
    var it = getItem(sid, q);
    var p = 1 / (1 + Math.exp(-((m.theta[sid] || 0) - it.b)));
    var nU = m.n[sid] || 0;
    var kU = Math.max(0.12, 0.4 / (1 + 0.05 * nU));
    var kI = Math.max(0.05, 0.2 / (1 + 0.1 * it.n));
    var y = correct ? 1 : 0;
    m.theta[sid] = (m.theta[sid] || 0) + kU * (y - p);
    it.b += kI * (p - y);
    it.n += 1;
    m.n[sid] = nU + 1;
    m.total = (m.total || 0) + 1;
    m.seen.push(itemKey(sid, qid));
    if (m.seen.length > 30) m.seen.shift();
    Store.saveModelState();
  }

  function subjectMastery(s) {
    if (!s.quiz.length) return 0.5;
    var sum = 0;
    s.quiz.forEach(function (q) { sum += pCorrect(s.id, q); });
    return sum / s.quiz.length;
  }

  // 예상 점수(0~100): 전체 문항 정답 확률의 평균
  function predictedScore() {
    var sum = 0, n = 0;
    data().forEach(function (s) {
      s.quiz.forEach(function (q) { sum += pCorrect(s.id, q); n++; });
    });
    return n ? Math.round((sum / n) * 100) : 50;
  }

  // 합격 가능성(%): 합격선 60점 기준 로지스틱 근사
  function passProb(score) {
    return Math.round(100 / (1 + Math.exp(-(score - 60) / 6)));
  }

  // 과목별 숙련도 리포트 (낮은 순)
  function masteryReport() {
    var m = st();
    return data().map(function (s) {
      return { s: s, mastery: subjectMastery(s), attempts: m.n[s.id] || 0 };
    }).sort(function (a, b) { return a.mastery - b.mastery; });
  }

  function attemptsTotal() { return st().total || 0; }
  function diagDone() { return !!st().diagDone; }
  function setDiagDone() { st().diagDone = true; Store.saveModelState(); }

  // 진단 테스트 세트: 과목당 2문항 — 중간 난이도, 상/중 중요도 우선
  function diagnosticSet() {
    var out = [];
    data().forEach(function (s) {
      var cand = s.quiz.map(function (q) {
        return { s: s, q: q, b: getItem(s.id, q).b, low: (q.importance || "중") === "하" ? 1 : 0 };
      });
      cand.sort(function (a, b) {
        if (a.low !== b.low) return a.low - b.low;
        return Math.abs(a.b) - Math.abs(b.b);
      });
      cand.slice(0, 2).forEach(function (x) { out.push({ s: x.s, q: x.q }); });
    });
    return UI.shuffle(out);
  }

  // 적응형 추천: 정답 확률 0.65 부근(학습 효율 최대) + 취약과목·오답·빈출 가중
  function nextQuestion() {
    var m = st();
    var recent = {};
    (m.seen || []).forEach(function (k) { recent[k] = 1; });
    var best = null, bestW = -Infinity;
    data().forEach(function (s) {
      var mast = subjectMastery(s);
      s.quiz.forEach(function (q) {
        if (recent[itemKey(s.id, q.id)]) return;
        var p = pCorrect(s.id, q);
        var w = 1 - Math.abs(p - 0.65) * 2;             // 적정 난이도(정보량 최대)
        w += (1 - mast) * 0.5;                          // 취약 과목 가중
        if (Store.isWrong(s.id, q.id)) w += 0.6;        // 이전 오답 우선
        if ((q.importance || "중") === "상") w += 0.15; // 빈출 가중
        w += Math.random() * 0.15;                      // 탐색 랜덤
        if (w > bestW) { bestW = w; best = { s: s, q: q }; }
      });
    });
    return best;
  }

  window.Model = {
    onAnswer: onAnswer, pCorrect: pCorrect,
    predictedScore: predictedScore, passProb: passProb,
    masteryReport: masteryReport, subjectMastery: subjectMastery,
    attemptsTotal: attemptsTotal, diagDone: diagDone, setDiagDone: setDiagDone,
    diagnosticSet: diagnosticSet, nextQuestion: nextQuestion
  };
})();
