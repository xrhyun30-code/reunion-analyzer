  /* =====================================================================
     화면 — 오늘 · 마음 · 서재 · 위자드 · 결과 · 오프닝
     ===================================================================== */
  var HERO_SRC = 'assets/hero-yeoji.jpg';

  /* ---------------- 오늘: 인사 ---------------- */
  function renderHero(){
    $('#lunaGreet').textContent = timeGreet();
    $('#lunaWho').textContent = 'YEOJI · ' + prettyDate() + (now().getHours() >= 18 || now().getHours() < 6 ? ' · 밤' : '');
    $('#dailyQuote').textContent = pick(QUOTES, rng(hashStr('q' + dayKey())));
    $('#ynDate').textContent = prettyDate();
  }
  function daysSince(dateStr){
    var t = Date.parse(dateStr + 'T00:00:00');
    if (isNaN(t)) return null;
    var d = Math.floor((new Date().setHours(0,0,0,0) - new Date(t).setHours(0,0,0,0)) / 86400000);
    return d >= 0 ? d : null;
  }

  /* ---------------- 오늘: Yes/No 카드 ---------------- */
  var YN_EXTRA = ['오늘은 상대도 유난히 네 생각을 하는 날이야.',
    '오늘은 “말보다 행동”이 먹히는 밤이야.',
    '지금 보내면 상대의 하루에 자연스럽게 끼어들 수 있어.',
    '오늘은 감정이 앞서기 쉬운 날이야. 문장을 세 번 읽어봐.',
    '이별 후 회복 곡선에서, 오늘이 작은 변곡점이 될 수 있어.'];

  function ynData(v){
    var base = VERIDCTS_SAFE(v);
    var r = rng(hashStr('ynd' + dayKey() + v));
    return { b: base.b, cls: base.cls, t: base.t, line: base.line,
      why: base.why.slice(0, 2).concat([pick(YN_EXTRA, r)]),
      do: base.do, bad: base.bad };
  }
  function VERIDCTS_SAFE(v){ return VERDICTS[v] || VERDICTS.wait; }
  function ynCardHTML(d){
    return '<div class="verdict">' +
      '<span class="vbadge ' + d.cls + '">' + d.b + '</span>' +
      '<h2 class="vtitle">' + d.t + '</h2>' +
      '<p class="vline">' + d.line + '</p>' +
      '<ul class="vwhy">' + d.why.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul>' +
      '</div>';
  }
  function ynTailHTML(d){
    return '<div class="vbox" style="margin-top:14px">' +
      '<div><b>오늘의 미션</b><span>' + d.do + '</span></div>' +
      '<div><b>피할 것</b><span>' + d.bad + '</span></div>' +
      '</div>' +
      '<div class="countdown">다음 카드까지 <b id="cdText">--:--:--</b></div>' +
      '<div class="btnrow" style="margin-top:12px"><button class="btn sm ghost" type="button" id="shareYN">친구에게 이 카드 보내기</button></div>';
  }
  function flipSwap(el, html, after){
    el.classList.add('out');
    setTimeout(function(){
      el.innerHTML = html;
      el.classList.remove('out');
      el.classList.add('in');
      requestAnimationFrame(function(){
        requestAnimationFrame(function(){ el.classList.remove('in'); });
      });
      if (after) after();
    }, 320);
  }
  function startCountdown(){
    var el = $('#cdText');
    if (!el) return;
    if (window.__cdT) clearInterval(window.__cdT);
    function tick(){
      var t = new Date();
      var end = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, 0, 0, 0);
      var s = Math.max(0, Math.floor((end - t) / 1000));
      var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
      if (!document.body.contains(el)){ clearInterval(window.__cdT); return; }
      el.textContent = pad(h) + ':' + pad(m) + ':' + pad(ss);
    }
    tick();
    window.__cdT = setInterval(tick, 1000);
  }
  function renderYN(){
    var zone = $('#ynZone');
    var act = $('#ynAction');
    var saved = getDraw('yn');
    if (saved && saved.v && VERDICTS[saved.v]){
      var d = ynData(saved.v);
      zone.innerHTML = ynCardHTML(d);
      act.innerHTML = ynTailHTML(d);
      startCountdown();
      var sb = $('#shareYN');
      if (sb) sb.addEventListener('click', function(){ shareText('오늘의 연락 카드: ' + d.t + ' — 여지 · 매일 밤 이별'); });
    } else {
      zone.innerHTML = '<h2 class="ynq">오늘, 먼저<br>연락해도 될까?</h2>' +
        '<p class="ynsub">카드 한 장에 오늘의 답이 담겨 있어. 하루에 한 번만 열려.</p>';
      act.innerHTML = '<button class="btn primary wide ynbtn" type="button" id="drawYN">오늘의 연락 카드 뽑기</button>' +
        '<p class="note">뽑은 카드는 자정에 새로 열려. 지금은 저장해 두고 다시 볼 수 있어.</p>';
      $('#drawYN').addEventListener('click', drawYN);
    }
  }
  function drawYN(){
    var r = rng(hashStr('yn' + dayKey() + (navigator.userAgent || '')));
    var x = r();
    var v = x < 0.34 ? 'yes' : (x < 0.72 ? 'wait' : 'no');
    setDraw('yn', { v: v, at: Date.now() });
    var d = ynData(v);
    flipSwap($('#ynZone'), ynCardHTML(d), function(){
      $('#ynAction').innerHTML = ynTailHTML(d);
      startCountdown();
      var sb = $('#shareYN');
      if (sb) sb.addEventListener('click', function(){ shareText('오늘의 연락 카드: ' + d.t + ' — 여지 · 매일 밤 이별'); });
      toast('오늘의 카드를 뽑았어');
    });
  }

  /* ---------------- 오늘: 타로 ---------------- */
  function renderTarot(){
    var row = $('#tarotRow'), res = $('#tarotResult');
    var saved = getDraw('tarot');
    var r = rng(hashStr('tarot' + dayKey()));
    var deck = shuffle(ARCH.map(function(_, i){ return i; }), r).slice(0, 3);
    window.__deck = deck;
    row.innerHTML = deck.map(function(ai, i){
      return '<button class="tcard" type="button" data-i="' + i + '" aria-label="카드 ' + (i+1) + ' 뒤집기">' +
        '<div class="tinner">' +
        '<div class="tf back"><span class="moon">☾</span><span class="stars">✦ ✦</span><span class="num">' + ['I','II','III'][i] + '</span></div>' +
        '<div class="tf front" data-front="' + i + '"></div>' +
        '</div></button>';
    }).join('');

    function archHTML(a){
      return '<div class="arch">' +
        '<div class="ah"><span class="em">' + a.em + '</span><div><b>' + a.name + '</b><span>' + a.tag + '</span></div></div>' +
        '<ul>' + a.now.map(function(t){ return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '<div class="say"><div class="y"><b>지금 이 유형에게 통하는 것</b>' + a.on + '</div>' +
        '<div class="n"><b>역효과 나는 것</b>' + a.off + '</div></div>' +
        '<p class="note">내일 자정에 새 카드 3장이 열려. 오늘 뽑은 카드는 여기 저장돼 있어.</p>' +
        '</div>';
    }
    function reveal(chosen){
      deck.forEach(function(ai, i){
        var card = row.querySelector('[data-i="' + i + '"]');
        var front = card.querySelector('[data-front="' + i + '"]');
        if (i === chosen){
          var a = ARCH[ai];
          front.innerHTML = '<span class="em">' + a.em + '</span><span class="nm">' + a.name + '</span><span class="tp">' + a.tag + '</span>';
          card.classList.add('flip');
        } else {
          front.innerHTML = '<span class="em">✦</span><span class="nm" style="opacity:.45">—</span>';
          card.classList.add('flip', 'dim');
        }
      });
      res.innerHTML = archHTML(ARCH[deck[chosen]]);
    }

    row.querySelectorAll('.tcard').forEach(function(card){
      card.addEventListener('click', function(){
        if (getDraw('tarot')) return;
        var chosen = parseInt(card.getAttribute('data-i'), 10);
        setDraw('tarot', { i: chosen, a: deck[chosen], deck: deck, at: Date.now() });
        reveal(chosen);
      });
    });

    if (saved && typeof saved.i === 'number'){
      var chosen = saved.i;
      deck = saved.deck || deck;
      window.__deck = deck;
      deck.forEach(function(ai, i){
        var card = row.querySelector('[data-i="' + i + '"]');
        var front = card.querySelector('[data-front="' + i + '"]');
        var a = ARCH[ai];
        if (i === chosen) front.innerHTML = '<span class="em">' + a.em + '</span><span class="nm">' + a.name + '</span><span class="tp">' + a.tag + '</span>';
        else front.innerHTML = '<span class="em">✦</span><span class="nm" style="opacity:.45">—</span>';
        card.classList.add('flip');
        if (i !== chosen) card.classList.add('dim');
      });
      res.innerHTML = archHTML(ARCH[deck[chosen]]);
    }
  }

  /* ---------------- 마음: 편지 ---------------- */
  var moodSel = 'miss';
  function renderMoods(){
    $('#moodChips').innerHTML = MOODS.map(function(m){
      return '<button class="chip' + (m.k === moodSel ? ' on' : '') + '" type="button" data-mood="' + m.k + '">' + m.t + '</button>';
    }).join('');
    $$('#moodChips .chip').forEach(function(b){
      b.addEventListener('click', function(){ moodSel = b.getAttribute('data-mood'); renderMoods(); });
    });
  }
  function detectMood(text){
    var hit = null, best = 0;
    MOODS.forEach(function(m){
      var c = 0;
      m.words.forEach(function(w){ if (text.indexOf(w) >= 0) c++; });
      if (c > best){ best = c; hit = m.k; }
    });
    return hit;
  }
  function buildLetter(text, mood){
    var r = rng(hashStr(text.slice(0, 40) + mood + dayKey()));
    var lines = MOOD_LINES[mood] || MOOD_DEFAULT;
    var main = lines[Math.floor(r() * lines.length) % lines.length];
    var snippet = text.replace(/\s+/g, ' ').trim().slice(0, 34);
    var hour = now().getHours();
    var hello = (hour >= 22 || hour < 4) ? '아직 안 자고 있었어.' :
      (hour < 7 ? '이 시간에 깨어 있었구나.' : (hour >= 18 ? '오늘 하루도 닫았네.' : '잠깐 숨 고르러 왔구나.'));

    var body = hello + '\n\n';
    body += '네가 쓴 문장, 세 번 읽었어.\n';
    body += '「' + snippet + (text.trim().length > 34 ? '…' : '') + '」\n\n';
    body += '여기서 제일 마음에 남은 건 결론이 아니라, 아직도 이렇게 마음이 살아 있다는 거였어.\n\n';
    body += main + '\n\n';
    body += '오늘은 이거 하나만 해 보자.\n' + (MOOD_ACTION[mood] || '따뜻한 물 한 잔, 그리고 폰을 조금 멀리.') + '\n\n';
    body += '보내지 못한 말은 사라지지 않아. 다만 조금씩 가벼워져. 그거면 충분해.\n\n';
    body += '대답을 안 해도 돼. 오늘 밤은 네 편이고 싶어서, 그냥 여기 써둘게.';
    return body;
  }
  function saveLetter(text, mood, reply){
    var key = 'mnmb.v1.letter.' + Date.now();
    var ok = lsSet(key, { at: Date.now(), text: text, mood: mood, reply: reply });
    return ok ? key : null;
  }
  function loadLetters(){
    var arr = [];
    keysWith('mnmb.v1.letter.').forEach(function(k){
      var v = lsGet(k);
      if (v && v.text) arr.push({ key: k, data: v });
    });
    arr.sort(function(a, b){ return (b.data.at || 0) - (a.data.at || 0); });
    return arr;
  }
  function moodLabel(k){
    for (var i = 0; i < MOODS.length; i++) if (MOODS[i].k === k) return MOODS[i].t;
    return '마음';
  }
  function fmtWhen(ts){
    var d = new Date(ts);
    return (d.getMonth()+1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function renderPast(){
    var list = loadLetters();
    var box = $('#pastList');
    $('#pastCount').textContent = list.length ? (list.length + '개') : '';
    if (!list.length){
      box.innerHTML = '<div class="empty">아직 남긴 밤이 없어. 오늘 밤 한 줄이 첫 번째가 돼.</div>';
      return;
    }
    box.innerHTML = list.slice(0, 20).map(function(it){
      return '<div class="item" data-key="' + it.key + '">' +
        '<div class="itop"><b>' + moodLabel(it.data.mood) + '</b><span>' + fmtWhen(it.data.at) + '</span></div>' +
        '<p class="itxt">' + esc(it.data.text) + '</p>' +
        '<div class="full"><p>' + esc(it.data.text) + '</p><div class="rl">' + esc(it.data.reply) + '</div>' +
        '<button class="del" type="button" data-del="' + it.key + '">이 밤 지우기</button></div>' +
        '</div>';
    }).join('');
    $$('#pastList .item').forEach(function(el){
      el.addEventListener('click', function(e){
        if (e.target.closest('[data-del]')) return;
        el.classList.toggle('open');
      });
    });
    $$('#pastList [data-del]').forEach(function(b){
      b.addEventListener('click', function(e){
        e.stopPropagation();
        lsDel(b.getAttribute('data-del'));
        toast('그 밤을 지웠어');
        renderPast();
      });
    });
  }
  function sendYeoji(){
    var ta = $('#diaryText');
    var text = (ta.value || '').trim();
    if (text.length < 4){ toast('한 줄만 더 써 줘. 여지가 읽을 수 있게.'); ta.focus(); return; }
    var detected = detectMood(text);
    var mood = detected || moodSel;
    var reply = buildLetter(text, mood);
    saveLetter(text, mood, reply);
    var out = $('#letterOut');
    out.innerHTML = '<div class="letter">' +
      '<div class="lh"><span>YEOJI · 답장</span><span>' + fmtWhen(Date.now()) + '</span></div>' +
      '<div class="body">' + esc(reply) + '</div>' +
      '<div class="sig">— 여지</div>' +
      '<div class="btnrow" style="margin-top:16px">' +
      '<button class="btn sm ghost" type="button" id="copyLetter">답장 복사</button>' +
      '<button class="btn sm ghost" type="button" id="againLetter">한 줄 더 쓰기</button>' +
      '</div></div>';
    $('#copyLetter').addEventListener('click', function(){ copyText(reply, '답장을 복사했어'); });
    $('#againLetter').addEventListener('click', function(){
      ta.value = ''; $('#diaryCount').textContent = '0/400';
      ta.focus(); window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    ta.value = '';
    $('#diaryCount').textContent = '0/400';
    renderPast();
    out.scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('여지가 답장을 썼어');
  }

  /* ---------------- 서재: 전자책 ---------------- */
  function bookHTML(b){
    return '<div class="book" data-book="' + b.id + '">' +
      '<div class="cover" style="background:linear-gradient(150deg,' + b.c1 + ',' + b.c2 + ')">' + b.em + '</div>' +
      '<div class="bt"><h4>' + b.title + '</h4><p>' + b.desc + '</p>' +
      '<div class="brow"><span class="pr">' + won(b.pr) + '</span>' +
      '<button class="btn sm ghost" type="button" data-toc="' + b.id + '">미리보기</button>' +
      '<button class="btn sm primary" type="button" data-buy="' + b.id + '">구매</button></div>' +
      '<div class="toc"><ul>' + b.toc.map(function(t){ return '<li>' + t + '</li>'; }).join('') + '</ul></div>' +
      '</div></div>';
  }
  function renderBooks(){
    $('#bookList').innerHTML = BOOKS.map(function(b){ return bookHTML(b); }).join('');
    $$('[data-toc]').forEach(function(btn){
      btn.addEventListener('click', function(){
        var card = btn.closest('.book');
        card.classList.toggle('open');
        btn.textContent = card.classList.contains('open') ? '접기' : '미리보기';
      });
    });
    $$('[data-buy]').forEach(function(btn){
      btn.addEventListener('click', function(){ buySheet(btn.getAttribute('data-buy')); });
    });
    $$('[data-book="set"]').forEach(function(btn){
      btn.addEventListener('click', function(){ buySheet('set'); });
    });
  }
  function buySheet(id){
    if (id === 'set'){
      openSheet('<h3 id="sheetTitle">재회 전자책 4권 세트</h3>' +
        '<p class="sh-sub">개별 22,600원 → 세트 <b style="color:var(--ink)">21,600원</b>. 결제하면 PDF 4권을 한 번에 받아.</p>' +
        '<ul class="inc"><li>01 이별 직후 공백기 연락 타이밍</li><li>02 첫 선톡 오프닝 30선 · 읽씹 돌파</li>' +
        '<li>03 카톡 온도 & 답장 공식 · 만남 성사</li><li>04 프사 · 인스타 스토리 · 재결합 유지</li></ul>' +
        (CONFIG.ebookUrl
          ? '<a class="btn primary wide" href="' + CONFIG.ebookUrl + '" target="_blank" rel="noopener">세트 구매하러 가기</a>'
          : '<button class="btn wide" type="button" data-soon="1">구매 링크 준비 중</button>') +
        '<button class="btn ghost wide" type="button" style="margin-top:8px" data-close="1">닫기</button>');
    } else {
      var b = null;
      BOOKS.forEach(function(x){ if (x.id === id) b = x; });
      if (!b) return;
      openSheet('<h3 id="sheetTitle">' + b.title + '</h3>' +
        '<p class="sh-sub">' + b.desc + ' · <b style="color:var(--ink)">' + won(b.pr) + '</b></p>' +
        '<ul class="inc">' + b.toc.map(function(t){ return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        (CONFIG.ebookUrl
          ? '<a class="btn primary wide" href="' + CONFIG.ebookUrl + '" target="_blank" rel="noopener">구매하러 가기</a>'
          : '<button class="btn wide" type="button" data-soon="1">구매 링크 준비 중</button>') +
        '<button class="btn ghost wide" type="button" style="margin-top:8px" data-close="1">닫기</button>');
    }
  }

  /* ---------------- 여지의 다른 방 (커뮤니티 · 새로운 만남) ---------------- */
  function communitySheet(k){
    var c = COMMUNITY[k];
    if (!c) return;
    var box = lsGet('mnmb.v4.notify') || {};
    var on = !!box[k];
    openSheet('<h3 id="sheetTitle">' + c.kicker + '</h3>' +
      '<p class="killer">' + c.killer + '</p>' +
      '<p class="sh-sub">' + c.body + '</p>' +
      '<p class="note" style="margin-bottom:16px">' + c.note + '</p>' +
      (on
        ? '<button class="btn wide" type="button" disabled>알림 신청 완료 · 기다릴게</button>'
        : '<button class="btn primary wide" type="button" data-notify="' + k + '">오픈 알림 신청하기</button>') +
      '<button class="btn ghost wide" type="button" style="margin-top:8px" data-close="1">닫기</button>');
  }

  /* ---------------- 서재: 리포트 카드 ---------------- */
  function reportState(id){
    var st = lsGet('mnmb.v3.rep.' + id);
    if (!st || typeof st !== 'object') st = { answers:{}, notes:{}, step:0, done:false, at:0 };
    if (!st.answers) st.answers = {};
    if (!st.notes) st.notes = {};
    return st;
  }
  function saveReportState(id, st){ lsSet('mnmb.v3.rep.' + id, st); }
  function answeredCount(rep, ans){
    var n = 0;
    rep.qs.forEach(function(q){ if (ans && ans[q.id]) n++; });
    return n;
  }

  function renderReports(){
    $('#reportList').innerHTML = REPORTS.map(function(rep){
      var st = reportState(rep.id);
      var done = !!st.done;
      var started = Object.keys(st.answers || {}).length;
      return '<div class="repcard" role="button" tabindex="0" data-rep="' + rep.id + '">' +
        '<div class="rtop"><span class="rno">REPORT ' + rep.no + '</span>' +
        (done ? '<span class="rdone">완료</span>' : '') +
        '<span class="rq">' + rep.qs.length + '문항 · 약 ' + rep.mins + '분</span></div>' +
        '<div class="rbody"><h4><span class="em">' + rep.em + '</span>' + rep.title + '</h4>' +
        '<p class="rdesc">' + rep.desc + '</p>' +
        '<div class="rfoot"><span class="badge-beta">' + BETA_LABEL + '</span>' +
        '<span class="rgo">' + (done ? '리포트 열기' : started ? '이어서 하기' : '시작하기') + ' →</span></div></div></div>';
    }).join('');
    $$('#reportList [data-rep]').forEach(function(b){
      b.addEventListener('click', function(){ startReport(b.getAttribute('data-rep')); });
      b.addEventListener('keydown', function(e){
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); startReport(b.getAttribute('data-rep')); }
      });
    });
  }

  /* ---------------- 위자드 ---------------- */
  var W = { rep:null, step:0, ans:{}, notes:{} };
  var wizEl = $('#wiz');

  function openWiz(){
    wizEl.classList.add('on');
    wizEl.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('#wizScroll').scrollTop = 0;
  }
  function closeWiz(){
    wizEl.classList.remove('on');
    wizEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }
  function startReport(id){
    var rep = repById(id);
    if (!rep) return;
    var st = reportState(id);
    if (st.done){
      showResult(rep, st.answers, st.notes);
      return;
    }
    W.rep = rep; W.ans = st.answers || {}; W.notes = st.notes || {};
    W.step = 0;
    while (W.step < rep.qs.length && W.ans[rep.qs[W.step].id]) W.step++;
    if (W.step >= rep.qs.length) W.step = 0;
    openWiz();
    renderQ();
  }
  function progress(rep, step){
    var pct = Math.round(((step + 1) / rep.qs.length) * 100);
    $('#wizFill').style.width = pct + '%';
    $('#wizStep').textContent = Math.min(step + 1, rep.qs.length) + ' / ' + rep.qs.length;
  }
  function persist(){
    var st = reportState(W.rep.id);
    st.answers = W.ans; st.notes = W.notes; st.step = W.step; st.done = false;
    saveReportState(W.rep.id, st);
  }
  function renderQ(){
    var rep = W.rep, i = W.step, q = rep.qs[i];
    W.lock = false;
    W.keyMode = false;
    $('#wizTitle').textContent = rep.em + ' ' + rep.short + ' · REPORT ' + rep.no;
    progress(rep, i);
    var picked = W.ans[q.id];
    var dots = rep.qs.map(function(qq, k){
      var cls = '';
      if (k < i) cls = W.ans[qq.id] ? 'done' : 'skip';
      return '<i class="' + cls + '"></i>';
    }).join('');
    var html = '<p class="qq">QUESTION ' + (i + 1) + ' / ' + rep.qs.length + '</p>' +
      '<h2 class="qtitle">' + q.q + '</h2>' +
      '<p class="qsub">' + q.sub + '</p>' +
      '<div class="qopts">' + q.opts.map(function(o){
        return '<button class="qopt' + (picked === o.v ? ' on' : '') + '" type="button" data-v="' + o.v + '">' +
          '<span class="dot" aria-hidden="true"></span><span>' + o.l + '</span></button>';
      }).join('') + '</div>' +
      '<div class="qnote">' +
      '<label for="qNote">조금 더 설명하고 싶다면 <span>(선택)</span></label>' +
      '<textarea id="qNote" maxlength="300" placeholder="예: 그날 있었던 일을 조금만 더 적어둘게요.">' + esc(W.notes[q.id] || '') + '</textarea>' +
      '</div>' +
      '<div class="qprogline">' + dots + '</div>' +
      '<div class="wizfoot">' +
      (i > 0 ? '<button class="btn ghost" type="button" id="qBack">이전</button>' : '') +
      '<button class="btn primary" type="button" id="qNext">' + (i === rep.qs.length - 1 ? '리포트 보기' : '다음') + '</button>' +
      '</div>' +
      '<div class="skiprow"><button type="button" id="qSkip">이 질문 건너뛰기</button></div>' +
      '<p class="wizhint">답과 메모는 이 기기에만 저장돼. 나중에 이어서 해도 돼.<span class="kbdhint"> · 키보드 1~' + q.opts.length + '번으로도 골라</span></p>';
    $('#wizBody').innerHTML = html;
    $('#wizScroll').scrollTop = 0;

    var ta = $('#qNote');
    if (ta) ta.addEventListener('input', function(){
      W.notes[q.id] = ta.value;
    });

    $$('#wizBody .qopt').forEach(function(b){
      b.addEventListener('click', function(){
        W.ans[q.id] = b.getAttribute('data-v');
        $$('#wizBody .qopt').forEach(function(x){ x.classList.remove('on'); });
        b.classList.add('on');
        persist();
        if (W.keyMode){
          W.keyMode = false;
          nextQ();
          return;
        }
        if (W.lock) return;
        W.lock = true;
        setTimeout(function(){
          W.lock = false;
          if (wizEl.classList.contains('on') && W.step === i) nextQ();
        }, 230);
      });
    });
    var nb = $('#qNext');
    if (nb) nb.addEventListener('click', nextQ);
    var bb = $('#qBack');
    if (bb) bb.addEventListener('click', function(){
      grabNote();
      if (W.step > 0){ W.step--; renderQ(); }
    });
    var sk = $('#qSkip');
    if (sk) sk.addEventListener('click', function(){
      grabNote();
      if (W.step < rep.qs.length - 1){ W.step++; renderQ(); }
      else finishReport();
    });
  }
  function grabNote(){
    var ta = $('#qNote');
    if (ta && W.rep) W.notes[W.rep.qs[W.step].id] = ta.value;
  }
  function nextQ(){
    var rep = W.rep;
    grabNote();
    persist();
    if (W.step < rep.qs.length - 1){
      W.step++;
      renderQ();
      return;
    }
    finishReport();
  }
  function finishReport(){
    var rep = W.rep;
    grabNote();
    if (answeredCount(rep, W.ans) < 1){
      toast('답을 하나도 안 골랐어. 한두 개만 골라도 충분해.');
      W.step = 0;
      renderQ();
      return;
    }
    var st = reportState(rep.id);
    st.answers = W.ans; st.notes = W.notes; st.done = true; st.at = Date.now();
    saveReportState(rep.id, st);
    showResult(rep, st.answers, st.notes);
    renderReports();
    renderNoteLine();
  }

  /* ---------------- 결과 ---------------- */
  function sectionHTML(s){
    return '<div class="repsec">' +
      '<div class="sh"><span class="em">' + s.em + '</span><b>' + s.h + '</b><span class="en">' + s.en + '</span></div>' +
      '<div class="sb">' + s.html + '</div></div>';
  }
  function notesCount(notes){
    var n = 0;
    for (var k in notes){ if (Object.prototype.hasOwnProperty.call(notes, k) && String(notes[k] || '').trim().length > 1) n++; }
    return n;
  }
  function surveyState(){
    var s = lsGet(SURVEY_KEY);
    if (!s || typeof s !== 'object') s = {};
    ['yes','mid','free'].forEach(function(k){ s[k] = (typeof s[k] === 'number') ? s[k] : 0; });
    return s;
  }
  function survCountText(){
    var s = surveyState();
    var total = s.yes + s.mid + s.free;
    if (s.mine){
      return '네 반응: <b>' + surveyLabel(s.mine) + '</b> · 이 기기에 남은 반응 <b>' + total + '</b>건 (있어요 ' + s.yes + ' · 1,900원이면 ' + s.mid + ' · 무료면 좋아요 ' + s.free + ')';
    }
    if (!total) return '아직 이 기기에 남은 반응이 없어. 네가 첫 번째야.';
    return '이 기기에 남은 반응 <b>' + total + '</b>건 · 있어요 ' + s.yes + ' · 1,900원이면 ' + s.mid + ' · 무료면 좋아요 ' + s.free;
  }
  function surveyLabel(k){
    for (var i = 0; i < SURVEY_OPTS.length; i++) if (SURVEY_OPTS[i].k === k) return SURVEY_OPTS[i].l;
    return '응답';
  }
  function surveyHTML(){
    var s = surveyState();
    return '<div class="survey" id="surveyBox">' +
      '<span class="sk">Beta Test · 오늘의 후기</span>' +
      '<h4>이 리포트, 정식 출시되면 2,900원 내고 볼 의향 있어?</h4>' +
      '<p>한 번만 눌러줘. 다음 버전을 만들지 정하는 데 그대로 쓸게.</p>' +
      '<div class="survbtns">' + SURVEY_OPTS.map(function(o){
        return '<button type="button" data-survey="' + o.k + '" class="' + (s.mine === o.k ? 'on' : '') + '">' + o.l + '</button>';
      }).join('') + '</div>' +
      '<p class="survcount" id="survCount">' + survCountText() + '</p>' +
      '</div>';
  }
  function bindSurvey(){
    $$('#surveyBox [data-survey]').forEach(function(b){
      b.addEventListener('click', function(){
        var k = b.getAttribute('data-survey');
        var s = surveyState();
        if (s.mine && s.mine !== k) s[s.mine] = Math.max(0, s[s.mine] - 1);
        if (s.mine !== k) s[k] = s[k] + 1;
        s.mine = k;
        lsSet(SURVEY_KEY, s);
        $$('#surveyBox [data-survey]').forEach(function(x){ x.classList.toggle('on', x === b); });
        var c = $('#survCount');
        if (c) c.innerHTML = survCountText();
        toast('고마워. 반응 남겼어 🤍');
      });
    });
  }
  function resultHTML(rep, ans, notes){
    // 선택지 답에 자유 서술을 합쳐 리포트 엔진에 넘긴다 (원본 상태는 건드리지 않음)
    var merged = {};
    for (var k in ans){ if (Object.prototype.hasOwnProperty.call(ans, k)) merged[k] = ans[k]; }
    if (notes) merged._notes = notes;
    var res = computeReport(rep, merged);
    var nc = notesCount(notes);
    var html = '<div class="rephero">' +
      '<div class="rk">REPORT ' + rep.no + ' · ' + rep.qs.length + '문항 · 베타 무료 오픈</div>' +
      '<h2>' + rep.em + ' ' + rep.title + '</h2>' +
      '<div class="scorebox"><span class="big">' + res.score + '</span>' +
      '<span class="cap"><b>' + (rep.id === 'mind' ? '미련 잔존도' : rep.id === 'golden' ? '골든타임 적합도' : '유지 가능성') + '</b>/ 100</span></div>' +
      '<span class="bandchip">' + res.band.t + '</span>' +
      '<p class="line">' + res.line + '</p>' +
      '<p class="betaline">정가 2,900원 · 베타 기간 무료 공개' + (nc ? ' · 자유 서술 ' + nc + '개 반영' : '') + '</p>' +
      '</div>' +
      '<div class="riskcard"><b>지금 가장 위험한 포인트</b><h4>' + res.risk.t + '</h4><p>' + res.risk.body + '</p></div>' +
      res.sections.map(sectionHTML).join('') +
      surveyHTML() +
      '<div class="repfoot"><div class="btnrow">' +
      '<button class="btn ghost" type="button" id="againRep">답 바꿔서 다시 하기</button>' +
      '<button class="btn ghost" type="button" id="closeRep">서재로 돌아가기</button>' +
      '</div><p class="note">이 리포트는 네가 고른 답과 직접 적은 문장을 심리 패턴 모델에 대입한 해석이야. 정답은 아니지만, 밤에 혼자 정리하기엔 충분히 구체적일 거야.</p></div>';
    return { html: html, res: res };
  }
  function showResult(rep, ans, notes){
    W.rep = rep;
    var out = resultHTML(rep, ans, notes);
    $('#wizTitle').textContent = rep.em + ' 리포트 결과';
    $('#wizFill').style.width = '100%';
    $('#wizStep').textContent = '완료';
    $('#wizBody').innerHTML = out.html;
    $('#wizScroll').scrollTop = 0;
    openWiz();
    bindSurvey();
    var ag = $('#againRep');
    if (ag) ag.addEventListener('click', function(){
      var st = { answers:{}, notes:{}, step:0, done:false, at:0 };
      saveReportState(rep.id, st);
      W.ans = {}; W.notes = {}; W.step = 0;
      renderQ();
      renderReports();
    });
    var cl = $('#closeRep');
    if (cl) cl.addEventListener('click', function(){ closeWiz(); showTab('books'); });
    $$('#wizBody [data-copy]').forEach(function(b){
      b.addEventListener('click', function(){ copyText(b.getAttribute('data-copy'), '문구를 복사했어'); });
    });
  }

  /* ---------------- 탭 · 공유 ---------------- */
  function showTab(name, silent){
    var found = false;
    $$('.tab').forEach(function(t){
      var on = t.getAttribute('data-panel') === name;
      if (on) found = true;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (!found) name = 'today';
    $$('.panel').forEach(function(p){ p.classList.toggle('on', p.id === 'panel-' + name); });
    if (!silent){
      try{ history.replaceState(null, '', '?tab=' + name); }catch(e){}
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
  function renderNoteLine(){}
  $$('.tab').forEach(function(t){
    t.addEventListener('click', function(){ showTab(t.getAttribute('data-panel')); });
  });
  document.addEventListener('click', function(e){
    var g = e.target.closest('[data-goto]');
    if (g){ showTab(g.getAttribute('data-goto')); }
    var cp = e.target.closest('[data-copy]');
    if (cp){ copyText(cp.getAttribute('data-copy'), '문구를 복사했어'); }
    var cm = e.target.closest('[data-community]');
    if (cm){ communitySheet(cm.getAttribute('data-community')); }
  });

  function shareText(text){
    var url = CONFIG.shareUrl;
    if (navigator.share){
      navigator.share({ title:'여지 · 매일 밤 이별', text: text, url: url }).catch(function(){});
      return;
    }
    copyText(text + '\n' + url, '공유 문구를 복사했어');
  }

  /* ---------------- 오프닝 ---------------- */
  var introEl = $('#intro'), introT = null, introClosed = false;
  function closeIntro(){
    if (introClosed || !introEl) return;
    introClosed = true;
    clearTimeout(introT);
    introEl.classList.add('gone');
    document.body.style.overflow = '';
    setTimeout(function(){ if (introEl && introEl.parentNode) introEl.parentNode.removeChild(introEl); }, 760);
  }
  function openIntro(){
    if (!introEl) return;
    $$('[data-hero]').forEach(function(img){ if (!img.getAttribute('src')) img.src = HERO_SRC; });
    document.body.style.overflow = 'hidden';
    var enter = $('#introEnter');
    if (enter) enter.addEventListener('click', closeIntro);
    introEl.addEventListener('click', function(e){ if (e.target === introEl) closeIntro(); });
    var hold = false;
    try{ hold = /[?&]intro=hold/.test(location.search); }catch(e){}
    if (!hold) introT = setTimeout(closeIntro, 2400);
    else {
      var skip = introEl.querySelector('.iskip');
      if (skip && skip.parentNode) skip.parentNode.removeChild(skip);
    }
  }

  /* ---------------- 초기화 ---------------- */
  function init(){
    $$('[data-hero]').forEach(function(img){ if (!img.getAttribute('src')) img.src = HERO_SRC; });

    renderHero();
    renderMoods();
    renderPast();
    renderYN();
    renderTarot();
    renderBooks();
    renderReports();

    $('#sendYeoji').addEventListener('click', sendYeoji);
    $('#diaryText').addEventListener('input', function(){
      $('#diaryCount').textContent = this.value.length + '/400';
    });

    var shareBtn = $('#shareBtn');
    if (shareBtn) shareBtn.addEventListener('click', function(){
      shareText('여지 · 매일 밤 이별 — 지금 그 사람 진짜 속마음, 48문항 심층 리포트');
    });

    var wc = $('#wizClose');
    if (wc) wc.addEventListener('click', closeWiz);
    document.addEventListener('keydown', function(e){
      if (e.key === 'Escape'){
        var hadSheet = sheetEl.classList.contains('on');
        closeSheet();
        if (!hadSheet && wizEl.classList.contains('on')) closeWiz();
        return;
      }
      if (!wizEl.classList.contains('on') || !W.rep) return;
      // 자유 서술·입력칸에서 타이핑할 때는 단축키를 먹이지 않는다
      var tg = e.target;
      var tag = (tg && tg.tagName) ? String(tg.tagName).toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (tg && tg.isContentEditable)) return;
      if (e.key >= '1' && e.key <= '9'){
        var btns = $$('#wizBody .qopt');
        var idx = parseInt(e.key, 10) - 1;
        if (btns[idx]){ e.preventDefault(); W.keyMode = true; btns[idx].click(); }
      } else if (e.key === 'ArrowRight'){
        var nb2 = $('#qNext');
        if (nb2){ e.preventDefault(); nb2.click(); }
      } else if (e.key === 'ArrowLeft'){
        var bb2 = $('#qBack');
        if (bb2){ e.preventDefault(); bb2.click(); }
      }
    });

    openIntro();

    try{
      var m = /[?&]tab=([a-z]+)/.exec(location.search);
      if (m) showTab(m[1], true);
    }catch(e){}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
