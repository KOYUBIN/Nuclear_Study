# ⚛️ 원자력기술사 스터디 (Nuclear PE Self-Study)

**원자력기술사(Professional Engineer, Nuclear Power)** 필기시험을 혼자서 준비할 수 있는 웹 학습 사이트입니다.
서버가 필요 없는 **순수 정적 사이트**로, GitHub에 올려 **Vercel**에 그대로 배포할 수 있습니다.

> 개념 정리 → 암기 카드(간격 반복) → 객관식 자가진단 → 서술형 논술 연습의 학습 사이클을 한 곳에서.

---

## ✨ 주요 기능

| 기능 | 설명 |
|------|------|
| 📚 **개념 학습** | 과목별 핵심 이론·수식을 마크다운으로 정리. 학습 완료 표시·북마크·**중요도 필터** 지원 |
| 🃏 **암기 카드** | 카드 뒤집기 + **간격 반복(SM-2 알고리즘)**. 난이도 평가에 따라 다음 복습 시점 자동 조정 |
| ✏️ **문제 풀이** | 4지선다 객관식 + 즉시 해설(**핵심 근거 굵게 강조 + 💡 핵심 한 줄 요약**). 과목별/랜덤/핵심(빈출)/오답 다시풀기 |
| ⭐ **중요도 구분** | 모든 개념·카드·문제·논술에 중요도 표시 — ★★★ 필수 / ★★ 중요 / ★ 참고 |
| 🤖 **AI 적응형 학습** | Riiid 스타일 지식 추적(Elo/IRT) — 진단 테스트로 **예상 점수·합격 가능성** 산출, 풀이마다 능력치 갱신, 문제별 **예상 정답률** 표시, 적정 난이도(정답률 ~65%) 문제 자동 추천 |
| 🎯 **오늘의 학습 플랜** | 만기 복습·새 개념·문제풀이 일일 미션 + 시험 D-day 설정 시 하루 학습량 자동 계산 |
| 🩺 **약점 보완 훈련** | 틀린 문제 + 정답률 낮은 과목 문제를 자동 선별해 출제 (`#/quiz/weak`) |
| ✅ **이해 확인 문제** | 개념을 읽은 직후 관련 문제 1~2개를 바로 풀어보는 능동 회상(active recall) |
| ⌨️ **키보드 단축키** | 카드: `Space` 뒤집기·`1~4` 평가 / 문제: `1~4` 선택·`Enter` 다음 |
| 📈 **복습 예보·히트맵** | 7일간 만기 카드 예보 차트, 최근 12주 학습 활동 히트맵 |
| 📝 **서술형 연습** | 논술 문제 + 핵심 논점 체크리스트 + 답안 작성(자동 저장) + 모범답안 비교 |
| 🔁 **복습·오답노트** | 복습 예정 카드, 틀린 문제, 북마크를 한곳에서 관리 |
| 🔎 **통합 검색** | 개념·카드·문제·논술 전체 검색 |
| 📊 **진도 관리** | 학습률·정답률·연속 학습일(streak) 대시보드. 모든 기록은 브라우저(localStorage)에 저장 |
| ☁️ **계정 동기화(선택)** | Supabase 무료 티어 연결 시 이메일 로그인 + 기기 간 진도 자동 동기화 |
| 🌙 **다크/라이트 테마**, 📱 **모바일 반응형**, 📤 **진도 백업/복원** |

## 📖 수록 과목 (10개) — 개념 204 · 암기카드 458 · 객관식 396 · 논술 122

1. ⚛️ 원자로물리 — 중성자물리, 4/6인자 공식, 반응도, 독작용
2. 🌡️ 원자로 열수력 — 열전달, CHF/DNBR, 냉각재 유동, 자연순환
3. 🛡️ 원자로 안전 — 심층방어, LOCA/ECCS, PSA, 중대사고
4. 🔋 핵연료 및 노심 — UO₂, 연소도, 노심설계, 핵연료주기
5. ☢️ 방사선 방호 — 선량, ALARA, 차폐, 선량한도
6. 🏭 원전 계통 및 설계 — PWR/PHWR/BWR, RCS, 안전계통
7. 🗑️ 방사성폐기물 관리 — 분류·처리·처분, 해체
8. ⚖️ 원자력 안전규제 및 법령 — 원자력안전법, KINS, 인허가
9. 🔧 원전 운전 및 정비 — 운전절차, LCO, 예방정비, 수명관리
10. 🚀 중대사고 및 최신기술 — 중대사고 현상, SMR, 4세대 원자로

---

## 🚀 Vercel 배포

가장 간단한 방법(빌드 설정 불필요):

