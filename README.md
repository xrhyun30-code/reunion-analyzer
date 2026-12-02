# 매일 밤 이별 — 웹(PWA) 배포 패키지 v3.0

달빛 상담사 '루나'와 함께 쓰는 이별·재회 앱. `miniapps/reunion-analyzer/index.html`(Pickle 미니앱)과
같은 페이지를 웹 표준 PWA로 올려, 앱스토어 없이 **아이폰 사파리 "홈 화면에 추가"** 로 앱처럼 쓰게 한다.

- 라이브: <https://xrhyun30-code.github.io/reunion-analyzer/>
- 외부 요청 **0개** (폰트·CDN·분석 도구 없음). 폰트는 시스템 한글 폰트로 떨어진다.
- 입력한 편지·선택은 `localStorage` 에만 남고 **서버로 가지 않는다**.
- 다크 네이비 × 골드, 모바일 퍼스트 + `data-wide` 넓은 화면 레이아웃.

## v3.0의 변화

- **럭셔리 오프닝**: 앱을 열면 `assets/hero-luxury.jpg`(달빛·고양이·수정구슬, 800×1200 JPEG 137KB)가
  풀스크린으로 뜨고, 금빛 세리프 타이포와 "입장하기" 버튼 → 2.8초 뒤 자동 전환. 본 화면 상단에도 같은
  일러스트가 히어로 배너로 깔린다. 미리보기용 `?intro=hold` 로 자동 전환을 멈출 수 있다.
- **48문항 · 2,900원 심층 리포트 3종** (카드형 위자드, 진행률 `3 / 18`, 이어서 하기)
  1. 🔮 속마음 & 미련 해독 — 18문항 / 6섹션
  2. 💬 재회 골든타임 & 첫 연락 시나리오 — 15문항 / 7섹션
  3. 💔 헤어진 진짜 원인 & 유지 처방 — 15문항 / 7섹션
- 무료 프리뷰(점수·한 줄 요약·가장 위험한 포인트) + 블러 잠금 섹션 + 15초 체험 + 2,900원 결제 시트.
- 문구 정리: "수만 건" → "이별 심리 패턴 & 관계 역학 기반".

## 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 배포본. `_v3/` 조각을 `scripts/build.py` 로 합친 단일 파일 |
| `_v3/head.html` · `_v3/style.css` · `_v3/body.html` · `_v3/app1~3.js` | 소스 조각 (데이터 → 엔진 → 화면) |
| `assets/hero-luxury.jpg` | 웹용 오프닝 일러스트 (800×1200, q72, 137KB) |
| `assets/hero-luxury-mini.jpg` | 미니앱 base64 용 (720×1080, q66, 101KB) |
| `assets/hero-luxury.png` | 원본 일러스트 (1024×1536, 저장소에는 올리지 않음) |
| `manifest.json` | 이름·아이콘·standalone·바로가기 3개(오늘/마음/서재) |
| `sw.js` | 서비스 워커. 껍데기+히어로 캐시로 오프라인에서도 열림 (**수정 시 `VERSION` 올리기**) |
| `icons/` | 192·512·maskable·apple-touch·favicon·og 이미지 |
| `scripts/build.py` | `_v3/` → `index.html` 빌드 |
| `scripts/sync_miniapp.py` | 웹 전용 블록 제거 + 히어로 base64 인라인 → `miniapps/reunion-analyzer/index.html` |
| `scripts/verify.py` | 메타·자원·manifest·아이콘·문법 + quickjs 가짜 DOM 48문항 엔진 점검 |
| `scripts/build_icons.py` · `scripts/set-site-url.py` | 아이콘·OG 재생성 / 배포 주소 반영 |
| `promo/preview.html` | 390×844 폰 프레임 미리보기 (`?u=?tab=books` 처럼 전달) |

## 화면 구조 (3탭)

1. **🃏 오늘** — 럭셔리 히어로 배너 + 오늘의 연락 Yes/No 카드(하루 1회, 자정 갱신) + 속마음 타로 3장(12 아키타입)
2. **💌 마음** — 못 보낸 말을 적으면 루나가 답장 편지를 씀. 8가지 마음 키워드 감지, `localStorage` 저장·삭제
3. **📚 서재** — 2,900원 심층 리포트 3종(48문항) + 상황별 재회 전자책 4권(4,900~5,900원) + 4권 세트(21,600원)

## 빌드 / 배포

```bash
cd webapp/reunion-analyzer
python3 scripts/build.py           # _v3 → index.html
python3 scripts/verify.py          # 점검 (통과 45 · 실패 0)
python3 scripts/sync_miniapp.py    # 미니앱 사본 동기화 (히어로 base64)
# sw.js 의 VERSION 올리기
git add -A && git commit -m "..." && git push      # GitHub Pages 자동 반영
```

미니앱까지 반영할 때:

```bash
mini-app update cfbc48a4-55ad-4310-955e-3946b42991cb \
  --file miniapps/reunion-analyzer/index.html --seen <marker>
```

## 남은 연결 (판매 링크)

`_v3/app1.js` 의 `CONFIG.reportUrl` / `ebookUrl` 이 비어 있으면 구매 버튼이
"결제 연결 준비 중" 안내로 뜬다. 판매처(포스타입·크몽·스마트스토어 등)가 정해지면 두 줄만 채우고
`scripts/build.py` → `sync_miniapp.py` 를 다시 돌리면 된다.

## 알아 둘 것

- 앱스토어 등록이 아니라 홈 화면 추가형 PWA다. 스토어 노출이 필요하면 별도 래핑이 필요하다.
- 결제·광고는 아직 없다. 붙일 때 개인정보처리방침 문구를 함께 넣어야 한다.
- 리포트 점수·문장은 답을 심리 패턴 모델에 대입해 만든 해석이며, 의료·상담 조언이 아니라는 문구를 하단에 둔다.
