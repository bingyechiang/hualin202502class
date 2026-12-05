/* ============================================================
   班级看板：本月日历 · 课表 · 倒计时
   ============================================================ */
(function () {
  'use strict';

  var HOLIDAY_API = 'https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master/';
  var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  var state = {
    board: null,
    year: 0,
    month: 0,          // 0-11
    holidays: {},      // 'YYYY-MM-DD' -> { name, isOffDay }
    events: {},        // 'YYYY-MM-DD' -> [name]
    loadedYears: {},
    today: new Date()
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };

  function pad(n) { return String(n).padStart(2, '0'); }
  function key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysBetween(a, b) {
    var A = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    var B = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((B - A) / 86400000);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------------- 数据 ---------------- */

  function loadBoard() {
    return fetch('../data/board.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () {
        return fetch('data/board.json', { cache: 'no-store' }).then(function (r) { return r.json(); });
      });
  }

  function loadHolidays(year) {
    if (state.loadedYears[year]) return Promise.resolve();
    state.loadedYears[year] = true;

    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem('hl_hol_' + year) || 'null'); } catch (e) { cached = null; }
    if (cached) { mergeHolidays(cached); return Promise.resolve(); }

    return fetch(HOLIDAY_API + year + '.json')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var days = (data && data.days) || [];
        try { sessionStorage.setItem('hl_hol_' + year, JSON.stringify(days)); } catch (e) {}
        mergeHolidays(days);
      })
      .catch(function () {
        var src = $('#calSource');
        if (src) src.textContent = '节假日数据暂不可用';
      });
  }

  function mergeHolidays(days) {
    days.forEach(function (d) {
      state.holidays[d.date] = { name: d.name, isOffDay: d.isOffDay };
    });
  }

  /* ---------------- 日历 ---------------- */

  function renderCalendar() {
    var y = state.year, m = state.month;
    var first = new Date(y, m, 1);
    var startOffset = (first.getDay() + 6) % 7;      // 周一为 0
    var total = new Date(y, m + 1, 0).getDate();
    var prevTotal = new Date(y, m, 0).getDate();
    var todayKey = key(state.today);

    $('#calLabel').textContent = y + ' 年 ' + (m + 1) + ' 月';

    var cells = [];
    var i;

    for (i = startOffset - 1; i >= 0; i--) {
      cells.push('<div class="cal-cell is-out"><span class="cal-d">' + (prevTotal - i) + '</span></div>');
    }
    for (i = 1; i <= total; i++) {
      var dk = y + '-' + pad(m + 1) + '-' + pad(i);
      var hol = state.holidays[dk];
      var evs = state.events[dk] || [];
      var cls = 'cal-cell';
      if (dk === todayKey) cls += ' is-today';
      if (new Date(y, m, i).getDay() === 0 || new Date(y, m, i).getDay() === 6) cls += ' is-weekend';
      if (hol && hol.isOffDay) cls += ' is-holiday';
      if (evs.length) cls += ' has-event';

      cells.push(
        '<div class="' + cls + '">' +
          '<span class="cal-d">' + i + '</span>' +
          (hol ? '<span class="cal-tag ' + (hol.isOffDay ? 'is-off' : 'is-work') + '">' +
            (hol.isOffDay ? '休' : '班') + '</span>' : '') +
          (hol && hol.isOffDay ? '<span class="cal-fest">' + esc(hol.name) + '</span>' : '') +
          (evs.length ? '<span class="cal-ev">' + esc(evs[0]) + '</span>' : '') +
        '</div>'
      );
    }

    var tail = (7 - ((startOffset + total) % 7)) % 7;
    for (i = 1; i <= tail; i++) {
      cells.push('<div class="cal-cell is-out"><span class="cal-d">' + i + '</span></div>');
    }

    $('#calGrid').innerHTML = cells.join('');
    loadHolidays(y);
  }

  /* ---------------- 课表 ---------------- */

  function renderTimetable() {
    var t = state.board.timetable;
    if (!t) return;
    var todayIdx = (state.today.getDay() + 6) % 7;   // 周一为 0

    var head = '<tr><th class="tt-corner">节次</th>' +
      t.days.map(function (d, i) {
        return '<th class="' + (i === todayIdx ? 'is-today' : '') + '">' + esc(d) + '</th>';
      }).join('') + '</tr>';
    $('#ttTable thead').innerHTML = head;

    var body = t.cells.map(function (row, r) {
      var p = t.periods[r] || { name: '第 ' + (r + 1) + ' 节', time: '' };
      return '<tr>' +
        '<th class="tt-p"><span>' + esc(p.name) + '</span><em>' + esc(p.time) + '</em></th>' +
        row.map(function (s, c) {
          var k = 'tt-s';
          if (s === '自习') k += ' is-free';
          if (s === '班会') k += ' is-meet';
          if (c === todayIdx) k += ' is-today';
          return '<td class="' + k + '">' + esc(s) + '</td>';
        }).join('') +
        '</tr>';
    }).join('');
    $('#ttTable tbody').innerHTML = body;
  }

  /* ---------------- 倒计时 ---------------- */

  function renderCountdowns(target, opts) {
    opts = opts || {};
    var list = (target || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    if (opts.limit) list = list.slice(0, opts.limit);

    return list.map(function (c) {
      var d = new Date(c.date + 'T00:00:00');
      var n = daysBetween(state.today, d);
      var num = n > 0 ? n : (n === 0 ? '今天' : Math.abs(n));
      var unit = n > 0 ? '天' : (n === 0 ? '' : '天前');
      return {
        name: c.name,
        date: c.date,
        note: c.note || '',
        days: n,
        num: num,
        unit: unit
      };
    });
  }

  function paintCountdowns() {
    var items = renderCountdowns(state.board && state.board.countdowns);
    if (!items.length) return;
    $('#cdGrid').innerHTML = items.map(function (it) {
      var past = it.days < 0;
      return '<article class="cd-card' + (past ? ' is-past' : '') + '">' +
        '<div class="cd-top"><span class="cd-name">' + esc(it.name) + '</span>' +
        '<span class="cd-date">' + esc(it.date.replace(/-/g, '.')) + '</span></div>' +
        '<div class="cd-num"><b>' + esc(it.num) + '</b><span>' + esc(it.unit) + '</span></div>' +
        '<p class="cd-note">' + esc(it.note) + '</p>' +
        '</article>';
    }).join('');
  }

  /* ---------------- 启动 ---------------- */

  function boot() {
    state.year = state.today.getFullYear();
    state.month = state.today.getMonth();

    var meta = $('#topbarMeta');
    if (meta) meta.textContent = key(state.today) + '　' + WEEK[state.today.getDay()];

    loadBoard().then(function (board) {
      state.board = board;
      (board.events || []).forEach(function (e) {
        (state.events[e.date] = state.events[e.date] || []).push(e.name);
      });
      if (board.school) {
        $('#boardSub').textContent = board.school + ' ' + board.class + ' · ' + board.squad;
      }
      renderTimetable();
      paintCountdowns();
      renderCalendar();
    }).catch(function () {
      $('#calGrid').innerHTML = '<p class="cal-error">读不到 data/board.json。</p>';
    });

    $('#calPrev').addEventListener('click', function () {
      state.month--;
      if (state.month < 0) { state.month = 11; state.year--; }
      renderCalendar();
    });
    $('#calNext').addEventListener('click', function () {
      state.month++;
      if (state.month > 11) { state.month = 0; state.year++; }
      renderCalendar();
    });
  }

  boot();
})();
