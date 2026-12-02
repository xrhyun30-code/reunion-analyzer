# 재회 확률 & 카톡 온도 분석기 — 웹(PWA) 배포 패키지

초기 비용 0원으로 실제 인터넷에 올릴 수 있는 정적 웹앱입니다.
`miniapps/reunion-analyzer/index.html`(Pickle 미니앱)을 웹 표준 PWA로 옮기고, 앱스토어 없이
**아이폰 사파리 "홈 화면에 추가"** 만으로 앱처럼 쓰이도록 만든 배포용 판본입니다.

- 외부 요청은 **한글 웹폰트(Pretendard CDN) 하나뿐**이고, 입력한 내용은 브라우저 `localStorage`에만 남습니다. (서버·분석도구·로그 없음)
- 백엔드가 없어서 GitHub Pages / Vercel / Cloudflare Pages **어디에나 그대로** 올라갑니다.

## 패키지 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 앱 본체. CSS·JS·문구가 모두 안에 들어 있는 단일 파일(외부 JS/CSS 없음) |
| `manifest.json` | 앱 이름·아이콘·`display: standalone`·바로가기 3개(진단/카톡온도/공백기) |
| `sw.js` | 서비스 워커. 앱 껍데기를 캐시해 **오프라인에서도 열림** |
| `icons/icon-192.png` · `icon-512.png` | 안드로이드·PWA 기본 아이콘 |
| `icons/icon-512-maskable.png` | 안드로이드 적응형 아이콘(안전영역 안쪽에 그림) |
| `icons/apple-touch-icon.png` (180) | 아이폰 홈 화면 아이콘 |
| `icons/favicon-32.png` | 브라우저 탭 아이콘 |
| `icons/og-1200x630.png` | 카카오톡·인스타·X **공유 미리보기** 이미지 |
| `robots.txt` · `.nojekyll` | 검색 노출 허용 / GitHub Pages 지킬 처리 방지 |
| `scripts/build_icons.py` | 아이콘·OG 이미지 재생성 (Pillow+numpy) |
| `scripts/set-site-url.py` | 배포 후 공유 태그를 실제 주소(절대 URL)로 바꿈 |
| `scripts/verify.py` | 메타태그·경로·manifest·아이콘·JS 문법·앱 로직 자체 점검 |

## 들어 있는 기능 (3탭 전부 유지 + 웹 기능 추가)

1. **① 재회 확률 1분 진단** — 8문항 → 재회 가능성(%) 게이지 + 단계(골든타임/냉각기/주의/고위험) + 오늘 할 일·절대 금지 + 추천 첫 카톡 2종(복사)
2. **② 카톡 온도 & 답장 추천** — 상대 문장을 붙이면 호감도·거리감·방어기제 + 바로 복붙할 답장 3종 + 최악의 답장
3. **③ 공백기 타이머 & 체크리스트** — 이별일 → D+n, 첫 연락 적기(D+24~D+34 등)와 날짜, 12개 체크리스트
4. **웹 전용** — 결과/멘트 복사(클립보드 API → 실패 시 직접 선택 시트), `navigator.share` 공유(실패 시 링크 복사), 홈 화면 추가 안내 바, 오프라인 실행, 다크모드, `?tab=tone` 같은 바로가기 진입

## 1) 배포 — GitHub Pages (추천, 무료·무제한)

GitHub 연결이 되어 있으면 아래 그대로 실행하면 됩니다.

```bash
cd webapp/reunion-analyzer
git init -b main
git add .
git commit -m "feat: 재회 확률 & 카톡 온도 분석기 PWA"
gh auth status                      # 로그인 확인
gh repo create reunion-analyzer --public --source=. --remote=origin --push
# Pages 켜기 (main 브랜치 루트)
gh api -X POST "repos/{owner}/reunion-analyzer/pages" \
  -f "source[branch]=main" -f "source[path]=/"
```

- 1~2분 뒤 주소: `https://<아이디>.github.io/reunion-analyzer/`
- `.nojekyll` 이 포함되어 있어 아이콘·폴더가 그대로 올라갑니다.
- 저장소가 **public** 이어야 무료 Pages가 열립니다(앱 코드가 공개됨. 감추고 싶으면 Cloudflare/Vercel 사용).

## 2) 배포 — Vercel

```bash
cd webapp/reunion-analyzer
npx vercel --prod          # 처음엔 로그인/프로젝트 이름만 물어봄
```
또는 <https://vercel.com/new> 에서 이 폴더를 드래그&드롭. 프레임워크 설정 없이 정적 파일로 인식합니다.

## 3) 배포 — Cloudflare Pages