1. 이 저장소를 GitHub에 푸시합니다.
2. [vercel.com](https://vercel.com) → **Add New → Project** → 이 저장소를 Import.
3. 프레임워크는 **Other**(정적) 그대로, **Root Directory**는 저장소 루트, 빌드 명령/출력 디렉터리는 비워둡니다.
4. **Deploy** 를 누르면 끝입니다. (`vercel.json` 만으로 정적 사이트로 서빙됩니다.)

CLI로 배포하려면:

```bash
npm i -g vercel
vercel        # 미리보기 배포
vercel --prod # 프로덕션 배포
```

## 💻 로컬에서 실행

이 사이트는 별도의 빌드 과정이 없습니다. 다만 학습 데이터가 여러 파일로 나뉘어 있어,
`index.html`을 브라우저로 **직접 열기보다는 간단한 로컬 서버**로 여는 것을 권장합니다.

```bash
# Python 3
python3 -m http.server 8000
# 또는 Node
npx serve .
```

이후 브라우저에서 `http://localhost:8000` 접속.

---

## 🗂️ 프로젝트 구조

```
.
├── index.html               # 진입점(SPA 셸 + 데이터/스크립트 로드)
├── vercel.json              # Vercel 정적 배포 설정
├── css/
│   └── style.css            # 전체 스타일(다크/라이트, 반응형)
├── js/
│   ├── markdown.js          # 경량 마크다운 렌더러
│   ├── store.js             # 진도 저장 + 간격반복(SM-2) + 통계 (localStorage)
│   ├── ui.js                # DOM 헬퍼/공통 컴포넌트
│   ├── model.js             # AI 지식추적 모델(Elo/IRT) — 예상 점수·적응형 추천
│   ├── views.js             # 화면 렌더링(대시보드/개념/카드/문제/논술/검색/복습)
│   └── app.js               # 해시 라우터 + 부트스트랩
└── data/
    ├── registry.js          # 데이터 레지스트리(window.NUCLEAR_DATA)
    └── subjects/            # 과목별 학습 데이터(각 파일이 push)
        ├── reactor-physics.js
        ├── thermal-hydraulics.js
        └── ...
```

## ➕ 학습 내용 추가·수정하기

모든 학습 데이터는 `data/subjects/<과목id>.js` 안에 들어 있습니다. 각 과목은 다음 구조입니다.

```js
window.NUCLEAR_DATA.subjects.push({
  id: "reactor-physics",
  title: "원자로물리",
  icon: "⚛️",
  concepts:   [{ id, title, body /* 마크다운 */, keywords: [], importance /* "상"|"중"|"하" */ }, ...],
  flashcards: [{ id, front, back, importance }, ...],
  quiz:       [{ id, question, choices: [4개], answer /* 0-based 정답 인덱스 */,
                 explanation, keyPoint /* 핵심 한 줄(선택) */, importance }, ...],
  essays:     [{ id, prompt, keypoints: [], modelAnswer /* 마크다운 */, importance }, ...]
});
```

- `importance`: **"상"(★★★ 필수) / "중"(★★ 중요) / "하"(★ 참고)** — 목록 필터와 핵심 모의고사(`#/quiz/core`)에 사용됩니다.
- `keyPoint`: 문제 해설 아래에 💡 핵심 한 줄로 표시됩니다(생략 가능).
- 해설(explanation)에서 특정 보기를 지칭할 때는 번호가 아니라 **내용**으로 서술하세요 — 보기 순서는 풀 때마다 섞입니다.

- **문제/카드를 추가**하려면 해당 과목 파일의 배열에 항목을 추가하면 됩니다. `id`는 과목 내에서 고유하게.
- **새 과목을 추가**하려면 `data/subjects/새id.js` 파일을 만들고, `index.html`의 데이터 로드 영역에
  `<script src="data/subjects/새id.js"></script>` 한 줄을 추가하세요.
- 수식은 LaTeX가 아니라 **읽기 쉬운 평문 표기**(예: `k_eff = η·f·p·ε·P_FNL·P_TNL`, `ρ = (k-1)/k`)를 사용합니다.

## 🔒 데이터 저장·프라이버시

- 기본값은 **서버 없는 로컬 저장**: 진도·오답·북마크·간격반복·AI 모델이 모두 브라우저(localStorage)에만 저장됩니다.
- **복습·오답노트 → 데이터 관리** 에서 진도를 JSON으로 내보내기/가져오기 하여 백업할 수 있습니다.
- 아래의 계정 동기화를 켜면 선택적으로 클라우드에도 저장됩니다.

## ☁️ 계정 동기화 설정 (선택, 무료)

이메일 로그인으로 **기기 간 진도 동기화**를 쓰려면 [Supabase](https://supabase.com) 무료 프로젝트 하나만 연결하면 됩니다. 서버 코드는 필요 없습니다(브라우저에서 REST로 직접 접근, SDK 미사용).

1. supabase.com에서 무료 프로젝트를 만듭니다.
2. **SQL Editor**에서 실행:

```sql
create table public.progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
create policy "own row" on public.progress
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

3. **Authentication → Sign In / Up**에서 Email을 활성화합니다. *Confirm email*을 끄면 가입 즉시 로그인됩니다.
4. **Settings → API**의 `Project URL`과 `anon public key`를 `js/config.js`에 채웁니다.
5. git push(재배포) 후 사이트 우측 상단 **👤 계정** 페이지에서 가입/로그인하면 끝.

동작 방식: 학습 기록이 바뀌면 몇 초 뒤 자동으로 계정에 업로드되고, 접속 시 로컬/클라우드 중 **더 최신인 쪽을 자동 채택**합니다. 계정 페이지에서 수동 올리기/가져오기도 가능합니다. `anon key`는 공개 가능한 키이며, 위 RLS 정책 덕분에 각 사용자는 자기 진도 행만 읽고 쓸 수 있습니다.

---

## ⚠️ 학습 콘텐츠에 대한 안내

수록된 개념·문제·모범답안은 원자력기술사 수험 학습을 돕기 위해 작성된 자료입니다.
정확성을 검토했으나, 최신 법령·규제 수치·기술 기준은 반드시 **원자력안전위원회(NSSC)·KINS·Q-Net 등의 공식 자료**로 교차 확인하시기 바랍니다.

즐겁게 공부하시고, 합격을 응원합니다! 🎓⚛️
