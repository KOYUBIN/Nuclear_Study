/* ============================================================
   config.js — 계정 동기화(선택) 설정
   Supabase 무료 프로젝트를 만들고 아래 두 값을 채우면
   이메일 로그인 + 기기 간 진도 동기화가 활성화됩니다.
   (비워두면 지금처럼 브라우저 로컬 저장만 사용합니다)

   1) https://supabase.com 에서 무료 프로젝트 생성
   2) 프로젝트 → Settings → API 에서
      - Project URL  → supabaseUrl
      - anon public key → supabaseAnonKey
   3) SQL Editor에서 README의 progress 테이블 SQL 실행
   4) Authentication → Sign In / Up → Email 활성화
      (Confirm email을 끄면 가입 즉시 로그인됩니다)
   5) 저장 후 재배포(git push)

   anon key는 공개되어도 되는 키입니다(행 단위 보안 RLS로 보호).
   ============================================================ */
window.APP_CONFIG = window.APP_CONFIG || {
  supabaseUrl: "",      // 예: "https://abcdefgh.supabase.co"
  supabaseAnonKey: ""   // 예: "eyJhbGciOiJIUzI1NiIs..."
};
