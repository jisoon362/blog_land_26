(function () {
  'use strict';
  var KEY = 'blogland.v1';
  /* 마감/블로그 칸은 없앴음: 기존 값은 조건 칸으로 합침 */
  function normalize(e) {
    var extra = [];
    if (e.deadline != null && String(e.deadline).trim() !== '') extra.push('마감: ' + String(e.deadline).trim());
    if (e.blog != null && String(e.blog).trim() !== '') extra.push('블로그: ' + String(e.blog).trim());
    if ('deadline' in e || 'blog' in e) {
      delete e.deadline; delete e.blog;
      if (extra.length) e.cond = [e.cond].concat(extra).filter(Boolean).join(' / ');
      e.updatedAt = Date.now();
    }
    return e;
  }
  var state = load();
  if (!state.deleted) state.deleted = {};
  state.entries.forEach(normalize);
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
  var sign = function (m) { return (m > 0 ? '+' : '') + man(m) + '만'; };
  var benefit = function (e) { return num(e.give) - num(e.spend); };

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
  function box(id, items) {
    var c = $(id); c.textContent = '';
    items.forEach(function (d) {
      var x = el('div', { 'class': d[0] });
      x.appendChild(el('div', { 'class': 'l' }, d[1]));
      x.appendChild(el('div', { 'class': 'v' }, d[2]));
      if (d[3]) x.appendChild(el('div', { 'class': 's' }, d[3]));
      c.appendChild(x);
    });
  }

  /* 플랫폼 목록: 지금까지 입력된 값 + 기본값 */
  var BASE_PLATS = ['리뷰노트', '강남맛집', '슈멤50', '슈멤70', '슈멤80', '슈멤100'];
  function platforms() {
    var cnt = {};
    state.entries.forEach(function (e) { if (e.platform) cnt[e.platform] = (cnt[e.platform] || 0) + 1; });
    BASE_PLATS.forEach(function (p) { if (!(p in cnt)) cnt[p] = 0; });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || a.localeCompare(b, 'ko'); });
  }

  function renderTop() {
    $('#monthTitle').textContent = sel.year + '년 ' + sel.month + '월';
    var py = sel.month === 1 ? sel.year - 1 : sel.year, pm = sel.month === 1 ? 12 : sel.month - 1;
    var prev = sum(inMonth(py, pm)), cur = sum(inMonth(sel.year, sel.month));
    var yr = sum(state.entries.filter(function (e) { return e.year === sel.year; }));
    var t = $('#trio'); t.textContent = '';
    function cellEl(cls, l, v, sub, neg) {
      var x = el('div', { 'class': 'tc ' + cls });
      x.appendChild(el('div', { 'class': 'l' }, l));
      x.appendChild(el('div', { 'class': 'v' + (neg ? ' neg' : '') }, v));
      x.appendChild(el('div', { 'class': 's' }, sub || '\u00a0'));
      t.appendChild(x); return x;
    }
    var left = cellEl('side', '‹ ' + pm + '월 혜택', sign(prev.ben), prev.n + '건', prev.ben < 0);
    left.onclick = function () { sel.year = py; sel.month = pm; render(); };
    cellEl('main', sel.month + '월 혜택', sign(cur.ben), cur.n + '건', false);
    cellEl('side', sel.year + '년 누적', sign(yr.ben), yr.n + '건', yr.ben < 0);
  }

  function renderChart() {
    var c = $('#months'); c.textContent = '';
    var any = false;
    for (var m = 1; m <= 12; m++) {
      var t = sum(inMonth(sel.year, m));
      if (!t.n && m !== sel.month) continue;
      any = true;
      var b = el('button', { type: 'button', 'class': 'mc' + (m === sel.month ? ' on' : '') + (t.ben < 0 ? ' neg' : '') }, m + '월 ' + (t.n ? sign(t.ben).replace('만', '') : '-'));
      (function (mm) { b.onclick = function () { sel.month = mm; render(); }; })(m);
      c.appendChild(b);
    }
  }

  /* 방문일자 -> "8/1" (요일이 적혀 있으면 요일로 월을 확인) */
  var WD = '일월화수목금토';
  function dateLabel(e) {
    var v = (e.visit || '').toString(), m, d, k;
    var r = /(\d{1,2})\s*[./]\s*(\d{1,2})/.exec(v);
    if (r) { m = +r[1]; d = +r[2]; if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return m + '/' + d; }
    r = /^\s*(\d{1,2})\s*(일|[월화수목금토])/.exec(v);
    if (r) {
      d = +r[1]; k = WD.indexOf(r[2]);
      var cands = [e.month, e.month - 1 < 1 ? 12 : e.month - 1];
      if (k >= 0) for (var i = 0; i < cands.length; i++) {
        var y = (cands[i] === 12 && e.month === 1) ? e.year - 1 : e.year;
        if (new Date(y, cands[i] - 1, d).getDay() === k) return cands[i] + '/' + d;
      }
      return e.month + '/' + d;
    }
    return '';
  }

  function renderList() {
    var list = inMonth(sel.year, sel.month), box = $('#list'); box.textContent = '';
    if (!list.length) box.appendChild(el('div', { 'class': 'empty' }, '이 달 기록이 없어요. 오른쪽 아래 ＋ 로 추가하세요.'));
    list.forEach(function (e) {
      var b = benefit(e), it = el('button', { 'class': 'item', type: 'button' });
      var dt = el('div', { 'class': 'dt' }, dateLabel(e) || '-');
      var n = el('div', { 'class': 'n' }, e.name || '(이름 없음)');
      if (e.region) n.appendChild(el('small', null, e.region));
      var r = el('div', { 'class': 'b' + (b < 0 ? ' neg' : '') }, sign(b));
      r.appendChild(el('small', null, '(제공 ' + man(num(e.give)) + ' / 지출 ' + man(num(e.spend)) + ')'));
      it.appendChild(dt); it.appendChild(n); it.appendChild(r);
      it.onclick = function () { openEdit(e); };
      box.appendChild(it);
    });
    var t = sum(list), s = $('#sum'); s.textContent = '';
    s.appendChild(el('span', null, '합계 ' + t.n + '건'));
    s.appendChild(el('span', { 'class': t.ben < 0 ? 'neg' : '' }, '총계 ' + sign(t.ben)));
  }

  function render() { renderTop(); renderChart(); renderList(); }

  /* ---------- 입력/수정 시트 ---------- */
  var editing = null, edDlg = $('#editDlg');
  var F = function (id) { return $(id); };
  function fillPlats(cur) {
    var s = F('#fPlat'); s.textContent = '';
    s.appendChild(el('option', { value: '' }, '선택 안 함'));
    var ps = platforms(); if (cur && ps.indexOf(cur) < 0) ps.push(cur);
    ps.forEach(function (p) { s.appendChild(el('option', { value: p }, p)); });
    s.appendChild(el('option', { value: '__new' }, '＋ 새 플랫폼 추가…'));
    s.value = cur || ''; F('#fPlatNew').hidden = true; F('#fPlatNew').value = '';
  }
  function liveBen() {
    var b = num(F('#fGive').value) - num(F('#fSpend').value), d = F('#fBen');
    d.textContent = '혜택 ' + sign(b) + '  (' + won(b) + ')'; d.className = 'benefit' + (b < 0 ? ' neg' : '');
  }
  function openEdit(e) {
    editing = e;
    F('#editTitle').textContent = e ? '체험 수정' : '체험 추가';
    F('#eDel').hidden = !e;
    e = e || {};
    F('#fRegion').value = e.region || ''; F('#fVisit').value = e.visit || ''; F('#fName').value = e.name || '';
    F('#fGive').value = e.give == null ? '' : e.give; F('#fSpend').value = e.spend == null ? '' : e.spend;
    F('#fCond').value = e.cond || ''; F('#fPhone').value = e.phone || '';
    fillPlats(e.platform); liveBen(); edDlg.showModal();
  }
  F('#fPlat').onchange = function () { var n = F('#fPlat').value === '__new'; F('#fPlatNew').hidden = !n; if (n) F('#fPlatNew').focus(); };
  F('#fGive').oninput = liveBen; F('#fSpend').oninput = liveBen;
  F('#eClose').onclick = function () { edDlg.close(); };
  F('#fab').onclick = function () { openEdit(null); };
  F('#eDel').onclick = function () {
    if (editing && confirm((editing.name || '이 항목') + ' 삭제할까요?')) {
      var id = editing.id;
      state.entries = state.entries.filter(function (z) { return z !== editing; });
      state.deleted[id] = Date.now(); edDlg.close(); changed(); render();
    }
  };
  F('#editForm').onsubmit = function () {
    var p = F('#fPlat').value; if (p === '__new') p = F('#fPlatNew').value.trim();
    var v = function (id) { return F(id).value.trim() || null; };
    var n = function (id) { var t = F(id).value.trim(); return t === '' ? null : num(t); };
    var data = { region: v('#fRegion'), visit: v('#fVisit'), name: v('#fName'), platform: p || null,
      give: n('#fGive'), spend: n('#fSpend'), cond: v('#fCond'), phone: v('#fPhone'), updatedAt: Date.now() };
    if (editing) for (var k in data) editing[k] = data[k];
    else { data.id = 'n' + Date.now() + Math.random().toString(36).slice(2, 5); data.year = sel.year; data.month = sel.month; state.entries.push(data); }
    changed(); render();
  };

  $('#prev').onclick = function () { if (--sel.month < 1) { sel.month = 12; sel.year--; } render(); };
  $('#next').onclick = function () { if (++sel.month > 12) { sel.month = 1; sel.year++; } render(); };

  /* ---------- 백업/내보내기 ---------- */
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
        d.entries.forEach(function (e) { if (!e.id) e.id = 'r' + now + Math.random().toString(36).slice(2, 6); e.updatedAt = now; normalize(e); });
        d.deleted = d.deleted || {};
        state = d; $('#setDlg').close(); changed(); render();
      } catch (e) { alert('복원 실패: ' + e.message); }
    };
    r.readAsText(f);
  };
  $('#btnCsv').onclick = function () {
    var head = ['연도', '월', '지역', '업체명', '방문일자', '플랫폼', '제공액(만원)', '지출액(만원)', '혜택(만원)', '연락처', '조건'];
    var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var rows = state.entries.slice().sort(function (a, b) { return a.year - b.year || a.month - b.month; }).map(function (e) {
      return [e.year, e.month, e.region, e.name, e.visit, e.platform, e.give, e.spend, benefit(e), e.phone, e.cond].map(q).join(',');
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
    for (var id in map) normalize(map[id]);
    for (var id in map) if (!(del[id] && del[id] >= (map[id].updatedAt || 0))) out.push(map[id]);
    return { entries: out, deleted: del };
  }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };

  function pull() {
    return api('GET').then(function (r) {
      if (r.status === 404) {
        /* data.json 이 없는 건지, 저장소 이름/토큰 권한이 틀린 건지 구분 */
        return fetch('https://api.github.com/repos/' + cfg.repo, {
          headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' }, cache: 'no-store'
        }).then(function (rr) {
          if (!rr.ok) throw new Error('저장소를 찾을 수 없음 — 저장소 이름·토큰 권한 확인 (' + rr.status + ')');
          return { data: { entries: [], deleted: {} }, sha: null };
        });
      }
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

  var dlg = $('#setDlg');
  $('#btnSettings').onclick = function () { $('#cfgRepo').value = cfg.repo || ''; $('#cfgToken').value = cfg.token || ''; dlg.showModal(); };
  $('#sClose').onclick = function () { dlg.close(); };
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
