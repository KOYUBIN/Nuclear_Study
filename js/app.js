/* ============================================================
   app.js — 라우터 및 부트스트랩
   해시 기반 라우팅 (#/study/reactor-physics 등)
   ============================================================ */
(function () {
  "use strict";

  var viewEl = document.getElementById("view");

  /* ---------- 라우팅 ---------- */
  function parseHash() {
    var h = location.hash.replace(/^#/, "");
    if (!h || h === "/") return { name: "home", parts: [] };
    return { name: null, parts: h.replace(/^\//, "").split("/").filter(Boolean) };
  }

  function resolve(route) {
    var p = route.parts;
    if (route.name === "home") return Views.dashboard();

    switch (p[0]) {
      case "study":
        if (!p[1]) return Views.studyList();
        if (!p[2]) return Views.studySubject(p[1]);
        return Views.studyConcept(p[1], p[2]);

      case "flashcards":
        if (!p[1]) return Views.flashHome();
        if (p[1] === "review") return Views.flashDeck("review");
        if (p[1] === "s" && p[2]) return Views.flashDeck("subject", p[2]);
        return Views.flashHome();

      case "quiz":
        if (!p[1]) return Views.quizHome();
        if (p[1] === "random") return Views.quizRun("random");
        if (p[1] === "core") return Views.quizRun("core");
        if (p[1] === "weak") return Views.quizRun("weak");
        if (p[1] === "wrong") return Views.quizRun("wrong");
        if (p[1] === "diagnostic") return Views.aiQuiz("diagnostic");
        if (p[1] === "adaptive") return Views.aiQuiz("adaptive");
        if (p[1] === "s" && p[2]) return Views.quizRun("subject", p[2]);
        return Views.quizHome();

      case "essay":
        if (!p[1]) return Views.essayHome();
        if (p[1] === "s" && p[2] && p[3]) return Views.essayDetail(p[2], p[3]);
        if (p[1] === "s" && p[2]) return Views.essaySubject(p[2]);
        return Views.essayHome();

      case "search": return Views.search();
      case "review": return Views.review();
      case "account": return Views.account();
      default: return Views.notFound();
    }
  }

  function navKey(route) {
    if (route.name === "home") return "home";
    var m = { study: "study", flashcards: "flashcards", quiz: "quiz", essay: "essay", review: "review", search: null };
    return m[route.parts[0]] || null;
  }

  function render() {
    var route = parseHash();
    var node;
    try { node = resolve(route); }
    catch (e) { console.error(e); node = Views.notFound(); }
    viewEl.innerHTML = "";
    viewEl.appendChild(node);

    // 네비 활성화
    var key = navKey(route);
    document.querySelectorAll(".main-nav a").forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("data-nav") === key);
    });
    // 모바일 메뉴 닫기
    document.querySelector(".main-nav").classList.remove("open");
    // 데이터 관리 버튼 (review 화면)
    wireDataButtons();
    // 상단 포커스 (스크린리더/접근성)
    if (route.parts[0] !== undefined && route.parts.length <= 1) window.scrollTo(0, 0);
  }

  /* ---------- 데이터 관리 (review 화면) ---------- */
  function wireDataButtons() {
    var ex = document.getElementById("data-export");
    if (ex) ex.addEventListener("click", function () {
      var blob = new Blob([Store.exportData()], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "nuclear-study-progress-" + Store.todayStr() + ".json";
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      UI.toast("진도 파일을 내보냈습니다");
    });
    var im = document.getElementById("data-import");
    if (im) im.addEventListener("click", function () {
      var input = document.createElement("input");
      input.type = "file"; input.accept = "application/json";
      input.addEventListener("change", function () {
        var f = input.files[0]; if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          if (Store.importData(reader.result)) { UI.toast("진도를 가져왔습니다"); render(); }
          else UI.toast("가져오기 실패: 올바른 파일이 아닙니다");
        };
        reader.readAsText(f);
      });
      input.click();
    });
    var rs = document.getElementById("data-reset");
    if (rs) rs.addEventListener("click", function () {
      if (confirm("모든 학습 기록(진도·오답·북마크·간격반복)을 삭제할까요? 되돌릴 수 없습니다.")) {
        Store.resetAll(); UI.toast("초기화되었습니다"); location.hash = "#/"; render();
      }
    });
  }

  /* ---------- 테마 ---------- */
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    var btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = t === "dark" ? "🌙" : "☀️";
  }
  function initTheme() {
    var t = Store.getTheme();
    applyTheme(t);
    document.getElementById("theme-toggle").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      Store.setTheme(cur); applyTheme(cur);
    });
  }

  /* ---------- 모바일 메뉴 ---------- */
  function initMenu() {
    document.getElementById("menu-toggle").addEventListener("click", function () {
      document.querySelector(".main-nav").classList.toggle("open");
    });
  }

  /* ---------- 데이터 로드 확인 ---------- */
  function ensureData() {
    var subs = (window.NUCLEAR_DATA && window.NUCLEAR_DATA.subjects) || [];
    if (subs.length) return true;
    viewEl.innerHTML =
      '<div class="empty"><div class="big">📡</div><h3>학습 데이터를 불러오지 못했습니다</h3>' +
      '<p>브라우저에서 파일을 직접 여셨다면 일부 환경에서 데이터가 로드되지 않을 수 있습니다.<br>' +
      'Vercel 등에 배포하거나 로컬 서버(<code>python3 -m http.server</code>)로 열어 주세요.</p></div>';
    return false;
  }

  /* ---------- 부트 ---------- */
  function boot() {
    initTheme();
    initMenu();
    if (!ensureData()) return;
    window.addEventListener("hashchange", render);
    render();
    // 계정 동기화: 접속 시 클라우드/로컬 중 최신 진도 채택, 가져온 경우 화면 갱신
    window.addEventListener("nps-sync-pulled", render);
    if (window.Sync) Sync.init();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
