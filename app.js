(function () {
  'use strict';
  var KEY = 'blogland.v1';
  var state = load();
  if (!state.deleted) state.deleted = {};
  var sel = { year: 2026, month: new Date().getMonth() + 1 };
  var $ = function (s) { return document.querySelector(s); };

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { entries: [], deleted: {} };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  var num = function (v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; };
  var won = function (m) { return Math.round(m * 10000).toLocaleString('ko-KR') + '원'; };
  var man = function (m) { return (Math.round(m * 100) / 100).toString(); };
  var benefit = function (e) { return num(e.give) - num(e.spend); };
  var rateOf = function (p) { var m = /슈멤\s*(\d+)/.exec(p || ''); return m ? +m[1] : null; };

  function sum(list) {
    var g = 0, s = 0;
    list.forEach(function (e) { g += num(e.give); s += num(e.spend); });
    return { give: g, spend: s, ben: g - s, n: list.length };
  }
  var inMonth = function (y, m) { return state.entries.filter(function (e) { return e.year === y && e.month === m; }); };

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in (attrs || {})) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }

  function renderCards() {
    var cur = sum(inMonth(sel.year, sel.month));
    var yr = sum(state.entries.filter(function (e) { return e.year === sel.year; }));
    var sm = inMonth(sel.year, sel.month).filter(function (e) { return rateOf(e.platform) !== null; });
    var smSum = sum(sm);
    var data = [
      ['hero', sel.month + '월 받은 혜택', won(cur.ben), '제공 ' + man(cur.give) + '만 − 지출 ' + man(cur.spend) + '만'],
      ['', sel.month + '월 체험 건수', cur.n + '건', '슈퍼멤버스 ' + sm.length + '건 (혜택 ' + won(smSum.ben) + ')'],
      ['', sel.month + '월 건당 평균 혜택', cur.n ? won(cur.ben / cur.n) : '-', ''],
      ['', sel.year + '년 누적 혜택', won(yr.ben), yr.n + '건'],
    ];
    var box = $('#cards'); box.textContent = '';
    data.forEach(function (d) {
      var c = el('div', { 'class': 'card ' + d[0] });
      c.appendChild(el('div', { 'class': 'l' }, d[1]));
      c.appendChild(el('div', { 'class': 'v' }, d[2]));
      c.appendChild(el('div', { 'class': 's' }, d[3]));
      box.appendChild(c);
    });
  }

  function renderChart() {
    var months = [];
    for (var m = 1; m <= 12; m++) months.push({ m: m, s: sum(inMonth(sel.year, m)) });
    var used = months.filter(function (x) { return x.s.n > 0 || x.m === sel.month; });
    var max = Math.max.apply(null, used.map(function (x) { return Math.abs(x.s.ben); }).concat([1]));
    var box = $('#chart'); box.textContent = '';
    used.forEach(function (x) {
      var b = el('div', { 'class': 'bar' + (x.m === sel.month ? ' sel' : '') });
      b.appendChild(el('b', null, man(x.s.ben) + '만'));
      var i = el('i'); i.style.height = Math.max(2, Math.abs(x.s.ben) / max * 120) + 'px';
      if (x.s.ben < 0) i.style.background = '#b4432f';
      b.appendChild(i);
      b.appendChild(el('span', null, x.m + '월'));
      b.onclick = function () { sel.month = x.m; render(); };
      box.appendChild(b);
    });
  }

  function renderTabs() {
    var box = $('#tabs'); box.textContent = '';
    for (var m = 1; m <= 12; m++) (function (m) {
      var n = inMonth(sel.year, m).length;
      var b = el('button', { 'class': m === sel.month ? 'on' : '' }, m + '월' + (n ? ' (' + n + ')' : ''));
      b.onclick = function () { sel.month = m; render(); };
      box.appendChild(b);
    })(m);
  }

  var FIELDS = [
    ['region', ''], ['name', ''], ['visit', ''], ['platform', 'platforms'], ['list', 'n'],
    ['give', 'n'], ['spend', 'n']
  ];

  function cell(e, key, cls, listId) {
    var td = el('td', cls ? { 'class': cls } : {});
    var inp = el('input', { type: 'text' });
    if (listId) inp.setAttribute('list', listId);
    inp.value = e[key] == null ? '' : e[key];
    inp.onchange = function () {
      e[key] = (key === 'give' || key === 'spend' || key === 'list') ? (inp.value === '' ? null : num(inp.value)) : (inp.value || null);
      if (key === 'platform') e.rate = rateOf(e.platform);
      if ((key === 'list' || key === 'platform') && e.list && e.rate) {
        e.give = Math.round(e.list * e.rate) / 100;
        e.spend = Math.round((e.list - e.give) * 100) / 100;
      }
      e.updatedAt = Date.now(); changed(); render();
    };
    td.appendChild(inp);
    return td;
  }

  var LABELS = ['지역', '업체명', '방문일자', '플랫폼', '정가(만)', '제공액(만)', '지출액(만)', '혜택', '조건', '마감', '블로그', ''];
  function label(tr) {
    Array.prototype.forEach.call(tr.children, function (td, i) { td.setAttribute('data-label', LABELS[i] || ''); });
  }

  function renderTable() {
    $('#monthTitle').textContent = sel.year + '년 ' + sel.month + '월';
    var tb = $('#tbl tbody'); tb.textContent = '';
    var list = inMonth(sel.year, sel.month);
    list.forEach(function (e) {
      var tr = el('tr');
      tr.appendChild(cell(e, 'region')); tr.appendChild(cell(e, 'name')); tr.appendChild(cell(e, 'visit'));
      tr.appendChild(cell(e, 'platform', '', 'platforms')); tr.appendChild(cell(e, 'list', 'n'));
      tr.appendChild(cell(e, 'give', 'n')); tr.appendChild(cell(e, 'spend', 'n'));
      var b = benefit(e);
      tr.appendChild(el('td', { 'class': 'ben' + (b < 0 ? ' neg' : '') }, man(b) + '만'));
      tr.appendChild(cell(e, 'cond')); tr.appendChild(cell(e, 'deadline')); tr.appendChild(cell(e, 'blog'));
      var td = el('td'); var x = el('button', { 'class': 'x', title: '삭제' }, '✕');
      x.onclick = function () {
        if (confirm((e.name || '이 항목') + ' 삭제할까요?')) {
          state.entries = state.entries.filter(function (z) { return z !== e; }); state.deleted[e.id] = Date.now(); changed(); render();
        }
      };
      td.appendChild(x); tr.appendChild(td);
      label(tr);
      tb.appendChild(tr);
    });
    var t = sum(list), tf = $('#tbl tfoot'); tf.textContent = '';
    var fr = el('tr');
    fr.appendChild(el('td', { colspan: '5', 'class': 'tot' }, '합계 ' + t.n + '건'));
    fr.appendChild(el('td', { 'class': 'ben' }, man(t.give) + '만'));
    fr.appendChild(el('td', { 'class': 'ben' }, man(t.spend) + '만'));
    fr.appendChild(el('td', { 'class': 'ben' + (t.ben < 0 ? ' neg' : '') }, man(t.ben) + '만'));
    fr.appendChild(el('td', { colspan: '4', 'class': 'blank' }, ''));
    var fl = ['', '제공액', '지출액', '혜택'];
    Array.prototype.forEach.call(fr.children, function (td, i) { if (i > 0 && i < 4) td.setAttribute('data-label', fl[i]); });
    tf.appendChild(fr);
  }

  function render() { renderCards(); renderChart(); renderTabs(); renderTable(); }

  $('#btnAdd').onclick = function () {
    state.entries.push({ id: 'n' + Date.now(), year: sel.year, month: sel.month, region: null, name: null,
      updatedAt: Date.now(), visit: null, platform: null, rate: null, list: null, give: null, spend: null, cond: null, deadline: null, blog: null });
    changed(); render();
    var rows = document.querySelectorAll('#tbl tbody tr');
    if (rows.length) rows[rows.length - 1].querySelector('input').focus();
  };

  function download(name, text, type) {
    var a = el('a', { href: URL.createObjectURL(new Blob([text], { type: type })), download: name });
    document.body.appendChild(a); a.click(); a.remove();
  }
  $('#btnJson').onclick = function () { download('blogland-backup.json', JSON.stringify(state, null, 1), 'application/json'); };
  $('#fileJson').onchange = function (ev) {
    var f = ev.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.entries)) throw new Error('형식 오류');
        var now = Date.now();
        d.entries.forEach(function (e) { if (!e.id) e.id = 'r' + now + Math.random().toString(36).slice(2, 6); e.updatedAt = now; });
        d.deleted = d.deleted || {};
        state = d; changed(); render();
      } catch (e) { alert('복원 실패: ' + e.message); }
    };
    r.readAsText(f);
  };
  $('#btnCsv').onclick = function () {
    var head = ['연도', '월', '지역', '업체명', '방문일자', '플랫폼', '정가(만원)', '제공액(만원)', '지출액(만원)', '혜택(만원)', '조건', '마감', '블로그'];
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var rows = state.entries.slice().sort(function (a, b) { return a.year - b.year || a.month - b.month; }).map(function (e) {
      return [e.year, e.month, e.region, e.name, e.visit, e.platform, e.list, e.give, e.spend, benefit(e), e.cond, e.deadline, e.blog].map(q).join(',');
    });
    download('blogland.csv', '﻿' + [head.map(q).join(',')].concat(rows).join('\r\n'), 'text/csv;charset=utf-8');
  };

  /* ---------- GitHub 동기화 (비공개 데이터 저장소의 data.json) ---------- */
  var CFG_KEY = 'blogland.sync';
  var cfg = (function () { try { return JSON.parse(localStorage.getItem(CFG_KEY)) || {}; } catch (e) { return {}; } })();
  var timer = null, busy = false, again = false;

  function setStatus(t, bad) { var s = $('#syncStatus'); s.textContent = t; s.className = bad ? 'bad' : ''; }
  function b64enc(str) { var b = new TextEncoder().encode(str), s = ''; b.forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s); }
  function b64dec(b) { var s = atob(b.replace(/\s/g, '')), u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new TextDecoder().decode(u); }
  function api(method, body) {
    return fetch('https://api.github.com/repos/' + cfg.repo + '/contents/data.json', {
      method: method,
      headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined, cache: 'no-store'
    });
  }
  function merge(a, b) {
    var del = {}, map = {};
    [a.deleted || {}, b.deleted || {}].forEach(function (d) { for (var k in d) del[k] = Math.max(del[k] || 0, d[k]); });
    (a.entries || []).concat(b.entries || []).forEach(function (e) {
      var o = map[e.id];
      if (!o || (e.updatedAt || 0) > (o.updatedAt || 0)) map[e.id] = e;
    });
    var out = [];
    for (var id in map) if (!(del[id] && del[id] >= (map[id].updatedAt || 0))) out.push(map[id]);
    return { entries: out, deleted: del };
  }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };

  function pull() {
    return api('GET').then(function (r) {
      if (r.status === 404) return { data: { entries: [], deleted: {} }, sha: null };
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json().then(function (j) { return { data: JSON.parse(b64dec(j.content)), sha: j.sha }; });
    });
  }
  function sync(retry) {
    if (!cfg.repo || !cfg.token) { setStatus('동기화 꺼짐 (설정 필요)', true); return Promise.resolve(); }
    if (busy) { again = true; return Promise.resolve(); }
    busy = true; setStatus('동기화 중…');
    return pull().then(function (rm) {
      var m = merge(state, rm.data), changedLocal = !same(m, state), needPush = !same(m, rm.data);
      state = m; if (changedLocal) { save(); render(); }
      if (!needPush) return;
      var body = { message: 'sync ' + new Date().toISOString(), content: b64enc(JSON.stringify(m)) };
      if (rm.sha) body.sha = rm.sha;
      return api('PUT', body).then(function (r) {
        if (r.status === 409 || r.status === 422) { if (!retry) { busy = false; return sync(true); } throw new Error('충돌'); }
        if (!r.ok) throw new Error('HTTP ' + r.status);
      });
    }).then(function () {
      setStatus('동기화됨 ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }));
    }).catch(function (e) {
      setStatus('동기화 실패: ' + e.message + ' (이 기기에는 저장됨)', true);
    }).then(function () { busy = false; if (again) { again = false; sync(); } });
  }
  function changed() { save(); clearTimeout(timer); timer = setTimeout(function () { sync(); }, 1200); }

  var dlg = $('#syncDlg');
  $('#btnSync').onclick = function () { $('#cfgRepo').value = cfg.repo || ''; $('#cfgToken').value = cfg.token || ''; dlg.showModal(); };
  $('#cfgCancel').onclick = function () { dlg.close(); };
  $('#cfgOff').onclick = function () { cfg = {}; try { localStorage.removeItem(CFG_KEY); } catch (e) {} dlg.close(); setStatus('동기화 꺼짐 (설정 필요)', true); };
  $('#cfgSave').onclick = function (ev) {
    ev.preventDefault();
    cfg = { repo: $('#cfgRepo').value.trim(), token: $('#cfgToken').value.trim() };
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
    dlg.close(); sync();
  };
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') sync(); });
  window.addEventListener('online', function () { sync(); });

  render();
  sync();
})();
