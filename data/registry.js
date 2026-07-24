/* ============================================================
   registry.js — 학습 데이터 레지스트리
   각 과목 파일(data/subjects/*.js)이 이 배열에 자신을 push 합니다.
   과목을 추가하려면:
     1) data/subjects/<id>.js 파일을 만들고
        window.NUCLEAR_DATA.subjects.push({ ... }) 형태로 작성
     2) index.html 에 <script src="data/subjects/<id>.js"></script> 추가
   ============================================================ */
window.NUCLEAR_DATA = window.NUCLEAR_DATA || { subjects: [] };
