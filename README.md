# 매일 밤 이별 — 웹(PWA) 배포 패키지

달빛 상담사 '루나'와 함께 쓰는 이별·재회 앱. `miniapps/reunion-analyzer/index.html`(Pickle 미니앱)과
같은 페이지를 웹 표준 PWA로 올려, 앱스토어 없이 **아이폰 사파리 "홈 화면에 추가"** 로 앱처럼 쓰게 한다.

- 라이브: <https://xrhyun30-code.github.io/reunion-analyzer/>
- 외부 요청 **0개** (폰트·CDN·분석 도구 없음). 폰트는 시스템 한글 폰트로 떨어진다.
- 입력한 편지·선택은 `localStorage` 에만 남고 **서버로 가지 않는다**.
- 다크 네이비 × 골드/코랄, 모바일 퍼스트 + `data-wide` 넓은 화면 레이아웃.

## 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 앱 본체. CSS·JS·SVG 일러스트·문구가 모두 들어 있는 단일 파일 |
| `manifest.json` | 이름·아이콘·standalone·바로가기 3개(오늘/속마음/서재) |
| `sw.js` | 서비스 워커. 껍데기를 캐시해 오프라인에서도 열림 (**수정 시 `VERSION` 올리기**) |
| `icons/` | 192·512·maskable·apple-touch·favicon·og 이미지 |
| `scripts/build_icons.py` | 아이콘·OG 이미지 재생성 (Pillow + numpy) |
| `scripts/sync_miniapp.py` | 이 페이지 → `miniapps/reunion-analyzer/index.html` 동기화 |
| `scripts/set-site-url.py` | 배포 주소를 og/canonical 절대 URL 로 반영 |
| `scripts/verify.py` | 메타·자원·manifest·아이콘·문법 + quickjs 가짜 DOM 로직 점검 |

## 화면 구조 (4탭)

1. **🃏 오늘** — 오늘의 연락 Yes/No 카드(하루 1회, 자정 갱신) + 속마음 타로 3장(12 아키타입)
2. **💌 마음** — 못 보낸 말을 적으면 루나가 답장 편지를 씀. 8가지 마음 키워드 감지, `localStorage` 저장·삭제
3. **🔍 속마음** — 이별 경과일·연락 상태·마지막 톤·이별 주체·만난 기간 → 마음 온도(0~100) 무료.
   미련/후회/자존심/회피/일상 비율 · 속으로 할 생각 3가지 · 맞춤 첫 연락 문구는 **블러 잠금**, 15초 체험 지원
4. **📚 서재** — 상황별 재회 전자책 4권(4,900~5,900원) + 4권 세트(21,600원) + 속마음 리포트(4,900원)

## 배포 / 수정

```bash
cd webapp/reunion-analyzer
python3 scripts/verify.py          # 점검 (통과 27 · 실패 0)
python3 scripts/sync_miniapp.py    # 미니앱 사본 동기화
# sw.js 의 VERSION 올리기
git add -A && git commit -m "..." && git push      # GitHub Pages 자동 반영
```

미니앱까지 반영할 때:

```bash
mini-app update cfbc48a4-55ad-4310-955e-3946b42991cb \
  --file miniapps/reunion-analyzer/index.html --seen <marker>
```

## 남은 연결 (판매 링크)

`index.html` 안 `CONFIG` 의 `reportUrl` / `ebookUrl` 이 비어 있으면 구매 버튼이
"준비 중" 안내로 뜬다. 판매처(포스타입·크몽·스마트스토어 등)가 정해지면 두 줄만 채우면 된다.

## 알아 둘 것

- 앱스토어 등록이 아니라 홈 화면 추가형 PWA다. 스토어 노출이 필요하면 별도 래핑이 필요하다.
- 결제·광고는 아직 없다. 붙일 때 개인정보처리방침 문구를 함께 넣어야 한다.
- 상단 문구 "수만 건의 이별·카톡 패턴"은 서비스 포지셔닝 카피다. 근거 자료를 함께 둘 수 있게 준비해 두는 게 안전하다.
