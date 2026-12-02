  /* =====================================================================
     리포트 엔진 — 48문항의 답을 점수·비율·시뮬레이션·문구로 풀어낸다.
     (DOM 없이 계산만 하는 순수 함수. verify.py 가 직접 호출한다.)
     ===================================================================== */
  var _optMap = {};
  function repById(id){
    for (var i = 0; i < REPORTS.length; i++) if (REPORTS[i].id === id) return REPORTS[i];
    return null;
  }
  function optMap(rep){
    if (_optMap[rep.id]) return _optMap[rep.id];
    var m = {};
    rep.qs.forEach(function(q){
      var qm = {};
      q.opts.forEach(function(o){ qm[o.v] = o; });
      m[q.id] = qm;
    });
    _optMap[rep.id] = m;
    return m;
  }
  function O(rep, ans, qid){
    var m = optMap(rep)[qid];
    if (!m) return null;
    var v = ans[qid];
    return (v && m[v]) ? m[v] : null;
  }
  function A(rep, ans, qid){ var o = O(rep, ans, qid); return o ? o.v : null; }
  function L(rep, ans, qid){ var o = O(rep, ans, qid); return o ? o.l : ''; }

  function rawScore(rep, ans){
    var s = 0;
    rep.qs.forEach(function(q){
      var o = O(rep, ans, q.id);
      if (o) s += o.w;
    });
    return s;
  }
  function scoreOf(rep, ans){
    var raw = rawScore(rep, ans);
    var answered = 0;
    rep.qs.forEach(function(q){ if (O(rep, ans, q.id)) answered++; });
    // 건너뛴 문항이 있으면 남은 답으로 전체를 추정한다 (0으로 치지 않게)
    if (answered && answered < rep.qs.length) raw = raw * rep.qs.length / answered;
    var t = (raw - rep.lo) / (rep.hi - rep.lo);
    return clamp(Math.round(rep.slo + t * (rep.shi - rep.slo)), rep.slo, rep.shi);
  }
  function pp(t){ return '<p>' + t + '</p>'; }
  function ull(arr){ return '<ul>' + arr.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul>'; }

  /* =====================================================================
     자유 서술 반영 — 답(선택지)과 함께 적어 둔 문장을 읽는다.
     ===================================================================== */
  function notesOf(ans){
    var src = (ans && ans._notes) || {};
    var out = [];
    for (var k in src){
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      var t = String(src[k] == null ? '' : src[k]).replace(/\s+/g, ' ').trim();
      if (t.length >= 2) out.push({ qid: k, text: t });
    }
    return out;
  }
  var NOTE_CLUES = [
    { re: /(차단|삭제|프사|비공개|잠금)/, t: '차단·삭제·프사 이야기가 나온다는 건, 관계의 통로 자체가 네 하루를 붙잡고 있다는 뜻이야. 이 리포트에서 “보내지 않는 용기”를 여러 번 말한 이유가 여기 있어. 통로를 확인하는 시간만큼 네 저녁이 사라져.' },
    { re: /(읽씹|답장이 없|답이 없|연락이 안|연락|카톡|문자|전화)/, t: '네 문장에는 연락의 온도가 아직 살아 있어. 그래서 이 리포트는 “언제 보낼까”보다 “보낸 뒤에 네가 어떤 하루를 보낼 수 있는가”를 먼저 물어. 문장은 짧게, 기다림은 길게.' },
    { re: /(술|취한|취해서|새벽에 보냈)/, t: '술김에 보낸 연락을 직접 적었다는 건, 그 밤의 후회까지 네가 기억하고 있다는 뜻이야. 그 기억은 지우는 게 아니라 “다음에 같은 밤이 왔을 때 하지 않는 것”으로 쓰면 돼.' },
    { re: /(새 사람|다른 사람|소개팅|연애|썸)/, t: '새 사람 이야기를 적었구나. 이 변수는 네가 통제할 수 없어. 통제할 수 없는 것을 문장에 넣는 순간, 첫 문장은 협상처럼 읽혀. 대신 네 쪽의 여유를 보여주는 게 훨씬 세게 닿아.' },
    { re: /(가족|엄마|아빠|부모|형|누나|언니|오빠|친구)/, t: '두 사람 바깥의 사람이 등장했다는 건, 갈등이 애정의 문제가 아니라 경계의 문제였다는 뜻이야. 이 경우 “내가 네 편”이라는 말보다, 어디까지 같이 갈지 정하는 대화가 필요해.' },
    { re: /(바쁘|야근|일이|회사|공부|시험)/, t: '바쁨이 반복해서 등장한다면, 그건 사랑이 줄어든 신호가 아니라 리듬이 어긋난 신호일 수 있어. “바쁘면 답장 말고” 한 줄이 관계를 오래 살려.' },
    { re: /(싸웠|다퉜|말다툼|화가|짜증|언쟁)/, t: '싸움의 장면을 적었다는 건, 아직 그 대화가 끝나지 않았다는 뜻이야. 지금 필요한 건 그때 이긴 문장이 아니라, 다시 그 자리에 섰을 때 멈추는 규칙이야.' },
    { re: /(미안|후회|내 탓|잘못|그때)/, t: '후회를 적는 사람은 대개 그때보다 다정해진 사람이야. 그 다정함은 상대에게 보내는 문장보다, 오늘의 너에게 먼저 써도 돼.' },
    { re: /(보고 싶|그립|생각이 나|떠올|잊)/, t: '보고 싶다는 문장은 약함이 아니라 아직 마음이 살아 있다는 증거야. 다만 그 마음을 그대로 보내면 상대는 “답을 해야 한다”고 느껴. 온도만 남기고 문장은 가볍게.' }
  ];
  function noteRead(text){
    for (var i = 0; i < NOTE_CLUES.length; i++){
      if (NOTE_CLUES[i].re.test(text)) return NOTE_CLUES[i].t;
    }
    return '이 문장은 선택지보다 정확해. 숫자는 네가 고른 답에서 나왔지만, 이 한 줄은 네가 실제로 견딘 장면에서 나왔어. 리포트의 문장들보다 이 줄을 먼저 믿어도 좋아.';
  }
  function noteMoodLabel(text){
    var k = (typeof detectMood === 'function') ? detectMood(text) : null;
    for (var i = 0; i < MOODS.length; i++) if (MOODS[i].k === k) return MOODS[i].t;
    return null;
  }
  function noteQuestion(rep, qid){
    for (var i = 0; i < rep.qs.length; i++) if (rep.qs[i].id === qid) return rep.qs[i].q;
    return '';
  }
  function notesSection(rep, ans){
    var list = notesOf(ans);
    if (!list.length) return '';
    var picked = list.slice(0, 3);
    var html = pp('답만으로는 담기지 않는 것들을 네가 직접 적어 줬어. 자유 서술 <b>' + list.length + '개</b>를 리포트의 숫자와 나란히 놓고 다시 읽어봤어.');
    picked.forEach(function(n){
      var cut = n.text.length > 150 ? n.text.slice(0, 150) + '…' : n.text;
      var q = noteQuestion(rep, n.qid);
      var mood = noteMoodLabel(n.text);
      html += '<div class="quotebox"><p>「' + esc(cut) + '」</p><span>' + (q ? esc(q) : '자유 서술') + (mood ? ' · ' + mood + '의 온도' : '') + '</span></div>';
      html += pp(noteRead(n.text));
    });
    html += pp('여기서 읽은 것은 정답이 아니야. 다만 네가 쓴 문장과 네가 고른 답이 같은 곳을 가리킬 때, 그 방향은 꽤 믿을 만해.');
    return html;
  }

  /* ---------------- 공통 문구 풀 ---------------- */
  var CONTACT_OPENERS = {
    active: [
      { t:'가벼운 안부', m:'“오늘 하루 어땠어? 나는 네가 좋아하던 그 커피 마셨어. 별거 아니고 그냥.”' },
      { t:'사진 한 장', m:'“(사진) 이거 보다가 네 생각 났어. 요즘도 그거 좋아해?”' },
      { t:'정보 전달', m:'“아까 네가 말했던 그거, 결국 해봤어. 네 말이 맞더라.”' }
    ],
    light: [
      { t:'담백한 안부', m:'“요즘 바빠 보이던데, 밥은 챙겨 먹고 있어?”' },
      { t:'공통 소재', m:'“지난번에 말한 그곳 다녀왔어. 생각보다 좋더라.”' },
      { t:'질문 하나', m:'“문득 궁금해서. 잘 지내?”' }
    ],
    cut: [
      { t:'부담 없는 안부', m:'“잘 지내? 갑자기 궁금해서. 답장 안 해도 돼.”' },
      { t:'늦은 정보', m:'“네가 물어봤던 거, 이제야 알았어. 늦었지만 알려줄게.”' },
      { t:'사과 한 줄', m:'“싸우자는 거 아니고, 그냥 미안했다고 말하고 싶었어. 읽고 넘겨도 돼.”' }
    ],
    read: [
      { t:'부담 0', m:'“답장 안 해도 돼. 그냥 생각나서.”' },
      { t:'공통 기억', m:'“그때 우리가 얘기했던 그곳, 결국 가봤어.”' },
      { t:'한 가지만', m:'“한 가지만 물어볼게. 대답 안 해도 괜찮아.”' }
    ],
    block: [
      { t:'지금은 보내지 않기', m:'차단은 뚫는 게 아니라 낮아지길 기다리는 벽이야. 지금은 어떤 문장도 벽을 높일 뿐이야.' },
      { t:'창구가 열렸을 때', m:'“연락하고 싶어서가 아니라, 미안하다는 말을 제대로 못 해서.” — 이 한 문장만 남겨둬.' },
      { t:'지인 전달 금지', m:'공통 지인을 통한 전달은 “압박”으로 읽혀. 대신 생일·경조사 같은 아주 가벼운 창구만 남겨.' }
    ]
  };
  var TIMING = {
    active: '지금 대화가 열려 있으니, 다음 답장이 온 뒤 24시간 안에 한 번 더 가볍게. 길게 이어가지 말고 두 번 왕복이면 끊어.',
    light: '화요일 밤 9시~10시. 주말 낮보다 평일 밤이 “가벼운 안부”로 읽히기 좋아.',
    cut: '일요일 저녁 7시~8시. 다음 날이 월요일이라 길게 이어지지 않아서 부담이 적어.',
    read: '지금은 보내지 마. 마지막 메시지에서 2주가 지난 뒤, 같은 시간대에 한 번만.',
    block: '지금은 발송 시각이 없어. 벽이 낮아지는 신호(차단 해제·생일·경조사)가 올 때까지 기다리는 게 전략이야.'
  };

  /* =====================================================================
     REPORT 1 · 지금 그 사람의 진짜 속마음 & 미련 해독 (18문항)
     ===================================================================== */
  function bandMind(s){
    if (s >= 80) return { t:'아직 꺼지지 않은 불씨', cls:'hot', key:'hot' };
    if (s >= 65) return { t:'먼저 손 내미는 쪽이 이기는 구간', cls:'warm', key:'warm' };
    if (s >= 50) return { t:'조용히 식는 중', cls:'mild', key:'mild' };
    if (s >= 35) return { t:'지금은 거리', cls:'cool', key:'cool' };
    return { t:'닫힌 문, 시간이 열어', cls:'cold', key:'cold' };
  }

  function mindLines(rep, ans, s){
    var contact = A(rep, ans, 'contact');
    var lastword = A(rep, ans, 'lastword');
    var attach = A(rep, ans, 'attach');
    if (contact === 'block') return '차단은 감정이 0이라는 뜻이 아니야. 지금 그 사람은 네 소식이 들어오는 통로 자체를 막아둔 상태고, 그건 “잊었다”보다 “감당이 안 된다”에 가까워.';
    if (lastword === 'rest') return '“잠깐 쉬자”는 말은 끝이 아니라 유예다. 그 사람도 그 문장을 닫지 못했어. 다만 유예는 먼저 재촉하면 취소돼.';
    if (contact === 'active' || contact === 'light') return '연락의 통로가 아직 열려 있어. 이 구간에서 가장 중요한 건 “관계를 정의하지 않는 것”. 지금은 온도를 재는 대화가 아니라, 온도를 유지하는 대화가 필요해.';
    if (attach === 'avoid') return '회피형은 그리움이 커질수록 더 조용해져. 지금의 침묵은 식은 게 아니라, 네가 다가오면 또 물러나야 해서 미리 거리를 둔 걸 수도 있어.';
    if (s >= 65) return '미련이 아직 살아 있어. 다만 그 사람은 “먼저 연락하는 것”이 제일 어려운 상태야. 네가 한 발만 가볍게 가면 문이 열릴 여지가 있어.';
    if (s >= 50) return '아직 정리되지 않았어. 그 사람도 네 생각을 하지만, 그 생각을 행동으로 옮길 만큼 절실하진 않아. 지금은 존재만 남겨두는 게 좋아.';
    return '지금 그 사람의 마음은 네 쪽으로 거의 돌아서 있지 않아. 이건 네가 부족해서가 아니라, 그 사람 안에서 이 관계의 자리가 이미 정리된 상태에 가까워.';
  }

  function mindRisk(rep, ans, s){
    var contact = A(rep, ans, 'contact');
    var lastact = A(rep, ans, 'lastact');
    var other = A(rep, ans, 'other');
    var reason = A(rep, ans, 'reason');
    var days = A(rep, ans, 'days');
    var pride = A(rep, ans, 'pride');
    if (contact === 'block' || A(rep, ans, 'blockinfo') === 'mutual')
      return { t:'차단을 “확인”하려는 모든 시도', body:'우회 번호·지인 전달·새 계정은 전부 같은 메시지로 읽혀: “이 사람은 내 경계를 존중하지 않아.” 지금 필요한 건 뚫는 기술이 아니라 기다리는 시간이야.' };
    if (lastact === 'visit')
      return { t:'마지막 방문의 여운이 아직 방어를 만들고 있어', body:'직접 찾아간 기억은 “그리움”보다 “놀람”으로 남아. 그 기억이 지워질 시간이 필요하고, 그 전에 또 찾아가면 방어가 굳어.' };
    if (lastact === 'long')
      return { t:'긴 메시지의 답을 요구하지 않기', body:'상대는 그 긴 글을 이미 읽었어. 답이 없는 건 무시가 아니라, 그 글에 걸맞은 답을 못 찾아서야. 후속 메시지가 오면 “숙제”가 하나 더 얹혀.' };
    if (other === 'yes')
      return { t:'새 사람과 비교하는 마음', body:'새 사람이 있다는 사실보다 무서운 건, 네가 그 사람과 자신을 계속 비교하는 거야. 비교는 상대를 붙잡지 못하고 너만 소모시켜.' };
    if (reason === 'trust')
      return { t:'신뢰가 깨진 관계를 감정으로 다시 붙이려는 것', body:'신뢰는 사과 한 번으로 돌아오지 않아. 지금 필요한 건 감동적인 문장이 아니라, 작고 일관된 행동의 증거야.' };
    if (days === 'd1' || days === 'd3')
      return { t:'이별 직후의 감정 소용돌이', body:'지금은 양쪽 다 감정이 올라와 있어. 지금 보내는 문장은 “우리”가 아니라 “나”를 위한 문장이 되기 쉬워.' };
    if (pride === 'very')
      return { t:'자존심 경쟁을 시작하는 것', body:'그 사람이 먼저 연락하지 않는 건 네가 싫어서가 아니라, 먼저 손 내미는 걸 “지는 것”으로 배웠기 때문일 수 있어. 너까지 자존심을 걸면 아무도 문을 열지 않아.' };
    return { t:'SNS 새로고침이 만드는 착각', body:'스토리 하나, 좋아요 하나로 하루가 흔들리면 그건 관계의 신호가 아니라 네 불안의 신호야. 지금 가장 위험한 건 상대가 아니라, 밤마다 새로고침하는 습관이야.' };
  }

  function mindRatio(rep, ans, s){
    var contact = A(rep, ans, 'contact');
    var signal = A(rep, ans, 'signal');
    var who = A(rep, ans, 'who');
    var lastact = A(rep, ans, 'lastact');
    var reason = A(rep, ans, 'reason');
    var pride = A(rep, ans, 'pride');
    var attach = A(rep, ans, 'attach');
    var how = A(rep, ans, 'how');
    var len = A(rep, ans, 'len');

    var miss = 24 + (s - 50) * 0.30
      + (contact === 'active' ? 9 : contact === 'light' ? 5 : 0)
      + (signal === 'like' ? 6 : (signal === 'view' || signal === 'friend') ? 4 : 0)
      + (len === 'l' || len === 'x' ? 4 : 0);
    var regret = 11 + (who === 'me' ? 11 : 4)
      + (lastact === 'long' ? 6 : lastact === 'visit' ? 5 : 0)
      + (reason === 'trust' ? 4 : 0);
    var prideV = 15 + (pride === 'very' ? 13 : pride === 'high' ? 7 : pride === 'low' ? -6 : 0)
      + (contact === 'block' ? 13 : contact === 'cut' ? 7 : contact === 'read' ? 9 : 0);
    var avoid = 9 + (attach === 'avoid' ? 14 : attach === 'disorg' ? 7 : 0)
      + (contact === 'read' ? 7 : 0) + (how === 'ghost' ? 4 : 0);
    var life = 100 - (miss + regret + prideV + avoid);
    if (life < 8) life = 8;
    var arr = [Math.max(3, miss), Math.max(3, regret), Math.max(3, prideV), Math.max(3, avoid), Math.max(8, life)];
    var sum = arr.reduce(function(a, b){ return a + b; }, 0);
    var out = arr.map(function(v){ return Math.round(v / sum * 100); });
    var diff = 100 - out.reduce(function(a, b){ return a + b; }, 0);
    out[4] += diff;
    return out;
  }

  function mindBarNotes(vals){
    var labels = ['미련', '후회', '자존심', '회피', '일상 회복'];
    var notes = [];
    var v = vals[0];
    notes.push(v >= 35 ? '미련 ' + v + '% — 아직 네 이름을 검색할 확률이 높은 구간. 지우지 못한 건 감정이라기보다 습관에 가까워.'
      : v >= 22 ? '미련 ' + v + '% — 남아 있지만, 스스로도 “이제 좀 됐다”고 말할 수 있는 정도. 이 정도면 네가 조금만 가볍게 가도 흔들려.'
      : '미련 ' + v + '% — 그 사람 안에서 이 관계는 이미 “지난 일”로 분류됐어. 억지로 꺼내면 더 빨리 덮여.');
    v = vals[1];
    notes.push(v >= 30 ? '후회 ' + v + '% — 상대가 “내가 뭘 잘못했나”를 아직 되짚고 있어. 이건 재회의 연료가 될 수도, 자책의 늪이 될 수도 있어.'
      : v >= 18 ? '후회 ' + v + '% — 그날의 말투나 마지막 장면을 떠올리는 정도. 사과를 받을 준비는 되어 있지만 먼저 나서진 않아.'
      : '후회 ' + v + '% — 상대는 자기 잘못보다 “맞지 않았다”는 결론에 더 가 있어. 미안함을 건드리는 문장은 효과가 작아.');
    v = vals[2];
    notes.push(v >= 32 ? '자존심 ' + v + '% — 먼저 연락하면 지는 것 같아서 못 하는 상태. 이 비율이 높을수록 “네가 먼저”가 유일한 열쇠야.'
      : v >= 20 ? '자존심 ' + v + '% — 마음은 있지만 체면이 반쯤 막고 있어. 부담을 없애주는 문장이면 넘어와.'
      : '자존심 ' + v + '% — 체면보다 감정이 앞서는 편. 다만 그만큼 상처도 쉽게 드러나.');
    v = vals[3];
    notes.push(v >= 28 ? '회피 ' + v + '% — 감정을 마주치는 것 자체가 힘든 상태. 다가갈수록 문을 닫아. 지금은 “조용히 있는 너”가 오히려 인상적이야.'
      : v >= 16 ? '회피 ' + v + '% — 대화는 가능하지만 무거운 주제는 피할 거야. 가벼운 이야기로 문을 열어야 해.'
      : '회피 ' + v + '% — 감정을 피하기보다는 직면하는 편. 다만 네가 너무 밀면 방어가 올라와.');
    v = vals[4];
    notes.push(v >= 32 ? '일상 회복 ' + v + '% — 그 사람의 하루는 꽤 정상으로 돌아왔어. 이건 나쁜 신호가 아니라, 네가 “없어도 되는 사람”이 아니라 “없이도 살 수 있는 사람”이 되었다는 뜻이야.'
      : v >= 20 ? '일상 회복 ' + v + '% — 일상은 돌아왔지만 빈자리는 남아 있어. 그 빈자리가 네가 들어갈 수 있는 유일한 틈이야.'
      : '일상 회복 ' + v + '% — 아직 하루가 온전히 돌아오지 않았어. 그 사람도 네 부재를 매일 느끼고 있다는 뜻이야.');
    return '<div class="bars">' + labels.map(function(lb, i){
      return '<div class="bar"><span>' + lb + '</span><span class="tr"><span class="fl" style="width:' + vals[i] + '%"></span></span><b>' + vals[i] + '%</b></div>';
    }).join('') + '</div><ul class="barnote">' + notes.map(function(n){ return '<li>' + n + '</li>'; }).join('') + '</ul>';
  }

  function mindTimeline(rep, ans){
    var how = A(rep, ans, 'how');
    var lastword = A(rep, ans, 'lastword');
    var attach = A(rep, ans, 'attach');
    var sns = A(rep, ans, 'sns');
    var signal = A(rep, ans, 'signal');
    var days = A(rep, ans, 'days');
    var fear = A(rep, ans, 'fear');

    var t1 = {
      face: '그 자리에서 직접 끝냈다는 사실이 오히려 오래 남았어. 상대도 그날 네 표정과 마지막 인사를 기억해. 대면 이별은 “끝”보다 “장면”으로 기억돼.',
      call: '목소리로 끝났기 때문에, 상대는 네 목소리의 마지막 톤을 아직 기억해. 문자보다 여운이 길게 남는 방식이야.',
      text: '문자로 끝났다는 건, 상대도 그 문장을 몇 번씩 다시 읽었다는 뜻이야. 차가운 문장일수록 더 오래 붙잡혀.',
      ghost: '끝났다는 말 없이 끝난 게 제일 오래 아파. 상대도 그 문장을 닫지 못한 채로 지내고 있을 가능성이 커.',
      fade: '서서히 멀어진 이별은 “언제 끝났는지”가 없어서, 상대도 아직 정리됐다고 확신하지 못해.'
    }[how] || '이별의 방식이 상대에게 어떤 장면으로 남았는지가, 지금의 미련을 만들었어.';

    var t2 = {
      avoid: '혼자 있는 시간이 길어질수록 네 생각이 선명해지는 유형이야. 회피형은 붙잡을 때보다 놓아줄 때 돌아봐. 지금 네 침묵이 오히려 유리할 수 있어.',
      anxious: '연락이 없는데도 네 알림을 기다리는 쪽이야. 다만 먼저 보내면 자존심이 막아서, “네가 먼저”라는 신호만 계속 기다려.',
      secure: '감정을 크게 흔들지 않는 편이라, 지금도 “좋은 기억”으로 정리하고 있어. 안정형에게는 감정 호소보다 일상의 안부가 통해.',
      disorg: '다정했다가 차가워지는 사이를 오가고 있어. 그 흔들림은 네가 아니라 자기 감정을 못 다뤄서 생기는 거야.',
      unknown: '겉으로 드러나지 않아서 알기 어렵지만, 적어도 네 흔적을 지우는 데까지는 가지 않았어.'
    }[attach] || '';

    var t3 = {
      photo: '프사를 바꾼 건 너에게 보이려는 신호일 수도, 스스로를 정리하려는 의식일 수도 있어. 둘 다 “아직 정리 중”이라는 뜻이야.',
      story: '스토리를 자주 올리는 건 누군가에게 보여주고 싶다는 뜻이야. 그 누군가가 너일 가능성은 반반이지만, 네가 반응하면 확실히 알 수 있어.',
      private: '비공개로 돌린 건 “아무도 못 보게”가 아니라 “네가 못 보게”일 수 있어. 그만큼 네 시선을 의식하고 있다는 뜻이야.',
      same: 'SNS가 그대로라는 건, 굳이 흔적을 만들 필요를 못 느낀다는 뜻이야. 무관심일 수도 있고, 아직 결정을 못 내린 것일 수도 있어.',
      unknown: '안 보고 있다는 건 네가 스스로를 지키고 있다는 뜻이야. 그건 좋은 선택이야. 다만 그 사람의 신호를 모르는 채로 판단하지는 마.'
    }[sns] || '';

    var t4 = {
      view: '스토리를 봤다는 건 최소한 네 하루가 궁금하다는 뜻이야. 다만 “봤다”는 “돌아오겠다”가 아니야. 그건 문을 두드리지 않고 안을 들여다본 것에 가까워.',
      like: '좋아요·댓글은 용기를 낸 흔적이야. 작은 행동일수록 오래 고민한 결과야. 이 신호는 반응해도 좋지만, 답장을 요구하면 안 돼.',
      friend: '지인을 통한 안부는 직접 말할 용기가 없어서 나온 우회로야. 상대도 네 반응을 떠보고 있는 중이야.',
      none: '아무 신호도 없다는 건, 상대가 지금 “조용히 정리하는 중”이라는 뜻이야. 이 침묵을 네가 채우려 하면 오히려 멀어져.'
    }[signal] || '';

    var t5 = {
      forgotten: '앞으로 2주, 네가 두려워하는 “잊히는 것”은 대개 시간이 아니라 네가 만든 상상이야. 지금은 잊히지 않으려는 노력보다, 네 하루를 채우는 게 먼저야.',
      new: '새 사람에 대한 두려움은 비교를 부르고, 비교는 문장을 못 쓰게 해. 2주 동안은 그 사람의 주변을 캐묻지 않는 것만으로도 네가 이겨.',
      hurt: '또 아플까 봐 조심하는 마음은 정상이야. 그래서 앞으로 2주는 “보내도 되는가”보다 “보내고 나서 내가 괜찮을까”를 기준으로 판단해.',
      regret: '“그때 더 잘할 걸”은 지금의 너를 아프게 하는 문장이야. 앞으로 2주는 후회를 되새기는 대신, 다음 대화에서 쓸 문장 하나를 준비하는 데 써.'
    }[fear] || '';

    return '<ul class="tl">' +
      '<li><b>D+0 · 이별이 닿은 날</b><span>' + t1 + '</span></li>' +
      '<li><b>2주 무렵 · 상대의 밤</b><span>' + t2 + '</span></li>' +
      '<li><b>한 달 무렵 · 남겨진 흔적</b><span>' + t3 + '</span></li>' +
      '<li><b>지금 · 마지막 신호</b><span>' + t4 + '</span></li>' +
      '<li><b>앞으로 2주 · 조심할 것</b><span>' + t5 + '</span></li>' +
      '</ul>';
  }

  function mindSimulation(rep, ans){
    var contact = A(rep, ans, 'contact');
    var attach = A(rep, ans, 'attach');
    var pride = A(rep, ans, 'pride');
    var lastword = A(rep, ans, 'lastword');
    var how = A(rep, ans, 'how');

    var s1, s2, s3;
    if (contact === 'block'){
      s1 = '알림이 뜨지 않아. 차단 상태에서는 네 문장이 “읽히지 않는” 게 아니라 “도착하지 않는” 거야. 상대는 네가 보냈다는 사실조차 모를 수 있어.';
      s2 = '만약 다른 통로로 닿는다면, 상대의 첫 감정은 반가움보다 “또 시작됐다”는 피로야. 그 피로가 방어를 더 단단하게 만들어.';
      s3 = '답장을 쓰려면 상대는 먼저 자기 방어를 내려놔야 해. 그건 네가 재촉해서 되는 일이 아니야. 지금은 “보내지 않는 용기”가 유일한 전략이야.';
    } else if (contact === 'read'){
      s1 = '알림이 뜨고, 상대는 미리보기로 네 이름을 확인해. 열지 않을 수도 있어. 그 침묵은 결정이 아니라 회피야.';
      s2 = '읽는 순간 상대의 머릿속에는 “어떻게 답해야 내가 덜 힘들까”가 먼저 떠올라. 네 문장의 내용보다 “답을 해야 한다”는 부담이 커.';
      s3 = '답장을 쓰다가 지워. 그리고 “나중에 하지”로 미뤄. 이때 네가 한 번 더 보내면, 그 “나중”은 영영 오지 않아.';
    } else if (contact === 'active' || contact === 'light'){
      s1 = attach === 'anxious' ? '알림이 뜨는 순간, 상대는 반가움보다 “이번엔 어떤 말일까”를 먼저 생각해. 불안형은 네 문장의 톤을 유난히 오래 읽어.'
        : attach === 'avoid' ? '알림이 뜨면 상대는 일단 폰을 내려놓아. 회피형의 첫 반응은 감정이 아니라 “잠깐 피하기”야.'
        : '알림이 뜨면 상대는 자연스럽게 폰을 봐. 아직 네 이름이 낯설지 않은 상태야.';
      s2 = attach === 'avoid' ? '읽는 순간 “무겁지 않네”라고 느끼면 답장 확률이 확 올라가. 반대로 “또 감정 이야기인가” 싶으면 닫아.'
        : pride === 'very' ? '읽으면서 “이 사람이 먼저 보냈네”라는 생각이 먼저 들어. 자존심이 풀리는 순간이야.'
        : '읽는 순간 네가 어떤 하루를 보냈는지 궁금해져. 이 궁금함이 답장의 씨앗이야.';
      s3 = '답장을 쓰기 전, 상대는 “이 답장이 관계를 다시 정의하지 않을까”를 한 번 생각해. 그래서 짧고 가벼운 답장이 나와. 그 짧음이 실망이 아니라 안심의 표시야.';
    } else {
      s1 = '알림이 뜨면 상대는 잠깐 멈춰. 이름을 보고도 바로 열지 않아.';
      s2 = '읽는 순간, “이 사람이 왜 지금?”이라는 의문이 먼저 들어. 그 의문이 경계로 바뀌기 전에 문장이 가벼워야 해.';
      s3 = '답장을 쓸지 말지 오래 고민해. 결국 짧게 답하거나, 답하지 않아. 어느 쪽이든 네가 한 번 더 밀면 문은 닫혀.';
    }
    return '<div class="simstep"><span class="n">1</span><div class="c"><b>알림이 뜬 순간</b><p>' + s1 + '</p></div></div>' +
      '<div class="simstep"><span class="n">2</span><div class="c"><b>읽는 순간</b><p>' + s2 + '</p></div></div>' +
      '<div class="simstep"><span class="n">3</span><div class="c"><b>답장을 쓰기 직전</b><p>' + s3 + '</p></div></div>';
  }

  function mindDoDont(rep, ans){
    var contact = A(rep, ans, 'contact');
    var lastact = A(rep, ans, 'lastact');
    var sns = A(rep, ans, 'sns');
    var pride = A(rep, ans, 'pride');

    var banque = [];
    if (contact === 'block' || contact === 'read') banque.push('차단 확인·우회 연락 — 통로를 뚫으려 할수록 벽이 높아져.');
    if (lastact === 'long' || lastact === 'call') banque.push('“답장이 없어서 한 번 더” — 두 번째 메시지는 첫 번째의 의미를 지워.');
    if (lastact === 'visit') banque.push('다시 찾아가기 — 놀라게 하는 건 감동이 아니라 침범으로 기록돼.');
    if (sns === 'story' || sns === 'photo') banque.push('의미심장한 스토리·노래 올리기 — 상대는 해석을 강요당했다고 느껴.');
    if (pride === 'very') banque.push('“나 아직 너 좋아해” 같은 확답 요구 — 자존심 강한 사람에게는 협박으로 읽혀.');
    banque.push('공통 지인에게 안부 전하기 — 전달되는 순간 “네가 시켰다”는 게 드러나.');
    banque.push('잘못을 따지는 문장 — 지금은 이기는 대화가 필요 없어.');
    banque.push('술김에 보내기 — 다음 날의 후회가 네 쪽에만 남아.');
    var bans = banque.slice(0, 3);

    var strats = [];
    if (contact === 'block') strats.push('차단을 확인하지 않기. 확인하는 순간마다 네가 더 아파.');
    if (contact === 'read') strats.push('마지막 메시지 이후 2주는 아무것도 보내지 않기. 그 침묵이 네 마지막 문장을 다시 읽게 해.');
    if (contact === 'active' || contact === 'light') strats.push('지금 대화의 온도를 유지하기. 관계를 정의하려는 질문은 3주 뒤로 미뤄.');
    strats.push('보낼 문장을 메모장에 쓰고 24시간 뒤 다시 읽기. 그때도 보내고 싶으면 그때 보내.');
    strats.push('그 사람 SNS는 하루 한 번, 정해진 시간에만 보기. 그 외 시간은 알림을 꺼.');
    strats.push('상대가 좋아하던 것을 하나 골라, 이번 주에 너의 취미로 만들어 보기.');
    if (pride === 'very') strats.push('한 발 물러선 문장 쓰기. “바쁘면 답장 말고” 한마디가 자존심을 풀어.');
    strats.push('통로가 열렸을 때를 위해 두 문장짜리 안부를 미리 만들어두기.');
    var good = strats.slice(0, 3);

    return '<div class="two-col">' +
      '<div class="mini bad"><b>하지 말아야 할 3</b><ol>' + bans.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ol></div>' +
      '<div class="mini good"><b>심리 역전 전략 3</b><ol>' + good.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ol></div>' +
      '</div>';
  }

  function mindMessages(rep, ans){
    var contact = A(rep, ans, 'contact') || 'cut';
    var list = CONTACT_OPENERS[contact] || CONTACT_OPENERS.cut;
    var timing = TIMING[contact] || TIMING.cut;
    var html = list.map(function(o){
      return '<div class="msgbox"><b>' + o.t + '</b><p>' + o.m + '</p>' +
        '<button class="cp" type="button" data-copy="' + esc(o.m) + '">복사</button></div>';
    }).join('');
    html += '<p class="timingline">최적 발송: <b>' + timing + '</b></p>';
    return html;
  }

  function mindAttach(rep, ans){
    var attach = A(rep, ans, 'attach');
    var text = {
      avoid: { t:'회피형 — 가까워지면 물러나는 사람', d:'회피형은 감정이 없어서가 아니라, 감정이 커질수록 통제를 잃을까 봐 물러나. 이 유형에게는 “다가오지 않는 다정함”이 가장 강하게 남아. 연락을 비우는 시간이 곧 신뢰가 돼.' },
      anxious: { t:'불안형 — 확인받고 싶은 사람', d:'불안형은 네가 조금만 멀어져도 “혹시 나를 놓는 건가”를 먼저 생각해. 다만 그 불안을 네가 달래주면 잠시 좋아지고, 또 확인을 원해. 지금은 다정하되 예측 가능한 톤이 필요해.' },
      secure: { t:'안정형 — 감정의 파도가 크지 않은 사람', d:'안정형은 이별도 “맞지 않았던 관계”로 정리하는 편이야. 감정 호소보다 일상의 안부와 구체적인 제안이 잘 통해.' },
      disorg: { t:'혼란형 — 다정함과 차가움이 교차하는 사람', d:'혼란형은 가까움과 거리 사이에서 자기 감정을 못 다뤄. 네가 그 흔들림에 맞춰 춤추면 관계도 같이 흔들려. 일정한 속도가 유일한 안전장치야.' },
      unknown: { t:'아직 유형을 모르는 사람', d:'유형을 모른다면, 상대가 “연락이 왔을 때 어떻게 반응했는지”를 기억해 둬. 그 반응이 유형보다 정확한 단서야.' }
    }[attach] || {};
    var routine = [
      ['월', '그 사람 SNS 알림 끄기. 대신 오늘 너를 웃게 한 일 한 줄 적기.'],
      ['화', '보내고 싶은 문장을 메모장에만 쓰기. 전송은 하지 않기.'],
      ['수', '공통 지인에게 안부를 묻지 않기. 물어보고 싶으면 대신 산책 10분.'],
      ['목', '그 사람과의 좋은 기억 하나를 떠올리고, “고마웠던 점” 한 줄 쓰기.'],
      ['금', '이번 주에 혼자 해본 새로운 것 하나 만들기.'],
      ['토', '폰을 다른 방에 두고 2시간. 돌아와도 확인하지 않기.'],
      ['일', '다음 주에 보낼 문장이 있다면 소리 내서 읽어보기. 톤이 무거우면 지우기.']
    ];
    return pp('지금 그 사람의 애착 유형을 이렇게 읽었어: <b>' + (text.t || '') + '</b>') + pp(text.d || '') +
      '<p style="margin-top:12px"><b>이번 주 7일 밤 루틴</b> — 연락 대신 네 쪽을 회복하는 표야. 상대를 움직이는 건 결국 네가 흔들리지 않는 모습이야.</p>' +
      '<table class="tbl"><thead><tr><th>요일</th><th>할 일</th></tr></thead><tbody>' +
      routine.map(function(r){ return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('') +
      '</tbody></table>';
  }

  function reportMind(rep, ans){
    var s = scoreOf(rep, ans);
    var band = bandMind(s);
    var ratio = mindRatio(rep, ans, s);
    return {
      score: s,
      band: band,
      line: mindLines(rep, ans, s),
      risk: mindRisk(rep, ans, s),
      sections: [
        { em:'🧠', h:'머릿속 감정 비율 5가지', en:'Inner Ratio', html: mindBarNotes(ratio) },
        { em:'🌙', h:'밤에 떠올리는 기억 타임라인', en:'Timeline', html: mindTimeline(rep, ans) },
        { em:'📱', h:'지금 연락하면, 그 사람 속마음 3단계', en:'Simulation', html: mindSimulation(rep, ans) },
        { em:'⛔', h:'금지 행동 3 vs 심리 역전 전략 3', en:'Do / Don\'t', html: mindDoDont(rep, ans) },
        { em:'✉️', h:'맞춤 첫 연락 문구 3종 + 최적 타이밍', en:'Messages', html: mindMessages(rep, ans) },
        { em:'🧩', h:'그 사람의 애착 유형 읽기 & 7일 밤 루틴', en:'Attachment', html: mindAttach(rep, ans) }
      ]
    };
  }

  /* =====================================================================
     REPORT 2 · 재회 골든타임 & 첫 연락 성공 시나리오 (15문항)
     ===================================================================== */
  function bandGolden(s){
    if (s >= 75) return { t:'지금이 골든타임', key:'hot' };
    if (s >= 60) return { t:'창문이 열려 있어', key:'warm' };
    if (s >= 45) return { t:'준비가 조금 더 필요해', key:'mild' };
    if (s >= 30) return { t:'아직은 이르다', key:'cool' };
    return { t:'지금은 보내지 마', key:'cold' };
  }
  function goldenLines(rep, ans, s){
    var gap = A(rep, ans, 'gap');
    var calm = A(rep, ans, 'calm');
    var why = A(rep, ans, 'why');
    if (calm === 'phone') return '지금 네 손은 폰을 향해 있어. 이 상태에서 보내는 문장은 상대에게 “확인받고 싶은 사람”의 문장으로 읽혀. 먼저 네 손을 내려놓는 게 이 리포트의 첫 단계야.';
    if (why === 'reassure') return '지금 연락하고 싶은 진짜 이유가 “나를 기억하는지”라면, 그 문장은 질문이 아니라 시험이 돼. 시험은 붙어도 관계가 되지 않아.';
    if (gap === 'drunk') return '술김에 보낸 연락은 다음 날의 후회로 돌아와. 그 기억이 상대에게는 “이 사람은 아직 정리 안 됐다”는 신호로 남아. 지금은 그 인상을 지우는 시간이 먼저야.';
    if (gap === 'nothing') return '공백기 동안 아무것도 하지 않았다는 건, 지금 네가 가장 좋은 위치에 있다는 뜻이야. 상대는 네 침묵을 견뎠고, 그 침묵이 네 문장의 무게를 가볍게 만들어.';
    if (s >= 75) return '통로도, 명분도, 타이밍도 지금이 가장 좋아. 다만 좋은 타이밍은 “길게 말할 수 있는 날”이 아니라 “짧게 던지고 물러날 수 있는 날”이야.';
    if (s >= 60) return '문이 완전히 닫혀 있진 않아. 다만 상대도 아직 “열어도 되나”를 재고 있어. 첫 문장이 그 재는 시간을 줄여줄 거야.';
    if (s >= 45) return '지금은 문 앞까지는 갔지만 손잡이가 안 잡히는 상태야. 2주만 더 준비하면 같은 문장이 전혀 다르게 닿아.';
    return '지금 상대의 문은 닫혀 있어. 여기서 밀면 잠금장치만 바뀌어. 네 쪽을 회복하는 데 시간을 써.';
  }
  function goldenRisk(rep, ans){
    var calm = A(rep, ans, 'calm');
    var why = A(rep, ans, 'why');
    var gap = A(rep, ans, 'gap');
    var env = A(rep, ans, 'env');
    var plan = A(rep, ans, 'plan');
    if (calm === 'phone' || calm === 'hard') return { t:'네 감정이 먼저 무너지는 것', body:'답장이 없다는 사실 하나로 하루가 무너지면, 그 다음 연락은 복수가 돼. 연락 전에 “답이 없어도 나는 괜찮은가”를 먼저 확인해.' };
    if (why === 'anxious' || why === 'reassure') return { t:'확인 욕구가 문장에 섞이는 것', body:'“나 아직 기억해?” 같은 문장은 상대에게 답을 강요해. 확인은 관계를 안심시키지 않고, 오히려 상대를 심판대에 세워.' };
    if (gap === 'drunk') return { t:'술김 연락의 기억', body:'상대는 그 문장을 “진심”이 아니라 “취한 사람의 말”로 분류했을 수 있어. 그 분류를 지우려면 한동안 아무것도 보내지 않는 게 맞아.' };
    if (env === 'new') return { t:'새 사람과의 비교', body:'새 사람이 있다면, 지금의 연락은 상대를 흔들기보다 “정리 안 된 전 연인”으로 각인시킬 수 있어. 경쟁이 아니라 여유를 보여줘야 해.' };
    if (plan === 'hard') return { t:'답이 없을 때의 계획이 없는 것', body:'답이 없을 때 무엇을 할지 정해두지 않으면, 그날 밤에 두 번째·세 번째 메시지가 나가. 보내기 전에 “답이 없으면 3일은 아무것도 안 한다”를 정해둬.' };
    return { t:'첫 문장에 너무 많은 것을 담는 것', body:'첫 연락은 관계를 되돌리는 자리가 아니라, 대화의 문을 여는 자리야. 두 문장을 넘기면 상대는 답장을 “숙제”로 느껴.' };
  }
  function goldenCalendar(rep, ans, s){
    var last = A(rep, ans, 'last');
    var gap = A(rep, ans, 'gap');
    var calm = A(rep, ans, 'calm');
    var rows = [];
    var nowV = (calm === 'ok' && gap !== 'drunk') ? (s >= 55 ? '창 열림' : '준비') : '참기';
    rows.push(['지금 (D+0)', nowV, nowV === '창 열림' ? '문장이 준비됐다면 오늘 밤 9~10시. 두 문장 이내.' : nowV === '준비' ? '문장만 메모. 발송은 3일 뒤.' : '아무것도 보내지 않기. 폰을 다른 방에.']);
    rows.push(['+3일', s >= 45 ? '보내기 좋은 날' : '준비', s >= 45 ? '가장 가벼운 명분(물건·정보)으로 한 번만.' : '문장을 소리 내서 읽고 톤 점검.']);
    rows.push(['+7일', s >= 40 ? '두 번째 창' : '참기', s >= 40 ? '답이 왔다면 짧게 왕복 두 번. 안 왔다면 여기서 멈춤.' : 'SNS 확인 시간을 하루 10분으로 줄이기.']);
    rows.push(['+14일', s >= 35 ? '관계 재정의' : '회복', s >= 35 ? '대화가 이어졌다면 “요즘 어떻게 지내” 한 번. 아니면 3주 더 쉬기.' : '새로운 루틴 하나 만들기.']);
    rows.push(['+21일', '판단', '이 시점에도 답이 없다면, 그건 타이밍이 아니라 방향의 문제야. 미련을 접는 연습을 시작해도 돼.']);
    return '<table class="tbl"><thead><tr><th>시점</th><th>상태</th><th>할 일</th></tr></thead><tbody>' +
      rows.map(function(r){ return '<tr><td>' + r[0] + '</td><td><span class="tape">' + r[1] + '</span></td><td>' + r[2] + '</td></tr>'; }).join('') +
      '</tbody></table>' +
      pp('마지막 연락이 <b>' + (L(rep, ans, 'last') || '오래전') + '</b>이라는 답을 기준으로 잡았어. 공백이 길수록 첫 문장은 더 가벼워야 해.') +
      pp('골든타임은 “상대가 보고 싶어지는 순간”이 아니라 “상대가 답장하기 부담 없는 순간”이야. 이 둘은 같지 않아.');
  }
  function goldenState(rep, ans, s){
    var gap = A(rep, ans, 'gap');
    var calm = A(rep, ans, 'calm');
    var why = A(rep, ans, 'why');
    var goal = A(rep, ans, 'goal');
    var g = {
      nothing: '아무것도 보내지 않았다 — 이게 가장 좋은 공백이야. 상대는 네 침묵 속에서 스스로 네 생각을 했을 거야.',
      story: '스토리만 봤다 — 상대도 알림에 네 이름이 뜨는 걸 봤을 수 있어. 조용한 관심은 신호지만, 그걸로 대화를 시작하긴 어려워.',
      friend: '지인에게 안부를 물었다 — 이건 대개 상대에게 전달돼. “직접 말 못 해서 우회했다”는 인상을 남겼을 수 있어.',
      direct: '가끔 직접 연락했다 — 문은 두드렸지만, 그 두드림이 “아직 정리 안 됨”으로 읽혔을 수 있어.',
      drunk: '술김에 연락했다 — 상대는 그 문장을 진심과 취기를 반씩 섞어 기억해. 지금은 그 기억을 지우는 시간이야.'
    }[gap] || '';
    var c = {
      ok: '꽤 괜찮다 — 지금이 가장 좋은 상태야. 답이 없어도 하루를 이어갈 수 있는 사람만이 가벼운 문장을 쓸 수 있어.',
      shake: '하루에도 몇 번씩 흔들린다 — 정상이야. 다만 흔들리는 밤에 보낸 문장은 아침에 후회로 돌아와. 밤 11시 이후엔 전송 금지.',
      hard: '매일 힘들다 — 지금 필요한 건 연락이 아니라 회복이야. 상담·기록·산책 중 하나를 이번 주에 꼭 넣어.',
      phone: '폰만 계속 본다 — 알림을 끄고, 폰을 침대 밖에 두는 것만으로도 문장의 질이 달라져.'
    }[calm] || '';
    var w = {
      miss: '보고 싶어서 — 가장 자연스러운 이유야. 다만 “보고 싶다”는 말 자체를 보내지 말고, 그 마음을 문장의 온도로만 써.',
      curious: '궁금해서 — 가벼운 이유야. 이 마음이 가장 안전한 첫 연락을 만들어.',
      reconcile: '화해하고 싶어서 — 목표가 분명한 건 좋아. 다만 첫 연락에 화해를 담으면 상대는 협상으로 읽어.',
      anxious: '불안해서 확인하고 싶어서 — 이건 연락의 이유가 아니라 네 불안의 이유야. 오늘은 보내지 마.',
      reassure: '기억하는지 알고 싶어서 — 그 질문은 상대에게 시험이 돼. 답을 받아도 안심은 오래가지 않아.'
    }[why] || '';
    var goalLine = goal === 'must' ? '목표가 “꼭 재회”라면, 첫 연락은 그 목표를 숨기는 연습부터 해야 해. 목표가 보이면 상대는 도망가.'
      : goal === 'closure' ? '목표가 “정리”라면, 연락은 짧고 명확해야 해. 미련을 남기지 않는 문장이 오히려 서로를 편하게 해.'
      : goal === 'maybe' ? '“가능하면”이라는 목표는 가장 현실적이야. 그 여유가 문장을 가볍게 만들어.'
      : '안부만 원한다면, 정말 안부만 보내. 그게 지금 너에게도 가장 안전해.';
    return pp('공백기 동안의 너: <b>' + g + '</b>') + pp('지금 네 감정: <b>' + c + '</b>') + pp('연락하고 싶은 이유: <b>' + w + '</b>') + pp(goalLine);
  }
  function goldenThem(rep, ans){
    var life = A(rep, ans, 'life');
    var env = A(rep, ans, 'env');
    var pattern = A(rep, ans, 'pattern');
    var l = {
      easy: '여유로워 보인다 — 지금 상대는 대화를 받을 여력이 있어. 이때는 가벼운 문장이 잘 통해.',
      busy: '바쁘게 지낸다 — 답장이 늦어도 너를 무시하는 게 아닐 수 있어. 문장에 “바쁘면 답장 말고”를 붙이면 부담이 확 줄어.',
      hard: '힘든 일이 있었다 — 지금 상대는 자기 감정도 감당이 안 돼. 네 연락이 위로가 될 수도, 부담이 될 수도 있어. 짧게, 그리고 답을 요구하지 않기.',
      unknown: '잘 모른다 — 모를 때는 가장 가벼운 문장을 골라. 정보가 없을수록 감정을 싣지 마.'
    }[life] || '';
    var e = {
      move: '이사·이직 — 환경이 바뀌면 사람은 “새로 시작하고 싶다”는 마음이 커져. 그 마음이 너를 지우는 쪽으로도, 다시 연결하는 쪽으로도 작동할 수 있어.',
      new: '새 사람 — 이 변수는 네가 통제할 수 없어. 통제할 수 없는 것을 문장에 넣으면 불안만 커져.',
      same: '그대로 — 상대의 일상에 아직 네 자리가 남아 있다는 뜻이야. 그 자리를 급하게 채우지 마.',
      unknown: '모른다 — 모르는 채로 보내는 게 오히려 자연스러워. “요즘 어떻게 지내”는 그래서 안전한 문장이야.'
    }[env] || '';
    var p = {
      fast: '빠르고 길게 — 상대는 답장을 성실하게 쓰는 사람이야. 다만 그 성실함이 부담이 되지 않게, 네 문장은 짧게.',
      slow: '느리지만 성실 — 답장이 늦어도 내용은 진심일 거야. 속도로 마음을 재지 마.',
      short: '짧게 — 상대의 짧은 답장은 무관심이 아니라 습관일 수 있어. 길이를 맞추려 하지 말고, 톤만 맞춰.',
      read: '자주 읽씹 — 이건 회피의 습관이야. 첫 연락은 “답장 안 해도 돼”를 붙여야 열려.',
      unknown: '기억 안 남 — 과거 패턴을 모르면, 첫 답장의 속도로 판단해. 한 번의 속도로 결론 내리진 마.'
    }[pattern] || '';
    return pp('그 사람의 요즘: <b>' + l + '</b>') + pp('주변 변화: <b>' + e + '</b>') + pp('답장 습관: <b>' + p + '</b>') +
      pp('이 세 가지를 합치면, 지금 상대에게 필요한 건 “부담 없는 사람”이라는 인상이야. 재회하고 싶은 사람이 아니라, 연락해도 괜찮은 사람.');
  }
  function goldenExcuses(rep, ans){
    var excuse = A(rep, ans, 'excuse');
    var event = A(rep, ans, 'event');
    var list = {
      object: ['“네가 갖고 있던 그 물건, 아직 있으면 돌려받고 싶어. 시간 될 때 알려줘.” — 물건은 감정 없이 만날 수 있는 가장 좋은 명분이야.',
        '“정산할 게 하나 남아서. 금액은 네가 편한 대로.” — 돈 문제는 짧고 명확하게. 이걸 핑계로 감정을 얹지 마.',
        '“택배 받을 곳이 바뀌었어. 하나만 물어볼게.” — 실무적인 문장일수록 상대의 경계가 낮아져.'],
      hobby: ['“그때 같이 보던 그거, 새 시즌 나왔더라. 너는 봤어?” — 공통 취미는 “우리”를 직접 꺼내지 않고도 연결돼.',
        '“그때 같이 다니던 산책길, 어제 다시 걸어봤어. 아직 그대로더라.” — 같은 동네의 풍경은 “우리”를 직접 꺼내지 않고도 자연스럽게 닿아.',
        '“네가 알려준 그 맛집, 결국 못 가봤어. 아직 영업해?” — 정보 요청은 답장 부담이 가장 적어.'],
      friend: ['“○○이 모임에 네 이름이 있던데, 나도 가도 될까?” — 지인을 직접 전달자로 쓰지 말고, 확인만 물어.',
        '“이번 주 모임에 네가 온다고 해서. 나는 조금 늦을 것 같아.” — 만남의 자리를 네가 만들지 않고, 자연스럽게 알리는 방식.',
        '“공통 친구가 네 안부를 물었어. 잘 지낸다고만 전해도 될까?” — 지인을 통한 안부는 이렇게 “허락”의 형태로만.'],
      work: ['“예전에 네가 알려준 그 자료, 아직 있으면 한 번만 보내줄 수 있어?” — 업무·정보는 감정이 섞이지 않아 가장 안전해.',
        '“이번에 비슷한 일을 하게 됐어. 네가 알던 그 방법이 생각나서.” — 네가 성장했다는 걸 자연스럽게 보여주는 문장.',
        '“짧게 하나만 물어볼게. 답장은 천천히 해도 돼.” — 질문 하나 + 시간 여유. 이 조합이 답장률을 가장 높여.'],
      none: ['지금은 명분이 없어도 괜찮아. 명분을 억지로 만들면 상대는 그걸 바로 알아차려.',
        '명분이 없다면, 가장 정직한 한 문장이 낫다: “별일 아니고, 그냥 잘 지내는지 궁금했어. 답장 안 해도 돼.”',
        '다만 명분이 없다는 건 “보낼 이유가 아직 없다”는 뜻이기도 해. 2주 뒤에 다시 판단해.']
    }[excuse] || [];
    var ev = {
      birthday: '생일은 가장 자연스러운 창구야. “생일 축하해. 좋은 하루 보내.” — 이 두 문장이면 충분하고, 그 이상은 욕심이야.',
      anniv: '기념일은 양날의 검. 상대가 아직 기억하고 있다면 강한 신호가 되고, 잊었다면 부담이 돼. “오늘이 그날이라서” 한 줄이면 충분해.',
      season: '연말·크리스마스·첫눈은 감정이 올라오는 계절이야. “첫눈 왔네. 별일 아니고 그냥.” — 계절은 가장 가벼운 명분이야.',
      none: '다가오는 기념일이 없다면, 명분은 네가 만드는 게 아니라 기다리는 거야. 억지 명분은 상대에게 바로 들켜.'
    }[event] || '';
    return pp('네가 고른 명분을 이렇게 살릴 수 있어:') +
      '<div class="msgbox"><b>명분 1</b><p>' + list[0] + '</p></div>' +
      '<div class="msgbox"><b>명분 2</b><p>' + list[1] + '</p></div>' +
      '<div class="msgbox"><b>명분 3</b><p>' + list[2] + '</p></div>' +
      pp('<b>기념일·계절 활용:</b> ' + ev);
  }
  function goldenPredict(rep, ans, s){
    var pattern = A(rep, ans, 'pattern');
    var expect = A(rep, ans, 'expect');
    var env = A(rep, ans, 'env');
    var p = Math.round(clamp(18 + s * 0.62 + (pattern === 'fast' ? 8 : pattern === 'slow' ? 5 : pattern === 'read' ? -10 : 0) + (expect === 'glad' ? 6 : expect === 'none' ? -10 : 0) + (env === 'new' ? -8 : 0), 10, 92));
    var len = pattern === 'fast' ? '길게, 두세 문단' : pattern === 'slow' ? '짧지만 성실하게 두세 줄' : pattern === 'short' ? '한 줄, 이모지 하나' : pattern === 'read' ? '며칠 뒤 아주 짧게' : '평소와 비슷하게';
    var speed = pattern === 'fast' ? '10분~1시간' : pattern === 'slow' ? '반나절~하루' : pattern === 'short' ? '1~3시간' : pattern === 'read' ? '2~5일, 혹은 없음' : '1~6시간';
    var first = expect === 'glad' ? '“어, 오랜만!”에 가까운 가벼운 반응' : expect === 'guard' ? '“왜?”로 시작하는 짧은 경계' : expect === 'none' ? '읽고 넘어감(알림만)' : '“응, 잘 지내” 정도의 무난한 반응';
    return '<div class="scorebox" style="margin-top:2px"><span class="big">' + p + '<span style="font-size:20px">%</span></span><span class="cap"><b>첫 답장이 올 확률</b>지금 문장 기준</span></div>' +
      pp('예상 답장 길이: <b>' + len + '</b>') + pp('예상 답장 속도: <b>' + speed + '</b>') + pp('첫 반응: <b>' + first + '</b>') +
      pp('이 확률은 “상대가 너를 얼마나 좋아하는가”가 아니라 “지금 이 문장이 상대에게 얼마나 부담 없는가”야. 문장을 바꾸면 확률도 바뀌어.');
  }
  function goldenMessages(rep, ans){
    var excuse = A(rep, ans, 'excuse');
    var event = A(rep, ans, 'event');
    var gap = A(rep, ans, 'gap');
    var base = {
      object: ['“네가 갖고 있던 그 물건, 아직 있으면 돌려받고 싶어. 시간 될 때 알려줘.”',
        '“정산할 게 하나 남아서. 금액은 네가 편한 대로 말해줘.”',
        '“택배 주소가 바뀌었어. 하나만 확인하고 싶어.”'],
      hobby: ['“그때 같이 보던 그거, 새 시즌 나왔더라. 너는 봤어?”',
        '“그때 같이 다니던 산책길, 어제 다시 걸어봤어. 아직 그대로더라.”',
        '“네가 알려준 그 맛집, 아직 영업해? 이번 주에 가보려고.”'],
      friend: ['“○○이 이번 주 모임에 네가 온다고 해서. 나도 가도 될까?”',
        '“공통 친구가 네 안부를 물었어. 잘 지낸다고만 전해도 될까?”',
        '“이번 모임, 네가 오면 나는 조금 늦을 것 같아. 미리 알려.”'],
      work: ['“예전에 네가 알려준 그 자료, 아직 있으면 한 번만 보내줄 수 있어?”',
        '“이번에 비슷한 일을 하게 됐어. 네가 알던 그 방법이 생각나서.”',
        '“짧게 하나만 물어볼게. 답장은 천천히 해도 돼.”'],
      none: ['“별일 아니고, 그냥 잘 지내는지 궁금했어. 답장 안 해도 돼.”',
        '“요즘 어떻게 지내? 나는 그럭저럭 지내. 바쁘면 답장 말고.”',
        '“문득 생각나서. 좋은 하루 보내.”']
    }[excuse] || [];
    var msgs = base.slice(0, 3);
    if (event === 'birthday') msgs[2] = '“생일 축하해. 좋은 하루 보내. 답장은 안 해도 돼.”';
    if (event === 'season') msgs[2] = '“첫눈 왔네. 별일 아니고 그냥.”';
    if (event === 'anniv') msgs[2] = '“오늘이 그날이라서. 잘 지내는지 궁금했어.”';
    if (gap === 'drunk') msgs.unshift('“저번에 술김에 보낸 거, 미안해. 별일 아니야.”');
    var html = msgs.slice(0, 3).map(function(m, i){
      return '<div class="msgbox"><b>첫 연락 문구 ' + (i + 1) + '</b><p>' + m + '</p>' +
        '<button class="cp" type="button" data-copy="' + esc(m) + '">복사</button></div>';
    }).join('');
    html += '<p class="timingline">보내는 시각: <b>평일 밤 9시~10시</b> · 주말 낮은 “시간이 많다”는 인상을 줘서 답장 부담이 커져.</p>' +
      '<p class="timingline">보낸 뒤 24시간: <b>아무것도 하지 않기</b>. 답이 와도 바로 답하지 말고 한두 시간 뒤에. 답이 없으면 3일은 더 기다려.</p>';
    return html;
  }
  function goldenScenario(rep, ans, s){
    var want = A(rep, ans, 'want');
    var rows = [
      ['D-1', '문장을 소리 내서 읽고, 두 문장이 넘으면 지우기. 폰 알림 끄기.'],
      ['D+0', '밤 9시~10시에 한 번만 발송. 보낸 뒤 폰을 다른 방에 두기.'],
      ['D+1', '답이 왔으면 두 시간 뒤에 짧게. 답이 없으면 아무것도 하지 않기.'],
      ['D+2', 'SNS 확인 금지. 대신 산책 20분.'],
      ['D+3', '답이 없으면 여기서 멈춤. 두 번째 메시지는 금지.'],
      ['D+5', '답이 왔다면 대화의 온도만 확인. 만남 제안은 아직.'],
      ['D+6', want === 'meet' || want === 'reunite' ? '대화가 이어졌다면 “이번 주에 잠깐 볼래?” 한 번만.' : '네가 원하는 결과를 한 줄로 적어보기. 그게 아직도 유효한지 확인.']
    ];
    return '<div class="weekcard">' + rows.map(function(r){
      return '<div class="w"><b>' + r[0] + '</b><span>' + r[1] + '</span></div>';
    }).join('') + '</div>' +
      pp('이 7일은 “상대를 움직이는 계획”이 아니라 “네가 흔들리지 않는 연습”이야. 그게 지켜질 때 첫 연락의 성공률이 가장 높아.');
  }

  function reportGolden(rep, ans){
    var s = scoreOf(rep, ans);
    var band = bandGolden(s);
    return {
      score: s,
      band: band,
      line: goldenLines(rep, ans, s),
      risk: goldenRisk(rep, ans),
      sections: [
        { em:'🗓️', h:'골든타임 캘린더 (D+0 ~ D+21)', en:'Calendar', html: goldenCalendar(rep, ans, s) },
        { em:'🫧', h:'지금 내 상태가 보내는 신호', en:'My State', html: goldenState(rep, ans, s) },
        { em:'🌗', h:'그 사람의 요즘 하루', en:'Their Days', html: goldenThem(rep, ans) },
        { em:'🔗', h:'자연스러운 연락 명분 3가지', en:'Excuses', html: goldenExcuses(rep, ans) },
        { em:'📊', h:'답장 패턴 예측', en:'Prediction', html: goldenPredict(rep, ans, s) },
        { em:'✉️', h:'첫 연락 문구 3종 + 발송 타이밍', en:'Messages', html: goldenMessages(rep, ans) },
        { em:'🌙', h:'7일 시나리오 (D-1 ~ D+6)', en:'Scenario', html: goldenScenario(rep, ans, s) }
      ]
    };
  }

  /* =====================================================================
     REPORT 3 · 헤어진 진짜 원인 & 재회 후 유지 처방 (15문항)
     ===================================================================== */
  function bandCause(s){
    if (s >= 78) return { t:'반복 위험이 낮은 관계', key:'hot' };
    if (s >= 62) return { t:'규칙만 세우면 유지 가능', key:'warm' };
    if (s >= 45) return { t:'같은 갈등이 반복될 가능성', key:'mild' };
    if (s >= 30) return { t:'관계 구조가 바뀌어야 해', key:'cool' };
    return { t:'지금 재회는 같은 결말', key:'cold' };
  }
  function causeLines(rep, ans, s){
    var freq = A(rep, ans, 'freq');
    var topic = A(rep, ans, 'topic');
    var conf = A(rep, ans, 'conf');
    if (freq === 'always') return '같은 갈등이 거의 매번 반복됐다는 건, 두 사람이 “싸운 이유”가 아니라 “싸우는 방식”을 고쳐야 한다는 뜻이야. 재회보다 먼저 바꿔야 할 건 규칙이야.';
    if (topic === 'trust') return '신뢰가 반복해서 흔들렸다면, 그건 사랑의 문제가 아니라 안전의 문제야. 안전은 문장이 아니라 일관된 행동으로만 돌아와.';
    if (conf === 'high' && s >= 62) return '이 관계는 구조만 조금 바꾸면 다시 유지될 수 있어. 두 사람 다 아직 여지가 있고, 갈등의 주제도 명확해.';
    if (s >= 62) return '지금 재회하면 유지될 가능성이 꽤 있어. 다만 “다시 만나자”보다 “어떻게 싸울지”를 먼저 정해야 해. 그게 없으면 같은 자리로 돌아와.';
    if (s >= 45) return '재회 자체는 가능하지만, 같은 갈등이 반복될 가능성이 높아. 이 리포트의 처방 없이 만나면 3주 안에 같은 대화를 하게 될 거야.';
    return '지금 재회는 두 사람 모두에게 같은 결말을 반복할 가능성이 커. 원인을 먼저 이해하고, 관계의 구조를 바꾼 뒤에 만나는 게 맞아.';
  }
  function causeRisk(rep, ans){
    var topic = A(rep, ans, 'topic');
    var freq = A(rep, ans, 'freq');
    var express = A(rep, ans, 'express');
    var breaking = A(rep, ans, 'breaking');
    var changeThem = A(rep, ans, 'changeThem');
    var pattern = A(rep, ans, 'pattern');
    if (freq === 'always') return { t:'“또 싸울 거야”라는 예감', body:'반복된 갈등은 예감을 만들고, 예감은 작은 말에도 방어를 세워. 재회 전에 “우리가 싸울 때 멈추는 신호”를 정하지 않으면 그 예감이 먼저 이겨.' };
    if (topic === 'trust') return { t:'확인하려는 습관', body:'신뢰가 깨진 뒤에는 상대의 평범한 행동도 증거로 보여. 그 확인을 멈추지 않으면 상대는 결백을 계속 증명해야 하고, 결국 지쳐.' };
    if (express === 'silent' || express === 'explode') return { t:'서운함을 미루는 방식', body:'참았다가 터지는 패턴은 상대에게 “갑자기 화내는 사람”으로 기억돼. 그 기억이 재회 후에도 대화를 조심스럽게 만들어.' };
    if (breaking === 'neglect') return { t:'무관심이 반복되는 것', body:'상대가 지친 건 다툼이 아니라 “말해도 달라지지 않는다”는 경험이야. 재회 후에도 같은 무응답이 반복되면 두 번째 이별은 더 빨라.' };
    if (changeThem === 'priority') return { t:'우선순위를 바꾸려는 시도', body:'상대의 우선순위를 네가 바꿀 수는 없어. 대신 “네가 원하는 시간”을 협상 가능한 숫자로 만들어.' };
    if (pattern === 'texturge') return { t:'연락 충동이 갈등을 다시 부르는 것', body:'싸운 뒤 연락하고 싶은 충동은 화해가 아니라 불안의 해소야. 그 충동을 24시간 미루는 규칙이 필요해.' };
    return { t:'원인을 “성격”으로 결론 내리는 것', body:'성격은 바뀌지 않아. 하지만 규칙·시간·표현 방식은 바뀔 수 있어. 원인을 성격으로 두면 아무것도 바꿀 수 없어.' };
  }
  function causeStructure(rep, ans){
    var topic = A(rep, ans, 'topic');
    var freq = A(rep, ans, 'freq');
    var breaking = A(rep, ans, 'breaking');
    var t = {
      contact: '연락 빈도·속도 — 한 사람은 “자주”가 사랑이고, 다른 사람은 “적당히”가 편안함이야. 이 차이는 애정의 문제가 아니라 리듬의 문제야.',
      time: '시간·약속 — 만남의 시간이 어긋나면 “나를 우선순위에 두지 않는다”는 서운함으로 번져.',
      family: '가족·친구 — 관계 바깥의 사람이 두 사람 사이의 규칙을 흔들면, 갈등은 당사자끼리 풀 수 없어져.',
      money: '돈·미래 계획 — 가치관이 가장 선명하게 드러나는 주제야. 이게 반복되면 “우리는 같은 방향이 아니다”라는 결론이 빨라져.',
      trust: '신뢰·의심 — 한 번 금이 가면 모든 대화가 증거 심사가 돼. 이 주제는 감정보다 행동의 일관성이 먼저야.',
      express: '표현 부족 — “말하지 않아도 알 거야”가 가장 위험한 가정이야. 표현의 부재는 무관심과 구별되지 않아.'
    }[topic] || '';
    var f = {
      always: '거의 매번 — 이건 갈등이 아니라 관계의 구조야. 두 사람이 같은 자리에서 계속 미끄러진다는 뜻이야.',
      often: '자주 — 아직 고칠 여지가 있어. 다만 “또 그 얘기”가 나오기 전에 멈추는 규칙이 필요해.',
      few: '한두 번 — 반복은 아니야. 그때의 상처가 남아 있을 수 있지만, 구조는 바꿀 수 있어.',
      none: '반복된 적 없음 — 갈등이 구조가 아니라는 뜻이야. 이별은 다른 이유에서 왔을 가능성이 커.'
    }[freq] || '';
    var b = {
      nag: '잔소리·확인 — 상대는 “네가 나를 믿지 않는구나”로 받아들였어.',
      neglect: '무관심·무응답 — 상대는 “말해도 소용없다”는 결론에 먼저 도달했어.',
      fight: '같은 다툼의 반복 — 상대는 싸움의 내용보다 “이 대화를 또 해야 한다”는 피로에 지쳤어.',
      future: '미래에 대한 불안 — 상대는 지금의 애정보다 앞으로의 확신이 없다는 쪽을 택했어.',
      family: '가족·주변 문제 — 상대는 두 사람만의 힘으로 해결되지 않는 벽을 느꼈어.'
    }[breaking] || '';
    return pp('가장 자주 반복된 주제: <b>' + t + '</b>') + pp('반복의 빈도: <b>' + f + '</b>') +
      pp('마지막에 무너진 지점: <b>' + b + '</b>') +
      pp('이 셋을 겹쳐 보면, 두 사람의 문제는 “사랑이 부족했다”가 아니라 <b>같은 상황에서 같은 방식으로 반응했다</b>는 거야. 재회 후에도 그 반응을 그대로 쓰면 결과도 그대로야.');
  }
  function causeTemperature(rep, ans){
    var affection = A(rep, ans, 'affection');
    var contactgap = A(rep, ans, 'contactgap');
    var express = A(rep, ans, 'express');
    var their = A(rep, ans, 'theirExpress');
    function bars(a, b){
      return '<div class="bars" style="margin-top:6px">' +
        '<div class="bar"><span>애정 표현</span><span class="tr"><span class="fl" style="width:' + a + '%"></span></span><b>' + a + '</b></div>' +
        '<div class="bar"><span>연락 리듬</span><span class="tr"><span class="fl" style="width:' + b + '%"></span></span><b>' + b + '</b></div>' +
        '</div>';
    }
    var meA = affection === 'me' ? 82 : affection === 'them' ? 38 : affection === 'same' ? 60 : 55;
    var themA = affection === 'me' ? 44 : affection === 'them' ? 80 : affection === 'same' ? 60 : 55;
    var meC = contactgap === 'me' ? 82 : contactgap === 'them' ? 38 : contactgap === 'same' ? 60 : 55;
    var themC = contactgap === 'me' ? 44 : contactgap === 'them' ? 80 : contactgap === 'same' ? 60 : 55;
    var e = {
      direct: '서운함을 바로 말했다 — 건강한 편이야. 다만 말하는 타이밍이 감정의 정점이면 상대는 비난으로 들어.',
      indirect: '돌려서 말했다 — 상대는 네가 화난 걸 눈치채도, 이유는 몰랐을 수 있어. 그 모호함이 반복되면 상대는 “또 시작됐다”고 느껴.',
      explode: '참다가 한 번에 터졌다 — 상대는 늘 갑작스러운 폭발로 기억해. 그 기억이 재회 후 대화를 조심스럽게 만들어.',
      silent: '그냥 참았다 — 네 침묵은 상대에게 “괜찮다”로 읽혔어. 그 오해가 쌓여서 어느 날 갑자기 이별이 된 거야.'
    }[express] || '';
    var th = {
      talk: '상대는 말로 표현하는 편이야. 그건 좋은 신호야 — 재회 후에도 대화로 풀 수 있어.',
      act: '상대는 행동으로 표현해. 말이 없어도 서운함이 행동에 묻어나니, 그 신호를 읽는 연습이 필요해.',
      silent: '상대는 침묵으로 표현해. 그 침묵을 “괜찮다”로 읽으면 안 돼. 대신 “지금 말하기 어려우면 나중에 말해줘”가 필요해.',
      unknown: '상대의 표현 방식을 모른다면, 이별 전 마지막 2주를 떠올려 봐. 말보다 행동이 먼저 변했을 거야.'
    }[their] || '';
    return pp('두 사람의 온도차를 이렇게 읽었어. 왼쪽이 너, 오른쪽이 상대야.') +
      '<div class="two-col"><div class="mini"><b>나</b>' + bars(meA, meC) + '</div><div class="mini"><b>상대</b>' + bars(themA, themC) + '</div></div>' +
      pp('내 표현 방식: <b>' + e + '</b>') + pp('상대의 표현 방식: <b>' + th + '</b>') +
      pp('온도차는 “누가 더 사랑했는가”가 아니야. 같은 온도를 다른 단위로 재고 있었던 거야.');
  }
  function causePile(rep, ans){
    var express = A(rep, ans, 'express');
    var their = A(rep, ans, 'theirExpress');
    var missed = A(rep, ans, 'missed');
    var steps = [
      ['1단계 · 작은 서운함', '상대가 “바쁘다”고 말했을 때, 네가 “그럼 나중에”라고 넘긴 순간. 둘 다 괜찮다고 생각했어.'],
      ['2단계 · 해석의 시작', express === 'silent' ? '네가 참는 동안 상대는 “네가 괜찮아졌다”고 읽었어.' : '네가 돌려서 말한 그 문장을, 상대는 정확히 이해하지 못했어.'],
      ['3단계 · 신호의 누적', their === 'silent' ? '상대의 침묵이 길어졌고, 너는 그걸 “마음이 식었다”로 해석했어.' : '상대의 작은 행동 변화가 반복됐고, 너는 그걸 “권태”로 느꼈어.'],
      ['4단계 · 결정적 사건', missed === 'alone' || missed === 'tired' ? '상대가 “혼자 있고 싶다”거나 “피곤하다”고 말했을 때, 네가 그 무게를 충분히 읽지 못했어.' : '사소한 일이 커졌고, 그때 두 사람은 서로의 말이 아니라 말투에 반응했어.'],
      ['5단계 · 결론', '상대는 “이 관계는 나를 지치게 한다”는 결론을 먼저 내렸어. 그 결론은 하루아침이 아니라, 이 다섯 단계의 합이었어.']
    ];
    return '<ul class="tl">' + steps.map(function(s){
      return '<li><b>' + s[0] + '</b><span>' + s[1] + '</span></li>';
    }).join('') + '</ul>' + pp('이별은 마지막 사건이 아니라, 이 곡선의 끝이야. 그래서 “그때 그 말만 안 했으면”은 해결이 되지 않아. 1~3단계의 해석을 바꿔야 해.');
  }
  function causeMissed(rep, ans){
    var missed = A(rep, ans, 'missed');
    var their = A(rep, ans, 'theirExpress');
    var m = {
      busy: ['“요즘 바쁘다” — 상대는 “네가 나를 기다려주길 바란다”는 걸 알면서도 말했어. 그건 도움 요청이었어.',
        '바쁘다는 말 뒤에 “그래도 너는 중요해”가 없었어. 상대는 그 빈칸을 오래 봤어.',
        '그때 “바쁘면 연락하지 마”라고 말했다면, 상대는 “네가 날 밀어낸다”고 느꼈을 거야.'],
      tired: ['“피곤하다” — 상대는 몸이 아니라 관계가 피곤하다고 말하고 있었어.',
        '그 말은 “지금 나를 돌봐줘”가 아니라 “지금은 아무것도 요구하지 마”였어.',
        '네가 “나도 피곤해”로 답한 순간, 상대는 혼자라는 결론을 굳혔어.'],
      alone: ['“혼자 있고 싶다” — 이 말은 이별의 예고였어. 상대는 혼자만의 시간이 아니라, 너 없이도 되는 시간을 시험하고 있었어.',
        '그때 “알겠어, 기다릴게”라고 말했다면 흐름이 달라졌을 수 있어. 다만 그 “기다림”은 감시가 아니어야 했어.',
        '혼자 있고 싶다는 말을 “나를 싫어한다”로 번역한 순간, 상대는 말해도 소용없다고 느꼈어.'],
      none: ['놓친 신호가 없다고 느낀다면, 그건 신호가 없었던 게 아니라 네가 그 신호를 “평소”로 분류했기 때문일 수 있어.',
        '이별 전 2주를 떠올려 봐. 대화의 길이, 답장의 속도, 만남의 표정. 그중 하나는 분명히 달랐어.',
        '신호를 못 본 걸 자책할 필요는 없어. 다만 다음에는 “평소와 다른 작은 것”을 기록해 두면 돼.'],
      unknown: ['모르겠다면, 상대의 마지막 두 주를 “말”이 아니라 “행동”으로 다시 읽어 봐.',
        '연락의 빈도, 만남의 준비, 대화의 길이. 그 변화가 신호였어.',
        '지금 모르는 건 괜찮아. 다만 재회 후에는 “요즘 어떤 게 힘들어?”를 먼저 묻는 사람이 되어야 해.']
    }[missed] || [];
    return pp('상대의 표현 방식: <b>' + ({ talk:'말로 해주는 편', act:'행동으로 보이는 편', silent:'침묵으로 표현하는 편', unknown:'잘 모르는 편' }[their] || '') + '</b>') +
      ull(m) + pp('놓친 신호는 “네가 둔감했다”는 뜻이 아니야. 두 사람이 같은 말을 다른 언어로 듣고 있었다는 뜻이야.');
  }
  function causeBreaking(rep, ans){
    var breaking = A(rep, ans, 'breaking');
    var topic = A(rep, ans, 'topic');
    var b = {
      nag: ['상대는 “네가 나를 믿지 않는다”는 느낌이 반복되면 사랑보다 피로를 먼저 느껴. 확인은 애정의 표현이 아니라 감시로 읽혀.',
        '잔소리로 느껴지는 말은 대개 “걱정”에서 시작해. 다만 상대에게는 그 걱정의 크기가 아니라 “또 혼나는구나”로 닿아.',
        '이 지점을 바꾸려면 확인 대신 “나는 지금 불안해서 그래”라고 네 감정을 먼저 말해야 해.'],
      neglect: ['상대는 다툼보다 무응답에 더 지쳤어. “말해도 달라지지 않는다”는 경험이 쌓이면, 사람은 말을 멈추고 관계를 멈춰.',
        '무관심은 의도가 아니어도 상대에게는 같은 상처야. 바쁠 때의 한 줄이 관계를 오래 살려.',
        '재회 후에는 “바쁠 때 어떻게 알려줄지”를 미리 정해. 그 규칙 하나가 두 번째 이별을 막아.'],
      fight: ['같은 다툼이 반복되면 상대는 “이 사람과는 이 문제를 못 푼다”는 결론을 내려. 그 결론이 이별의 씨앗이야.',
        '상대가 지친 건 싸움의 횟수가 아니라, 싸움이 끝나도 아무것도 달라지지 않는다는 사실이야.',
        '해결책은 “싸우지 않기”가 아니라 “싸우다가 멈추는 신호”를 만드는 거야.'],
      future: ['상대는 지금의 애정보다 “이 사람과 미래가 그려지는가”를 더 오래 생각했어. 그 질문에 답이 없다고 느낀 순간이 이별이야.',
        '미래의 불안은 약속으로 해결되지 않아. 대신 “올해 우리가 같이 할 것 하나”처럼 작은 확신이 필요해.',
        '재회 후에는 큰 약속보다 석 달짜리 계획을 세워. 작은 성공이 신뢰를 다시 만들어.'],
      family: ['두 사람 사이의 문제가 아니라 바깥의 문제로 지쳤다면, 그건 네가 부족해서가 아니야. 다만 상대는 그 벽 앞에서 혼자였다고 느꼈어.',
        '가족·주변 문제는 “내가 네 편”이라는 말만으로 해결되지 않아. 구체적으로 어디까지 같이 갈지 정해야 해.',
        '재회 후에는 그 문제의 경계를 다시 그어. 두 사람이 감당할 것과 아닌 것을 나눠.']
    }[breaking] || [];
    return pp('가장 지친 지점: <b>' + ({ nag:'잔소리·확인', neglect:'무관심·무응답', fight:'같은 다툼의 반복', future:'미래에 대한 불안', family:'가족·주변 문제' }[breaking] || '') + '</b>') +
      ull(b) + pp('이 지점은 네가 “고치면 되는 것”이 아니라, 두 사람이 “같이 다뤄야 하는 것”이야. 혼자 짊어지면 또 지쳐.');
  }
  function causeRoutine(rep, ans){
    var hope = A(rep, ans, 'hope');
    var risk = A(rep, ans, 'risk');
    var changeMe = A(rep, ans, 'changeMe');
    var meet = hope === 'meeting' ? '이번 주에 한 번, 다음 주에 한 번 — 만남의 주기를 먼저 정해.' : '만남은 급하게 늘리지 말고, 주 1회로 시작해.';
    var w1 = '1주차 · 안전 만들기: ' + (changeMe === 'emotion' ? '네 감정이 올라올 때 24시간 미루는 규칙을 정해. 그동안은 통화로만.' : '연락의 리듬을 맞춰. 하루 몇 번, 답장은 언제까지 — 숫자로 정해.') + ' ' + meet;
    var w2 = '2주차 · 갈등 연습: ' + (risk === 'samefight' ? '싸움 직전에 멈추는 신호를 만들어. “잠깐, 나 지금 화났어” 한마디면 멈춰.' : '서운함을 그날 안에 말하는 연습을 해. 대신 “너는” 대신 “나는”으로 시작해.');
    var w3 = '3주차 · 관계 확인: ' + (hope === 'honest' ? '서로가 바라는 것을 한 문장씩 말해. 그 문장을 적어두고 3주 뒤에 다시 읽어.' : '이번 3주 동안 좋았던 것 하나, 아쉬웠던 것 하나를 말해. 그 대화가 다음 3주의 규칙이 돼.');
    return '<div class="weekcard">' +
      '<div class="w"><b>1주차</b><span>' + w1 + '</span></div>' +
      '<div class="w"><b>2주차</b><span>' + w2 + '</span></div>' +
      '<div class="w"><b>3주차</b><span>' + w3 + '</span></div>' +
      '</div>' + pp('이 3주는 “잘 지내는 척”하는 기간이 아니라, 같은 갈등이 왔을 때 다르게 반응하는 연습이야. 그 연습이 재회를 유지시켜.');
  }
  function causeScript(rep, ans){
    var topic = A(rep, ans, 'topic');
    var t = {
      contact: '연락', time: '시간·약속', family: '가족·친구', money: '돈·미래', trust: '신뢰', express: '표현'
    }[topic] || '이 문제';
    return '<div class="msgbox"><b>1 · 멈추기</b><p>“잠깐, 나 지금 화가 나서 말이 세질 것 같아. 10분만 있다가 다시 말해도 될까.”</p></div>' +
      '<div class="msgbox"><b>2 · 감정 먼저</b><p>“네가 싫어서가 아니라, 나는 이 상황이 반복돼서 무서워.”</p></div>' +
      '<div class="msgbox"><b>3 · 요청으로</b><p>“다음에 ' + t + ' 이야기가 나오면, 결론을 내기 전에 내 말을 한 번만 끝까지 들어줄래?”</p></div>' +
      '<div class="msgbox"><b>4 · 확인</b><p>“내가 원하는 건 이기는 게 아니라, 우리가 같은 편이 되는 거야. 이렇게 이해했어?”</p></div>' +
      pp('이 네 문장은 싸움을 피하는 문장이 아니라, 싸움을 대화로 바꾸는 문장이야. 재회 후 첫 갈등이 왔을 때 이 순서를 그대로 써 봐.');
  }

  function reportCause(rep, ans){
    var s = scoreOf(rep, ans);
    var band = bandCause(s);
    return {
      score: s,
      band: band,
      line: causeLines(rep, ans, s),
      risk: causeRisk(rep, ans),
      sections: [
        { em:'🧩', h:'반복 갈등의 진짜 구조', en:'Structure', html: causeStructure(rep, ans) },
        { em:'🌡️', h:'애정표현 · 연락 온도차', en:'Temperature', html: causeTemperature(rep, ans) },
        { em:'🪜', h:'서운함이 쌓이는 5단계 곡선', en:'Accumulation', html: causePile(rep, ans) },
        { em:'👁️', h:'내가 놓친 신호 3', en:'Missed Signs', html: causeMissed(rep, ans) },
        { em:'🕯️', h:'그 사람이 지친 결정적 지점', en:'Breaking Point', html: causeBreaking(rep, ans) },
        { em:'🗓️', h:'재회 후 3주 유지 루틴', en:'3 Weeks', html: causeRoutine(rep, ans) },
        { em:'💬', h:'다시 다투기 직전에 쓰는 4문장', en:'Script', html: causeScript(rep, ans) }
      ]
    };
  }

  function computeReport(rep, ans){
    var out;
    if (rep.id === 'mind') out = reportMind(rep, ans);
    else if (rep.id === 'golden') out = reportGolden(rep, ans);
    else out = reportCause(rep, ans);
    var notes = notesOf(ans);
    out.noteCount = notes.length;
    if (notes.length){
      out.sections.unshift({ em:'✍️', h:'네가 직접 남긴 문장에게', en:'Your Words', html: notesSection(rep, ans) });
    }
    return out;
  }
