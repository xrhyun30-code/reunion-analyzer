#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""매일 밤 이별 v3.0 — 배포 패키지 자체 점검.

    python3 scripts/verify.py

1) index.html 메타태그 · PWA/공유 태그 · 럭셔리 오프닝
2) 자원 경로 · 외부 CDN 의존 · 히어로 이미지 규격
3) manifest.json · 아이콘 실물 크기
4) 인라인 <script> 문법 (esprima)
5) quickjs + 가짜 DOM 으로 앱 초기화 · 48문항 리포트 엔진을 실제로 돌려 본다
6) miniapps/ 동기화본이 단독 동작 조건(외부 참조·base64 히어로)을 지키는지
"""

import json
import os
import re
import sys

from lxml import html as LH
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.dirname(os.path.dirname(ROOT))
fails, oks = [], []


def ok(m):
    oks.append(m)
    print("  ✓ " + m)


def fail(m):
    fails.append(m)
    print("  ✗ " + m)


def check(cond, msg):
    (ok if cond else fail)(msg)
    return cond


src = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
doc = LH.fromstring(src)

# ------------------------------------------------------------------ 1. 메타
print("[1] 메타태그 · 공유 · 오프닝")
meta = {}
for m in doc.iter("meta"):
    k = m.get("name") or m.get("property")
    if k:
        meta[k.lower()] = m.get("content", "")

need = ["viewport", "color-scheme", "theme-color", "description",
        "apple-mobile-web-app-capable", "apple-mobile-web-app-title",
        "og:title", "og:description", "og:image", "og:url", "og:locale",
        "twitter:card", "twitter:title"]
miss = [n for n in need if n not in meta]
check(not miss, "필수 메타 %d종 존재%s" % (len(need), "" if not miss else " (누락: %s)" % miss))
check(meta.get("og:title", "").startswith("매일 밤 이별"), "og:title 브랜드 반영")
check("속마음" in meta.get("og:title", ""), "og:title 에 '속마음' 포함")
check(meta.get("theme-color") == "#080B1A", "theme-color 다크 네이비")
check(meta.get("og:image", "").startswith("https://xrhyun30-code.github.io/reunion-analyzer/icons/"),
      "og:image 절대 주소")
t = doc.find(".//title")
check(t is not None and "매일 밤 이별" in t.text, "<title> 브랜드 반영")
check('id="intro"' in src and "입장하기" in src, "럭셔리 오프닝(스플래시) 마크업")
check("그 사람의 밤을 읽는 시간" in src, "오프닝 카피")
check('class="banner"' in src, "본 화면 히어로 배너")
check("수만 건" not in src, "과장 문구('수만 건') 제거")
check("이별 심리 패턴" in src, "품격 문구 반영")

# ------------------------------------------------------------------ 2. 자원
print("\n[2] 자원 경로 · 히어로 이미지")
refs = set()
for el in doc.iter():
    for attr in ("href", "src"):
        v = el.get(attr)
        if v and not v.startswith(("#", "http", "mailto:", "tel:", "data:")):
            refs.add(v)
bad = [r for r in refs if not os.path.exists(os.path.join(ROOT, r))]
check(not bad, "상대경로 자원 %d개 모두 존재%s" % (len(refs), "" if not bad else " (없음: %s)" % bad))
ext = re.findall(r'<link[^>]+(?:src|href)="https?://[^"]+"', src)
ext = [e for e in ext if "canonical" not in e]
check(not ext, "외부 CDN/폰트 링크 없음%s" % ("" if not ext else " (%s)" % ext))
check("prompt:" not in src and "pickle://" not in src, "미니앱 전용 링크 없음")

hero = os.path.join(ROOT, "assets", "hero-luxury.jpg")
check(os.path.exists(hero), "럭셔리 히어로 JPG 존재")
if os.path.exists(hero):
    im = Image.open(hero)
    kb = os.path.getsize(hero) / 1024
    check(800 <= im.size[0] <= 900, "히어로 폭 %dpx (800~900)" % im.size[0])
    check(100 <= kb <= 160, "히어로 용량 %.0fKB (100~160KB)" % kb)
mini = os.path.join(ROOT, "assets", "hero-luxury-mini.jpg")
check(os.path.exists(mini), "미니앱용 히어로 JPG 존재")
if os.path.exists(mini):
    kb2 = os.path.getsize(mini) / 1024
    check(80 <= kb2 <= 120, "미니앱 히어로 %.0fKB (80~120KB)" % kb2)
check("var HERO_SRC = 'assets/hero-luxury.jpg';" in src, "HERO_SRC 상수 경로")

# ------------------------------------------------------------------ 3. manifest
print("\n[3] manifest · 아이콘")
man = json.load(open(os.path.join(ROOT, "manifest.json"), encoding="utf-8"))
check("매일 밤 이별" in man["name"], "manifest 이름")
check(man["theme_color"] == "#080B1A", "manifest 테마 컬러")
check(len(man.get("shortcuts", [])) == 3, "바로가기 3개")
for ico in man["icons"]:
    p = os.path.join(ROOT, ico["src"])
    if not os.path.exists(p):
        fail("아이콘 없음: " + ico["src"])
        continue
    w, h = Image.open(p).size
    check("%dx%d" % (w, h) == ico["sizes"], "아이콘 %s %s" % (ico["src"], ico["sizes"]))
og = Image.open(os.path.join(ROOT, "icons/og-1200x630.png")).size
check(og == (1200, 630), "OG 이미지 1200x630")

sw = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
check("var VERSION = '3.0.0';" in sw, "서비스워커 VERSION v3.0.0")
check("./assets/hero-luxury.jpg" in sw, "서비스워커 히어로 캐시 포함")

# ------------------------------------------------------------------ 4. 문법
print("\n[4] 인라인 스크립트 문법")
import esprima
scripts = re.findall(r"<script>(.*?)</script>", src, re.S)
for i, sc in enumerate(scripts):
    try:
        esprima.parseScript(sc)
        ok("script #%d 파싱 (%d bytes)" % (i + 1, len(sc)))
    except Exception as e:
        fail("script #%d 문법 오류: %s" % (i + 1, e))

# ------------------------------------------------------------------ 5. quickjs
print("\n[5] quickjs + 가짜 DOM 실행")
import quickjs

STUB = r"""
var __ls = {};
var localStorage = {
  getItem:function(k){ return Object.prototype.hasOwnProperty.call(__ls,k) ? __ls[k] : null; },
  setItem:function(k,v){ __ls[k]=String(v); },
  removeItem:function(k){ delete __ls[k]; },
  key:function(i){ var ks=Object.keys(__ls); return i<ks.length?ks[i]:null; }
};
Object.defineProperty(localStorage,'length',{get:function(){ return Object.keys(__ls).length; }});
function makeCL(){
  var s = {};
  return { add:function(c){s[c]=1;}, remove:function(c){delete s[c];},
    toggle:function(c,f){ if(f===undefined){ s[c]=!s[c]; } else if(f){ s[c]=1; } else { delete s[c]; } },
    contains:function(c){ return !!s[c]; } };
}
function makeEl(sel){
  var h = {};
  return { id:'', className:'', textContent:'', innerHTML:'', value:'', href:'#', hidden:false,
    style:{}, dataset:{}, classList:makeCL(), parentNode:null,
    setAttribute:function(k,v){ this['a_'+k]=v; }, getAttribute:function(k){ return this['a_'+k]===undefined?null:this['a_'+k]; },
    hasAttribute:function(k){ return this['a_'+k]!==undefined; },
    addEventListener:function(t,fn){ (h[t]=h[t]||[]).push(fn); }, removeEventListener:function(){},
    appendChild:function(c){ return c; }, removeChild:function(){}, insertBefore:function(){}, insertAdjacentHTML:function(){},
    querySelectorAll:function(){ return []; }, querySelector:function(){ return null; },
    closest:function(){ return null; }, focus:function(){}, scrollIntoView:function(){},
    fire:function(t,e){ (h[t]||[]).forEach(function(fn){ fn(e||{}); }); } };
}
var __el = {};
var document = {
  readyState:'complete',
  getElementById:function(id){ if(!__el[id]) __el[id]=makeEl('#'+id); return __el[id]; },
  querySelector:function(sel){ if(!__el[sel]) __el[sel]=makeEl(sel); return __el[sel]; },
  querySelectorAll:function(){ return []; },
  createElement:function(){ return makeEl(''); },
  createRange:function(){ return { selectNodeContents:function(){}, setStart:function(){}, setEnd:function(){} }; },
  execCommand:function(){ return false; },
  addEventListener:function(){},
  body:{ style:{}, classList:makeCL(), contains:function(){ return true; }, appendChild:function(){}, removeChild:function(){} }
};
var navigator = { userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari/604.1', share:undefined, clipboard:undefined };
var location = { href:'https://xrhyun30-code.github.io/reunion-analyzer/', search:'', hash:'' };
var history = { replaceState:function(){} };
var window = globalThis;
globalThis.addEventListener = function(){};
globalThis.scrollTo = function(){};
globalThis.getSelection = function(){ return { removeAllRanges:function(){}, addRange:function(){} }; };
var __iv = 0;
globalThis.setTimeout = function(fn,ms){ return ++__iv; };
globalThis.clearTimeout = function(){};
globalThis.setInterval = function(){ return ++__iv; };
globalThis.clearInterval = function(){};
globalThis.requestAnimationFrame = function(){ return ++__iv; };
"""

HOOK = r"""
window.__t = {
  ARCH:ARCH, VERDICTS:VERDICTS, MOODS:MOODS, BOOKS:BOOKS, REPORTS:REPORTS,
  PRICE_REPORT:PRICE_REPORT,
  computeReport:computeReport, scoreOf:scoreOf, rawScore:rawScore,
  buildLetter:buildLetter, detectMood:detectMood,
  ynData:ynData, daysSince:daysSince, dayKey:dayKey, won:won,
  localStorage:localStorage, keysWith:keysWith,
  saveLetter:saveLetter, loadLetters:loadLetters, CONFIG:CONFIG
};
"""

js = scripts[0]
hooked = js.replace("})();", HOOK + "\n})();", 1)
if hooked == js:
    fail("훅 주입 실패")
    hooked = js

TESTS = r"""
(function(){
  var t = window.__t, out = { errors:[], stats:{} };
  function bad(m){ out.errors.push(m); }

  // 1) 48문항 구성
  var counts = t.REPORTS.map(function(r){ return r.qs.length; });
  out.stats.reports = t.REPORTS.map(function(r){ return r.id + ':' + r.qs.length; });
  if (t.REPORTS.length !== 3) bad('리포트 3종 아님: ' + t.REPORTS.length);
  if (counts.join(',') !== '18,15,15') bad('문항 수 ' + counts.join(','));
  var total = counts.reduce(function(a,b){ return a+b; }, 0);
  if (total !== 48) bad('총 문항 ' + total);
  t.REPORTS.forEach(function(rep){
    var ids = {};
    rep.qs.forEach(function(q){
      if (ids[q.id]) bad(rep.id + ' 중복 문항 id ' + q.id);
      ids[q.id] = 1;
      if (!q.q || !q.sub) bad(rep.id + ' 문항 문구 빈값 ' + q.id);
      if (!q.opts || q.opts.length < 3) bad(rep.id + ' 보기 부족 ' + q.id);
      q.opts.forEach(function(o){ if (!o.v || !o.l || typeof o.w !== 'number') bad(rep.id + ' 보기 형식 ' + q.id); });
    });
    if (rep.price !== 2900) bad(rep.id + ' 가격 ' + rep.price);
  });

  // 2) 최고/최저/무작위 조합으로 리포트 생성
  var combo = 0, minS = 999, maxS = -1, sectionMin = 99, htmlMin = 1e9;
  t.REPORTS.forEach(function(rep){
    var best = {}, worst = {};
    rep.qs.forEach(function(q){
      var mx = q.opts[0], mn = q.opts[0];
      q.opts.forEach(function(o){ if (o.w > mx.w) mx = o; if (o.w < mn.w) mn = o; });
      best[q.id] = mx.v; worst[q.id] = mn.v;
    });
    for (var n = 0; n < 40; n++){
      var ans = {};
      rep.qs.forEach(function(q, qi){
        ans[q.id] = q.opts[(n + qi) % q.opts.length].v;
      });
      if (n === 0) ans = best;
      if (n === 1) ans = worst;
      var r = t.computeReport(rep, ans);
      combo++;
      if (typeof r.score !== 'number' || r.score < rep.slo || r.score > rep.shi) bad(rep.id + ' 점수 범위 ' + r.score);
      minS = Math.min(minS, r.score); maxS = Math.max(maxS, r.score);
      if (!r.band || !r.band.t) bad(rep.id + ' 밴드 없음');
      if (!r.line || r.line.length < 40) bad(rep.id + ' 요약 짧음');
      if (!r.risk || !r.risk.t || !r.risk.body) bad(rep.id + ' 위험 포인트 없음');
      if (!r.sections || r.sections.length < 5) bad(rep.id + ' 섹션 5개 미만: ' + (r.sections || []).length);
      sectionMin = Math.min(sectionMin, r.sections.length);
      r.sections.forEach(function(s){
        if (!s.em || !s.h || !s.en) bad(rep.id + ' 섹션 머리 빈값');
        if (!s.html || s.html.length < 180) bad(rep.id + ' 섹션 내용 부실 ' + s.h + ' ' + (s.html || '').length);
        htmlMin = Math.min(htmlMin, (s.html || '').length);
        if (s.html.indexOf('undefined') >= 0) bad(rep.id + ' 섹션 undefined ' + s.h);
        if (s.html.indexOf('NaN') >= 0) bad(rep.id + ' 섹션 NaN ' + s.h);
      });
    }
  });
  out.stats.combos = combo; out.stats.scoreRange = [minS, maxS];
  out.stats.sectionMin = sectionMin; out.stats.htmlMin = htmlMin;

  // 3) 점수 방향성: 최고 답안 > 최저 답안
  t.REPORTS.forEach(function(rep){
    var best = {}, worst = {};
    rep.qs.forEach(function(q){
      var mx = q.opts[0], mn = q.opts[0];
      q.opts.forEach(function(o){ if (o.w > mx.w) mx = o; if (o.w < mn.w) mn = o; });
      best[q.id] = mx.v; worst[q.id] = mn.v;
    });
    var a = t.scoreOf(rep, best), b = t.scoreOf(rep, worst);
    if (!(a > b)) bad(rep.id + ' 최고/최저 역전 ' + a + '/' + b);
    if (a - b < 40) bad(rep.id + ' 점수 변별력 부족 ' + (a - b));
    out.stats[rep.id] = [b, a];
  });

  // 4) 마음 온도/편지/감지
  var sample='오늘 네가 좋아하던 카페 앞을 지나갔어. 아무 일도 아닌 척 걸었는데 문 앞에서 한참 멈춰 있었어.';
  t.MOODS.forEach(function(m){
    var txt=t.buildLetter(sample, m.k);
    if(txt.length<150) bad('편지 짧음: '+m.k);
    if(txt.indexOf('undefined')>=0) bad('편지 undefined: '+m.k);
    if(txt.indexOf('카페')<0) bad('편지에 사용자 문장 미반영: '+m.k);
  });
  out.stats.moodCount=t.MOODS.length;
  var cases={'보고싶어서 미치겠어':'miss','진짜 화가 나':'anger','차단했어':'block','내가 잘못했어 후회돼':'regret'};
  var got={};
  for(var k in cases){ got[k]=t.detectMood(k); if(got[k]!==cases[k]) bad('감지 실패 '+k+' -> '+got[k]); }
  out.stats.detect=got;

  // 5) Yes/No 카드
  ['yes','wait','no'].forEach(function(v){
    var d=t.ynData(v);
    if(d.why.length!==3) bad('카드 근거 3개 아님: '+v);
    if(!d.t||!d.line||!d.do||!d.bad) bad('카드 빈 필드: '+v);
  });

  // 6) 저장/불러오기
  var key=t.saveLetter('테스트 문장입니다', 'miss', '답장 본문');
  if(!key) bad('편지 저장 실패');
  var list=t.loadLetters();
  if(!list.length) bad('편지 목록 비어 있음');
  t.localStorage.removeItem(key);
  if(t.loadLetters().length!==0) bad('편지 삭제 실패');

  // 7) 전자책 가격
  var single=0; t.BOOKS.forEach(function(b){ single+=b.pr; });
  out.stats.books={single:single, set:21600};
  if(single!==22600) bad('개별 합계 '+single);
  if(!(21600<single)) bad('세트가 개별보다 비쌈');

  // 8) 날짜
  var ds=t.daysSince('2026-11-01');
  if(!(typeof ds==='number' && ds>=0)) bad('daysSince 실패: '+ds);
  if(t.daysSince('abc')!==null) bad('잘못된 날짜 통과');
  if(t.daysSince('2099-01-01')!==null) bad('미래 날짜 통과');

  return JSON.stringify(out);
})()
"""

ctx = quickjs.Context()
ctx.eval(STUB)
try:
    ctx.eval(hooked)
    ok("앱 스크립트 로드 · init() 예외 없음")
except Exception as e:
    fail("스크립트 실행 실패: %s" % str(e)[:400])

try:
    res = json.loads(ctx.eval(TESTS))
    print("   문항 %s (총 48) · 조합 %d · 점수 %s"
          % (res["stats"]["reports"], res["stats"]["combos"], res["stats"]["scoreRange"]))
    print("   최소 섹션 %d · 최소 본문 %d자 · 리포트별 최저/최고 %s/%s/%s"
          % (res["stats"]["sectionMin"], res["stats"]["htmlMin"],
             res["stats"].get("mind"), res["stats"].get("golden"), res["stats"].get("cause")))
    if res["errors"]:
        for e in res["errors"][:12]:
            fail("로직: " + e)
    else:
        ok("리포트 엔진 통과 (48문항 · 3종 · %d조합 · 5+섹션)" % res["stats"]["combos"])
        ok("점수 변별력 · 편지 %d종 · 감지 · 저장/삭제 · 카드 · 전자책" % res["stats"]["moodCount"])
except Exception as e:
    fail("로직 테스트 실패: %s" % str(e)[:400])

# ------------------------------------------------------------------ 6. 미니앱
print("\n[6] 미니앱 동기화본")
MP = os.path.join(WORK, "miniapps", "reunion-analyzer", "index.html")
if not os.path.exists(MP):
    fail("미니앱 파일 없음 (scripts/sync_miniapp.py 실행 필요)")
else:
    ms = open(MP, encoding="utf-8").read()
    check("WEBAPP_ONLY" not in ms, "웹 전용 블록 제거됨")
    check("manifest.json" not in ms and "serviceWorker" not in ms, "manifest·서비스워커 없음")
    check("og:" not in ms, "og 메타 없음")
    check('rel="manifest"' not in ms, "manifest 링크 없음")
    check(not re.findall(r'(?:src|href)="https?://', ms), "외부 참조 없음")
    check(not re.findall(r'(?:src|href)="assets/', ms), "상대 자원 참조 없음")
    check("data:image/jpeg;base64," in ms, "히어로 base64 인라인")
    check(ms.count("data:image/jpeg;base64,") == 1, "히어로 base64 1회만 (중복 없음)")
    check("<title>🌙 매일 밤 이별</title>" in ms, "미니앱 제목")
    size_kb = len(ms.encode("utf-8")) / 1024
    check(size_kb < 420, "미니앱 HTML %.0fKB (<420KB)" % size_kb)
    for sc in re.findall(r"<script>(.*?)</script>", ms, re.S):
        try:
            esprima.parseScript(sc)
            ok("미니앱 스크립트 문법 OK")
        except Exception as e:
            fail("미니앱 스크립트 오류: %s" % e)

print("\n" + "=" * 60)
print("통과 %d · 실패 %d" % (len(oks), len(fails)))
if fails:
    for f in fails:
        print("  ✗ " + f)
    sys.exit(1)
print("점검 통과 — 배포 가능 상태")
