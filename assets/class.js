/* ============================================================
   同学：座位表 · 班委 · 课代表
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  var G = { m: 'is-m', f: 'is-f' };

  function load() {
    return fetch('../data/class.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () {
        return fetch('data/class.json', { cache: 'no-store' }).then(function (r) { return r.json(); });
      });
  }

  /* ---------------- 座位表 ---------------- */

  function renderSeats(data) {
    var groups = (data.seats && data.seats.groups) || 6;
    var rows = (data.seats && data.seats.rows) || 6;
    var students = data.students || [];

    var at = {};
    var vip = null;
    var boys = 0, girls = 0;

    students.forEach(function (s) {
      if (s.gender === 'm') boys++; else girls++;
      if (s.vip) { vip = s; return; }
      at[s.g + '-' + s.r] = s;
    });

    var html = '<div class="seat-h"></div>';
    for (var g = 1; g <= groups; g++) html += '<div class="seat-h">' + '一二三四五六七八'[g - 1] + '组</div>';

    for (var r = 1; r <= rows; r++) {
      html += '<div class="seat-r">' + '一二三四五六七八'[r - 1] + '排</div>';
      var skip = 0;
      for (var c = 1; c <= groups; c++) {
        if (skip === c) continue;

        // 讲台正前方那个位置：横跨两组，桌子本身还是一张
        if (vip && vip.r === r && vip.g === c) {
          html += '<div class="seat seat--vip" style="grid-column:span 2" title="讲台正前方">' +
            '<span class="seat-no ' + (G[vip.gender] || '') + '">' + esc(vip.name) + '</span>' +
            '<i class="seat-star" aria-hidden="true">★</i></div>';
          skip = c + 1;
          continue;
        }

        var s = at[c + '-' + r];
        if (!s) {
          html += '<div class="seat is-empty" aria-label="空位"></div>';
        } else {
          html += '<div class="seat ' + (G[s.gender] || '') + '" title="' + esc(s.name) + '">' +
            '<span class="seat-no">' + esc(s.name) + '</span></div>';
        }
      }
    }
    $('#seatGrid').innerHTML = html;

    var empty = groups * rows - 2 - (students.length - 1);
    $('#seatLegend').innerHTML =
      '<span><i class="sw is-m"></i>男生 ' + boys + '</span>' +
      '<span><i class="sw is-f"></i>女生 ' + girls + '</span>' +
      '<span><i class="sw is-empty"></i>空位 ' + empty + '</span>' +
      '<span class="seat-vip-key">★ 讲台前</span>' +
      '<span class="seat-count">共 ' + students.length + ' 人</span>';
  }

  /* ---------------- 班委 ---------------- */

  function genderOf(data, name) {
    var s = (data.students || []).filter(function (x) { return x.name === name; })[0];
    return s ? (G[s.gender] || '') : '';
  }

  function renderCommittee(data) {
    var list = data.committee || [];
    $('#committeeBody').innerHTML = list.map(function (c) {
      var changed = !!c.note;
      return '<tr' + (changed ? ' class="has-change"' : '') + '>' +
        '<td class="roster-role">' + esc(c.role) + '</td>' +
        '<td class="roster-name ' + genderOf(data, c.name) + '">' + esc(c.name) + '</td>' +
        '<td class="roster-note">' + (changed ? esc(c.note) : '<span class="is-same">未变动</span>') + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ---------------- 课代表 ---------------- */

  function renderReps(data) {
    var list = data.reps || [];
    $('#repList').innerHTML = list.map(function (r) {
      return '<div class="rep">' +
        '<span class="rep-k">' + esc(r.subject) + '</span>' +
        '<span class="rep-dots"></span>' +
        '<span class="rep-v ' + genderOf(data, r.name) + '">' + esc(r.name) + '</span>' +
        '</div>';
    }).join('');
  }

  /* ---------------- 启动 ---------------- */

  function boot() {
    var d = new Date();
    var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    var meta = $('#topbarMeta');
    if (meta) {
      meta.textContent = d.getFullYear() + '-' +
        String(d.getMonth() + 1).padStart(2, '0') + '-' +
        String(d.getDate()).padStart(2, '0') + '　' + WEEK[d.getDay()];
    }

    load().then(function (data) {
      if (data.school) {
        $('#classSub').textContent = data.school + ' ' + data.class + ' · ' + data.squad;
      }
      renderSeats(data);
      renderCommittee(data);
      renderReps(data);
    }).catch(function () {
      $('#seatGrid').innerHTML = '<p class="cal-error">读不到 data/class.json。</p>';
    });
  }

  boot();
})();
