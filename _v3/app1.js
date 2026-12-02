(function(){
  'use strict';

  /* ============ 배포 설정 ============ */
  var CONFIG = {
    // 전자책 판매 페이지 주소. 비우면 '준비 중' 안내가 뜬다.
    ebookUrl: '',
    shareUrl: 'https://xrhyun30-code.github.io/reunion-analyzer/'
  };
  var PRICE_REPORT = 2900;
  var BETA_LABEL = '정가 2,900원 · 베타 무료 오픈';
  var SURVEY_KEY = 'mnmb.v4.survey';
  var SURVEY_OPTS = [
    { k:'yes', l:'있어요, 낼 의향 있어요' },
    { k:'mid', l:'1,900원이면 볼래요' },
    { k:'free', l:'무료면 좋아요' }
  ];
  var COMMUNITY = {
    heal: {
      kicker:'회복 커뮤니티 · 베타 준비 중',
      killer:'울어도 벤츠에서 울자',
      body:'잘 우는 사람은 아직 다정한 사람이야. 이별 직후의 밤을 혼자 지나지 않도록, 같은 시간을 견디는 사람들만 들어오는 조용한 방을 준비하고 있어.',
      note:'지금은 알림만 받아둘 수 있어. 문이 열리면 가장 먼저 알려줄게.'
    },
    meet: {
      kicker:'프리미엄 새로운 만남 · 베타 준비 중',
      killer:'사람은 사람으로 잊는다',
      body:'잊으려고 애쓰는 밤이 길어질수록, 마음은 더 그 사람 쪽으로 돌아가. 대신 새로운 사람을 만나는 일. 검증된 소개로만 여는 별도의 공간이야.',
      note:'입장권이 필요한 별도 공간이야. 지금은 오픈 알림만 신청할 수 있어.'
    }
  };

  window.__errs = [];
  window.addEventListener('error', function(e){ try{ window.__errs.push(String(e.message || e)); }catch(_){ } });

  /* ============ 유틸 ============ */
  function $(s, r){ return (r || document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n){ return (n < 10 ? '0' : '') + n; }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function now(){ return new Date(); }
  function dayKey(d){ d = d || now(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); }
  var WD = ['일','월','화','수','목','금','토'];
  function prettyDate(d){ d = d || now(); return (d.getMonth()+1) + '월 ' + d.getDate() + '일 ' + WD[d.getDay()] + '요일'; }

  function lsGet(k){
    try{ var v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); }catch(e){ return null; }
  }
  function lsSet(k, v){
    try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; }
  }
  function lsDel(k){ try{ localStorage.removeItem(k); }catch(e){} }
  function keysWith(prefix){
    var out = [];
    try{
      for (var i = 0; i < localStorage.length; i++){
        var k = localStorage.key(i);
        if (k && k.indexOf(prefix) === 0) out.push(k);
      }
    }catch(e){}
    return out;
  }

  function hashStr(s){
    var h = 2166136261;
    for (var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed){
    var a = seed >>> 0;
    return function(){
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(arr, r){ return arr[Math.floor(r() * arr.length) % arr.length]; }
  function shuffle(arr, r){
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--){ var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function clamp(n, lo, hi){ return Math.max(lo, Math.min(hi, n)); }

  /* ============ 토스트 · 시트 ============ */
  var toastEl = $('#toast'), toastT = null;
  function toast(msg){
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function(){ toastEl.classList.remove('on'); }, 2400);
  }
  var sheetEl = $('#sheet'), backdropEl = $('#backdrop');
  function openSheet(html){
    $('#sheetBody').innerHTML = html;
    backdropEl.classList.add('on');
    sheetEl.classList.add('on');
    sheetEl.setAttribute('aria-hidden', 'false');
    sheetEl.scrollTop = 0;
    bindSheet();
  }
  function closeSheet(){
    backdropEl.classList.remove('on');
    sheetEl.classList.remove('on');
    sheetEl.setAttribute('aria-hidden', 'true');
  }
  if (backdropEl) backdropEl.addEventListener('click', closeSheet);

  function copyText(t, okMsg){
    function last(){ showCopySheet(t); }
    function execFallback(){
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;border:0;padding:0';
      document.body.appendChild(ta);
      var done = false;
      try{
        ta.select();
        ta.setSelectionRange(0, t.length);
        done = document.execCommand('copy');
      }catch(e){ done = false; }
      document.body.removeChild(ta);
      if (done) toast(okMsg || '복사했어 ✓');
      else last();
    }
    if (navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(t).then(function(){ toast(okMsg || '복사했어 ✓'); }, execFallback);
    } else {
      execFallback();
    }
  }
  function showCopySheet(t){
    openSheet('<h3 id="sheetTitle">복사할 문장</h3>' +
      '<p class="sh-sub">아래 글을 길게 눌러 전체 선택한 뒤 복사해 줘.</p>' +
      '<div id="copyBox" style="white-space:pre-wrap;font-size:13px;line-height:1.8;color:var(--ink);background:var(--card2);border:1px solid var(--line);border-radius:10px;padding:14px;-webkit-user-select:text;user-select:text">' + esc(t) + '</div>' +
      '<button class="btn ghost wide" type="button" style="margin-top:10px" data-close="1">닫기</button>');
    try{
      var box = document.getElementById('copyBox');
      var r = document.createRange();
      r.selectNodeContents(box);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
    }catch(e){}
  }
  function bindSheet(){
    $$('#sheetBody [data-close]').forEach(function(b){ b.addEventListener('click', closeSheet); });
    $$('#sheetBody [data-soon]').forEach(function(b){
      b.addEventListener('click', function(){
        toast('지금은 준비 중이야. 열리면 가장 먼저 알려줄게.');
      });
    });
    $$('#sheetBody [data-notify]').forEach(function(b){
      b.addEventListener('click', function(){
        var which = b.getAttribute('data-notify');
        var box = lsGet('mnmb.v4.notify') || {};
        box[which] = Date.now();
        lsSet('mnmb.v4.notify', box);
        closeSheet();
        toast('알림 신청했어. 문이 열리면 가장 먼저 알려줄게 🤍');
      });
    });
  }

  /* ============ 데이터: 인사 · 한마디 ============ */
  var GREETS = [
    '오늘도 그 사람 생각으로 하루를 닫았구나. 앉아, 들어줄게.',
    '밤이 왔어. 오늘 하루는 네 편이었길 바랄게.',
    '낮엔 괜찮은 척했지. 이제 여기선 안 그래도 돼.',
    '아직 안 자는 거 알아. 딱 한 장만 보고 자자.'
  ];
  var QUOTES = [
    '연락은 타이밍보다 문장이 더 중요해. 짧게, 질문 하나만.',
    '그 사람이 너를 잊는 속도보다, 네가 너를 잃는 속도가 더 빨라. 오늘은 너부터.',
    '읽씹은 거절이 아니라 회피인 경우가 대부분이야. 회피는 시간이 풀어.',
    '보고 싶다는 말은 참아도 돼. 대신 오늘 너를 잘 챙겨.',
    '상대의 SNS를 보는 시간은 아픔을 새로고침하는 시간이야.',
    '이별 후 3~8주는 상대도 흔들리는 구간이야. 조급함이 제일 위험해.',
    '차단은 감정의 벽이야. 벽은 두드릴수록 단단해져.',
    '답장이 늦는 건 마음이 식어서가 아니라 문장을 고민해서인 경우도 많아.',
    '미련은 남아 있는 사랑이 아니라, 아직 정리되지 않은 온도야.',
    '재회는 다시 시작이 아니라, 같은 관계를 더 나은 규칙으로 다시 세우는 일이야.'
  ];
  function timeGreet(){
    var h = now().getHours();
    if (h >= 22 || h < 4) return GREETS[0];
    if (h >= 4 && h < 7) return '잠이 안 오는 새벽이네. 물 한 잔 마시고 앉아.';
    if (h >= 7 && h < 18) return '낮엔 바쁘게 지내는 게 제일이야. 밤에 다시 올게.';
    return GREETS[1];
  }

  /* ============ 데이터: 속마음 아키타입 12 ============ */
  var ARCH = [
    { k:'ling', em:'🌙', name:'미련형', tag:'아직 네 이름을 검색해',
      now:['정리했다고 말했지만, 정리된 건 말뿐이야.','익숙한 동선에서 자꾸 네가 튀어나와.','새로운 사람을 만나도 네 기준으로 비교하게 돼.'],
      on:'추억을 건드리지 않는 가벼운 안부 한 줄.', off:'“우리 다시” 같은 큰 문장 — 지금은 부담만 돼.' },
    { k:'pride', em:'🗿', name:'자존심형', tag:'먼저 보내면 지는 것 같아',
      now:['보고 싶은데, 먼저 연락하면 지는 것 같아서 못 해.','네가 먼저 오길 기다리는 중이야.','네가 잘 지내는 척하면 은근히 서운해.'],
      on:'한 발 물러서서 “바쁘면 답장 말고” 붙이기.', off:'“나 아직 너 좋아해” 같은 확답 요구. 더 물러나.' },
    { k:'avoid', em:'🚪', name:'회피형', tag:'생각나는 순간엔 딴 데를 봐',
      now:['네 생각이 나면 일부러 다른 걸 해.','감정을 붙잡는 대신 넘기는 쪽을 골라.','답장을 썼다가 지운 적이 있어.'],
      on:'답장 부담을 0으로 만드는 질문 없는 문장.', off:'연속 메시지, 그리고 “왜 답이 없어?”' },
    { k:'watch', em:'👀', name:'눈치보는 중', tag:'스토리만 보고 지나가',
      now:['네 스토리는 매번 봐. 흔적을 남기진 않아.','좋아요 누를까 하다가 그냥 넘겨.','네 근황은 다 알고 있어.'],
      on:'스토리에 반응할 수 있는 여지를 남겨두기.', off:'“내 스토리 왜 보고만 가” 직접 추궁.' },
    { k:'cool', em:'😌', name:'쿨한 척형', tag:'괜찮은 척이 제일 힘들어',
      now:['괜찮다고 말하면서 집에 오면 한숨이 나와.','친구들 앞에선 다 잊었다고 해.','너 앞에서만 유난히 반응이 무뎌.'],
      on:'가벼운 유머 한 줄로 긴장 풀기.', off:'무거운 진지한 대화부터 시작하기.' },
    { k:'long', em:'🕯️', name:'그리움형', tag:'익숙한 것에서 널 찾아',
      now:['같이 보던 드라마가 뜨면 채널을 돌려.','새벽엔 유난히 네 목소리가 떠올라.','우리의 계절이 되면 아파질 걸 알아.'],
      on:'구체적인 공통 기억 한 조각을 아주 가볍게.', off:'그리움을 확인하는 “나 생각해?” 질문.' },
    { k:'cold', em:'🧊', name:'냉각형', tag:'지금은 아무 생각도 안 나',
      now:['지금은 네가 좀 멀게 느껴져.','감정이 남아서가 아니라, 그냥 비어 있어.','시간이 더 필요한 상태야.'],
      on:'지금은 아무것도 안 보내는 것.', off:'필사적인 연락, 감정 호소.' },
    { k:'guilt', em:'🪞', name:'자책형', tag:'내가 뭘 잘못했나 되짚어',
      now:['그때 그 말을 왜 했을까 계속 생각해.','네가 힘들었을 때 내가 못 해준 게 걸려.','사과를 제대로 못 한 게 남아 있어.'],
      on:'상대의 사과를 받아주는 한 문장.', off:'가해자 만들기, “네가 그랬잖아” 나열.' },
    { k:'new', em:'🪁', name:'새 사람 모색형', tag:'빈자리를 뭔가로 채우는 중',
      now:['일부러 약속을 채워 넣고 있어.','혼자 있는 시간이 제일 무서워.','가벼운 만남을 시작했지만 허전해.'],
      on:'경쟁심이 아니라 여유. 너의 일상이 보이게.', off:'상대의 새 사람을 견제하는 연락.' },
    { k:'guard', em:'🐚', name:'방어형', tag:'또 다칠까 봐 선을 긋는 중',
      now:['가까워지는 게 무서워서 먼저 못 박았어.','내가 먼저 기대면 또 아파질 거라는 걸 알아.','다정한 말도 의심부터 해.'],
      on:'안심시키는 한 문장, 그리고 기다려주기.', off:'감정 증명 요구, 잠금 해제 확인.' },
    { k:'wave', em:'🌗', name:'흔들림형', tag:'오늘은 널, 내일은 아닌 척',
      now:['어제는 보고 싶었는데 오늘은 아닌 척.','같은 마음이 하루에도 몇 번씩 바뀌어.','결정을 못 내리고 있어.'],
      on:'상대가 흔들려도 네 페이스를 지키기.', off:'흔들림에 맞춰 네 감정도 춤추기.' },
    { k:'test', em:'⏳', name:'시험형', tag:'네가 어디까지 오나 보는 중',
      now:['네가 어디까지 오는지 은근히 확인해.','답장 시간을 일부러 늘려.','밀당처럼 보이지만 사실 불안한 거야.'],
      on:'일관된 속도. 흔들리지 않는 톤.', off:'경쟁심 자극, “다른 사람 만난다” 발언.' }
  ];

  /* ============ 데이터: Yes/No 카드 ============ */
  var VERDICTS = {
    yes: { b:'YES', cls:'yes', t:'오늘은 연락해도 좋아',
      line:'문턱이 낮은 날이야. 길게 쓰면 안 되고, 두 문장이면 충분해.',
      why:['이별 후 3~8주 구간은 상대의 상실감이 다시 올라오는 때야.', '짧은 안부 + 질문 하나가 답장을 가장 많이 만들어냈어.', '지금 대화를 열면 다음 계기가 생기기 쉬운 타이밍이야.'],
      do:'두 문장 이내 안부 + 질문 하나.', bad:'감정 확인, 과거 얘기 꺼내기.' },
    wait: { b:'WAIT', cls:'wait', t:'오늘은 참고, 내일을 봐',
      line:'답이 떠오르는데 문장이 안 잡히는 날이야. 오늘 보내면 톤이 무거워져.',
      why:['기다림은 비겁이 아니라 타이밍 조절이야.', '지금 보내면 상대에게 답장 부담이 생기는 구간이야.', '하루만 차이를 두면 훨씬 가벼운 문장이 나와.'],
      do:'보내지 말고 문장만 메모해두기.', bad:'밤 12시 넘겨서 보내기.' },
    no: { b:'NO', cls:'no', t:'오늘만큼은 접어두자',
      line:'지금 보내면 네가 아파. 오늘은 진짜로 너를 챙기는 날이야.',
      why:['지금은 상대보다 네 감정이 먼저 올라와 있어.', '이 구간의 연락은 관계를 밀기보다 상대를 물러나게 만들기 쉬워.', '오늘 참으면 내일의 문장이 훨씬 다정해져.'],
      do:'폰을 다른 방에 두고 물 한 잔.', bad:'SNS 새로고침, 과거 메시지 다시 읽기.' }
  };

  function drawKey(kind){ return 'mnmb.v1.draw.' + kind + '.' + dayKey(); }
  function getDraw(kind){ return lsGet(drawKey(kind)); }
  function setDraw(kind, v){ lsSet(drawKey(kind), v); }

  /* ============ 데이터: 마음 · 편지 ============ */
  var MOODS = [
    { k:'miss', t:'그리움', words:['보고','그립','생각이 나','떠올','기억'] },
    { k:'anger', t:'화남', words:['화가','짜증','열받','미워','싫어','빡치'] },
    { k:'linger', t:'미련', words:['아직','못 잊','다시','재회','돌아'] },
    { k:'block', t:'차단·단절', words:['차단','삭제','프사','읽씹','답장이 없','연락이 안'] },
    { k:'regret', t:'후회', words:['후회','그때','잘못','말하지','아쉬'] },
    { k:'anxiety', t:'불안', words:['불안','무서','두려','떨려','걱정'] },
    { k:'guilt', t:'자책', words:['내 탓','못난','바보','실수','미안'] },
    { k:'tired', t:'지침', words:['힘들','지쳐','아무것도','우울','숨이'] }
  ];
  var MOOD_LINES = {
    miss: ['그리움은 아직 사랑이 남아서가 아니라, 그 사람이 있던 자리가 아직 따뜻해서 생겨. 온도가 남은 거지, 네가 약한 게 아니야.',
      '보고 싶다는 건 네가 아직 다정한 사람이라는 뜻이야. 그 다정함을 오늘은 너한테 써도 돼.'],
    anger: ['화는 사랑이 뒤집힌 모양이야. 아직 마음이 있다는 증거지만, 지금 그 화를 그 사람에게 배달하면 네가 더 다칠 거야.',
      '억울한 건 억울하다고 말해도 돼. 다만 그 말은 그 사람이 아니라 여기, 종이 위에 두자.'],
    linger: ['미련은 “아직 끝나지 않았다”는 마음의 착각이 아니라, 네가 그 관계에서 얻은 게 많았다는 뜻이야.',
      '놓지 못하는 게 아니라 아직 정리할 시간이 필요한 거야. 오늘은 결론을 안 내도 괜찮아.'],
    block: ['차단은 벽이 아니라 그 사람의 방어야. 벽을 두드리면 두드릴수록 단단해지는 게 이상한 일은 아니야.',
      '연락이 안 되는 건 네 매력이 부족해서가 아니라, 그 사람이 지금 감당할 힘이 없어서야.'],
    regret: ['후회는 네가 그때보다 다정해졌다는 증거야. 그 다정함은 다음 사람에게도, 너 자신에게도 남아.',
      '그때의 너는 그때 최선을 다한 거야. 지금의 잣대로 그 사람을 재지 말자.'],
    anxiety: ['답장이 없는 시간이 제일 길지. 그 시간엔 상상이 사실보다 커져.',
      '불안은 예감이 아니야. 지금 네 몸이 긴장하고 있다는 신호일 뿐이야. 어깨부터 내려.'],
    guilt: ['너는 그 사람을 아프게 하려고 그런 게 아니야. 그건 네가 스스로를 제일 미워하고 있다는 뜻이야.',
      '미안하다는 말, 오늘은 그 사람 대신 너한테 먼저 해줄래?'],
    tired: ['오늘은 아무것도 안 해도 돼. 이별은 일처럼 처리할 수 있는 게 아니야.',
      '지친 건 약해서가 아니라 오래 버텼기 때문이야. 오늘은 그만 버텨도 돼.']
  };
  var MOOD_ACTION = {
    miss: '보내지 말고, 보고 싶은 이유를 한 줄만 더 써 봐.',
    anger: '폰을 내려놓고 물 한 잔. 화가 가라앉으면 문장이 달라져 있어.',
    linger: '오늘은 결론 대신 “지금 내가 필요한 것” 하나만 적어 봐.',
    block: '차단을 확인하지 말고, 알림을 꺼두는 걸로 오늘을 지켜.',
    regret: '그때의 나에게 한 문장 써 보기: “그래도 잘 했어.”',
    anxiety: '4초 들이쉬고 6초 내쉬기, 세 번만 해 봐.',
    guilt: '너에게 미안하다고 말해 봐. 소리 내서.',
    tired: '오늘은 양치만 하고 자자. 나머지는 내일의 너에게.'
  };
  var MOOD_DEFAULT = ['지금 네가 어떤 마음인지 정확히 몰라도 괜찮아. 애매한 마음도 마음이야.',
    '마음을 설명하지 못할 때가 제일 힘든 거야. 그래도 여기까지 온 너는 잘하고 있어.'];

  /* ============ 데이터: 전자책 ============ */
  var BOOKS = [
    { id:'01', em:'🌑', c1:'#FFD9A8', c2:'#F2A25C', title:'01 · 이별 직후 공백기 연락 타이밍', pr:4900,
      desc:'언제 참고, 언제 보내야 하는지 — 0~90일 구간별 행동표',
      toc:['D+0~7: 절대 보내면 안 되는 문장 5','D+14~30: 상대가 흔들리는 신호','공백기를 버티는 나만의 루틴'] },
    { id:'02', em:'💬', c1:'#A9E5D0', c2:'#5CBF9B', title:'02 · 첫 선톡 오프닝 30선 · 읽씹 돌파', pr:5900,
      desc:'상황별 첫 문장 30개 + 읽씹 후 재접촉 공식',
      toc:['관계별 오프닝 10가지','읽씹 48시간 룰','답장을 부르는 질문 설계'] },
    { id:'03', em:'🫧', c1:'#C7BDFF', c2:'#8E7BE8', title:'03 · 카톡 온도 & 답장 공식 · 만남 성사', pr:5900,
      desc:'답장의 길이·속도·이모지까지, 대화 온도 올리는 공식',
      toc:['답장 톤 맞추기','만남 제안을 거절당하지 않는 3단계','카톡에서 전화로 넘어가는 타이밍'] },
    { id:'04', em:'📸', c1:'#FFC3C9', c2:'#F2768C', title:'04 · 프사 · 인스타 스토리 · 재결합 유지', pr:5900,
      desc:'보여주는 신호로 관계를 다시 세우는 법',
      toc:['프사·스토리로 보내는 무언의 신호','재결합 후 3주 유지 루틴','다시 헤어지지 않는 대화 규칙'] }
  ];
  function won(n){ return n.toLocaleString('ko-KR') + '원'; }

  /* =====================================================================
     48문항 · 3종 리포트 설문
     ===================================================================== */
  var REPORTS = [
    {
      id:'mind', no:1, em:'🔮', title:'지금 그 사람의 진짜 속마음 & 미련 해독',
      short:'속마음 해독',
      desc:'18문항으로 읽는 미련의 온도 · 감정 비율 5가지 · 밤에 떠올리는 기억',
      price:PRICE_REPORT, mins:6, lo:-111, hi:66, slo:6, shi:94,
      qs:[
        { id:'len', q:'두 사람은 얼마나 만났어?', sub:'기간이 길수록 미련의 질도 달라져.', opts:[
          { v:'s', l:'6개월 미만', w:0 }, { v:'m', l:'6개월 ~ 2년', w:2 },
          { v:'l', l:'2년 ~ 4년', w:3 }, { v:'x', l:'4년 이상', w:2 } ] },
        { id:'who', q:'이별을 먼저 말한 사람은?', sub:'먼저 말한 쪽이 더 오래 아파하는 경우가 많아.', opts:[
          { v:'them', l:'상대가 말했어', w:3 }, { v:'me', l:'내가 말했어', w:-5 },
          { v:'both', l:'둘 다 / 합의였어', w:1 } ] },
        { id:'how', q:'이별은 어떻게 통보됐어?', sub:'끝맺음의 방식이 상대의 죄책감을 오래 남겨.', opts:[
          { v:'face', l:'만나서 직접', w:3 }, { v:'call', l:'전화로', w:-1 },
          { v:'text', l:'문자·카톡으로', w:-3 }, { v:'ghost', l:'연락이 끊기며 자연스럽게', w:-7 },
          { v:'fade', l:'서서히 멀어지며', w:-3 } ] },
        { id:'days', q:'헤어진 지 얼마나 됐어?', sub:'이별 후 감정 곡선은 3~8주에 한 번 크게 흔들려.', opts:[
          { v:'d1', l:'1주 이내', w:-9 }, { v:'d3', l:'2~4주', w:-2 },
          { v:'d6', l:'1~2개월', w:4 }, { v:'d12', l:'3~6개월', w:3 },
          { v:'d24', l:'6개월 이상', w:-6 } ] },
        { id:'contact', q:'지금 연락 상태는?', sub:'연락의 통로가 열려 있는지가 미련의 온도를 가장 크게 바꿔.', opts:[
          { v:'active', l:'아직 연락 중이야', w:14 }, { v:'light', l:'가끔 안부 정도', w:7 },
          { v:'cut', l:'완전히 끊겼어', w:0 }, { v:'read', l:'읽씹당하고 있어', w:-6 },
          { v:'block', l:'차단당했어', w:-18 } ] },
        { id:'blockinfo', q:'차단·읽씹이 있다면 어느 쪽이야?', sub:'누가 벽을 세웠는지에 따라 의미가 완전히 달라.', opts:[
          { v:'none', l:'해당 없어', w:0 }, { v:'read', l:'내 메시지를 읽고 답이 없어', w:-4 },
          { v:'blocked', l:'내가 차단당했어', w:-8 }, { v:'iblock', l:'내가 차단했어', w:2 },
          { v:'mutual', l:'서로 차단했어', w:-10 } ] },
        { id:'attach', q:'그 사람의 애착 유형은 어느 쪽에 가까워?', sub:'평소 연락·거리에서 보인 모습을 떠올려 봐.', opts:[
          { v:'secure', l:'안정형 — 표현도 거리도 무난했어', w:2 },
          { v:'anxious', l:'불안형 — 연락·확인을 자주 원했어', w:6 },
          { v:'avoid', l:'회피형 — 가까워지면 한 발 물러났어', w:-5 },
          { v:'disorg', l:'혼란형 — 다정하다 갑자기 차가웠어', w:-2 },
          { v:'unknown', l:'잘 모르겠어', w:0 } ] },
        { id:'pre', q:'이별 직전 2주, 어떤 변화가 있었어?', sub:'그 변화가 이별이 이미 시작됐다는 신호였을 수 있어.', opts:[
          { v:'sudden', l:'갑작스러웠어. 전조가 없었어', w:-5 },
          { v:'less', l:'연락·만남이 줄었어', w:-2 },
          { v:'fight', l:'다툼이 잦아졌어', w:-4 },
          { v:'same', l:'평소와 똑같았어', w:3 } ] },
        { id:'fight', q:'마지막 다툼은 어떤 모양이었어?', sub:'다툼의 모양이 관계의 약한 지점을 알려줘.', opts:[
          { v:'push', l:'내가 이유를 캐물었어', w:-4 },
          { v:'avoid', l:'상대가 대화를 피했어', w:-2 },
          { v:'both', l:'둘 다 감정이 올라왔어', w:-3 },
          { v:'small', l:'사소한 일이 커졌어', w:-1 },
          { v:'none', l:'다툼 없이 끝났어', w:3 } ] },
        { id:'sns', q:'이별 후 그 사람 SNS는?', sub:'프사·스토리는 말보다 정직한 신호야.', opts:[
          { v:'same', l:'그대로야', w:0 }, { v:'photo', l:'프사·배경을 바꿨어', w:4 },
          { v:'story', l:'스토리를 자주 올려', w:5 }, { v:'private', l:'비공개·아카이브 했어', w:3 },
          { v:'unknown', l:'안 봐서 몰라', w:0 } ] },
        { id:'friends', q:'공통 지인들은 뭐래?', sub:'지인을 통한 안부는 상대가 직접 말 못 해서 우회하는 신호야.', opts:[
          { v:'ask', l:'내 안부를 물어봤대', w:5 }, { v:'relay', l:'상대 근황을 전해줬어', w:4 },
          { v:'silent', l:'아무 말 없어', w:0 }, { v:'none', l:'공통 지인이 없어', w:0 } ] },
        { id:'reason', q:'이별의 핵심 이유는 뭐였어?', sub:'겉으로 말한 이유와 진짜 이유가 다른 경우도 많아.', opts:[
          { v:'bored', l:'권태·설렘이 사라짐', w:-6 }, { v:'values', l:'성격·가치관 차이', w:-5 },
          { v:'future', l:'미래가 불확실함', w:-4 }, { v:'family', l:'가족·주변 문제', w:-3 },
          { v:'trust', l:'신뢰가 깨짐', w:-9 }, { v:'faded', l:'애정이 식음', w:-7 } ] },
        { id:'lastact', q:'내가 마지막으로 한 행동은?', sub:'마지막 행동의 여운이 지금 상대의 방어 태도를 만들었어.', opts:[
          { v:'long', l:'긴 카톡·편지를 보냈어', w:-5 }, { v:'call', l:'전화를 했어', w:-3 },
          { v:'visit', l:'직접 찾아갔어', w:-9 }, { v:'nothing', l:'아무것도 안 했어', w:4 },
          { v:'gift', l:'선물·물건을 두고 왔어', w:-2 } ] },
        { id:'lastword', q:'그 사람이 마지막으로 한 말은?', sub:'그 한 문장에 아직 남은 감정이 숨어 있어.', opts:[
          { v:'sorry', l:'“미안해”', w:4 }, { v:'wrong', l:'“우리는 잘못된 것 같아”', w:-5 },
          { v:'rest', l:'“잠깐 쉬자”', w:6 }, { v:'thanks', l:'“고마웠어”', w:-7 },
          { v:'nocontact', l:'“연락하지 마”', w:-12 } ] },
        { id:'other', q:'주변 이성 변수는?', sub:'새 사람은 미련보다 ‘비교’를 오래 남겨.', opts:[
          { v:'yes', l:'새 사람이 있는 것 같아', w:-8 }, { v:'no', l:'그런 건 없어', w:3 },
          { v:'rumor', l:'소문만 들었어', w:-5 }, { v:'unknown', l:'모르겠어', w:0 } ] },
        { id:'pride', q:'그 사람 자존심은 어느 정도야?', sub:'자존심이 강할수록 먼저 연락하기까지 시간이 오래 걸려.', opts:[
          { v:'very', l:'매우 강해', w:-5 }, { v:'high', l:'강한 편이야', w:-2 },
          { v:'mid', l:'보통이야', w:0 }, { v:'low', l:'낮은 편이야', w:3 } ] },
        { id:'signal', q:'최근 밤, 그 사람에게서 보인 신호는?', sub:'작은 흔적일수록 오래 고민한 흔적이야.', opts:[
          { v:'view', l:'내 스토리를 봤어', w:5 }, { v:'like', l:'좋아요·댓글을 남겼어', w:6 },
          { v:'friend', l:'지인을 통해 안부를 전했어', w:4 }, { v:'none', l:'아무 신호도 없어', w:-2 } ] },
        { id:'fear', q:'내가 지금 가장 두려운 건?', sub:'그 두려움이 네 문장의 톤을 결정하고 있어.', opts:[
          { v:'forgotten', l:'나를 잊는 것', w:-2 }, { v:'new', l:'새 사람이 생기는 것', w:-3 },
          { v:'hurt', l:'또 아픈 것', w:-1 }, { v:'regret', l:'그때 더 잘하지 못한 것', w:2 } ] }
      ]
    },
    {
      id:'golden', no:2, em:'💬', title:'재회 골든타임 & 첫 연락 성공 시나리오',
      short:'골든타임',
      desc:'15문항으로 찾는 연락 창구 · 답장 패턴 · 맞춤 첫 문구 3종',
      price:PRICE_REPORT, mins:5, lo:-49, hi:57, slo:7, shi:93,
      qs:[
        { id:'last', q:'마지막 연락은 언제였어?', sub:'공백의 길이가 상대의 경계심을 결정해.', opts:[
          { v:'today', l:'오늘', w:0 }, { v:'d3', l:'2~3일 전', w:2 },
          { v:'w1', l:'1주 전', w:3 }, { v:'w2', l:'2주 전', w:4 },
          { v:'m1', l:'1개월 전', w:2 }, { v:'old', l:'그 이상 / 기억 안 나', w:-3 } ] },
        { id:'lastwho', q:'그 연락은 누가 먼저 했어?', sub:'마지막에 먼저 손 내민 쪽이 기억하는 온도가 달라.', opts:[
          { v:'me', l:'내가 먼저', w:0 }, { v:'them', l:'상대가 먼저', w:3 },
          { v:'both', l:'서로 주고받았어', w:1 } ] },
        { id:'gap', q:'공백기 동안 나는 뭘 했어?', sub:'이 구간의 행동이 지금 상대의 인식을 만들었어.', opts:[
          { v:'nothing', l:'아무것도 안 했어', w:4 }, { v:'story', l:'스토리만 조용히 봤어', w:-1 },
          { v:'friend', l:'지인에게 안부를 물었어', w:-3 }, { v:'direct', l:'가끔 직접 연락했어', w:-5 },
          { v:'drunk', l:'술김에 연락한 적 있어', w:-8 } ] },
        { id:'life', q:'그 사람 요즘 일상은?', sub:'지금 상대가 감당할 수 있는 대화의 크기가 여기서 갈려.', opts:[
          { v:'easy', l:'여유로워 보여', w:4 }, { v:'busy', l:'바쁘게 지내는 것 같아', w:0 },
          { v:'hard', l:'힘든 일이 있었던 것 같아', w:-2 }, { v:'unknown', l:'잘 몰라', w:0 } ] },
        { id:'event', q:'다가오는 기념일이나 계절은?', sub:'명분은 만들어지는 게 아니라, 원래 있던 것을 써먹는 거야.', opts:[
          { v:'birthday', l:'생일', w:4 }, { v:'anniv', l:'둘의 기념일', w:3 },
          { v:'season', l:'연말·크리스마스·계절', w:4 }, { v:'none', l:'딱히 없어', w:0 } ] },
        { id:'excuse', q:'자연스러운 연락 명분이 있어?', sub:'명분이 있으면 “연락하고 싶어서”보다 훨씬 가볍게 닿아.', opts:[
          { v:'object', l:'돌려받을 물건·정산할 돈', w:4 }, { v:'hobby', l:'같이 하던 취미·자주 가던 곳', w:3 },
          { v:'friend', l:'공통 지인·모임', w:2 }, { v:'work', l:'업무·정보', w:2 },
          { v:'none', l:'없어', w:-2 } ] },
        { id:'pattern', q:'예전 그 사람 답장 패턴은?', sub:'과거 패턴이 지금 첫 답장을 예측하는 가장 좋은 자료야.', opts:[
          { v:'fast', l:'빠르고 길게', w:4 }, { v:'slow', l:'느리지만 성실하게', w:3 },
          { v:'short', l:'짧게', w:0 }, { v:'read', l:'자주 읽씹했어', w:-4 },
          { v:'unknown', l:'기억 안 나', w:0 } ] },
        { id:'why', q:'지금 연락하고 싶은 진짜 이유는?', sub:'이유가 불안이면 문장이 무거워지고, 그리움이면 가벼워져.', opts:[
          { v:'miss', l:'보고 싶어서', w:2 }, { v:'curious', l:'잘 지내는지 궁금해서', w:0 },
          { v:'reconcile', l:'화해하고 싶어서', w:4 }, { v:'anxious', l:'불안해서 확인하고 싶어서', w:-4 },
          { v:'reassure', l:'나를 아직 기억하는지 알고 싶어서', w:-5 } ] },
        { id:'goal', q:'재회를 얼마나 원해?', sub:'목표가 클수록 한 번의 연락에 다 걸지 마.', opts:[
          { v:'must', l:'꼭 다시 만나고 싶어', w:2 }, { v:'maybe', l:'가능하면', w:3 },
          { v:'closure', l:'정리하고 싶어', w:-2 }, { v:'hi', l:'그냥 안부만', w:0 } ] },
        { id:'calm', q:'요즘 내 감정 상태는?', sub:'네가 흔들리면 상대는 그 흔들림을 먼저 읽어.', opts:[
          { v:'ok', l:'꽤 괜찮아', w:4 }, { v:'shake', l:'하루에도 몇 번씩 흔들려', w:-1 },
          { v:'hard', l:'매일 힘들어', w:-4 }, { v:'phone', l:'폰만 계속 보게 돼', w:-6 } ] },
        { id:'env', q:'그 사람 주변 변화는?', sub:'환경이 바뀐 사람은 감정도 함께 재정리되는 중이야.', opts:[
          { v:'move', l:'이사·이직했어', w:0 }, { v:'new', l:'새 사람이 있는 것 같아', w:-6 },
          { v:'same', l:'그대로야', w:2 }, { v:'unknown', l:'몰라', w:0 } ] },
        { id:'expect', q:'연락하면 반응은 어떨 것 같아?', sub:'네 예상은 대체로 정확해. 다만 조금 더 비관적인 경향이 있어.', opts:[
          { v:'glad', l:'반가워할 것 같아', w:4 }, { v:'flat', l:'무덤덤할 것 같아', w:0 },
          { v:'guard', l:'경계할 것 같아', w:-3 }, { v:'none', l:'답이 없을 것 같아', w:-5 } ] },
        { id:'ready', q:'지금 준비된 건?', sub:'문장이 준비되면 연락은 절반은 성공이야.', opts:[
          { v:'msg', l:'보낼 문장을 준비했어', w:4 }, { v:'material', l:'사진·소재가 있어', w:3 },
          { v:'heart', l:'마음만 있어', w:0 }, { v:'nothing', l:'아무것도 없어', w:-3 } ] },
        { id:'want', q:'연락 후 원하는 결과는?', sub:'한 번에 너무 많이 원하면 첫 문장이 협상처럼 읽혀.', opts:[
          { v:'reply', l:'답장', w:2 }, { v:'call', l:'통화', w:3 },
          { v:'meet', l:'만남', w:3 }, { v:'reunite', l:'재회', w:1 } ] },
        { id:'plan', q:'답이 없을 때 나는?', sub:'이 답이 네 회복 속도를 결정해.', opts:[
          { v:'endure', l:'기다릴 수 있어', w:4 }, { v:'hard', l:'힘들 것 같아', w:-2 },
          { v:'unknown', l:'모르겠어', w:-3 } ] }
      ]
    },
    {
      id:'cause', no:3, em:'💔', title:'헤어진 진짜 원인 & 재회 후 유지 처방',
      short:'원인·유지',
      desc:'15문항으로 짚는 반복 갈등 구조 · 놓친 신호 · 3주 유지 루틴',
      price:PRICE_REPORT, mins:5, lo:-46, hi:20, slo:9, shi:88,
      qs:[
        { id:'topic', q:'가장 자주 반복됐던 갈등 주제는?', sub:'싸움의 내용보다 반복되는 주제가 진짜 원인이야.', opts:[
          { v:'contact', l:'연락 빈도·속도', w:-2 }, { v:'time', l:'시간·약속', w:-3 },
          { v:'family', l:'가족·친구', w:-3 }, { v:'money', l:'돈·미래 계획', w:-4 },
          { v:'trust', l:'신뢰·의심', w:-6 }, { v:'express', l:'표현 부족', w:-3 } ] },
        { id:'freq', q:'같은 갈등이 얼마나 반복됐어?', sub:'반복은 애정이 부족해서가 아니라, 해결되지 않아서 생겨.', opts:[
          { v:'always', l:'거의 매번', w:-6 }, { v:'often', l:'자주', w:-4 },
          { v:'few', l:'한두 번', w:-1 }, { v:'none', l:'반복된 적 없어', w:3 } ] },
        { id:'affection', q:'애정 표현 온도는 어땠어?', sub:'한쪽만 표현하면 다른 쪽은 늘 목말라.', opts:[
          { v:'me', l:'내가 더 많이 표현했어', w:-3 }, { v:'them', l:'상대가 더 많이', w:-1 },
          { v:'same', l:'비슷했어', w:2 }, { v:'unknown', l:'모르겠어', w:0 } ] },
        { id:'contactgap', q:'연락 온도는 어땠어?', sub:'연락의 ‘양’보다 ‘리듬’이 어긋났을 가능성이 커.', opts:[
          { v:'me', l:'내가 더 자주 했어', w:-3 }, { v:'them', l:'상대가 더 자주', w:-1 },
          { v:'same', l:'비슷했어', w:2 } ] },
        { id:'express', q:'내가 서운할 때는 어떻게 했어?', sub:'서운함을 다루는 방식이 관계의 수명을 정해.', opts:[
          { v:'direct', l:'바로 말했어', w:0 }, { v:'indirect', l:'돌려서 말했어', w:-2 },
          { v:'explode', l:'참다가 한 번에 터졌어', w:-4 }, { v:'silent', l:'그냥 참았어', w:-5 } ] },
        { id:'theirExpress', q:'상대가 서운할 때는 어땠어?', sub:'상대의 표현 방식을 알면 그 사람의 침묵도 읽을 수 있어.', opts:[
          { v:'talk', l:'말해줬어', w:2 }, { v:'act', l:'행동으로 보였어', w:-1 },
          { v:'silent', l:'잠수·무응답', w:-4 }, { v:'unknown', l:'잘 모르겠어', w:0 } ] },
        { id:'missed', q:'내가 놓친 신호는?', sub:'상대는 헤어지기 전에 이미 여러 번 말했어.', opts:[
          { v:'busy', l:'“바쁘다”는 말', w:-3 }, { v:'tired', l:'“피곤하다”는 말', w:-3 },
          { v:'alone', l:'“혼자 있고 싶다”는 말', w:-4 }, { v:'none', l:'놓친 것 같지 않아', w:0 },
          { v:'unknown', l:'모르겠어', w:-2 } ] },
        { id:'breaking', q:'그 사람이 지친 결정적 지점은?', sub:'마지막에 무너진 건 사건이 아니라 누적이야.', opts:[
          { v:'nag', l:'잔소리·확인', w:-4 }, { v:'neglect', l:'무관심·무응답', w:-5 },
          { v:'fight', l:'같은 다툼의 반복', w:-4 }, { v:'future', l:'미래에 대한 불안', w:-3 },
          { v:'family', l:'가족·주변 문제', w:-3 } ] },
        { id:'pattern', q:'이별 후 내가 반복하는 건?', sub:'지금의 반복이 재회 후에도 그대로 이어질 수 있어.', opts:[
          { v:'sns', l:'SNS 확인', w:-2 }, { v:'friend', l:'지인에게 근황 묻기', w:-2 },
          { v:'past', l:'과거 대화 다시 읽기', w:-1 }, { v:'texturge', l:'연락하고 싶은 충동', w:-4 } ] },
        { id:'risk', q:'다시 만나면 가장 반복될 위험은?', sub:'재회는 같은 문제를 더 잘 다루는 연습이야.', opts:[
          { v:'samefight', l:'같은 다툼', w:-6 }, { v:'anxiety', l:'불안·확인', w:-4 },
          { v:'bored', l:'권태', w:-3 }, { v:'external', l:'외부 변수', w:-4 } ] },
        { id:'changeMe', q:'내가 바꿀 수 있는 건?', sub:'통제할 수 있는 것부터가 재회의 시작이야.', opts:[
          { v:'contact', l:'연락 방식', w:3 }, { v:'express', l:'표현', w:3 },
          { v:'time', l:'시간·약속', w:2 }, { v:'emotion', l:'내 감정 조절', w:4 } ] },
        { id:'changeThem', q:'그 사람이 바뀌어야 하는 건?', sub:'상대를 바꾸려는 계획은 대개 실패해. 규칙을 바꾸는 게 나아.', opts:[
          { v:'express', l:'표현', w:-2 }, { v:'time', l:'시간', w:-2 },
          { v:'priority', l:'우선순위', w:-3 }, { v:'none', l:'없어, 내가 바뀌면 돼', w:0 } ] },
        { id:'conf', q:'다시 만나면 유지할 자신은?', sub:'자신감은 의지가 아니라 준비에서 나와.', opts:[
          { v:'high', l:'높아', w:5 }, { v:'mid', l:'보통', w:2 },
          { v:'low', l:'낮아', w:-3 }, { v:'unknown', l:'모르겠어', w:0 } ] },
        { id:'support', q:'요즘 나를 지지해주는 사람은?', sub:'혼자 감당하는 이별은 오래 걸려.', opts:[
          { v:'friend', l:'친구', w:3 }, { v:'family', l:'가족', w:2 },
          { v:'counsel', l:'상담·기록', w:4 }, { v:'none', l:'없어', w:-3 } ] },
        { id:'hope', q:'재회 후 3주, 가장 바라는 변화는?', sub:'그 변화가 이 리포트의 처방이 될 거야.', opts:[
          { v:'rule', l:'다툼 규칙 만들기', w:4 }, { v:'meeting', l:'만남 주기 정하기', w:3 },
          { v:'time', l:'서로의 시간 존중', w:3 }, { v:'honest', l:'솔직한 표현', w:4 } ] }
      ]
    }
  ];
