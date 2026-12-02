#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""재회분석 PWA 패키지 자체 점검 스크립트.

    python3 scripts/verify.py

1) index.html 의 PWA/공유 메타태그가 다 있는지
2) 상대경로(href/src)로 걸린 파일이 실제로 있는지 + 미니앱 전용 링크(pickle://, prompt:)가 없는지
3) manifest.json 문법·아이콘 파일·실제 픽셀 크기가 맞는지
4) 인라인 <script> 문법 오류가 없는지 (esprima)
5) 실제 JS 엔진(quickjs)에 가짜 DOM 을 물려 앱 로직을 돌려 계산·분석·복사·공유가 예외 없이 도는지
"""

import json
import os
import re
import sys

from lxml import html as LH
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
fails = []
oks = []


def ok(msg):
    oks.append(msg)
    print("  ✓ " + msg)


def fail(msg):
    fails.append(msg)
    print("  ✗ " + msg)


def check(cond, msg):
    if cond:
        ok(msg)
    else:
        fail(msg)
    return cond


# ---------------------------------------------------------------- 1. HTML 메타
print("[1] index.html 메타태그")
src = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
doc = LH.fromstring(src)

meta_by_name = {}
for m in doc.iter("meta"):
    key = m.get("name") or m.get("property")
    if key:
        meta_by_name[key.lower()] = m.get("content", "")

required_meta = [
    "viewport", "theme-color", "description", "color-scheme",
    "apple-mobile-web-app-capable", "apple-mobile-web-app-status-bar-style",
    "apple-mobile-web-app-title", "mobile-web-app-capable",
    "og:type", "og:title", "og:description", "og:image", "og:url", "og:locale",
    "twitter:card", "twitter:title", "twitter:description", "twitter:image",
]
for name in required_meta:
    check(name in meta_by_name, "meta '%s'" % name)

check("viewport-fit=cover" in meta_by_name.get("viewport", ""), "viewport-fit=cover")
check(meta_by_name.get("twitter:card") == "summary_large_image", "twitter:card = summary_large_image")

links = {l.get("rel"): l.get("href") for l in doc.iter("link")}
check(links.get("manifest") == "manifest.json", "link rel=manifest → manifest.json")
check(links.get("apple-touch-icon") == "icons/apple-touch-icon.png", "apple-touch-icon 경로")
icons = {l.get("href") for l in doc.iter("link") if l.get("rel") == "icon"}
check("icons/favicon-32.png" in icons, "favicon 32")
check(any("pretendard" in (l.get("href") or "").lower() for l in doc.iter("link")), "Pretendard CDN 링크")

title = (doc.findtext(".//title") or "").strip()
check("재회" in title, "title: %s" % title)
check(doc.get("{http://www.w3.org/XML/1998/namespace}lang") == "ko" or doc.get("lang") == "ko", "html lang=ko")

# ------------------------------------------------------- 2. 상대경로 정합성
print("\n[2] 상대경로 파일 존재 / 금지 링크")
local_refs = set()
for el in doc.iter():
    for attr in ("href", "src"):
        v = el.get(attr)
        if not v:
            continue
        if v.startswith(("http://", "https://", "mailto:", "#", "data:")):
            continue
        local_refs.add(v.split("?")[0].split("#")[0])
for ref in sorted(local_refs):
    if ref in ("", "./"):
        continue
    check(os.path.exists(os.path.join(ROOT, ref)), "참조 파일 있음: %s" % ref)

check("pickle://" not in src, "미니앱 전용 pickle:// 링크 없음")
check(not re.search(r'href="prompt:', src), "prompt: 링크 없음")
check("navigator.share" in src, "navigator.share 공유 구현")
check("serviceWorker" in src, "서비스 워커 등록 코드")
check(src.count("<style") == 1 and src.count("<script") == 1, "단일 HTML(외부 CSS/JS 파일 없음)")

# ------------------------------------------------------------- 3. manifest
print("\n[3] manifest.json / 아이콘")
mf = json.load(open(os.path.join(ROOT, "manifest.json"), encoding="utf-8"))
check(mf["name"] == "재회 확률 & 카톡 온도 분석기", "name = %s" % mf["name"])
check(mf["short_name"] == "재회분석", "short_name = %s" % mf["short_name"])
check(mf["display"] == "standalone", "display = standalone")
check(mf["start_url"] == "./" and mf["scope"] == "./", "start_url·scope 상대경로(하위 폴더 배포 호환)")
check(len(mf.get("shortcuts", [])) == 3, "바로가기 3개")
check("ko" == mf.get("lang"), "lang ko")

for icon in mf["icons"]:
    path = os.path.join(ROOT, icon["src"])
    if not check(os.path.exists(path), "manifest 아이콘 %s" % icon["src"]):
        continue
    w, h = icon["sizes"].split("x")
    im = Image.open(path)
    check(im.size == (int(w), int(h)) and im.format == "PNG",
          "%s 실제 %dx%d PNG" % (icon["src"], im.width, im.height))

for name, w, h in [("icons/apple-touch-icon.png", 180, 180),
                   ("icons/favicon-32.png", 32, 32),
                   ("icons/og-1200x630.png", 1200, 630)]:
    p = os.path.join(ROOT, name)
    if check(os.path.exists(p), "%s 있음" % name):
        im = Image.open(p)
        check(im.size == (w, h), "%s %dx%d" % (name, im.width, im.height))

# ------------------------------------------------------ 4. JS 문법 (esprima)
print("\n[4] 인라인 스크립트 문법")
import esprima

scripts = re.findall(r"<script[^>]*>(.*?)</script>", src, re.S)
check(len(scripts) == 1, "인라인 스크립트 1개")
js = scripts[0]
try:
    esprima.parseScript(js)
    ok("esprima 파싱 성공 (%d bytes)" % len(js.encode("utf-8")))
except Exception as e:  # pragma: no cover
    fail("esprima 파싱 실패: %s" % e)

# --------------------------------------------------- 5. quickjs 로직 실행
print("\n[5] quickjs + 가짜 DOM 실행")
import quickjs

STUB = r"""
var __ls = {}, __ss = {};
var localStorage = {
  getItem:function(k){ return Object.prototype.hasOwnProperty.call(__ls,k) ? __ls[k] : null; },
  setItem:function(k,v){ __ls[k]=String(v); },
  removeItem:function(k){ delete __ls[k]; }
};
var sessionStorage = {
  getItem:function(k){ return Object.prototype.hasOwnProperty.call(__ss,k) ? __ss[k] : null; },
  setItem:function(k,v){ __ss[k]=String(v); },
  removeItem:function(k){ delete __ss[k]; }
};
function makeCL(){ return { _s:{}, add:function(c){this._s[c]=1;}, remove:function(c){delete this._s[c];},
  toggle:function(c,f){ if(f===undefined){ this._s[c]=!this._s[c]; } else if(f){ this._s[c]=1; } else { delete this._s[c]; } },
  contains:function(c){ return !!this._s[c]; } }; }
