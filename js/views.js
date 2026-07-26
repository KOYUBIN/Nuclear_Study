/* ============================================================
   views.js — 화면(뷰) 렌더링
   각 뷰 함수는 DOM 노드를 반환합니다.
   ============================================================ */
(function () {
  "use strict";

  var esc = UI.esc, el = UI.el, MDr = MD.render;

  function subjects() { return (window.NUCLEAR_DATA && window.NUCLEAR_DATA.subjects) || []; }
  function getSubject(id) { return subjects().filter(function (s) { return s.id === id; })[0]; }
  function box(html) { var d = document.createElement("div"); d.innerHTML = html; return d; }

  // 문제·보기 텍스트용: HTML 이스케이프 후 **굵게** 만 인라인 렌더링
  function mdInline(t) { return esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>"); }

  // 중요도(상/중/하) 표시 헬퍼
  function impMeta(v) {
    if (v === "상") return { stars: "★★★", label: "필수", cls: "imp-high" };
    if (v === "하") return { stars: "★", label: "참고", cls: "imp-low" };
    return { stars: "★★", label: "중요", cls: "imp-mid" };
  }
  function impBadge(v) {
    if (!v) return "";
    var m = impMeta(v);
    return '<span class="imp ' + m.cls + '" title="중요도 ' + v + '">' + m.stars + "</span>";
  }
  function impChip(v) {
    if (!v) return "<span></span>";
    var m = impMeta(v);
    return '<span class="imp-chip ' + m.cls + '">' + m.stars + " " + m.label + "</span>";
  }
  function impRank(v) { return v === "상" ? 0 : v === "하" ? 2 : 1; }

  // 키보드 단축키: rootEl이 DOM에서 사라지면 스스로 해제
  function bindKeys(rootEl, handler) {
    function h(e) {
      if (!document.body.contains(rootEl)) { document.removeEventListener("keydown", h); return; }
      var tag = ((e.target && e.target.tagName) || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || e.metaKey || e.ctrlKey || e.altKey) return;
      handler(e);
    }
    document.addEventListener("keydown", h);
  }

  // 개념과 키워드가 겹치는 관련 문제 찾기 (이해 확인용)
  function relatedQuiz(s, c, n) {
    var toks = [];
    [c.title].concat(c.keywords || []).forEach(function (k) {
      String(k).split(/[\s·,()\/]+/).forEach(function (t) {
        t = t.replace(/[^가-힣A-Za-z0-9]/g, "");
        if (t.length >= 2) toks.push(t.toLowerCase());
      });
    });
    var scored = s.quiz.map(function (q) {
      var hay = (q.question + " " + (q.keyPoint || "")).toLowerCase();
      var score = 0;
      toks.forEach(function (t) { if (hay.indexOf(t) >= 0) score++; });
      return { q: q, score: score };
    }).filter(function (x) { return x.score > 0; });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, n).map(function (x) { return x.q; });
  }

  // 개념 페이지용 미니 확인 문제 (풀면 통계·오답노트에 반영)
  function miniQuiz(s, q) {
    var card = el("div", { class: "card", style: "margin-bottom:10px" });
    card.appendChild(box('<div style="font-weight:600;margin-bottom:10px">' + impBadge(q.importance) + ' ' + mdInline(q.question) + '</div>'));
    var choices = UI.shuffle(q.choices.map(function (t, idx) { return { t: t, correct: idx === q.answer }; }));
    var ans = 0; choices.forEach(function (c, i) { if (c.correct) ans = i; });
    var cw = el("div", { class: "choices" });
    var locked = false;
    choices.forEach(function (c, idx) {
      var b = el("button", { class: "choice" });
      b.innerHTML = '<span class="mk">' + "ABCD"[idx] + '</span><span>' + mdInline(c.t) + '</span>';
      b.addEventListener("click", function () {
        if (locked) return; locked = true;
        var right = idx === ans;
        Store.recordQuiz(s.id, q.id, right);
        Array.prototype.forEach.call(cw.children, function (ch, ci) {
          ch.disabled = true;
          if (ci === ans) ch.classList.add("correct");
          else if (ci === idx) ch.classList.add("wrong");
        });
        var exp = el("div", { class: "explain" });
        exp.innerHTML = '<div class="verdict ' + (right ? "ok" : "no") + '">' + (right ? "✓ 정답" : "✗ 오답 · 정답: " + "ABCD"[ans]) + '</div>' +
          '<div class="markdown" style="font-size:14px">' + MDr(q.explanation) + '</div>' +
          (q.keyPoint ? '<div class="key-point">💡 <b>핵심</b> ' + esc(q.keyPoint) + '</div>' : '');
        card.appendChild(exp);
      });
      cw.appendChild(b);
    });
    card.appendChild(cw);
    return card;
  }

  // 활동 히트맵 (최근 days일)
  function heatmapHtml(activity, days) {
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var cells = [];
    var start = new Date(t0.getTime() - (days - 1) * 86400000);
    for (var k = 0; k < start.getDay(); k++) cells.push('<i class="pad"></i>');
    for (var d = 0; d < days; d++) {
      var dt = new Date(start.getTime() + d * 86400000);
      var key = dt.getFullYear() + "-" + (dt.getMonth() + 1 < 10 ? "0" : "") + (dt.getMonth() + 1) + "-" + (dt.getDate() < 10 ? "0" : "") + dt.getDate();
      var n = activity[key] || 0;
      var lv = n === 0 ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4;
      cells.push('<i class="l' + lv + '" title="' + key + ' · 활동 ' + n + '회"></i>');
    }
    return '<div class="hm">' + cells.join("") + '</div>' +
      '<div class="hm-legend">적음 <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> 많음</div>';
  }

  function starBtn(kind, sid, id, cls) {
    var on = Store.isBookmarked(kind, sid, id);
    var b = el("button", { class: "icon-btn " + (cls || ""), title: on ? "북마크 해제" : "북마크", "aria-label": "북마크" }, on ? "★" : "☆");
    b.style.color = on ? "var(--gold)" : "";
    b.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var now = Store.toggleBookmark(kind, sid, id);
      b.textContent = now ? "★" : "☆";
      b.style.color = now ? "var(--gold)" : "";
      UI.toast(now ? "북마크에 추가했습니다" : "북마크를 해제했습니다");
    });
    return b;
  }

  /* ---------------- 대시보드 ---------------- */
  function dashboard() {
    var subs = subjects();
    var o = Store.overall(subs);

    var subjectCards = subs.map(function (s) {
      var st = Store.studiedCount(s.id);
      var pct = s.concepts.length ? Math.round((st / s.concepts.length) * 100) : 0;
      var due = Store.dueCountForSubject(s);
      var q = Store.quizStat(s.id);
      var acc = q.attempted ? Math.round((q.correct / q.attempted) * 100) : null;
      return (
        '<a class="subject-card" href="#/study/' + s.id + '">' +
          '<div class="sc-top">' +
            '<div class="sc-icon">' + s.icon + '</div>' +
            '<div><h3>' + esc(s.title) + '</h3>' +
            '<div class="sc-meta">개념 ' + st + '/' + s.concepts.length + ' 학습' +
            (due ? ' · <span style="color:var(--warn)">복습 ' + due + '</span>' : '') +
            (acc != null ? ' · 정답률 ' + acc + '%' : '') + '</div></div>' +
          '</div>' +
          UI.progressBar(pct) +
          '<div class="sc-counts"><span>🗂 개념 <b>' + s.concepts.length + '</b></span>' +
          '<span>🃏 카드 <b>' + s.flashcards.length + '</b></span>' +
          '<span>✏️ 문제 <b>' + s.quiz.length + '</b></span>' +
          '<span>📝 논술 <b>' + s.essays.length + '</b></span></div>' +
        '</a>'
      );
    }).join("");

    var streakTxt = o.streak.count > 0 ? o.streak.count + "일 연속" : "오늘 시작해요";

    // ----- 오늘의 학습 플랜 -----
    var t = Store.todayStats();
    var cardGoal = t.cards + o.due;           // 이미 한 것 + 남은 만기
    var conceptGoal = Math.max(3, t.concepts);
    var quizGoal = Math.max(10, t.quiz);
    var dday = Store.daysToExam();
    var remainingConcepts = o.tot.concepts - o.done.concepts;

    function planRow(ic, label, done, goal, href, cta) {
      var complete = goal > 0 && done >= goal;
      var pct = goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 100;
      return '<a class="plan-item' + (complete ? ' done' : '') + '" href="' + href + '">' +
        '<span class="pi-ic">' + (complete ? '✅' : ic) + '</span>' +
        '<span class="pi-body"><span class="pi-label">' + label + '</span>' +
        '<span class="pi-progress"><span class="progress"><span style="width:' + pct + '%"></span></span>' +
        '<b>' + done + '</b>/' + goal + '</span></span>' +
        '<span class="pi-cta">' + (complete ? '완료' : cta) + ' →</span></a>';
    }

    var ddayChip = dday != null
      ? '<span class="chip accent" style="font-size:13px">📅 ' + (dday > 0 ? 'D-' + dday : dday === 0 ? 'D-Day!' : '시험일 지남') + '</span>'
      : '';
    var paceTxt = "";
    if (dday != null && dday > 0 && remainingConcepts > 0) {
      paceTxt = '시험까지 <b>' + dday + '일</b> · 하루 개념 <b>' + Math.ceil(remainingConcepts / dday) + '개</b> + 복습이면 완주할 수 있어요.';
    } else if (dday == null) {
      paceTxt = '시험일을 설정하면 남은 기간에 맞춰 하루 학습량을 계산해 드립니다.';
    }

    var planHtml =
      '<div class="card plan-card">' +
        '<div class="plan-head">' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0;font-size:18px">🎯 오늘의 학습 플랜</h2>' + ddayChip + '</div>' +
          '<button class="btn sm ghost" id="dday-set">📅 시험일 설정</button>' +
        '</div>' +
        (paceTxt ? '<p class="plan-pace">' + paceTxt + '</p>' : '') +
        '<div class="plan-list">' +
          planRow('🔁', '만기 카드 복습', t.cards, cardGoal, '#/flashcards/review', '복습') +
          planRow('📚', '새 개념 학습', t.concepts, conceptGoal, '#/study', '학습') +
          planRow('✏️', '문제 풀이', t.quiz, quizGoal, '#/quiz/weak', '풀기') +
          (o.wrongCount ? planRow('❌', '오답 정리 (' + o.wrongCount + '문제 대기)', 0, o.wrongCount, '#/quiz/wrong', '재도전') : '') +
        '</div>' +
      '</div>';

    // ----- AI 예상 점수 / 진단 CTA (Riiid 스타일) -----
    var aiHtml = "";
    if (window.Model) {
      var aiN = Model.attemptsTotal();
      if (Model.diagDone() || aiN >= 10) {
        var aiScore = Model.predictedScore();
        var aiPass = Model.passProb(aiScore);
        var weak3 = Model.masteryReport().slice(0, 3);
        aiHtml = '<div class="card ai-card">' +
          '<div class="donut sm" style="--p:' + aiScore + '"><span class="dn-in"><b>' + aiScore + '</b><small>점</small></span></div>' +
          '<div class="ai-mid"><h2>🤖 AI 예상 점수 <span class="ai-tag">BETA</span></h2>' +
          '<p>합격선 60점 · 합격 가능성 <b>' + aiPass + '%</b> · 분석된 풀이 ' + aiN + '문항</p>' +
          '<div class="pill-row">' + weak3.map(function (r) {
            return '<a class="chip" href="#/quiz/s/' + r.s.id + '">' + r.s.icon + ' ' + esc(r.s.title) + ' <b>' + Math.round(r.mastery * 100) + '%</b></a>';
          }).join("") + '</div></div>' +
          '<a class="btn primary" href="#/quiz/adaptive">🤖 AI 추천 학습</a>' +
        '</div>';
      } else {
        aiHtml = '<div class="card ai-card">' +
          '<div class="ai-mid"><h2>🤖 AI 진단 테스트 <span class="ai-tag">BETA</span></h2>' +
          '<p>20문항(약 3분)으로 <b>예상 점수와 취약 과목</b>을 분석합니다. 이후 문제를 풀 때마다 예측이 정교해지고, AI가 지금 가장 효과적인 문제를 골라 줍니다.</p></div>' +
          '<a class="btn primary" href="#/quiz/diagnostic">진단 시작 →</a>' +
        '</div>';
      }
    }

    var html =
      '<div class="hero">' +
        '<h1>원자력기술사 합격까지, 혼자서도 충분합니다 ⚛️</h1>' +
        '<p>개념 정리 → 암기카드(간격 반복) → 객관식 자가진단 → 서술형 논술 연습의 순환으로 공부하세요. ' +
        '모든 진도와 오답은 이 브라우저에 자동 저장됩니다.</p>' +
        '<div class="hero-actions">' +
          '<a class="btn primary" href="#/quiz/adaptive">🤖 AI 추천 학습</a>' +
          '<a class="btn" href="#/flashcards/review">🔁 오늘 복습' + (o.due ? ' (' + o.due + ')' : '') + '</a>' +
          '<a class="btn" href="#/quiz/weak">🎯 약점 보완</a>' +
          '<a class="btn" href="#/study">📚 개념 이어보기</a>' +
        '</div>' +
      '</div>' +

      aiHtml +
      planHtml +

      '<div class="stat-grid">' +
        '<div class="stat"><span class="ic">📖</span><div class="k">학습한 개념</div>' +
          '<div class="v">' + o.done.concepts + '<small> / ' + o.tot.concepts + '</small></div>' +
          '<div class="sub">' + o.conceptPct + '% 완료</div></div>' +
        '<div class="stat"><span class="ic">🔁</span><div class="k">오늘 복습할 카드</div>' +
          '<div class="v">' + o.due + '</div>' +
          '<div class="sub">새 카드 ' + o.newCards + '개 대기</div></div>' +
        '<div class="stat"><span class="ic">🎯</span><div class="k">객관식 정답률</div>' +
          '<div class="v">' + (o.accuracy != null ? o.accuracy + '<small>%</small>' : '—') + '</div>' +
          '<div class="sub">' + o.quizAttempted + '문제 풀이 · 오답 ' + o.wrongCount + '</div></div>' +
        '<div class="stat"><span class="ic">🔥</span><div class="k">학습 연속일</div>' +
          '<div class="v">' + o.streak.count + '<small> 일</small></div>' +
          '<div class="sub">최고 ' + (o.streak.best || 0) + '일 · ' + streakTxt + '</div></div>' +
      '</div>' +

      '<div class="section-title">📊 과목별 학습 진도</div>' +
      '<div class="grid auto">' + subjectCards + '</div>' +

      '<div class="section-title">⚡ 바로가기</div>' +
      '<div class="mode-grid">' +
        modeCard("#/study", "📚", "개념 학습", "과목별 핵심 이론과 수식 정리") +
        modeCard("#/flashcards", "🃏", "암기 카드", "간격 반복으로 오래 기억하기") +
        modeCard("#/quiz", "✏️", "문제 풀이", "4지선다 객관식 자가진단") +
        modeCard("#/essay", "📝", "서술형 연습", "논술 답안 작성 + 모범답안 비교") +
        modeCard("#/review", "🔁", "복습·오답노트", "틀린 문제와 북마크 다시보기") +
        modeCard("#/search", "🔎", "통합 검색", "개념·문제·카드 전체 검색") +
      '</div>';

    var node = box(html);
    var db = node.querySelector("#dday-set");
    if (db) db.addEventListener("click", function (e) {
      e.preventDefault();
      var cur = Store.getExamDate() || "";
      var v = prompt("시험일을 입력하세요 (YYYY-MM-DD)\n비워두면 D-day 설정이 해제됩니다.", cur);
      if (v === null) return;
      v = v.trim();
      if (v === "") { Store.setExamDate(null); UI.toast("D-day 설정을 해제했습니다"); }
      else if (/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + "T00:00:00").getTime())) {
        Store.setExamDate(v); UI.toast("시험일 저장: " + v);
      } else { UI.toast("YYYY-MM-DD 형식으로 입력해 주세요"); return; }
      location.hash = "#/"; // 대시보드 갱신
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    return node;
  }

  function modeCard(href, ic, title, sub) {
    return '<a class="mode-card" href="' + href + '"><div class="mc-ic">' + ic + '</div>' +
      '<h3>' + esc(title) + '</h3><p>' + esc(sub) + '</p></a>';
  }

  /* ---------------- 개념: 과목 목록 ---------------- */
  function studyList() {
    var cards = subjects().map(function (s) {
      var st = Store.studiedCount(s.id);
      var pct = s.concepts.length ? Math.round((st / s.concepts.length) * 100) : 0;
      return '<a class="subject-card" href="#/study/' + s.id + '">' +
        '<div class="sc-top"><div class="sc-icon">' + s.icon + '</div>' +
        '<div><h3>' + esc(s.title) + '</h3><div class="sc-meta">' + st + '/' + s.concepts.length + ' 개념 학습</div></div></div>' +
        UI.progressBar(pct) + '</a>';
    }).join("");
    return box('<div class="page-head"><h1>📚 개념 학습</h1><p>과목을 선택해 핵심 이론과 수식을 정리하세요.</p></div>' +
      '<div class="grid auto">' + cards + '</div>');
  }

  /* ---------------- 개념: 과목별 개념 목록 ---------------- */
  function studySubject(sid) {
    var s = getSubject(sid);
    if (!s) return notFound();

    var wrap = document.createElement("div");
    wrap.appendChild(box(
      '<div class="breadcrumb"><a href="#/study">개념 학습</a> › ' + esc(s.title) + '</div>' +
      '<div class="page-head"><h1>' + s.icon + ' ' + esc(s.title) + '</h1>' +
      '<p>' + s.concepts.length + '개 개념 · ' + Store.studiedCount(s.id) + '개 학습 완료</p></div>'));

    // 중요도 필터
    var filter = "all";
    var fRow = el("div", { class: "pill-row", style: "margin-bottom:14px" });
    var listWrap = el("div", { class: "list" });

    function paintList() {
      var items = s.concepts
        .map(function (c, i) { return { c: c, i: i }; })
        .filter(function (x) { return filter === "all" || (x.c.importance || "중") === filter; });
      listWrap.innerHTML = items.map(function (x) {
        var c = x.c;
        var done = Store.isStudied(s.id, c.id);
        var bm = Store.isBookmarked("concept", s.id, c.id);
        return '<a class="list-item" href="#/study/' + s.id + '/' + c.id + '">' +
          '<span class="num">' + (x.i + 1) + '</span>' +
          '<span class="li-body"><span class="li-title">' + impBadge(c.importance) + ' ' + esc(c.title) + (bm ? ' <span style="color:var(--gold)">★</span>' : '') + '</span>' +
          '<span class="li-sub">' + (c.keywords || []).slice(0, 4).join(" · ") + '</span></span>' +
          '<span class="li-mark">' + (done ? '<span class="done-dot">●</span>' : '<span style="color:var(--text-faint)">○</span>') + '</span>' +
          '</a>';
      }).join("") || UI.empty("🔍", "해당 중요도의 개념이 없습니다", "");
    }

    [["all", "전체"], ["상", "★★★ 필수"], ["중", "★★ 중요"], ["하", "★ 참고"]].forEach(function (f) {
      var b = el("button", { class: "btn sm" + (f[0] === "all" ? " primary" : ""), text: f[1] });
      b.addEventListener("click", function () {
        filter = f[0];
        Array.prototype.forEach.call(fRow.children, function (x) { x.classList.remove("primary"); });
        b.classList.add("primary");
        paintList();
      });
      fRow.appendChild(b);
    });
    wrap.appendChild(fRow);
    paintList();
    wrap.appendChild(listWrap);
    return wrap;
  }

  /* ---------------- 개념: 상세 ---------------- */
  function studyConcept(sid, cid) {
    var s = getSubject(sid);
    if (!s) return notFound();
    var idx = -1;
    s.concepts.forEach(function (c, i) { if (c.id === cid) idx = i; });
    if (idx < 0) return notFound();
    var c = s.concepts[idx];

    var wrap = document.createElement("div");
    var kw = (c.keywords || []).map(function (k) { return '<span class="tag">' + esc(k) + '</span>'; }).join(" ");

    var head = box(
      '<div class="breadcrumb"><a href="#/study">개념 학습</a> › <a href="#/study/' + s.id + '">' + esc(s.title) + '</a> › ' + esc(c.title) + '</div>');
    wrap.appendChild(head);

    var article = el("div", { class: "concept" });
    var titleRow = el("div", { class: "quiz-meta" });
    var tWrap = el("div", { style: "display:flex;align-items:center;gap:10px;flex-wrap:wrap" });
    tWrap.appendChild(box(impChip(c.importance)).firstChild);
    tWrap.appendChild(el("h1", { text: c.title, style: "margin:0;font-size:24px;letter-spacing:-.02em" }));
    titleRow.appendChild(tWrap);
    var actions = el("div", { style: "display:flex;gap:6px" });
    actions.appendChild(starBtn("concept", s.id, c.id));
    titleRow.appendChild(actions);
    article.appendChild(titleRow);
    if (kw) article.appendChild(box('<div class="keywords pill-row">' + kw + '</div>'));
    article.appendChild(box('<div class="markdown">' + MDr(c.body) + '</div>'));

    // 이해 확인 문제 (읽은 직후 능동 회상 — 학습효율의 핵심)
    var rel = relatedQuiz(s, c, 2);
    if (rel.length) {
      article.appendChild(box('<div class="section-title" style="margin-top:26px">✅ 이해 확인 문제 <span style="font-weight:400;color:var(--text-faint)">— 방금 읽은 내용을 바로 떠올려 보세요</span></div>'));
      rel.forEach(function (q) { article.appendChild(miniQuiz(s, q)); });
    }

    // 학습 완료 토글
    var doneWrap = el("div", { style: "margin-top:22px;display:flex;gap:10px;align-items:center;flex-wrap:wrap" });
    var doneBtn = el("button", { class: "btn" });
    function paintDone() {
      var d = Store.isStudied(s.id, c.id);
      doneBtn.className = "btn " + (d ? "primary" : "");
      doneBtn.innerHTML = d ? "✓ 학습 완료" : "학습 완료로 표시";
    }
    doneBtn.addEventListener("click", function () {
      Store.setStudied(s.id, c.id, !Store.isStudied(s.id, c.id));
      paintDone();
    });
    paintDone();
    doneWrap.appendChild(doneBtn);
    article.appendChild(doneWrap);
    wrap.appendChild(article);

    // 이전/다음
    var nav = el("div", { class: "detail-nav" });
    var prev = s.concepts[idx - 1], next = s.concepts[idx + 1];
    nav.appendChild(prev
      ? box('<a class="btn ghost" href="#/study/' + s.id + '/' + prev.id + '">← ' + esc(prev.title) + '</a>').firstChild
      : el("span"));
    nav.appendChild(next
      ? box('<a class="btn ghost" href="#/study/' + s.id + '/' + next.id + '">' + esc(next.title) + ' →</a>').firstChild
      : box('<a class="btn primary" href="#/flashcards/s/' + s.id + '">🃏 이 과목 암기카드 →</a>').firstChild);
    wrap.appendChild(nav);
    window.scrollTo(0, 0);
    return wrap;
  }

  /* ---------------- 암기카드: 홈 ---------------- */
  function flashHome() {
    var subs = subjects();
    var totalDue = 0;
    subs.forEach(function (s) { totalDue += Store.dueCountForSubject(s); });

    // 7일 복습 예보
    var fc = Store.dueForecast(subs, 7);
    var fcMax = Math.max.apply(null, fc.concat([1]));
    var dayNames = ["오늘", "내일", "+2일", "+3일", "+4일", "+5일", "+6일"];
    var fcHtml = '<div class="fc-bars">' + fc.map(function (n, i) {
      var h = Math.max(4, Math.round((n / fcMax) * 46));
      return '<div class="fc-col" title="' + dayNames[i] + ' 복습 ' + n + '장">' +
        '<span class="fc-n">' + (n || "") + '</span>' +
        '<span class="fc-bar' + (i === 0 && n ? ' now' : '') + '" style="height:' + h + 'px"></span>' +
        '<span class="fc-d">' + dayNames[i] + '</span></div>';
    }).join("") + '</div>';

    var reviewCard = '<a class="mode-card" href="#/flashcards/review" style="grid-column:1/-1;border-color:var(--accent)">' +
      '<div style="display:flex;gap:18px;align-items:center;justify-content:space-between;flex-wrap:wrap">' +
      '<div><div class="mc-ic">🔁</div><h3>오늘의 복습 (전체 과목)</h3>' +
      '<p>복습 예정 카드 <b style="color:var(--accent)">' + totalDue + '</b>개 · 간격 반복(SM-2)으로 최적의 시점에 복습합니다.</p></div>' +
      fcHtml + '</div></a>';

    var decks = subs.map(function (s) {
      var due = Store.dueCountForSubject(s);
      var neu = Store.newCountForSubject(s);
      return '<a class="subject-card" href="#/flashcards/s/' + s.id + '">' +
        '<div class="sc-top"><div class="sc-icon">' + s.icon + '</div>' +
        '<div><h3>' + esc(s.title) + '</h3><div class="sc-meta">전체 ' + s.flashcards.length + '장</div></div></div>' +
        '<div class="pill-row">' +
        (due ? '<span class="chip accent">복습 ' + due + '</span>' : '') +
        (neu ? '<span class="chip">새 카드 ' + neu + '</span>' : '') +
        (!due && !neu ? '<span class="chip">✓ 모두 학습함</span>' : '') +
        '</div></a>';
    }).join("");

    return box('<div class="page-head"><h1>🃏 암기 카드</h1><p>카드를 뒤집어 답을 확인하고, 난이도를 평가하면 다음 복습 시점이 자동 조정됩니다.</p></div>' +
      '<div class="mode-grid">' + reviewCard + '</div>' +
      '<div class="section-title">과목별 덱</div>' +
      '<div class="grid auto">' + decks + '</div>');
  }

  /* ---------------- 암기카드: 덱 실행 ---------------- */
  function flashDeck(mode, sid) {
    var cards = [];
    if (mode === "review") {
      subjects().forEach(function (s) {
        s.flashcards.forEach(function (f) { if (Store.isDue(s.id, f.id)) cards.push({ s: s, c: f }); });
      });
      cards = UI.shuffle(cards);
    } else {
      var s = getSubject(sid);
      if (!s) return notFound();
      cards = s.flashcards.map(function (f) { return { s: s, c: f }; });
      cards.sort(function (a, b) {
        var order = { due: 0, "new": 1, later: 2 };
        return order[Store.cardStatus(a.s.id, a.c.id)] - order[Store.cardStatus(b.s.id, b.c.id)];
      });
    }

    var title = mode === "review" ? "오늘의 복습" : getSubject(sid).title;
    if (!cards.length) {
      return box('<div class="breadcrumb"><a href="#/flashcards">암기 카드</a> › ' + esc(title) + '</div>' +
        UI.empty("🎉", "복습할 카드가 없어요!", "지금은 예정된 복습이 없습니다. 다른 과목을 학습하거나 내일 다시 오세요.") +
        '<div style="text-align:center"><a class="btn" href="#/flashcards">덱 목록으로</a></div>');
    }

    var wrap = document.createElement("div");
    var i = 0, reviewed = 0;
    wrap.appendChild(box('<div class="breadcrumb"><a href="#/flashcards">암기 카드</a> › ' + esc(title) + '</div>'));
    var stage = el("div", { class: "flash-stage" });
    wrap.appendChild(stage);

    function render() {
      stage.innerHTML = "";
      if (i >= cards.length) {
        stage.appendChild(box(
          UI.empty("✅", "복습 완료!", reviewed + "장을 복습했습니다.") +
          '<div style="display:flex;gap:10px;justify-content:center">' +
          '<a class="btn primary" href="#/flashcards">덱 목록</a>' +
          '<a class="btn" href="#/">대시보드</a></div>'));
        Store.touchActivity();
        return;
      }
      var item = cards[i];
      var c = item.c;
      var status = Store.cardStatus(item.s.id, c.id);
      var badge = status === "new" ? '<span class="chip">새 카드</span>' : status === "due" ? '<span class="chip accent">복습</span>' : '<span class="chip">미리보기</span>';

      var prog = el("div", { class: "deck-progress" });
      prog.appendChild(box('<span>' + (i + 1) + ' / ' + cards.length + '</span>'));
      prog.appendChild(box(UI.progressBar(Math.round((i / cards.length) * 100))));
      prog.appendChild(box(badge));
      stage.appendChild(prog);

      var card = el("div", { class: "flash-card" });
      card.innerHTML =
        '<div class="flash-inner">' +
          '<div class="flash-face front"><span class="label">Q · ' + esc(item.s.title) + ' · ' + impMeta(c.importance).stars + '</span>' +
            '<div class="content">' + esc(c.front) + '</div><span class="flash-hint">카드를 눌러 정답 확인</span></div>' +
          '<div class="flash-face back"><span class="label">A</span>' +
            '<div class="content">' + MDr(c.back) + '</div></div>' +
        '</div>';
      var flipped = false;
      card.addEventListener("click", function () { flipped = !flipped; card.classList.toggle("flipped", flipped); rateRow.style.visibility = flipped ? "visible" : "hidden"; });
      stage.appendChild(card);

      var rateRow = el("div", { class: "rate-row" });
      rateRow.style.visibility = "hidden";
      [["again", "다시", "1일 후", 0], ["hard", "어려움", "", 3], ["good", "보통", "", 4], ["easy", "쉬움", "길게", 5]].forEach(function (r) {
        var b = el("button", { class: "rate-btn " + r[0] });
        b.innerHTML = r[1] + '<small>' + r[2] + '</small>';
        b.addEventListener("click", function () {
          var res = Store.reviewCard(item.s.id, c.id, r[3]);
          UI.toast("다음 복습: " + res.interval + "일 후");
          reviewed++; i++; render();
        });
        rateRow.appendChild(b);
      });
      stage.appendChild(rateRow);

      var skip = el("div", { style: "text-align:center;margin-top:14px" });
      var sb = el("button", { class: "btn ghost sm", text: "건너뛰기 →" });
      sb.addEventListener("click", function () { i++; render(); });
      skip.appendChild(sb);
      stage.appendChild(skip);
      stage.appendChild(box('<div class="kbd-hint"><kbd>Space</kbd> 뒤집기 · <kbd>1</kbd>~<kbd>4</kbd> 평가 · <kbd>S</kbd> 건너뛰기</div>'));
    }
    render();

    // 키보드 단축키
    bindKeys(stage, function (e) {
      if (e.key === " " || e.key === "Enter") {
        var fcEl = stage.querySelector(".flash-card");
        if (fcEl) { e.preventDefault(); fcEl.click(); }
      } else if (e.key >= "1" && e.key <= "4") {
        var rr = stage.querySelector(".rate-row");
        if (rr && rr.style.visibility !== "hidden") {
          var b = rr.children[+e.key - 1];
          if (b) b.click();
        }
      } else if (e.key === "s" || e.key === "S") {
        var btns = stage.querySelectorAll(".btn.ghost.sm");
        if (btns.length) btns[btns.length - 1].click();
      }
    });
    return wrap;
  }

  /* ---------------- 객관식: 홈 ---------------- */
  function quizHome() {
    var subs = subjects();
    var totalQ = 0; subs.forEach(function (s) { totalQ += s.quiz.length; });
    var wrongN = Store.wrongList().length;

    var coreN = 0;
    subs.forEach(function (s) { s.quiz.forEach(function (q) { if ((q.importance || "중") === "상") coreN++; }); });
    // 약점 과목 파악 (정답률 낮은 순)
    var weakInfo = subs.map(function (s) {
      var q = Store.quizStat(s.id);
      return { s: s, acc: q.attempted ? q.correct / q.attempted : null, att: q.attempted };
    }).filter(function (x) { return x.acc != null; }).sort(function (a, b) { return a.acc - b.acc; });
    var weakDesc = weakInfo.length
      ? '지금 가장 약한 과목: <b>' + esc(weakInfo[0].s.title) + '</b> (' + Math.round(weakInfo[0].acc * 100) + '%)'
      : '오답·약한 과목 문제를 자동으로 골라 출제';

    var aiDesc = window.Model && (Model.diagDone() || Model.attemptsTotal() >= 10)
      ? 'AI 예상 점수 <b>' + Model.predictedScore() + '점</b> · 지금 가장 효과적인 문제 추천'
      : 'AI가 실력을 추적해 적정 난이도 문제를 추천';
    var modes = '<div class="mode-grid">' +
      '<a class="mode-card" href="#/quiz/adaptive" style="border-color:var(--accent-2)"><div class="mc-ic">🤖</div><h3>AI 추천 학습</h3><p>' + aiDesc + '</p></a>' +
      '<a class="mode-card" href="#/quiz/diagnostic"><div class="mc-ic">🩻</div><h3>AI 진단 테스트</h3><p>20문항으로 예상 점수·취약 과목 분석</p></a>' +
      '<a class="mode-card" href="#/quiz/weak" style="border-color:var(--accent)"><div class="mc-ic">🎯</div><h3>약점 보완 훈련</h3><p>' + weakDesc + '</p></a>' +
      '<a class="mode-card" href="#/quiz/core" style="border-color:var(--gold)"><div class="mc-ic">⭐</div><h3>핵심만 풀기 (★★★)</h3><p>필수 중요도 문제 ' + coreN + '개 집중 공략</p></a>' +
      '<a class="mode-card" href="#/quiz/random"><div class="mc-ic">🎲</div><h3>랜덤 모의고사</h3><p>전체 과목에서 무작위 20문제</p></a>' +
      '<a class="mode-card" href="#/quiz/wrong" style="' + (wrongN ? 'border-color:var(--bad)' : '') + '"><div class="mc-ic">🔁</div><h3>오답 다시풀기</h3><p>틀린 문제 ' + wrongN + '개 재도전</p></a>' +
      '</div>';

    var list = subs.map(function (s) {
      var q = Store.quizStat(s.id);
      var acc = q.attempted ? Math.round((q.correct / q.attempted) * 100) : null;
      return '<a class="list-item" href="#/quiz/s/' + s.id + '">' +
        '<span class="sc-icon" style="width:44px;height:44px;font-size:24px">' + s.icon + '</span>' +
        '<span class="li-body"><span class="li-title">' + esc(s.title) + '</span>' +
        '<span class="li-sub">' + s.quiz.length + '문제' + (q.attempted ? ' · ' + q.attempted + '회 풀이' : '') + '</span></span>' +
        '<span class="chip' + (acc != null ? ' accent' : '') + '">' + (acc != null ? '정답률 ' + acc + '%' : '미도전') + '</span></a>';
    }).join("");

    return box('<div class="page-head"><h1>✏️ 문제 풀이</h1><p>총 ' + totalQ + '개의 4지선다 문제로 개념을 점검하세요. 정답과 상세 해설을 즉시 확인할 수 있습니다.</p></div>' +
      modes + '<div class="section-title">과목별 문제</div><div class="list">' + list + '</div>');
  }

  /* ---------------- 객관식: 실행 ---------------- */
  function quizRun(mode, sid) {
    var pool = [];
    var title;
    if (mode === "subject") {
      var s = getSubject(sid); if (!s) return notFound();
      title = s.title;
      pool = s.quiz.map(function (q) { return { s: s, q: q }; });
    } else if (mode === "random") {
      title = "랜덤 모의고사";
      subjects().forEach(function (s) { s.quiz.forEach(function (q) { pool.push({ s: s, q: q }); }); });
      pool = UI.shuffle(pool).slice(0, 20);
    } else if (mode === "core") {
      title = "핵심만 풀기 (★★★)";
      subjects().forEach(function (s) { s.quiz.forEach(function (q) { if ((q.importance || "중") === "상") pool.push({ s: s, q: q }); }); });
      pool = UI.shuffle(pool);
    } else if (mode === "weak") {
      title = "약점 보완 훈련";
      // 1) 이전에 틀린 문제 전부 + 2) 정답률 낮은 3개 과목의 문제 → 20문항
      var wrongSet = {};
      Store.wrongList().forEach(function (key) { wrongSet[key] = 1; });
      subjects().forEach(function (s) {
        s.quiz.forEach(function (q) { if (wrongSet[s.id + ":" + q.id]) pool.push({ s: s, q: q }); });
      });
      var weakSubs = subjects().map(function (s) {
        var st = Store.quizStat(s.id);
        return { s: s, acc: st.attempted ? st.correct / st.attempted : null };
      }).filter(function (x) { return x.acc != null; })
        .sort(function (a, b) { return a.acc - b.acc; })
        .slice(0, 3).map(function (x) { return x.s; });
      var extra = [];
      weakSubs.forEach(function (s) {
        s.quiz.forEach(function (q) { if (!wrongSet[s.id + ":" + q.id]) extra.push({ s: s, q: q }); });
      });
      pool = UI.shuffle(pool).concat(UI.shuffle(extra));
      if (!pool.length) { // 아직 기록이 없으면 전체에서 무작위
        subjects().forEach(function (s) { s.quiz.forEach(function (q) { pool.push({ s: s, q: q }); }); });
        pool = UI.shuffle(pool);
      }
      pool = pool.slice(0, 20);
    } else { // wrong
      title = "오답 다시풀기";
      Store.wrongList().forEach(function (key) {
        var p = key.split(":"); var sidk = p[0]; var qid = p.slice(1).join(":");
        var su = getSubject(sidk); if (!su) return;
        var qq = su.quiz.filter(function (x) { return x.id === qid; })[0];
        if (qq) pool.push({ s: su, q: qq });
      });
      pool = UI.shuffle(pool);
    }

    if (!pool.length) {
      return box('<div class="breadcrumb"><a href="#/quiz">문제 풀이</a> › ' + esc(title) + '</div>' +
        UI.empty("🎉", "풀 문제가 없어요", "오답이 없거나 문제가 준비되지 않았습니다.") +
        '<div style="text-align:center"><a class="btn" href="#/quiz">문제 목록으로</a></div>');
    }

    // 보기 순서 셔플 + 정답 인덱스 재계산
    pool = pool.map(function (item) {
      var q = item.q;
      var choices = q.choices.map(function (t, idx) { return { t: t, correct: idx === q.answer }; });
      choices = UI.shuffle(choices);
      var ans = 0; choices.forEach(function (c, i) { if (c.correct) ans = i; });
      return { s: item.s, q: q, choices: choices, answer: ans };
    });

    var wrap = document.createElement("div");
    var i = 0, correct = 0, answered = [];
    wrap.appendChild(box('<div class="breadcrumb"><a href="#/quiz">문제 풀이</a> › ' + esc(title) + '</div>'));
    var stage = el("div", { class: "quiz-stage" });
    wrap.appendChild(stage);

    function render() {
      stage.innerHTML = "";
      if (i >= pool.length) { showResult(); return; }
      var item = pool[i];

      var meta = el("div", { class: "quiz-meta" });
      meta.appendChild(box('<span>' + (i + 1) + ' / ' + pool.length + ' · ' + esc(item.s.title) + '</span>'));
      meta.appendChild(box('<span>정답 ' + correct + '</span>'));
      stage.appendChild(meta);
      stage.appendChild(box(UI.progressBar(Math.round((i / pool.length) * 100))));

      stage.appendChild(box('<div class="quiz-q">' + impBadge(item.q.importance) + ' Q' + (i + 1) + '. ' + mdInline(item.q.question) + '</div>'));

      var choicesWrap = el("div", { class: "choices" });
      var locked = false;
      item.choices.forEach(function (c, idx) {
        var btn = el("button", { class: "choice" });
        btn.innerHTML = '<span class="mk">' + "ABCD"[idx] + '</span><span>' + mdInline(c.t) + '</span>';
        btn.addEventListener("click", function () {
          if (locked) return; locked = true;
          var isRight = idx === item.answer;
          if (isRight) correct++;
          Store.recordQuiz(item.s.id, item.q.id, isRight);
          answered.push({ item: item, chosen: idx, right: isRight });
          Array.prototype.forEach.call(choicesWrap.children, function (ch, ci) {
            ch.disabled = true;
            if (ci === item.answer) ch.classList.add("correct");
            else if (ci === idx) ch.classList.add("wrong");
          });
          var exp = el("div", { class: "explain" });
          exp.innerHTML = '<div class="verdict ' + (isRight ? "ok" : "no") + '">' + (isRight ? "✓ 정답입니다" : "✗ 오답입니다 · 정답: " + "ABCD"[item.answer]) + '</div>' +
            '<div class="markdown">' + MDr(item.q.explanation) + '</div>' +
            (item.q.keyPoint ? '<div class="key-point">💡 <b>핵심</b> ' + esc(item.q.keyPoint) + '</div>' : '');
          stage.appendChild(exp);
          var nextWrap = el("div", { style: "margin-top:16px" });
          var nb = el("button", { class: "btn primary block", text: i + 1 < pool.length ? "다음 문제 →" : "결과 보기 →" });
          nb.addEventListener("click", function () { i++; render(); });
          nextWrap.appendChild(nb);
          stage.appendChild(nextWrap);
          exp.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
        choicesWrap.appendChild(btn);
      });
      stage.appendChild(choicesWrap);
      stage.appendChild(box('<div class="kbd-hint"><kbd>1</kbd>~<kbd>4</kbd> 보기 선택 · <kbd>Enter</kbd> 다음 문제</div>'));
    }

    function showResult() {
      var pct = Math.round((correct / pool.length) * 100);
      var grade = pct >= 90 ? "🏆 훌륭합니다!" : pct >= 70 ? "👍 좋아요, 조금만 더!" : pct >= 50 ? "💪 복습이 필요해요" : "📖 기초부터 다시!";
      var wrongItems = answered.filter(function (a) { return !a.right; });
      var wrongHtml = wrongItems.length ? '<div class="section-title">틀린 문제 (' + wrongItems.length + ')</div>' +
        wrongItems.map(function (a) {
          return '<div class="card" style="margin-bottom:10px"><div style="font-weight:600;margin-bottom:6px">' + impBadge(a.item.q.importance) + ' ' + mdInline(a.item.q.question) + '</div>' +
            '<div style="color:var(--good);font-size:14px">정답: ' + mdInline(a.item.choices[a.item.answer].t) + '</div>' +
            '<div class="markdown" style="font-size:14px;margin-top:6px;color:var(--text-dim)">' + MDr(a.item.q.explanation) + '</div>' +
            (a.item.q.keyPoint ? '<div class="key-point">💡 <b>핵심</b> ' + esc(a.item.q.keyPoint) + '</div>' : '') + '</div>';
        }).join("") : '<div class="card" style="text-align:center;color:var(--good)">🎉 모두 정답입니다!</div>';

      stage.innerHTML =
        '<div class="quiz-result"><div class="card"><div class="score-ring">' +
        '<div class="num">' + pct + '<small>점</small></div>' +
        '<div style="color:var(--text-dim)">' + correct + ' / ' + pool.length + ' 정답 · ' + grade + '</div></div>' +
        UI.progressBar(pct) + '</div>' + wrongHtml +
        '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
        '<button class="btn primary" id="q-retry">다시 풀기</button>' +
        '<a class="btn" href="#/quiz">다른 과목</a>' +
        '<a class="btn ghost" href="#/">대시보드</a></div></div>';
      stage.querySelector("#q-retry").addEventListener("click", function () {
        i = 0; correct = 0; answered = []; pool = UI.shuffle(pool); render();
      });
      window.scrollTo(0, 0);
    }

    render();

    // 키보드 단축키
    bindKeys(stage, function (e) {
      var idx = "1234".indexOf(e.key);
      if (idx >= 0) {
        var chs = stage.querySelectorAll(".choice");
        if (chs[idx] && !chs[idx].disabled) { e.preventDefault(); chs[idx].click(); }
      } else if (e.key === "Enter") {
        var nb = stage.querySelector(".btn.primary.block");
        if (nb) { e.preventDefault(); nb.click(); }
      }
    });
    return wrap;
  }

  /* ---------------- AI 학습 (Riiid 스타일: 진단 + 적응형 추천) ---------------- */
  function aiQuiz(mode) {
    var isDiag = mode === "diagnostic";
    var title = isDiag ? "AI 진단 테스트" : "AI 추천 학습";
    var wrap = document.createElement("div");
    wrap.appendChild(box('<div class="breadcrumb"><a href="#/quiz">문제 풀이</a> › ' + title + '</div>'));
    var stage = el("div", { class: "quiz-stage" });
    wrap.appendChild(stage);

    var total = isDiag ? 20 : 10;
    var queue = isDiag ? Model.diagnosticSet().slice(0, total) : null;
    if (isDiag && queue.length < total) total = queue.length;
    var i = 0, correct = 0;
    var scoreBefore = Model.predictedScore();

    function render() {
      stage.innerHTML = "";
      if (i >= total) { report(); return; }
      var item = isDiag ? queue[i] : Model.nextQuestion();
      if (!item) { report(); return; }
      var p = Math.round(Model.pCorrect(item.s.id, item.q) * 100);

      var meta = el("div", { class: "quiz-meta" });
      meta.appendChild(box('<span>' + (i + 1) + ' / ' + total + ' · ' + esc(item.s.title) + '</span>'));
      meta.appendChild(box('<span class="ai-chip">🤖 예상 정답률 ' + p + '%</span>'));
      stage.appendChild(meta);
      stage.appendChild(box(UI.progressBar(Math.round((i / total) * 100))));
      stage.appendChild(box('<div class="quiz-q">' + impBadge(item.q.importance) + ' Q' + (i + 1) + '. ' + mdInline(item.q.question) + '</div>'));

      var choices = UI.shuffle(item.q.choices.map(function (t, idx) { return { t: t, correct: idx === item.q.answer }; }));
      var ans = 0; choices.forEach(function (c, ci) { if (c.correct) ans = ci; });
      var cw = el("div", { class: "choices" });
      var locked = false;
      choices.forEach(function (c, idx) {
        var btn = el("button", { class: "choice" });
        btn.innerHTML = '<span class="mk">' + "ABCD"[idx] + '</span><span>' + mdInline(c.t) + '</span>';
        btn.addEventListener("click", function () {
          if (locked) return; locked = true;
          var right = idx === ans;
          if (right) correct++;
          Store.recordQuiz(item.s.id, item.q.id, right); // AI 모델도 함께 갱신
          Array.prototype.forEach.call(cw.children, function (ch, ci2) {
            ch.disabled = true;
            if (ci2 === ans) ch.classList.add("correct");
            else if (ci2 === idx) ch.classList.add("wrong");
          });
          if (isDiag) {
            // 진단은 해설 없이 빠른 템포로 진행
            setTimeout(function () { i++; render(); }, 500);
          } else {
            var exp = el("div", { class: "explain" });
            exp.innerHTML = '<div class="verdict ' + (right ? "ok" : "no") + '">' + (right ? "✓ 정답입니다" : "✗ 오답입니다 · 정답: " + "ABCD"[ans]) + '</div>' +
              '<div class="markdown">' + MDr(item.q.explanation) + '</div>' +
              (item.q.keyPoint ? '<div class="key-point">💡 <b>핵심</b> ' + esc(item.q.keyPoint) + '</div>' : '');
            stage.appendChild(exp);
            var nb = el("button", { class: "btn primary block", text: i + 1 < total ? "다음 추천 문제 →" : "리포트 보기 →" });
            nb.style.marginTop = "16px";
            nb.addEventListener("click", function () { i++; render(); });
            stage.appendChild(nb);
            exp.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        });
        cw.appendChild(btn);
      });
      stage.appendChild(cw);
      stage.appendChild(box('<div class="kbd-hint"><kbd>1</kbd>~<kbd>4</kbd> 보기 선택' + (isDiag ? '' : ' · <kbd>Enter</kbd> 다음') + '</div>'));
    }

    function report() {
      if (isDiag) Model.setDiagDone();
      var score = Model.predictedScore();
      var delta = score - scoreBefore;
      var pass = Model.passProb(score);
      var rep = Model.masteryReport();
      var bars = rep.map(function (r) {
        var pct = Math.round(r.mastery * 100);
        var weak = pct < 55;
        return '<div class="mastery-row"><span class="mr-name">' + r.s.icon + ' ' + esc(r.s.title) +
          (weak ? ' <span class="mr-weak">취약</span>' : '') + '</span>' +
          '<span class="mr-bar"><span class="progress"><span style="width:' + pct + '%"></span></span></span>' +
          '<b class="mr-pct">' + pct + '%</b></div>';
      }).join("");
      stage.innerHTML =
        '<div class="card" style="text-align:center">' +
        '<div class="donut" style="--p:' + score + '"><span class="dn-in"><b>' + score + '</b><small>점</small></span></div>' +
        '<div style="margin-top:12px;font-weight:700;font-size:17px">' + (isDiag ? '🤖 AI 진단 완료!' : '🤖 추천 학습 세션 완료!') +
        ' 예상 점수 <span style="color:var(--accent)">' + score + '점</span>' +
        (delta ? ' <span class="delta ' + (delta > 0 ? 'up' : 'down') + '">(' + (delta > 0 ? '+' : '') + delta + ')</span>' : '') + '</div>' +
        '<div style="color:var(--text-dim);font-size:13.5px;margin-top:4px">합격선 60점 기준 합격 가능성 <b>' + pass + '%</b> · 이번 세션 정답 ' + correct + '/' + total + '</div>' +
        '<p style="color:var(--text-faint);font-size:12.5px;margin:8px 0 0">문제를 풀수록 예측이 정교해집니다. 예상 점수는 학습 참고용입니다.</p>' +
        '</div>' +
        '<div class="section-title">📊 과목별 예상 숙련도 (낮은 순)</div>' +
        '<div class="card">' + bars + '</div>' +
        '<div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">' +
        (isDiag
          ? '<a class="btn primary" href="#/quiz/adaptive">🤖 AI 추천 학습 시작</a>'
          : '<button class="btn primary" id="ai-again">🤖 한 세션 더</button>') +
        (rep[0] ? '<a class="btn" href="#/study/' + rep[0].s.id + '">📚 ' + esc(rep[0].s.title) + ' 개념 보강</a>' : '') +
        '<a class="btn ghost" href="#/">대시보드</a></div>';
      var again = stage.querySelector("#ai-again");
      if (again) again.addEventListener("click", function () {
        i = 0; correct = 0; scoreBefore = Model.predictedScore(); render();
      });
      window.scrollTo(0, 0);
    }

    render();
    bindKeys(stage, function (e) {
      var idx = "1234".indexOf(e.key);
      if (idx >= 0) {
        var chs = stage.querySelectorAll(".choice");
        if (chs[idx] && !chs[idx].disabled) { e.preventDefault(); chs[idx].click(); }
      } else if (e.key === "Enter") {
        var nb = stage.querySelector(".btn.primary.block");
        if (nb) { e.preventDefault(); nb.click(); }
      }
    });
    return wrap;
  }

  /* ---------------- 서술형: 홈 ---------------- */
  function essayHome() {
    var list = subjects().map(function (s) {
      return '<a class="list-item" href="#/essay/s/' + s.id + '">' +
        '<span class="sc-icon" style="width:44px;height:44px;font-size:24px">' + s.icon + '</span>' +
        '<span class="li-body"><span class="li-title">' + esc(s.title) + '</span>' +
        '<span class="li-sub">' + s.essays.length + '개 논술 문제</span></span><span class="chip">✏️ 작성</span></a>';
    }).join("");
    return box('<div class="page-head"><h1>📝 서술형(논술) 연습</h1><p>기술사 필기는 서술형입니다. 핵심 논점을 잡아 답안을 작성하고 모범답안과 비교하세요.</p></div>' +
      '<div class="list">' + list + '</div>');
  }

  function essaySubject(sid) {
    var s = getSubject(sid);
    if (!s) return notFound();
    var items = s.essays.map(function (e, i) {
      var saved = Store.getEssay(s.id, e.id);
      var mark = saved.self ? '<span class="chip accent">평가: ' + esc(saved.self) + '</span>' : saved.text ? '<span class="chip">작성 중</span>' : '';
      return '<a class="list-item" href="#/essay/s/' + s.id + '/' + e.id + '">' +
        '<span class="num">' + (i + 1) + '</span>' +
        '<span class="li-body"><span class="li-title">' + impBadge(e.importance) + ' ' + esc(e.prompt) + '</span></span>' + mark + '</a>';
    }).join("");
    return box('<div class="breadcrumb"><a href="#/essay">서술형</a> › ' + esc(s.title) + '</div>' +
      '<div class="page-head"><h1>' + s.icon + ' ' + esc(s.title) + ' 논술</h1></div>' +
      '<div class="list">' + items + '</div>');
  }

  function essayDetail(sid, eid) {
    var s = getSubject(sid);
    if (!s) return notFound();
    var e = s.essays.filter(function (x) { return x.id === eid; })[0];
    if (!e) return notFound();
    var saved = Store.getEssay(s.id, e.id);

    var wrap = document.createElement("div");
    wrap.appendChild(box('<div class="breadcrumb"><a href="#/essay">서술형</a> › <a href="#/essay/s/' + s.id + '">' + esc(s.title) + '</a> › 문제</div>'));

    var card = el("div", { class: "concept" });
    card.appendChild(box('<div style="margin-bottom:8px">' + impChip(e.importance) + '</div>'));
    card.appendChild(box('<div class="essay-prompt">📝 ' + esc(e.prompt) + '</div>'));

    // 핵심 논점 체크리스트
    card.appendChild(box('<div class="section-title" style="margin-top:14px">✅ 답안에 담아야 할 핵심 논점</div>'));
    var kp = el("ul", { class: "keypoints" });
    (e.keypoints || []).forEach(function (p) {
      var li = el("li");
      li.innerHTML = '<span class="box"></span><span>' + esc(p) + '</span>';
      li.addEventListener("click", function () {
        li.classList.toggle("checked");
        li.querySelector(".box").textContent = li.classList.contains("checked") ? "✓" : "";
      });
      kp.appendChild(li);
    });
    card.appendChild(kp);

    // 작성 영역
    card.appendChild(box('<div class="section-title" style="margin-top:18px">✏️ 나의 답안</div>'));
    var ta = el("textarea", { class: "essay-area", placeholder: "여기에 답안을 논리적으로 작성하세요. (서론 – 본론: 정의/원리/수식/사례 – 결론)" });
    ta.value = saved.text || "";
    var wc = el("div", { class: "word-count" });
    function updateWc() { wc.textContent = "글자수 " + ta.value.replace(/\s/g, "").length + " · 자동 저장됨"; }
    ta.addEventListener("input", function () { Store.saveEssayText(s.id, e.id, ta.value); updateWc(); });
    updateWc();
    card.appendChild(ta);
    card.appendChild(wc);

    // 모범답안 토글
    var revealWrap = el("div", { style: "margin-top:16px" });
    var revealBtn = el("button", { class: "btn primary", text: "🔍 모범답안 보기" });
    var model = el("div", { style: "display:none;margin-top:14px" });
    model.appendChild(box('<div class="section-title">📘 모범답안 개요</div><div class="card"><div class="markdown">' + MDr(e.modelAnswer) + '</div></div>'));
    // 자기평가
    var selfWrap = el("div", { style: "margin-top:16px" });
    selfWrap.appendChild(box('<div class="section-title">스스로 평가</div>'));
    var selfRow = el("div", { class: "pill-row" });
    ["상", "중", "하"].forEach(function (g) {
      var b = el("button", { class: "btn sm", text: g });
      if (saved.self === g) b.classList.add("primary");
      b.addEventListener("click", function () {
        Store.setEssaySelf(s.id, e.id, g);
        Array.prototype.forEach.call(selfRow.children, function (c) { c.classList.remove("primary"); });
        b.classList.add("primary");
        UI.toast("자기평가 저장: " + g);
      });
      selfRow.appendChild(b);
    });
    selfWrap.appendChild(selfRow);
    model.appendChild(selfWrap);

    revealBtn.addEventListener("click", function () {
      var open = model.style.display === "none";
      model.style.display = open ? "block" : "none";
      revealBtn.textContent = open ? "🙈 모범답안 접기" : "🔍 모범답안 보기";
      if (open) model.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    revealWrap.appendChild(revealBtn);
    card.appendChild(revealWrap);
    card.appendChild(model);
    wrap.appendChild(card);
    window.scrollTo(0, 0);
    return wrap;
  }

  /* ---------------- 통합 검색 ---------------- */
  function search() {
    var wrap = document.createElement("div");
    wrap.appendChild(box('<div class="page-head"><h1>🔎 통합 검색</h1><p>개념·암기카드·객관식·서술형 전체에서 검색합니다.</p></div>'));
    var boxEl = el("div", { class: "search-box" });
    var input = el("input", { type: "text", placeholder: "예: DNBR, 반응도, 심층방어, ALARA …", autofocus: "true" });
    boxEl.appendChild(input);
    wrap.appendChild(boxEl);
    var results = el("div"); wrap.appendChild(results);

    function run(q) {
      q = q.trim();
      if (q.length < 1) { results.innerHTML = UI.empty("⌨️", "검색어를 입력하세요", "두 글자 이상 입력하면 더 정확해요."); return; }
      var ql = q.toLowerCase();
      var found = [];
      subjects().forEach(function (s) {
        s.concepts.forEach(function (c) {
          var hay = (c.title + " " + MD.plain(c.body) + " " + (c.keywords || []).join(" ")).toLowerCase();
          if (hay.indexOf(ql) >= 0) found.push({ kind: "concept", s: s, title: c.title, sub: MD.plain(c.body), href: "#/study/" + s.id + "/" + c.id });
        });
        s.flashcards.forEach(function (f) {
          var hay = (f.front + " " + f.back).toLowerCase();
          if (hay.indexOf(ql) >= 0) found.push({ kind: "card", s: s, title: f.front, sub: f.back, href: "#/flashcards/s/" + s.id });
        });
        s.quiz.forEach(function (qz) {
          var hay = (qz.question + " " + qz.explanation).toLowerCase();
          if (hay.indexOf(ql) >= 0) found.push({ kind: "quiz", s: s, title: MD.plain(qz.question), sub: MD.plain(qz.explanation), href: "#/quiz/s/" + s.id });
        });
        s.essays.forEach(function (e) {
          var hay = (e.prompt + " " + e.modelAnswer).toLowerCase();
          if (hay.indexOf(ql) >= 0) found.push({ kind: "essay", s: s, title: e.prompt, sub: MD.plain(e.modelAnswer), href: "#/essay/s/" + s.id + "/" + e.id });
        });
      });

      if (!found.length) { results.innerHTML = UI.empty("🔍", "검색 결과가 없어요", "'" + q + "'에 대한 결과를 찾지 못했습니다."); return; }
      var kindName = { concept: "개념", card: "카드", quiz: "문제", essay: "논술" };
      results.innerHTML = '<div style="color:var(--text-dim);font-size:13px;margin-bottom:12px">' + found.length + '개 결과</div>' +
        '<div class="list">' + found.slice(0, 60).map(function (r) {
          return '<a class="list-item" href="' + r.href + '">' +
            '<span class="result-kind ' + r.kind + '">' + kindName[r.kind] + '</span>' +
            '<span class="li-body"><span class="li-title">' + UI.highlight(r.title, q) + '</span>' +
            '<span class="li-sub">' + esc(r.s.title) + ' · ' + UI.highlight(r.sub.slice(0, 120), q) + '</span></span></a>';
        }).join("") + '</div>';
    }

    var t = null;
    input.addEventListener("input", function () { clearTimeout(t); t = setTimeout(function () { run(input.value); }, 150); });
    run("");
    setTimeout(function () { input.focus(); }, 50);
    return wrap;
  }

  /* ---------------- 복습·오답노트 ---------------- */
  function review() {
    var subs = subjects();
    var o = Store.overall(subs);

    // 오답노트
    var wrongItems = [];
    Store.wrongList().forEach(function (key) {
      var p = key.split(":"); var sidk = p[0]; var qid = p.slice(1).join(":");
      var s = getSubject(sidk); if (!s) return;
      var q = s.quiz.filter(function (x) { return x.id === qid; })[0];
      if (q) wrongItems.push({ s: s, q: q });
    });
    var wrongHtml = wrongItems.length
      ? wrongItems.map(function (w) {
        return '<div class="card" style="margin-bottom:10px">' +
          '<div style="font-size:12px;color:var(--text-faint);margin-bottom:4px">' + esc(w.s.title) + '</div>' +
          '<div style="font-weight:600;margin-bottom:8px">' + impBadge(w.q.importance) + ' ' + mdInline(w.q.question) + '</div>' +
          '<div style="color:var(--good);font-size:14px;margin-bottom:6px">정답: ' + mdInline(w.q.choices[w.q.answer]) + '</div>' +
          '<div class="markdown" style="font-size:14px;color:var(--text-dim)">' + MDr(w.q.explanation) + '</div>' +
          (w.q.keyPoint ? '<div class="key-point">💡 <b>핵심</b> ' + esc(w.q.keyPoint) + '</div>' : '') + '</div>';
      }).join("")
      : '<div class="card" style="text-align:center;color:var(--text-dim)">틀린 문제가 없습니다. 👏</div>';

    // 북마크한 개념
    var bmHtml = "";
    var bms = Store.allBookmarks().filter(function (k) { return k.indexOf("concept:") === 0; });
    if (bms.length) {
      bmHtml = '<div class="list">' + bms.map(function (k) {
        var p = k.split(":"); var s = getSubject(p[1]); if (!s) return "";
        var c = s.concepts.filter(function (x) { return x.id === p[2]; })[0]; if (!c) return "";
        return '<a class="list-item" href="#/study/' + s.id + '/' + c.id + '">' +
          '<span style="color:var(--gold)">★</span><span class="li-body"><span class="li-title">' + esc(c.title) + '</span>' +
          '<span class="li-sub">' + esc(s.title) + '</span></span></a>';
      }).join("") + '</div>';
    } else {
      bmHtml = '<div class="card" style="text-align:center;color:var(--text-dim)">북마크한 개념이 없습니다. 개념 페이지에서 ☆ 를 눌러 추가하세요.</div>';
    }

    return box(
      '<div class="page-head"><h1>🔁 복습 · 오답노트</h1><p>오늘 복습할 카드, 틀린 문제, 북마크를 한곳에서 관리하세요.</p></div>' +
      '<div class="stat-grid" style="margin-bottom:8px">' +
        '<div class="stat"><span class="ic">🔁</span><div class="k">복습 예정 카드</div><div class="v">' + o.due + '</div>' +
          '<div class="sub"><a href="#/flashcards/review">지금 복습하기 →</a></div></div>' +
        '<div class="stat"><span class="ic">❌</span><div class="k">오답 문제</div><div class="v">' + wrongItems.length + '</div>' +
          '<div class="sub">' + (wrongItems.length ? '<a href="#/quiz/wrong">다시 풀기 →</a>' : '없음') + '</div></div>' +
        '<div class="stat"><span class="ic">⭐</span><div class="k">북마크</div><div class="v">' + bms.length + '</div>' +
          '<div class="sub">개념 즐겨찾기</div></div>' +
        '<div class="stat"><span class="ic">🔥</span><div class="k">연속 학습</div><div class="v">' + o.streak.count + '<small> 일</small></div>' +
          '<div class="sub">최고 ' + (o.streak.best || 0) + '일</div></div>' +
      '</div>' +
      '<div class="section-title">📈 학습 히트맵 (최근 12주)</div>' +
      '<div class="card" style="overflow-x:auto">' + heatmapHtml(o.activity, 84) + '</div>' +
      '<div class="section-title">❌ 오답노트 (' + wrongItems.length + ')</div>' + wrongHtml +
      '<div class="section-title">⭐ 북마크한 개념 (' + bms.length + ')</div>' + bmHtml +
      '<div class="section-title">⚙️ 데이터 관리</div>' +
      '<div class="card"><p style="margin:0 0 12px;color:var(--text-dim);font-size:14px">학습 기록은 이 브라우저에 저장되며, <a href="#/account">계정 동기화</a>를 켜면 기기 간에 자동으로 이어집니다. 파일로 백업하거나 초기화할 수도 있습니다.</p>' +
      '<div class="pill-row"><button class="btn sm" id="data-export">📤 진도 내보내기</button>' +
      '<button class="btn sm" id="data-import">📥 가져오기</button>' +
      '<button class="btn sm" id="data-reset" style="border-color:var(--bad);color:var(--bad)">🗑 전체 초기화</button></div></div>'
    );
  }

  /* ---------------- 계정 · 클라우드 동기화 ---------------- */
  function account() {
    var wrap = document.createElement("div");
    wrap.appendChild(box('<div class="page-head"><h1>👤 계정 · 동기화</h1><p>계정에 진도를 저장하면 다른 기기·브라우저에서도 이어서 공부할 수 있습니다.</p></div>'));

    // 1) 동기화 미설정 → 설정 안내
    if (!window.Sync || !Sync.enabled()) {
      wrap.appendChild(box(
        '<div class="card"><h3 style="margin:0 0 10px">☁️ 클라우드 동기화 설정 (선택, 무료)</h3>' +
        '<p style="color:var(--text-dim);font-size:14px;margin:0 0 12px">이 사이트는 기본적으로 브라우저에만 진도를 저장합니다. ' +
        '<b>Supabase 무료 프로젝트</b>를 연결하면 이메일 로그인과 기기 간 동기화가 활성화됩니다. (서버 코드 불필요)</p>' +
        '<ol style="color:var(--text-dim);font-size:14px;line-height:1.9;margin:0 0 12px;padding-left:20px">' +
        '<li><a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a>에서 무료 프로젝트 생성</li>' +
        '<li>SQL Editor에서 아래 SQL 실행 (진도 테이블 + 행 단위 보안)</li>' +
        '<li>Authentication → Sign In / Up에서 <b>Email</b> 활성화 (Confirm email 끄면 가입 즉시 로그인)</li>' +
        '<li>Settings → API의 <b>Project URL</b>과 <b>anon public key</b>를 저장소의 <code>js/config.js</code>에 입력</li>' +
        '<li>git push → Vercel 자동 재배포 후 이 페이지에서 가입/로그인</li>' +
        '</ol>' +
        '<pre style="background:var(--bg-inset);border:1px solid var(--border);border-radius:10px;padding:14px;overflow-x:auto;font-size:12.5px"><code>create table public.progress (\n' +
        '  user_id uuid primary key references auth.users(id) on delete cascade,\n' +
        '  data jsonb not null,\n' +
        '  updated_at timestamptz not null default now()\n' +
        ');\n' +
        'alter table public.progress enable row level security;\n' +
        'create policy "own row" on public.progress\n' +
        '  for all using (auth.uid() = user_id)\n' +
        '  with check (auth.uid() = user_id);</code></pre>' +
        '<p style="color:var(--text-faint);font-size:12.5px;margin:10px 0 0">anon key는 공개되어도 되는 키이며, 위 RLS 정책으로 각 사용자는 자신의 진도만 읽고 쓸 수 있습니다.</p>' +
        '</div>' +
        '<div class="section-title">지금도 가능한 백업</div>' +
        '<div class="card"><p style="margin:0;color:var(--text-dim);font-size:14px"><a href="#/review">복습·오답노트 → 데이터 관리</a>에서 진도를 JSON 파일로 내보내고 다른 기기에서 가져올 수 있습니다.</p></div>'
      ));
      return wrap;
    }

    var card = el("div", { class: "card" });
    wrap.appendChild(card);

    function fmtTime(ts) {
      if (!ts) return "아직 없음";
      var d = new Date(ts);
      return d.getHours() + ":" + (d.getMinutes() < 10 ? "0" : "") + d.getMinutes() + ":" + (d.getSeconds() < 10 ? "0" : "") + d.getSeconds();
    }

    function paint() {
      var u = Sync.user();
      var st = Sync.state();
      card.innerHTML = "";

      // 2) 로그인됨 → 상태/동기화 관리
      if (u) {
        var statTxt = st.status === "syncing" ? "⏳ 동기화 중…"
          : st.status === "error" ? '<span style="color:var(--bad)">⚠️ 오류: ' + esc(st.lastError || "") + "</span>"
          : st.status === "synced" ? '<span style="color:var(--good)">✓ 동기화됨</span> · 마지막 ' + fmtTime(st.lastSyncAt)
          : "대기 중";
        card.appendChild(box(
          '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:6px">' +
          '<h3 style="margin:0">☁️ ' + esc(u.email || "") + '</h3><span class="chip accent">로그인됨</span></div>' +
          '<p style="color:var(--text-dim);font-size:14px;margin:0 0 4px">학습 기록이 변경되면 몇 초 후 자동으로 계정에 저장되고, 접속 시 최신 진도를 자동으로 불러옵니다.</p>' +
          '<p style="font-size:13.5px;margin:0 0 14px">' + statTxt + '</p>'
        ));
        var row = el("div", { class: "pill-row" });
        var upBtn = el("button", { class: "btn sm", text: "📤 지금 올리기" });
        upBtn.addEventListener("click", function () {
          Sync.push().then(function () { UI.toast("계정에 저장했습니다"); })
            .catch(function (e) { UI.toast("업로드 실패: " + e.message); });
        });
        var downBtn = el("button", { class: "btn sm", text: "📥 클라우드에서 가져오기" });
        downBtn.addEventListener("click", function () {
          if (!confirm("클라우드에 저장된 진도로 이 기기의 진도를 덮어씁니다. 계속할까요?")) return;
          Sync.pullApply().then(function (had) {
            UI.toast(had ? "클라우드 진도를 불러왔습니다" : "클라우드에 저장된 진도가 아직 없습니다");
          }).catch(function (e) { UI.toast("가져오기 실패: " + e.message); });
        });
        var outBtn = el("button", { class: "btn sm ghost", text: "로그아웃" });
        outBtn.addEventListener("click", function () {
          Sync.signOut(); UI.toast("로그아웃했습니다"); paint();
        });
        row.appendChild(upBtn); row.appendChild(downBtn); row.appendChild(outBtn);
        card.appendChild(row);
        return;
      }

      // 3) 로그아웃 상태 → 로그인/가입 폼
      card.appendChild(box('<h3 style="margin:0 0 4px">☁️ 로그인 / 가입</h3>' +
        '<p style="color:var(--text-dim);font-size:14px;margin:0 0 14px">이메일 계정으로 로그인하면 이 기기의 진도가 계정에 저장됩니다.</p>'));
      var form = el("div", { class: "auth-form" });
      var email = el("input", { type: "email", placeholder: "이메일", autocomplete: "email" });
      var pw = el("input", { type: "password", placeholder: "비밀번호 (6자 이상)", autocomplete: "current-password" });
      var msg = el("div", { class: "auth-msg" });
      var btnRow = el("div", { class: "pill-row", style: "margin-top:4px" });
      var loginBtn = el("button", { class: "btn primary sm", text: "로그인" });
      var joinBtn = el("button", { class: "btn sm", text: "가입하기" });

      function busy(b) { loginBtn.disabled = joinBtn.disabled = b; }
      function showMsg(t, isErr) {
        msg.innerHTML = '<span style="color:var(--' + (isErr ? "bad" : "good") + ')">' + esc(t) + "</span>";
      }
      function afterLogin() {
        UI.toast("로그인했습니다");
        Sync.init().then(function () { paint(); });
        paint();
      }
      loginBtn.addEventListener("click", function () {
        if (!email.value || !pw.value) { showMsg("이메일과 비밀번호를 입력하세요", true); return; }
        busy(true); showMsg("로그인 중…");
        Sync.signIn(email.value.trim(), pw.value)
          .then(afterLogin)
          .catch(function (e) { busy(false); showMsg("로그인 실패: " + e.message, true); });
      });
      joinBtn.addEventListener("click", function () {
        if (!email.value || pw.value.length < 6) { showMsg("이메일과 6자 이상 비밀번호를 입력하세요", true); return; }
        busy(true); showMsg("가입 중…");
        Sync.signUp(email.value.trim(), pw.value)
          .then(function (r) {
            if (r.needConfirm) { busy(false); showMsg("확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인하세요."); }
            else afterLogin();
          })
          .catch(function (e) { busy(false); showMsg("가입 실패: " + e.message, true); });
      });
      pw.addEventListener("keydown", function (e) { if (e.key === "Enter") loginBtn.click(); });

      form.appendChild(email); form.appendChild(pw);
      btnRow.appendChild(loginBtn); btnRow.appendChild(joinBtn);
      form.appendChild(btnRow); form.appendChild(msg);
      card.appendChild(form);
    }

    paint();
    Sync.onChange(function () {
      // 화면에 계정 카드가 남아 있을 때만 갱신
      if (document.body.contains(card)) paint();
    });
    return wrap;
  }

  function notFound() {
    return box(UI.empty("🧭", "페이지를 찾을 수 없어요", "주소를 확인하거나 대시보드로 돌아가세요.") +
      '<div style="text-align:center"><a class="btn primary" href="#/">대시보드로</a></div>');
  }

  window.Views = {
    dashboard: dashboard,
    studyList: studyList, studySubject: studySubject, studyConcept: studyConcept,
    flashHome: flashHome, flashDeck: flashDeck,
    quizHome: quizHome, quizRun: quizRun, aiQuiz: aiQuiz,
    essayHome: essayHome, essaySubject: essaySubject, essayDetail: essayDetail,
    search: search, review: review, account: account, notFound: notFound
  };
})();
