# 여지 (YEOJI) · 매일 밤 이별 — 웹(PWA) v4.0 베타 테스트 에디션

관계를 정리하는 작은 시간. `miniapps/reunion-analyzer/index.html`(Pickle 미니앱)과 같은 페이지를
웹 표준 PWA로 올려, 앱스토어 없이 **아이폰 사파리 "홈 화면에 추가"** 로 앱처럼 쓰게 한다.

- 라이브: <https://xrhyun30-code.github.io/reunion-analyzer/>
- 외부 요청 **0개** (폰트·CDN·분석 도구 없음). 폰트는 시스템 한글 폰트로 떨어진다.
- 입력한 편지·선택은 `localStorage` 에만 남고 **서버로 가지 않는다**.
- 웜 아이보리 × 차콜 × 앤틱골드 매거진 톤, 모바일 퍼스트 + `data-wide` 넓은 화면 레이아웃.

## v4.0 (베타 테스트 에디션)의 변화

- **여지(YEOJI) 매거진 리디자인**: 다크 네이비 → 웜 아이보리(`#F7F4EE`)·화이트 카드(`#FFFFFF`)·
  라인(`#E6E0D5`)·차콜(`#1C1917`)·앤틱골드(`#9E7B42`). 세리프 타이틀, 헤어라인 구분선, 여백 중심.
- **오프닝**: `assets/hero-yeoji.jpg`(초승달·천체의 고리·밀랍 봉인 편지·안개꽃, 800×1000 JPEG 84KB)
  위에 세리프 「여지 — 관계를 정리하는 작은 시간」 + "입장하기", **2.4초** 뒤 자동 전환.
  본 화면 오늘 탭 상단에도 같은 일러스트가 에디토리얼 히어로로 들어간다. `?intro=hold` 로 자동 전환 정지.
- **결제 장벽 제거 — 48문항 3종 전부 베타 무료**: 결제 시트·블러 잠금·15초 체험을 걷어내고
  결과 리포트 전체를 바로 공개. 대신 카드·리포트 상단에 `정가 2,900원 · 베타 무료 오픈` 배지.
- **문항에 자유 서술 + 건너뛰기**: 모든 질문 화면에 `조금 더 설명하고 싶다면 (선택)` 입력칸(300자)과
  `이 질문 건너뛰기`. 적어 둔 문장은 결과 맨 앞 **「네가 직접 남긴 문장에게」** 섹션에서 인용·해석되고,
  건너뛴 문항은 남은 답으로 점수를 보정한다.
- **수요조사**: 결과 맨 아래 *"이 리포트, 정식 출시되면 2,900원 내고 볼 의향 있어?"*
  (있어요 / 1,900원이면 / 무료면 좋아요) → 감사 토스트 + 이 기기 집계(`localStorage mnmb.v4.survey`).
- **여지의 다른 방**: `회복 커뮤니티 — 울어도 벤츠에서 울자 (베타 준비 중)`,
  `프리미엄 새로운 만남 — 사람은 사람으로 잊는다 (알림 신청)` 카드 → 준비 중·알림 신청 모달.
- 무료 루틴 3탭 유지: `오늘`(히어로 + 연락 카드 + 속마음 타로 3장 / 에디터 한마디),
  `마음`(못 보낸 말 & 여지의 답장), `서재`(48문항 3종 + 전자책 4권).
- 고양이 등 동물 캐릭터·이전 상담사 '루나' 흔적은 전부 제거. 카피는 "여지 상담실 · 에디터" 톤으로 통일.

## 리포트 3종 (총 48문항)

| # | 리포트 | 문항 | 결과 섹션 |
|---|---|---|---|
| 01 | 🔮 속마음 & 미련 해독 | 18 | 감정 비율 5 · 기억 타임라인 · 속마음 3단계 · 금지/전략 · 첫 문구 3종 · 애착 유형 + 7일 루틴 |
| 02 | 💬 재회 골든타임 & 첫 연락 시나리오 | 15 | 골든타임 캘린더 D+0~21 · 내 상태 · 상대의 하루 · 연락 명분 3 · 답장 예측 · 문구 3종 · 7일 시나리오 |
| 03 | 💔 헤어진 진짜 원인 & 유지 처방 | 15 | 반복 갈등 구조 · 온도차 · 5단계 곡선 · 놓친 신호 · 지친 지점 · 3주 루틴 · 4문장 스크립트 |

자유 서술이 있으면 각 리포트 맨 앞에 **Your Words** 섹션이 하나 더 붙는다.

## 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 배포본. `_v3/` 조각을 `scripts/build.py` 로 합친 단일 파일 |
| `_v3/head.html` · `_v3/style.css` · `_v3/body.html` · `_v3/app1~3.js` | 소스 조각 (데이터 → 엔진 → 화면) |
| `assets/hero-yeoji.jpg` | 웹용 오프닝 일러스트 (800×1000, q76, 84KB) |
| `assets/hero-yeoji-mini.jpg` | 미니앱 base64 용 (640×800, q72, 47KB) |
| `assets/hero-yeoji.png` | 원본 일러스트 (1122×1402, 저장소에는 올리지 않음) |
| `manifest.json` | 이름·아이콘·standalone·바로가기 3개(오늘/마음/서재) |
| `sw.js` | 서비스 워커. 껍데기+히어로 캐시로 오프라인에서도 열림 (**수정 시 `VERSION` 올리기**) |
| `icons/` | 192·512·maskable·apple-touch·favicon·og 이미지 |
| `scripts/build.py` | `_v3/` → `index.html` 빌드 |
| `scripts/sync_miniapp.py` | 웹 전용 블록 제거 + 히어로 base64 인라인 → `miniapps/reunion-analyzer/index.html` |
| `scripts/verify.py` | 메타·자원·manifest·아이콘·문법 + quickjs 가짜 DOM 48문항·자유 서술·수요조사 점검 |
| `scripts/build_yeoji_icons.py` | 일러스트에서 아이콘·OG(1200×630) 재생성 |
| `scripts/build_icons.py` · `scripts/set-site-url.py` | v3 아이콘 생성기(레거시) / 배포 주소 반영 |
| `promo/preview.html` | 390×844 폰 프레임 미리보기 (`?u=?tab=books` 처럼 전달) |

## 빌드 · 배포

```bash
python3 scripts/build.py        # _v3 → index.html
python3 scripts/sync_miniapp.py # → miniapps/reunion-analyzer/index.html
python3 scripts/verify.py       # 전 항목 점검 (exit 0 이면 배포 가능)
git add -A && git commit -m "..." && git push origin main
```

미니앱 반영: `mini-app update cfbc48a4-55ad-4310-955e-3946b42991cb --file miniapps/reunion-analyzer/index.html --seen <marker>`