function makeEl(id){
  var ls = {};
  return { id:id||'', className:'', textContent:'', innerHTML:'', value:'', hidden:false, href:'#',
    style:{}, children:[], classList:makeCL(),
    setAttribute:function(k,v){ this['a_'+k]=v; }, getAttribute:function(k){ return this['a_'+k]||null; },
    appendChild:function(c){ this.children.push(c); return c; }, removeChild:function(){},
    addEventListener:function(t,fn){ (ls[t]=ls[t]||[]).push(fn); }, removeEventListener:function(){},
    querySelectorAll:function(){ return []; }, querySelector:function(){ return null; },
    focus:function(){}, select:function(){}, setSelectionRange:function(){}, scrollIntoView:function(){},
    fire:function(t,e){ (ls[t]||[]).forEach(function(fn){ fn(e||{}); }); } };
}
var __byId = {};
var document = {
  readyState:'complete',
  getElementById:function(id){ if(!__byId[id]) __byId[id]=makeEl(id); return __byId[id]; },
  createElement:function(tag){ return makeEl(''); },
  querySelector:function(){ return null; }, querySelectorAll:function(){ return []; },
  addEventListener:function(){},
  body:{ classList:makeCL(), appendChild:function(){}, removeChild:function(){} }
};
var navigator = { userAgent:'Mozilla/5.0 (Macintosh) AppleWebKit/605 Safari/605', clipboard:null };
var location = { href:'https://example.github.io/reunion-analyzer/', search:'', hash:'' };
var window = globalThis;
globalThis.addEventListener = function(){};
globalThis.matchMedia = function(){ return { matches:false, addEventListener:function(){} }; };
globalThis.scrollTo = function(){};
var __timers = 0;
globalThis.setTimeout = function(fn,ms){ __timers++; return __timers; };
globalThis.clearTimeout = function(){};
"""

HOOK = """
window.__t = {
  DIAG:DIAG, DEF:DEF, CHECKS:CHECKS, STAGES:STAGES,
  computeDiag:computeDiag, planFor:planFor, templatesFor:templatesFor, offsetFor:offsetFor,
  dayInfo:dayInfo, analyzeTone:analyzeTone, detectIntent:detectIntent,
  diagText:diagText, toneTextOut:toneTextOut, timerTextOut:timerTextOut,
  state:state, showTab:showTab, copyCurrent:copyCurrent, doShare:doShare,
  applyConfig:applyConfig, CONFIG:CONFIG, LS:LS, clamp:clamp,
  showInstallBar:showInstallBar, hideInstallBar:hideInstallBar
};
"""
hooked = js.replace("})();", HOOK + "\n})();")
if hooked == js:
    fail("테스트 훅 주입 실패 (IIFE 종료 패턴 불일치)")
    hooked = js

TESTS = r"""
(function(){
  var t = window.__t, out = { errors:[], stats:{} };

  function near(v,lo,hi,name){
    if(typeof v !== 'number' || isNaN(v) || v < lo || v > hi) out.errors.push(name+' 범위 이상: '+v);
  }

  // 1) 진단: 모든 선택 조합(4^8 = 65,536)에서 예외·범위 확인
  var vals = t.DIAG.map(function(q){ return q.opts.map(function(o){ return o.v; }); });
  var seen = {}, count = 0, stageCount = {golden:0,cooling:0,caution:0,danger:0};
  function walk(i, ans){
    if(i === vals.length){
      var r = t.computeDiag(ans);
      near(r.pct, 8, 96, 'pct');
      if(!t.STAGES[r.stage]) out.errors.push('알 수 없는 단계: '+r.stage);
      stageCount[r.stage]++;
      var plan = t.planFor(ans);
      if(plan.dos.length !== 3) out.errors.push('할 일 3개 아님');
      if(plan.donts.length < 1 || plan.donts.length > 3) out.errors.push('금지 1~3개 아님');
      var tpl = t.templatesFor(ans);
      if(tpl.length !== 2) out.errors.push('추천 멘트 2개 아님');
      tpl.forEach(function(x){ if(!x.text || x.text.length < 10) out.errors.push('빈 멘트'); });
      var txt = t.diagText();
      if(!txt || txt.indexOf('undefined') >= 0) out.errors.push('결과 텍스트에 undefined');
      count++;
      return;
    }
    vals[i].forEach(function(v){ ans[t.DIAG[i].id] = v; walk(i+1, ans); });
  }
  walk(0, {});
  out.stats.combos = count;
  out.stats.stages = stageCount;

  // 2) 기본값(아무것도 안 고른 상태)
  var d = t.computeDiag({});
  near(d.pct, 8, 96, '기본 pct');
  out.stats.defaultPct = d.pct;
  out.stats.defaultStage = d.stage;

  // 3) 차단 + 장기 공백은 위험 구간으로 내려가야 함
  var blocked = t.computeDiag({q2:'block', q3:'long'});
  if(blocked.pct > 30) out.errors.push('차단인데 pct가 30 초과');

  // 4) 카톡 온도 분석
  var texts = ['', 'ㅇㅇ', '요즘 바빠서 나중에 연락할게', '왜 연락했어?', '잘 지내? 보고 싶었어',
               '화나서 미치겠어 진짜', '오랜만이야. 요즘 어떻게 지내? 우리 그때 정말 좋았는데 ㅋㅋ'];
  var style = { len:'line', emoji:'none', q:'none', speed:'hours' };
  texts.forEach(function(tx){
    var r = t.analyzeTone(tx, style);
    near(r.ho, 4, 97, '호감도'); near(r.dist, 4, 96, '거리감'); near(r.guard, 4, 96, '방어기제');
    if(r.replies.length !== 3) out.errors.push('답장 3종 아님');
    r.replies.forEach(function(rep){ if(!rep.text) out.errors.push('빈 답장'); });
    if(!r.worst.text || !r.worst.why) out.errors.push('최악 답장 비어 있음');
    if(!r.headline) out.errors.push('헤드라인 비어 있음');
  });
  out.stats.intents = texts.map(function(tx){ return t.detectIntent(tx); });

  // 5) 공백기 계산
  if(t.dayInfo('', 18) !== null) out.errors.push('빈 날짜인데 null 아님');
  var info = t.dayInfo('2026-11-14', 24);
  if(!info || typeof info.days !== 'number' || info.days < 0) out.errors.push('공백기 계산 실패');
  if(t.dayInfo('abc', 18) !== null) out.errors.push('잘못된 날짜인데 null 아님');
  var future = t.dayInfo('2099-01-01', 18);
  if(!future || future.tone !== 'wait') out.errors.push('미래 날짜 톤 오류');
  var tt = t.timerTextOut();
  if(!tt || tt.indexOf('undefined') >= 0) out.errors.push('타이머 텍스트 이상');

  // 6) UI 액션: 저장·탭 이동·복사·공유가 예외 없이
  t.LS.set('reunion.diag.q1','fight');
  t.state.ans.q1 = 'fight';
  t.showTab('tone'); t.showTab('timer');
  try{ t.copyCurrent(); }catch(e){ out.errors.push('copyCurrent 예외: '+e); }
  try{ t.doShare(); }catch(e){ out.errors.push('doShare 예외: '+e); }
  try{ t.applyConfig(); }catch(e){ out.errors.push('applyConfig 예외: '+e); }
  var tone = t.toneTextOut();
  if(!tone || tone.indexOf('undefined') >= 0) out.errors.push('온도 텍스트 이상');

  // 7) 공유는 navigator.share 가 있으면 호출되어야 함
  var shared = null;
  navigator.share = function(p){ shared = p; return { then:function(){ return this; } }; };
  t.doShare();
  if(!shared || !shared.url || shared.url.indexOf('http') !== 0) out.errors.push('share 호출/url 누락');
  out.stats.shareUrl = shared ? shared.url : null;
  navigator.share = undefined;

  // 8) 설정 기본값
  out.stats.config = { ebookUrl:t.CONFIG.ebookUrl, inquiryUrl:t.CONFIG.inquiryUrl };

  // 9) 전자책·문의 링크를 넣었을 때 버튼이 켜지고, 설치 안내 바가 예외 없이 뜰는지
  t.CONFIG.ebookUrl = 'https://posty.pe/example';
  t.CONFIG.inquiryUrl = 'mailto:hello@example.com';
  try{ t.applyConfig(); }catch(e){ out.errors.push('applyConfig(설정있음) 예외: '+e); }
  var eb = document.getElementById('ebookBtn');
  if(eb.hidden !== false) out.errors.push('전자책 버튼이 안 보임');
  if(String(eb.href).indexOf('posty.pe') < 0) out.errors.push('전자책 링크 미반영: '+eb.href);
  var ir = document.getElementById('inquiryRow');
  if(ir.hidden !== false) out.errors.push('문의 줄이 안 보임');
  if(String(document.getElementById('inquiryLink').textContent).indexOf('@') < 0) out.errors.push('문의 링크 텍스트 미반영');
  try{ t.showInstallBar('ios'); t.hideInstallBar(true); }catch(e){ out.errors.push('설치 바 예외: '+e); }

  return JSON.stringify(out);
})()
"""

ctx = quickjs.Context()
ctx.eval(STUB)
try:
    ctx.eval(hooked)
    ok("앱 스크립트 로드·초기화 예외 없음")
except Exception as e:
    fail("스크립트 실행 실패: %s" % str(e)[:400])

try:
    res = json.loads(ctx.eval(TESTS))
    print("   조합 수: %d / 단계 분포: %s" % (res["stats"]["combos"], res["stats"]["stages"]))
    print("   기본 진단: %s%% (%s)" % (res["stats"]["defaultPct"], res["stats"]["defaultStage"]))
    print("   의도 판정: %s" % res["stats"]["intents"])
    if res["errors"]:
        for e in res["errors"][:10]:
            fail("로직: " + e)
    else:
        ok("로직 테스트 통과 (진단 %d조합 · 온도 %d문장 · 공백기 · 복사/공유)"
           % (res["stats"]["combos"], len(res["stats"]["intents"])))
except Exception as e:
    fail("로직 테스트 실패: %s" % str(e)[:400])

# ---------------------------------------------------------------- 결과 요약
print("\n" + "=" * 60)
print("통과 %d · 실패 %d" % (len(oks), len(fails)))
if fails:
    for f in fails:
        print("  ✗ " + f)
    sys.exit(1)
print("패키지 점검 통과 — 배포 가능 상태")