대시보드 → Workers & Pages → Create → **Pages → Upload assets** → `webapp/reunion-analyzer` 폴더 업로드 → Deploy.
빌드 명령·출력 폴더는 비워 두면 됩니다. 주소: `https://<프로젝트>.pages.dev`

## 4) 배포 직후 딱 한 번 (중요)

공유 미리보기 이미지는 절대 URL이어야 카카오톡에서 뜹니다.

```bash
python3 scripts/set-site-url.py https://<실제주소>/
git add -A && git commit -m "chore: 공유 미리보기 주소 반영" && git push   # GitHub인 경우
```

그다음 카카오톡 나에게 보내기로 링크를 붙여 **제목·설명·이미지가 뜨는지** 확인하세요.
(카카오는 캐시를 잡고 있어서 첫 확인이 비어 보이면 2~3분 뒤 다시 붙여보면 됩니다.)

## 5) 배포 후 휴대폰 확인 체크리스트

- [ ] 아이폰 **사파리**로 접속 (카톡 인앱 브라우저에서는 홈 화면 추가가 안 되니, 우측 상단 `⋯` → "Safari로 열기")
- [ ] 공유 버튼 → **홈 화면에 추가** → 아이콘 모양·이름("재회분석") 확인
- [ ] 홈 화면 아이콘으로 열면 **상단 주소창 없이** 전체화면으로 뜨는지
- [ ] 진단 8문항 → % 와 단계가 즉시 바뀌는지, 추천 멘트 **복사**가 되는지
- [ ] 카톡 온도 탭에 문장 붙이기 → 답장 3종 복사
- [ ] 공백기 탭에서 이별일 입력 → D+n·적기 날짜
- [ ] **비행기모드**로 바꾸고 다시 열기 → 오프라인에서도 화면이 뜨는지
- [ ] 앱을 완전히 닫았다 열어도 입력·체크 상태가 남아 있는지

## 6) 운영: 전자책·문의 연결 (2줄만 고치면 됨)

`index.html` 맨 아래 `<script>` 첫머리의 `CONFIG`:

```js
var CONFIG = {
  ebookUrl: '',     // 예: 'https://posty.pe/xxxx'  → 하단 카드에 "전자책 보기" 버튼이 생김
  inquiryUrl: '',   // 예: 'mailto:...' 또는 오픈채팅 주소 → 하단에 문의 줄이 생김
  shareText: '...'  // 공유할 때 함께 나가는 한 줄
};
```

- 전자책/문의 링크를 **비워 두면** 그 버튼은 아예 안 보입니다(깨진 링크 없음).
- 문의용 이메일을 공개로 노출하는 결정은 본인이 하는 게 좋습니다. 링크를 넣기 전까지는 숨김 상태입니다.

## 7) 수정하고 다시 올릴 때

1. `index.html` 수정 → `python3 scripts/verify.py` 로 점검
2. `sw.js` 의 `VERSION = '1.0.0'` 숫자를 올림 (안 올리면 폰에 예전 화면이 남을 수 있음)
3. push/재업로드

> 페이지 이동 요청은 네트워크 우선으로 처리하므로, 그냥 새로고침해도 최신 HTML은 받아옵니다.
> `VERSION` 은 오프라인 캐시(아이콘·껍데기) 갱신용입니다.

## 8) 알아 둘 한계

- **앱스토어 등록은 아님**: 홈 화면에 추가하는 PWA라 스토어 검색에는 안 나옵니다. 필요하면 그때 Expo/React Native로 감싸 스토어에 올리는 단계가 따로 있습니다(애플 연 $99·구글 $25).
- **아이폰 설치는 자동 팝업이 없음**: 사파리 공유 → 홈 화면에 추가 안내 바를 띄우는 방식입니다.
- **폰트 CDN**: Pretendard를 CDN에서 받고, 실패하면 애플 기본 한글 폰트로 자동 대체됩니다(오프라인에서도 글자는 정상).
- **결제·광고는 아직 없음**: 매출 붙일 때는 결제(예: 토스페이먼츠/포트원)나 광고 스크립트를 이 페이지에 추가하면 되고, 그때 개인정보처리방침 문구도 같이 넣어야 합니다.

## 9) 자체 점검 결과 (이 패키지 기준)

```
python3 scripts/verify.py
통과 57 · 실패 0 — 배포 가능 상태
  · 필수 메타태그 18종 / 상대경로 파일 / pickle://·prompt: 링크 없음
  · manifest 아이콘 실제 픽셀 크기 일치
  · 인라인 JS 문법(esprima) 통과
  · quickjs + 가짜 DOM: 진단 65,536조합 전부 예외 없음, 카톡 온도 7문장, 공백기 계산, 복사/공유 호출 확인
```
