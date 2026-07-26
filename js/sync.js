/* ============================================================
   sync.js — 계정 동기화 (Supabase REST, SDK 없이 fetch만 사용)
   - 이메일/비밀번호 로그인, 토큰 자동 갱신
   - progress 테이블에 진도 JSON 1행(user_id 기준) 저장
   - 로컬 변경 4초 후 자동 업로드, 부팅 시 최신본 자동 채택
   config.js가 비어 있으면 완전히 비활성(로컬 저장만) 상태로 동작
   ============================================================ */
(function () {
  "use strict";

  var AUTH_KEY = "nps.auth.v1";
  var cfg = window.APP_CONFIG || {};

  function enabled() { return !!(cfg.supabaseUrl && cfg.supabaseAnonKey); }
  function base() { return String(cfg.supabaseUrl).replace(/\/+$/, ""); }

  var session = null;
  try { session = JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); } catch (e) {}

  var status = "idle";        // idle | syncing | synced | error
  var lastError = "";
  var lastSyncAt = 0;
  var dirty = false;
  var timer = null;
  var listeners = [];

  function notify() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  function saveSession(s) {
    session = s;
    try {
      if (s) localStorage.setItem(AUTH_KEY, JSON.stringify(s));
      else localStorage.removeItem(AUTH_KEY);
    } catch (e) {}
    notify();
  }

  function user() { return (session && session.user) || null; }

  /* ---------- HTTP ---------- */
  function req(path, opts) {
    opts = opts || {};
    var headers = {
      "apikey": cfg.supabaseAnonKey,
      "Authorization": "Bearer " + (opts.token || cfg.supabaseAnonKey),
      "Content-Type": "application/json"
    };
    if (opts.headers) for (var k in opts.headers) headers[k] = opts.headers[k];
    return fetch(base() + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var msg = (j && (j.error_description || j.msg || j.message || j.error)) || ("HTTP " + r.status);
          var err = new Error(msg);
          err.status = r.status;
          throw err;
        }
        return j;
      });
    });
  }

  function mkSession(j) {
    return {
      access_token: j.access_token,
      refresh_token: j.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      user: { id: j.user && j.user.id, email: j.user && j.user.email }
    };
  }

  function ensureToken() {
    if (!session) return Promise.reject(new Error("로그인이 필요합니다"));
    if (session.expires_at && Date.now() / 1000 < session.expires_at - 60) {
      return Promise.resolve(session.access_token);
    }
    return req("/auth/v1/token?grant_type=refresh_token", {
      method: "POST", body: { refresh_token: session.refresh_token }
    }).then(function (j) {
      saveSession(mkSession(j));
      return session.access_token;
    }).catch(function () {
      saveSession(null);
      throw new Error("세션이 만료되었습니다. 다시 로그인해 주세요.");
    });
  }

  /* ---------- 인증 ---------- */
  function signUp(email, pw) {
    return req("/auth/v1/signup", { method: "POST", body: { email: email, password: pw } })
      .then(function (j) {
        if (j && j.access_token) { saveSession(mkSession(j)); return { needConfirm: false }; }
        return { needConfirm: true }; // Confirm email 설정이 켜진 프로젝트
      });
  }

  function signIn(email, pw) {
    return req("/auth/v1/token?grant_type=password", { method: "POST", body: { email: email, password: pw } })
      .then(function (j) { saveSession(mkSession(j)); });
  }

  function signOut() {
    clearTimeout(timer);
    dirty = false;
    saveSession(null);
    status = "idle"; lastSyncAt = 0; lastError = "";
    notify();
  }

  /* ---------- 진도 데이터 ---------- */
  function pull() {
    return ensureToken().then(function (tok) {
      return req("/rest/v1/progress?user_id=eq." + user().id + "&select=data,updated_at", { token: tok });
    }).then(function (rows) { return rows && rows[0] ? rows[0] : null; });
  }

  function push() {
    status = "syncing"; notify();
    return ensureToken().then(function (tok) {
      var payload = {
        user_id: user().id,
        data: JSON.parse(Store.exportData()),
        updated_at: new Date().toISOString()
      };
      return req("/rest/v1/progress?on_conflict=user_id", {
        method: "POST", token: tok,
        headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
        body: [payload]
      });
    }).then(function () {
      dirty = false; status = "synced"; lastSyncAt = Date.now(); lastError = ""; notify();
    }).catch(function (e) {
      status = "error"; lastError = e.message; notify(); throw e;
    });
  }

  function pullApply() {
    status = "syncing"; notify();
    return pull().then(function (row) {
      if (!row) { status = "synced"; notify(); return false; }
      Store.importData(JSON.stringify(row.data));
      status = "synced"; lastSyncAt = Date.now(); lastError = ""; notify();
      window.dispatchEvent(new CustomEvent("nps-sync-pulled"));
      return true;
    }).catch(function (e) {
      status = "error"; lastError = e.message; notify(); throw e;
    });
  }

  /* ---------- 자동 동기화 ---------- */
  // Store가 저장될 때마다 호출됨 → 4초 조용해지면 업로드
  function markDirty() {
    if (!enabled() || !session) return;
    dirty = true;
    clearTimeout(timer);
    timer = setTimeout(function () {
      push().catch(function () {});
    }, 4000);
  }

  // 부팅 시: 클라우드/로컬 중 최신 쪽 채택
  function init() {
    if (!enabled() || !session) return Promise.resolve();
    status = "syncing"; notify();
    return pull().then(function (row) {
      var localAt = Store.getUpdatedAt();
      var cloudAt = row ? Date.parse(row.updated_at) || 0 : 0;
      if (row && cloudAt > localAt) {
        Store.importData(JSON.stringify(row.data));
        status = "synced"; lastSyncAt = Date.now(); notify();
        window.dispatchEvent(new CustomEvent("nps-sync-pulled"));
        return "pulled";
      }
      return push().then(function () { return "pushed"; });
    }).catch(function (e) {
      status = "error"; lastError = e.message; notify();
    });
  }

  // 페이지를 떠날 때 미전송 변경 즉시 전송 시도 (keepalive fetch는 헤더 지원)
  window.addEventListener("beforeunload", function () {
    if (dirty && enabled() && session && session.access_token) {
      try {
        clearTimeout(timer);
        var payload = {
          user_id: user().id,
          data: JSON.parse(Store.exportData()),
          updated_at: new Date().toISOString()
        };
        fetch(base() + "/rest/v1/progress?on_conflict=user_id", {
          method: "POST",
          keepalive: true,
          headers: {
            "apikey": cfg.supabaseAnonKey,
            "Authorization": "Bearer " + session.access_token,
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates,return=minimal"
          },
          body: JSON.stringify([payload])
        });
      } catch (e) {}
    }
  });

  window.Sync = {
    enabled: enabled, user: user,
    signUp: signUp, signIn: signIn, signOut: signOut,
    push: push, pullApply: pullApply, init: init, markDirty: markDirty,
    onChange: function (f) { listeners.push(f); },
    state: function () {
      return { status: status, lastError: lastError, lastSyncAt: lastSyncAt, dirty: dirty };
    }
  };
})();
