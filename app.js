(function(){
  "use strict";

  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  var TZ = 'Africa/Cairo';
  var STALE_MS = 24 * 60 * 60 * 1000;        // the whole snapshot
  var QUIET_MS = 48 * 60 * 60 * 1000;        // one project that has not moved
  var FUTURE_TOLERANCE = 2 * 60 * 1000;

  var WAIT = { him:'مستني منك', me:'مستني شغل مننا', world:'مستني حاجة من بره', none:'مفيش حاجة واقفة' };

  var body = document.body;
  var VIEW = body.getAttribute('data-view') || 'board';
  var SLUG = body.getAttribute('data-slug') || '';
  var ROOT = body.getAttribute('data-root') || '';
  var mount = document.getElementById('app');

  function el(tag, cls, text){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function num(n){ return '<span class="num">' + String(n) + '</span>'; }
  function plain(html){ return String(html).replace(/<[^>]+>/g, ''); }

  function cairoParts(date){
    var f = new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, day:'numeric', month:'numeric', year:'numeric',
      hour:'2-digit', minute:'2-digit', hour12:true
    });
    var out = {};
    f.formatToParts(date).forEach(function(p){ out[p.type] = p.value; });
    return out;
  }
  function stamp(date){
    var p = cairoParts(date);
    var h = parseInt(p.hour, 10);
    var h12 = (h % 12) === 0 ? 12 : (h % 12);
    var mer = ((p.dayPeriod || '').toLowerCase().indexOf('pm') > -1 || h >= 12) ? 'م' : 'ص';
    var min = String(parseInt(p.minute, 10));
    if (min.length < 2) min = '0' + min;
    return num(String(parseInt(p.day, 10))) + ' ' + MONTHS[parseInt(p.month, 10) - 1] + ' ' + num(p.year) +
           '، ' + num(h12 + ':' + min) + ' ' + mer;
  }
  function phrase(n, one, two, few, many){
    if (n === 1) return 'قبل ' + one;
    if (n === 2) return 'قبل ' + two;
    return 'قبل ' + num(n) + ' ' + ((n >= 3 && n <= 10) ? few : many);
  }
  function ago(ms){
    var m = Math.floor(ms / 60000);
    if (m < 1) return 'دلوقتي';
    if (m < 60) return phrase(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة');
    var h = Math.floor(m / 60);
    if (h < 24) return phrase(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة');
    return phrase(Math.floor(h / 24), 'يوم', 'يومين', 'أيام', 'يوم');
  }
  function ageOf(iso){
    if (!iso) return null;
    var d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    return { date: d, ms: Date.now() - d.getTime() };
  }

  /* ---------- freshness of the snapshot as a whole ---------- */
  function snapStrip(kind, mainHtml, note, atHtml){
    var box = el('div', 'snap snap--' + kind);
    var row = el('div', 'snap-row');
    row.appendChild(el('span', 'dot'));
    var t = el('span', 't');
    t.innerHTML = mainHtml;
    row.appendChild(t);
    if (atHtml){
      var at = el('span', 'src');
      at.innerHTML = atHtml;
      row.appendChild(at);
    }
    box.appendChild(row);
    if (note) box.appendChild(el('p', 'snap-note', note));
    return box;
  }

  function freshness(updatedAt){
    var a = ageOf(updatedAt);
    if (!a){
      return {
        kind: 'bad',
        node: snapStrip('bad', 'الصورة مش معروف تاريخها',
          'الملف موجود، بس التاريخ اللي جواه مش مقروء. الصفحة مش عارفة البيانات دي من إمتى، فخدها على إنها آخر حاجة معروفة، مش الحالة دلوقتي.', ''),
        stampHtml: ''
      };
    }
    var atHtml = stamp(a.date);
    if (a.ms < -FUTURE_TOLERANCE){
      return {
        kind: 'bad',
        node: snapStrip('bad', 'التاريخ اللي في الملف في المستقبل',
          'التاريخ ده متأخر عن الوقت الحقيقي، يعني الصورة دي متكتبتش في الوقت اللي بتقول عليه. متعتمدهاش لحد ما التاريخ يتصلّح.', atHtml),
        stampHtml: atHtml
      };
    }
    if (a.ms > STALE_MS){
      return {
        kind: 'warn',
        node: snapStrip('warn', 'البيانات قديمة: ' + ago(a.ms),
          'اللي تحت اتكتب آخر مرة في التاريخ اللي جنبه. المشاريع ممكن تكون اتحركت من ساعتها، فخدها على إنها آخر حاجة معروفة، مش الحالة دلوقتي.', atHtml),
        stampHtml: atHtml
      };
    }
    return {
      kind: 'ok',
      node: snapStrip('ok', 'آخر تحديث ' + (a.ms <= 0 ? 'دلوقتي' : ago(a.ms)), null, atHtml + ' — القاهرة'),
      stampHtml: atHtml
    };
  }

  function waitChip(w){
    var c = el('span', 'owner', WAIT[w] || 'مش واضح مستني مين');
    c.setAttribute('data-wait', WAIT[w] ? w : 'none');
    return c;
  }
  function chevron(){
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', '15'); s.setAttribute('height', '15');
    s.setAttribute('class', 'chev'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M15 5l-7 7 7 7');
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '1.7');
    p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p);
    return s;
  }
  function backLink(){
    var a = el('a', 'back');
    a.href = ROOT || './';
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '15'); s.setAttribute('height', '15');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M9 5l7 7-7 7'); p.setAttribute('fill', 'none');
    p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.7');
    p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.appendChild(p); a.appendChild(s);
    a.appendChild(document.createTextNode('رجوع للوحة'));
    return a;
  }
  function slugOf(item, i){ return item.slug || ('project-' + (i + 1)); }

  function footer(html){
    var f = el('footer');
    f.appendChild(el('div', 'f-l', html));
    var s = el('div');
    f.appendChild(s);
    return f;
  }


  /* ---------- write to the board: a hand-off, never a pretend send ---------- */
  var TELEGRAM_BOT = 'instinct_telegram_bot';

  function instructionBox(contextName){
    var wrap = el('section', 'say');
    wrap.appendChild(el('h2', 'sec', 'WRITE'));
    wrap.appendChild(el('h3', 'sec', 'اكتبلي حاجة'));
    wrap.appendChild(el('p', 'say-hint', 'الكلام بيروح على تيليجرام ومعاه اسم الحاجة اللي بتتكلم عنها، فمش محتاج تقول أنت بتتكلم عن إيه.'));

    var ta = el('textarea');
    ta.setAttribute('rows', '3');
    ta.setAttribute('placeholder', 'اكتب اللي عايزه…');
    ta.setAttribute('aria-label', 'اكتبلي حاجة');
    wrap.appendChild(ta);

    var btn = el('button', 'btn', 'افتح تيليجرام');
    btn.type = 'button';
    btn.disabled = true;
    wrap.appendChild(btn);

    var note = el('p', 'say-note', '');
    wrap.appendChild(note);

    function payload(){
      var text = (ta.value || '').trim();
      return text ? (contextName + '\n\n' + text) : '';
    }

    ta.addEventListener('input', function(){
      btn.disabled = !payload();
      note.textContent = '';
    });

    btn.addEventListener('click', function(){
      var body = payload();
      if (!body) return;
      var copied = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText){
          navigator.clipboard.writeText(body).then(function(){}, function(){});
          copied = true;
        }
      } catch (e) { copied = false; }
      var link = TELEGRAM_BOT ? ('https://t.me/' + TELEGRAM_BOT + '?text=' + encodeURIComponent(body)) : 'https://t.me/';
      window.open(link, '_blank', 'noopener');
      note.textContent = copied
        ? 'فتحت تيليجرام. النص كمان اتنسخ، فلو مش لقيته هناك الصقه وابعت. الصفحة مش بتعرف لو الرسالة اتبعتت.'
        : 'فتحت تيليجرام. لو النص مش موجود هناك، انسخه من الخانة اللي فوق والصقه. الصفحة مش بتعرف لو الرسالة اتبعتت.';
    });

    return wrap;
  }

  /* ---------- board ---------- */
  function renderBoard(data){
    var head = el('header', 'hero');
    head.appendChild(el('div', 'kicker', 'OPERATIONS BOARD'));
    head.appendChild(el('h1', null, 'لوحة غرفة العمليات'));
    head.appendChild(el('p', 'lede', 'اللي مستني منك، ومشاريعك واقفة فين.'));

    var fresh = freshness(data.updated_at);
    head.appendChild(fresh.node);
    mount.appendChild(head);

    /* 01 — the only thing above the fold */
    var waiting = data.waiting_on_him || [];
    var s1 = el('section');
    s1.appendChild(el('h2', 'sec', '01 / WAITING ON YOU'));
    var h = el('h3', 'sec', 'اللي مستني منك');
    if (waiting.length) h.appendChild(el('span', 'count', String(waiting.length)));
    s1.appendChild(h);
    if (!waiting.length){
      s1.appendChild(el('p', 'plain', 'مفيش حاجة مستنية منك في الصورة اللي في الملف.'));
    } else {
      var ol = el('ol', 'waiting');
      waiting.forEach(function(t){
        var li = el('li');
        li.appendChild(el('p', 'q-text', t));
        ol.appendChild(li);
      });
      s1.appendChild(ol);
    }
    mount.appendChild(s1);

    /* 02 — projects */
    var projects = data.projects || [];
    var s2 = el('section');
    s2.appendChild(el('h2', 'sec', '02 / PROJECTS'));
    var h2 = el('h3', 'sec', 'المشاريع');
    if (projects.length) h2.appendChild(el('span', 'count', String(projects.length)));
    s2.appendChild(h2);

    if (!projects.length){
      s2.appendChild(el('p', 'plain', 'الملف مفيهوش ولا مشروع مسجّل.'));
    } else {
      var st = el('div', 'stack');
      projects.forEach(function(p, i){
        var a = el('a', 'card');
        a.href = ROOT + 'p/' + slugOf(p, i) + '/';

        var top = el('div', 'card-top');
        top.appendChild(el('p', 'card-title', p.name || 'مشروع من غير اسم'));
        var end = el('div', 'card-end');
        if (p.waiting_on) end.appendChild(waitChip(p.waiting_on));
        end.appendChild(chevron());
        top.appendChild(end);
        a.appendChild(top);

        if (p.state) a.appendChild(el('p', 'card-line', p.state));

        var age = ageOf(p.last_update);
        if (age){
          var meta = el('div', 'card-meta');
          var span = el('span', age.ms > QUIET_MS ? 'quiet' : null);
          span.innerHTML = 'آخر تغيير ' + (age.ms < 0 ? 'دلوقتي' : ago(age.ms));
          meta.appendChild(span);
          a.appendChild(meta);
        }
        st.appendChild(a);
      });
      s2.appendChild(st);
    }
    mount.appendChild(s2);

    mount.appendChild(instructionBox('لوحة العمليات'));

    var f = footer('الصفحة وصفحات المشاريع بتقرا ملف واحد، board.json، من نفس المستودع. مفيش توكنات ولا بيك إند ولا حاجة بتتحدّث لوحدها.');
    f.lastChild.innerHTML = fresh.stampHtml ? 'آخر تحديث ' + fresh.stampHtml : 'مفيش صورة';
    mount.appendChild(f);
  }

  /* ---------- project page ---------- */
  function renderItem(data){
    var projects = data.projects || [];
    var hit = null, idx = -1;
    for (var i = 0; i < projects.length; i++){
      if (slugOf(projects[i], i) === SLUG){ hit = projects[i]; idx = i; break; }
    }

    if (!hit){
      var miss = el('div');
      miss.appendChild(el('div', 'kicker', 'NOT FOUND'));
      miss.appendChild(el('h1', null, 'المشروع ده مش في آخر صورة'));
      miss.appendChild(el('p', 'lede', 'مفيش مشروع بالاسم ده في ملف البيانات. ممكن يكون اتشال أو اتغيّر اسمه بعد ما اللينك ده اتنسخ.'));
      mount.appendChild(miss);
      mount.appendChild(backLink());
      return;
    }

    var fresh = freshness(data.updated_at);
    var age = ageOf(hit.last_update);

    mount.appendChild(backLink());
    if (fresh.kind !== 'ok') mount.appendChild(fresh.node);

    var head = el('header', 'item-head');
    head.appendChild(el('div', 'kicker', 'PROJECT'));
    head.appendChild(el('h1', null, hit.name || 'مشروع من غير اسم'));
    if (hit.state) head.appendChild(el('p', 'lede', hit.state));

    var wo = hit.working_on;
    if (wo && ((wo.roles && wo.roles.length) || wo.last)){
      var box2 = el('div', 'work-on');
      box2.appendChild(el('p', 'wo-label', 'شغال عليه'));
      if (wo.roles && wo.roles.length) box2.appendChild(el('p', 'wo-roles', wo.roles.join('، ')));
      if (wo.last){
        var last = el('p', 'wo-last');
        last.appendChild(el('span', 'wo-lbl', 'آخر حاجة: '));
        last.appendChild(document.createTextNode(wo.last));
        box2.appendChild(last);
      }
      head.appendChild(box2);
    }

    var badges = el('div', 'item-badges');
    if (hit.waiting_on) badges.appendChild(waitChip(hit.waiting_on));
    if (age){
      var b = el('span', 'badge-meta');
      var ageTxt = (age.ms < 0 ? 'دلوقتي' : ago(age.ms));
      b.innerHTML = 'آخر تغيير ' + (age.ms > QUIET_MS ? '<span class="quiet">' + ageTxt + '</span>' : ageTxt) + ' — ' + stamp(age.date);
      badges.appendChild(b);
    }
    head.appendChild(badges);

    /* honesty when nothing has moved */
    if (age && age.ms > QUIET_MS){
      head.appendChild(el('p', 'quiet-note',
        'المشروع ده مش اتحرك بقاله ' + plain(ago(age.ms)).replace('قبل ', '') +
        '. اللي تحت هو آخر حاجة معروفة عنه، ومفيش حاجة اتغيرت من ساعتها.'));
    } else if (age && age.ms < -FUTURE_TOLERANCE){
      head.appendChild(el('p', 'quiet-note', 'تاريخ آخر تغيير متأخر عن الوقت الحقيقي، فمتعتمدش عليه لحد ما يتصلّح.'));
    } else if (!age){
      head.appendChild(el('p', 'quiet-note', 'مفيش تاريخ آخر تغيير للمشروع ده في الملف، فمش معروف إمتى اتحرك آخر مرة.'));
    }

    mount.appendChild(head);

    var s2 = el('section');
    s2.appendChild(el('h2', 'sec', '01 / DONE'));
    s2.appendChild(el('h3', 'sec', 'اللي اتعمل'));
    var done = hit.done || [];
    if (!done.length){
      s2.appendChild(el('p', 'plain', 'مفيش حاجة مسجّلة تحت البند ده.'));
    } else {
      var ul = el('ul', 'done-list');
      done.forEach(function(d){ ul.appendChild(el('li', null, d)); });
      s2.appendChild(ul);
    }
    mount.appendChild(s2);

    var s3 = el('section');
    s3.appendChild(el('h2', 'sec', '02 / NEXT'));
    s3.appendChild(el('h3', 'sec', 'اللي جاي'));
    s3.appendChild(el('p', 'fact', hit.next_step || 'مفيش خطوة جاية مكتوبة.'));
    mount.appendChild(s3);

    var s4 = el('section');
    s4.appendChild(el('h2', 'sec', '03 / WAITING'));
    s4.appendChild(el('h3', 'sec', 'مستني مين'));
    var none = (!hit.waiting_on || hit.waiting_on === 'none');
    var cls = 'wait-box' + (none ? ' is-none' : (hit.waiting_on === 'him' ? '' : ' is-away'));
    var box = el('div', cls);
    box.appendChild(el('p', 'on', WAIT[hit.waiting_on] || 'مش واضح مستني مين'));
    box.appendChild(el('p', 'what', hit.waiting_for || (none ? 'مفيش حاجة واقفة على المشروع ده.' : 'مفيش تفصيل مكتوب عن اللي مستني.')));
    s4.appendChild(box);
    mount.appendChild(s4);

    mount.appendChild(instructionBox(hit.name || 'مشروع'));

    var f = footer('الصفحة دي بتقرا نفس ملف اللوحة، board.json، من نفس المستودع.');
    f.lastChild.innerHTML = fresh.stampHtml ? 'آخر تحديث ' + fresh.stampHtml : 'مفيش صورة';
    mount.appendChild(f);
    mount.appendChild(backLink());
  }

  /* ---------- boot ---------- */
  function fail(reason){
    var box = el('div');
    box.appendChild(el('div', 'kicker', 'NO DATA'));
    box.appendChild(el('h1', null, 'الصفحة مش لاقية ملف البيانات'));
    box.appendChild(snapStrip('bad', 'مفيش board.json',
      'ملف البيانات مش موجود أو مش بيتقرا (' + reason + '). ده مش معناها إن مفيش شغل شغال — معناها إن الصفحة مش عارفة تقول إيه دلوقتي.', ''));
    box.appendChild(el('p', 'lede', 'لما الملف يرجع مكانه، الصفحة هتعرض اللي فيه لوحدها.'));
    mount.innerHTML = '';
    mount.appendChild(box);
    if (VIEW === 'item') mount.appendChild(backLink());
  }

  fetch(ROOT + 'board.json', { cache: 'no-store' })
    .then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function(data){
      mount.innerHTML = '';
      if (VIEW === 'item') renderItem(data);
      else renderBoard(data);
    })
    .catch(function(e){ fail(e && e.message ? e.message : 'خطأ في القراية'); });
})();
