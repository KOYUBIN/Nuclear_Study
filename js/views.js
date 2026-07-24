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

    var html =
      '<div class="hero">' +
        '<h1>원자력기술사 합격까지, 혼자서도 충분합니다 ⚛️</h1>' +
        '<p>개념 정리 → 암기카드(간격 반복) → 객관식 자가진단 → 서술형 논술 연습의 순환으로 공부하세요. ' +
        '모든 진도와 오답은 이 브라우저에 자동 저장됩니다.</p>' +
        '<div class="hero-actions">' +
          '<a class="btn primary" href="#/flashcards/review">🔁 오늘 복습 시작' + (o.due ? ' (' + o.due + ')' : '') + '</a>' +
          '<a class="btn" href="#/study">📚 개념 이어보기</a>' +
          '<a class="btn" href="#/quiz/random">🎲 랜덤 모의고사</a>' +
        '</div>' +
      '</div>' +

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

    return box(html);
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

    var reviewCard = '<a class="mode-card" href="#/flashcards/review" style="grid-column:1/-1;border-color:var(--accent)">' +
      '<div class="mc-ic">🔁</div><h3>오늘의 복습 (전체 과목)</h3>' +
      '<p>복습 예정 카드 <b style="color:var(--accent)">' + totalDue + '</b>개 · 간격 반복(SM-2)으로 최적의 시점에 복습합니다.</p></a>';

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
    }
    render();
    return wrap;
  }

  /* ---------------- 객관식: 홈 ---------------- */
  function quizHome() {
    var subs = subjects();
    var totalQ = 0; subs.forEach(function (s) { totalQ += s.quiz.length; });
    var wrongN = Store.wrongList().length;

    var coreN = 0;
    subs.forEach(function (s) { s.quiz.forEach(function (q) { if ((q.importance || "중") === "상") coreN++; }); });
    var modes = '<div class="mode-grid">' +
      '<a class="mode-card" href="#/quiz/random"><div class="mc-ic">🎲</div><h3>랜덤 모의고사</h3><p>전체 과목에서 무작위 20문제</p></a>' +
      '<a class="mode-card" href="#/quiz/core" style="border-color:var(--gold)"><div class="mc-ic">⭐</div><h3>핵심만 풀기 (★★★)</h3><p>필수 중요도 문제 ' + coreN + '개 집중 공략</p></a>' +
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

      stage.appendChild(box('<div class="quiz-q">' + impBadge(item.q.importance) + ' Q' + (i + 1) + '. ' + esc(item.q.question) + '</div>'));

      var choicesWrap = el("div", { class: "choices" });
      var locked = false;
      item.choices.forEach(function (c, idx) {
        var btn = el("button", { class: "choice" });
        btn.innerHTML = '<span class="mk">' + "ABCD"[idx] + '</span><span>' + esc(c.t) + '</span>';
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
    }

    function showResult() {
      var pct = Math.round((correct / pool.length) * 100);
      var grade = pct >= 90 ? "🏆 훌륭합니다!" : pct >= 70 ? "👍 좋아요, 조금만 더!" : pct >= 50 ? "💪 복습이 필요해요" : "📖 기초부터 다시!";
      var wrongItems = answered.filter(function (a) { return !a.right; });
      var wrongHtml = wrongItems.length ? '<div class="section-title">틀린 문제 (' + wrongItems.length + ')</div>' +
        wrongItems.map(function (a) {
          return '<div class="card" style="margin-bottom:10px"><div style="font-weight:600;margin-bottom:6px">' + impBadge(a.item.q.importance) + ' ' + esc(a.item.q.question) + '</div>' +
            '<div style="color:var(--good);font-size:14px">정답: ' + esc(a.item.choices[a.item.answer].t) + '</div>' +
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
          if (hay.indexOf(ql) >= 0) found.push({ kind: "quiz", s: s, title: qz.question, sub: qz.explanation, href: "#/quiz/s/" + s.id });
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
          '<div style="font-weight:600;margin-bottom:8px">' + impBadge(w.q.importance) + ' ' + esc(w.q.question) + '</div>' +
          '<div style="color:var(--good);font-size:14px;margin-bottom:6px">정답: ' + esc(w.q.choices[w.q.answer]) + '</div>' +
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
      '<div class="section-title">❌ 오답노트 (' + wrongItems.length + ')</div>' + wrongHtml +
      '<div class="section-title">⭐ 북마크한 개념 (' + bms.length + ')</div>' + bmHtml +
      '<div class="section-title">⚙️ 데이터 관리</div>' +
      '<div class="card"><p style="margin:0 0 12px;color:var(--text-dim);font-size:14px">모든 학습 기록은 이 브라우저에만 저장됩니다. 백업하거나 초기화할 수 있습니다.</p>' +
      '<div class="pill-row"><button class="btn sm" id="data-export">📤 진도 내보내기</button>' +
      '<button class="btn sm" id="data-import">📥 가져오기</button>' +
      '<button class="btn sm" id="data-reset" style="border-color:var(--bad);color:var(--bad)">🗑 전체 초기화</button></div></div>'
    );
  }

  function notFound() {
    return box(UI.empty("🧭", "페이지를 찾을 수 없어요", "주소를 확인하거나 대시보드로 돌아가세요.") +
      '<div style="text-align:center"><a class="btn primary" href="#/">대시보드로</a></div>');
  }

  window.Views = {
    dashboard: dashboard,
    studyList: studyList, studySubject: studySubject, studyConcept: studyConcept,
    flashHome: flashHome, flashDeck: flashDeck,
    quizHome: quizHome, quizRun: quizRun,
    essayHome: essayHome, essaySubject: essaySubject, essayDetail: essayDetail,
    search: search, review: review, notFound: notFound
  };
})();
