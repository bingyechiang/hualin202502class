/* 封面页：报头 + 两个入口 */
(function () {
  'use strict';

  var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var $ = function (s) { return document.querySelector(s); };

  function pad(n) { return String(n).padStart(2, '0'); }
  function cnDate(d) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日　' + WEEK[d.getDay()];
  }

  var today = new Date();
  $('#coverDate').textContent = cnDate(today);
  $('#coverMeta').textContent = today.getFullYear() + '.' + pad(today.getMonth() + 1) + '.' + pad(today.getDate());

  fetch('papers/index.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.issues || !d.issues.length) return;
      var latest = d.issues[0];
      $('#entryIssues').textContent = '共 ' + d.issues.length + ' 期';
      $('#coverIssueLine').textContent = '第 ' + (latest.issue || '—') + ' 期　' + latest.date.replace(/-/g, '.');
    })
    .catch(function () {});

  fetch('data/board.json', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (b) {
      if (!b || !b.countdowns || !b.countdowns.length) return;
      var t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      var next = b.countdowns
        .map(function (c) { return { name: c.name, n: Math.round((new Date(c.date + 'T00:00:00') - t0) / 86400000) }; })
        .filter(function (c) { return c.n >= 0; })
        .sort(function (a, b2) { return a.n - b2.n; })[0];
      if (next) $('#entryDays').textContent = '距' + next.name + ' ' + next.n + ' 天';
    })
    .catch(function () {});
})();
