#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""매일 밤 이별 — 배포 패키지 자체 점검.

    python3 scripts/verify.py

1) index.html 메타태그 · PWA/공유 태그
2) 상대경로 자원이 실제로 있는지 + 외부 CDN 의존이 없는지
3) manifest.json · 아이콘 실물 크기
4) 인라인 <script> 문법 (esprima)
5) quickjs + 가짜 DOM 으로 앱 초기화·핵심 계산을 실제로 돌려 본다
6) miniapps/ 동기화본이 단독 동작 조건(외부 참조·웹 전용 블록 없음)을 지키는지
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
print("[1] 메타태그 · 공유")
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

# ------------------------------------------------------------------ 2. 자원
print("\n[2] 자원 경로 · 외부 의존")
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

# ------------------------------------------------------------------ 4. 문법
print("\n[4] 인라인 스크립트 문법")
import esprima
scripts = re.findall(r"<script>(.*?)</script>", src, re.S)
js = scripts[0]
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
    style:{}, classList:makeCL(), parentNode:null,
    setAttribute:function(k,v){ this['a_'+k]=v; }, getAttribute:function(k){ return this['a_'+k]===undefined?null:this['a_'+k]; },
    hasAttribute:function(k){ return this['a_'+k]!==undefined; },
    addEventListener:function(t,fn){ (h[t]=h[t]||[]).push(fn); }, removeEventListener:function(){},
    appendChild:function(c){ return c; }, insertBefore:function(){}, insertAdjacentHTML:function(){},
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
  addEventListener:function(){},
  body:{ classList:makeCL(), contains:function(){ return true; }, appendChild:function(){} }
};
var navigator = { userAgent:'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari/604.1', share:undefined };
var location = { href:'https://xrhyun30-code.github.io/reunion-analyzer/', search:'', hash:'' };
var history = { replaceState:function(){} };
var window = globalThis;
globalThis.addEventListener = function(){};
globalThis.scrollTo = function(){};
var __iv = 0;
globalThis.setTimeout = function(fn,ms){ return ++__iv; };
globalThis.clearTimeout = function(){};
globalThis.setInterval = function(){ return ++__iv; };
globalThis.clearInterval = function(){};
globalThis.requestAnimationFrame = function(){ return ++__iv; };
"""

HOOK = r"""
window.__t = {
  ARCH:ARCH, VERDICTS:VERDICTS, MOODS:MOODS, BOOKS:BOOKS,
  computeHeart:computeHeart, buildLetter:buildLetter, detectMood:detectMood,
  ynData:ynData, daysSince:daysSince, dayKey:dayKey, won:won,
  profile:profile, localStorage:localStorage, keysWith:keysWith,
  saveLetter:saveLetter, loadLetters:loadLetters, CONFIG:CONFIG
};
"""

hooked = js.replace("})();", HOOK + "\n})();", 1)
if hooked == js:
    fail("훅 주입 실패")
    hooked = js

TESTS = r"""
(function(){
  var t = window.__t, out = { errors:[], stats:{} };
  function bad(m){ out.errors.push(m); }

  // 1) 마음 온도: 모든 조합
  var contacts=['active','light','cut','read','block'], tones=['warm','plain','dry','none'],
      bys=['them','me','both'], lens=['short','mid','long'], dayList=[1,7,20,40,90,150,300];
  var n=0, minT=999, maxT=-1;
  contacts.forEach(function(c){ tones.forEach(function(to){ bys.forEach(function(b){ lens.forEach(function(l){
    dayList.forEach(function(d){
      var r = t.computeHeart({date:'', days:d, contact:c, tone:to, byWhom:b, length:l});
      n++;
      if(!(r.temp>=6 && r.temp<=96)) bad('온도 범위: '+r.temp);
      minT=Math.min(minT,r.temp); maxT=Math.max(maxT,r.temp);
      var sum=0; r.ratio.forEach(function(v){ sum+=v; if(v<0) bad('비율 음수'); });
      if(Math.abs(sum-100)>2) bad('비율 합: '+sum);
      if(r.ratio.length!==5) bad('비율 5개 아님');
      if(r.thoughts.length!==3) bad('생각 3개 아님');
      if(r.opens.length<2) bad('문구 2개 미만');
      if(!r.stage || !r.hint || !r.timing || !r.meta) bad('빈 필드');
      [r.stage,r.hint,r.timing,r.meta].forEach(function(s){ if(String(s).indexOf('undefined')>=0) bad('undefined 문자열'); });
    });
  });});});});
  out.stats.combos=n; out.stats.tempRange=[minT,maxT];

  // 2) 방향성: 차단 < 연락 중, 오래될수록(200일) 낮아짐
  var base={date:'', days:40, tone:'plain', byWhom:'them', length:'mid'};
  function tempOf(over){ var o={}; for(var k in base) o[k]=base[k]; for(var k2 in over) o[k2]=over[k2]; return t.computeHeart(o).temp; }
  var act=tempOf({contact:'active'}), blk=tempOf({contact:'block'});
  if(!(act>blk)) bad('연락중('+act+')이 차단('+blk+')보다 높지 않음');
  out.stats.actVsBlock=[act,blk];
  var d1=tempOf({days:1}), d40=tempOf({days:40}), d300=tempOf({days:300});
  if(!(d40>d1)) bad('40일이 1일보다 높지 않음');
  if(!(d300<d40)) bad('300일이 40일보다 높지 않음');
  out.stats.byDay=[d1,d40,d300];

  // 3) 날짜 계산
  var ds=t.daysSince('2026-11-01');
  if(!(typeof ds==='number' && ds>=0)) bad('daysSince 실패: '+ds);
  if(t.daysSince('abc')!==null) bad('잘못된 날짜 통과');
  if(t.daysSince('2099-01-01')!==null) bad('미래 날짜 통과');

  // 4) 편지: 8가지 마음 전부
  var sample='오늘 네가 좋아하던 카페 앞을 지나갔어. 아무 일도 아닌 척 걸었는데 문 앞에서 한참 멈춰 있었어.';
  t.MOODS.forEach(function(m){
    var txt=t.buildLetter(sample, m.k);
    if(txt.length<150) bad('편지 짧음: '+m.k);
    if(txt.indexOf('undefined')>=0) bad('편지 undefined: '+m.k);
    if(txt.indexOf('카페')<0) bad('편지에 사용자 문장 미반영: '+m.k);
  });
  out.stats.moodCount=t.MOODS.length;

  // 5) 키워드 감지
  var cases={'보고싶어서 미치겠어':'miss','진짜 화가 나':'anger','차단했어':'block','내가 잘못했어 후회돼':'regret'};
  var got={};
  for(var k in cases){ got[k]=t.detectMood(k); if(got[k]!==cases[k]) bad('감지 실패 '+k+' -> '+got[k]); }
  out.stats.detect=got;

  // 6) Yes/No 카드 데이터
  ['yes','wait','no'].forEach(function(v){
    var d=t.ynData(v);
    if(d.why.length!==3) bad('카드 근거 3개 아님: '+v);
    if(!d.t||!d.line||!d.do||!d.bad) bad('카드 빈 필드: '+v);
  });

  // 7) 저장/불러오기
  var key=t.saveLetter('테스트 문장입니다', 'miss', '답장 본문');
  if(!key) bad('편지 저장 실패');
  var list=t.loadLetters();
  if(!list.length) bad('편지 목록 비어 있음');
  t.localStorage.removeItem(key);
  if(t.loadLetters().length!==0) bad('편지 삭제 실패');

  // 8) 전자책 가격
  var single=0; t.BOOKS.forEach(function(b){ single+=b.pr; });
  out.stats.books={single:single, set:21600};
  if(single!==22600) bad('개별 합계 '+single);
  if(!(21600<single)) bad('세트가 개별보다 비쌈');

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
    print("   조합 %d / 온도 %s / 연락중vs차단 %s / 일수별 %s"
          % (res["stats"]["combos"], res["stats"]["tempRange"],
             res["stats"]["actVsBlock"], res["stats"]["byDay"]))
    print("   감지 %s / 전자책 %s" % (res["stats"]["detect"], res["stats"]["books"]))
    if res["errors"]:
        for e in res["errors"][:12]:
            fail("로직: " + e)
    else:
        ok("로직 테스트 통과 (%d조합 · 편지 %d종 · 저장/삭제 · 카드)" % (res["stats"]["combos"], res["stats"]["moodCount"]))
except Exception as e:
    fail("로직 테스트 실패: %s" % str(e)[:400])

# ------------------------------------------------------------------ 6. 미니앱
print("\n[6] 미니앱 동기화본")
MP = os.path.join(WORK, "miniapps", "reunion-analyzer", "index.html")
if not os.path.exists(MP):
    fail("미니앱 파일 없음")
else:
    ms = open(MP, encoding="utf-8").read()
    check("WEBAPP_ONLY" not in ms, "웹 전용 블록 제거됨")
    check("manifest.json" not in ms and "serviceWorker" not in ms, "manifest·서비스워커 없음")
    check("og:" not in ms, "og 메타 없음")
    check('rel="manifest"' not in ms, "manifest 링크 없음")
    check(not re.findall(r'(?:src|href)="https?://', ms), "외부 참조 없음")
    check("<title>🌙 매일 밤 이별</title>" in ms, "미니앱 제목")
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
