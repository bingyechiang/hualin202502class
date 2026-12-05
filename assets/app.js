/* ============================================================
   华林二班 · 班级日报
   读取 papers/index.json 目录，按需拉取每期 txt 并排成报纸
   ============================================================ */
(function () {
  'use strict';

  var INDEX_URL = 'papers/index.json';
  var WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  var state = { issues: [], filter: 'all', current: null };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- 工具 ---------------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 让「四十二个人」「三公里」这类数量词不在行尾被拆开
  function keepUnits(s) {
    return esc(s).replace(
      /([0-9０-９一二三四五六七八九十百千万两]+(?:公里|个人|个|名|位|人|天|年|月|日|号|分|秒|米|期|条|本|张|次|节|层|间|支|只))/g,
      '<span class="nw">$1</span>'
    );
  }

  function parseDate(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str || '').trim());
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }

  function dateParts(str) {
    var d = parseDate(str);
    if (!d) return { cn: str, dot: str, week: '', short: str };
    return {
      cn: d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日',
      dot: d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'),
      week: WEEK[d.getDay()],
      short: (d.getMonth() + 1) + '月' + d.getDate() + '日',
      ym: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
    };
  }

  /* ---------------- 解析 txt ---------------- */

  var META_KEYS = {
    '标题': 'title', '题目': 'title',
    '引题': 'kicker', '眉题': 'kicker',
    '副题': 'deck', '副标题': 'deck', '导语': 'deck',
    '记者': 'author', '作者': 'author',
    '日期': 'date',
    '期号': 'issue',
    '天气': 'weather',
    '值日': 'duty',
    '农历': 'lunar',
    '倒计时': 'countdown',
    '数据': 'stats',
    '栏目': 'section'
  };

  function parsePaper(text) {
    var lines = String(text).replace(/\r\n?/g, '\n').split('\n');
    var meta = {};
    var i = 0;
    var head = [];

    while (i < lines.length && lines[i].trim() !== '') { head.push(lines[i].trim()); i++; }

    // 只有每一行都像「键：值」时才当作报头信息
    var looksMeta = head.length > 0 && head.every(function (l) {
      return /^[^：:]{2,6}[：:]\s*\S/.test(l);
    });
    if (!looksMeta) { head = []; i = 0; }

    head.forEach(function (l) {
      var m = /^([^：:]{2,6})[：:]\s*(.+)$/.exec(l);
      if (!m) return;
      var key = META_KEYS[m[1].trim()];
      if (key) meta[key] = m[2].trim();
    });

    var blocks = [];
    var mode = 'body';
    var buf = [];

    function flush() {
      if (!buf.length) return;
      var p = buf.join('');
      buf = [];
      if (p.trim()) blocks.push({ type: 'p', text: p.trim() });
    }

    for (; i < lines.length; i++) {
      var raw = lines[i];
      var line = raw.trim();

      if (!line) { flush(); continue; }

      if (/^##\s*/.test(line)) {
        flush();
        var h = line.replace(/^##\s*/, '');
        if (/简讯|快讯|短讯/.test(h)) { mode = 'briefs'; blocks.push({ type: 'briefhead', text: h }); }
        else { mode = 'body'; blocks.push({ type: 'h', text: h }); }
        continue;
      }

      if (/^>\s?/.test(line)) {
        flush();
        var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          q.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        i--;
        blocks.push({ type: 'quote', text: q.join('') });
        continue;
      }

      if (/^[-*·]\s+/.test(line)) {
        flush();
        var item = line.replace(/^[-*·]\s+/, '');
        var parts = item.split(/[｜|]/);
        blocks.push({
          type: 'brief',
          title: (parts[0] || '').trim(),
          text: parts.slice(1).join('｜').trim()
        });
        continue;
      }

      if (mode === 'briefs') { flush(); mode = 'body'; }
      buf.push(line);
    }
    flush();

    return { meta: meta, blocks: blocks };
  }

  /* ---------------- 渲染：整版报纸 ---------------- */

  function splitStat(s) {
    var m = /^(.+?)\s*[：:]\s*(.+)$/.exec(s);
    return m ? { k: m[1], v: m[2] } : { k: s, v: '' };
  }

  function renderSheet(paper, issue, opts) {
    opts = opts || {};
    var meta = paper.meta;
    var d = dateParts(issue.date);
    var title = meta.title || issue.title || '今日版面';
    var kicker = meta.kicker || issue.kicker || '';
    var deck = meta.deck || issue.deck || '';
    var author = meta.author || issue.author || '';
    var issueNo = meta.issue || issue.issue || '';
    var briefs = paper.blocks.filter(function (b) { return b.type === 'brief'; });
    var body = paper.blocks.filter(function (b) { return b.type !== 'brief' && b.type !== 'briefhead'; });
    var hasBriefHead = paper.blocks.some(function (b) { return b.type === 'briefhead'; });

    // 报眉
    var ticker = [d.cn + '　' + d.week];
    if (meta.weather) ticker.push(meta.weather);
    if (meta.duty) ticker.push('值日 ' + meta.duty);
    if (meta.lunar) ticker.push(meta.lunar);

    // 正文
    var bodyHtml = body.map(function (b) {
      if (b.type === 'p') return '<p>' + esc(b.text) + '</p>';
      if (b.type === 'h') return '<h3>' + esc(b.text) + '</h3>';
      if (b.type === 'quote') return '<blockquote><p>' + esc(b.text) + '</p></blockquote>';
      return '';
    }).join('');

    // 本期要目：优先用小标题，没有小标题就用简讯
    var sections = body.filter(function (b) { return b.type === 'h'; }).map(function (b) { return b.text; });
    var tocItems = sections.concat(briefs.map(function (b) { return b.title; })).filter(function (t, i, arr) {
      return t && arr.indexOf(t) === i;
    });
    var tocHtml = tocItems.slice(0, 5).map(function (t) {
      return '<li><span>' + esc(t) + '</span></li>';
    }).join('');

    // 数据
    var stats = meta.stats ? meta.stats.split(/[｜|]/).map(splitStat).slice(0, 3) : [];
    var statsHtml = stats.length ? '<div class="side-box"><h3 class="side-h">今日数字</h3>' +
      stats.map(function (s) {
        return '<div class="fact-row"><dt>' + esc(s.k) + '</dt><dd>' + esc(s.v) + '</dd></div>';
      }).join('') + '</div>' : '';

    // 倒计时
    var cdHtml = '';
    if (meta.countdown) {
      var cd = meta.countdown.split(/[｜|]/);
      cdHtml = '<div class="side-box"><h3 class="side-h">倒计时</h3>' +
        '<div class="countdown"><b>' + esc((cd[1] || '').replace(/[^\d]/g, '') || '—') + '</b>' +
        '<span>天后 · ' + esc(cd[0] || '') + '</span></div></div>';
    }

    var briefsHtml = briefs.length ? (
      '<div class="briefs">' +
      '<h3 class="briefs-h">' + esc(hasBriefHead ? '简讯' : '简讯') + '</h3>' +
      '<div class="briefs-grid">' +
      briefs.map(function (b) {
        return '<div class="brief"><b>' + esc(b.title) + '</b>' + esc(b.text) + '</div>';
      }).join('') +
      '</div></div>'
    ) : '';

    var sideHtml = (tocHtml || statsHtml || cdHtml) ? (
      '<aside class="lead-side">' +
      (tocHtml ? '<section><h3 class="side-h">本期要目</h3><ol class="side-list">' + tocHtml + '</ol></section>' : '') +
      statsHtml + cdHtml +
      '</aside>'
    ) : '';

    return '' +
      '<div class="sheet-in">' +
        '<div class="ticker">' + ticker.map(function (t, n) {
          return '<span' + (n === 0 ? ' class="tk-red"' : '') + '>' + esc(t) + '</span>';
        }).join('') + '</div>' +

        '<header class="mast">' +
          '<div class="mast-left">' +
            '<h1 class="mast-name">华林二班</h1>' +
            '<p class="mast-sub">Hualin Class Two · Daily</p>' +
          '</div>' +
          '<div class="mast-right">' +
            '<div class="seal">班报</div>' +
            '<div class="mast-vert">班级日报</div>' +
          '</div>' +
        '</header>' +

        '<div class="dateline">' +
          '<span>' + esc(d.cn) + '</span>' +
          '<span>' + esc(d.week) + '</span>' +
          (issueNo ? '<span class="issue">第 ' + esc(issueNo) + ' 期</span>' : '') +
          '<span class="grow"></span>' +
          (author ? '<span>本期执笔 ' + esc(author) + '</span>' : '') +
        '</div>' +

        '<div class="lead-head">' +
          (kicker ? '<p class="kicker">' + esc(kicker) + '</p>' : '') +
          '<h2 class="headline">' + keepUnits(title) + '</h2>' +
          (deck ? '<p class="deck">' + keepUnits(deck) + '</p>' : '') +
          '<div class="lead-meta">' +
            (author ? '<span>本报记者 <b>' + esc(author) + '</b></span>' : '') +
            '<span class="grow"></span>' +
            '<span class="mo">' + esc(d.dot) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="lead-body">' +
          '<div class="lead-col">' +
            '<div class="body body--lead">' + bodyHtml + '</div>' +
            briefsHtml +
          '</div>' +
          sideHtml +
        '</div>' +

        '<div class="sheet-foot">' +
          '<span>华林二班编辑部</span>' +
          '<span>' + esc(d.dot) + '　第 ' + esc(issueNo || '—') + ' 期</span>' +
        '</div>' +
      '</div>';
  }

  /* ---------------- 渲染：封面卡 ---------------- */

  function renderCover(issue, idx) {
    var d = dateParts(issue.date);
    var isToday = idx === 0;
    return '<button class="cover' + (isToday ? ' is-today' : '') + '" type="button" data-date="' + esc(issue.date) + '" style="animation-delay:' + Math.min(idx * 28, 420) + 'ms">' +
      '<div class="cover-top"><span class="cover-mast">华林二班</span>' +
      '<span class="cover-issue">第 ' + esc(issue.issue || '—') + ' 期</span></div>' +
      '<div class="cover-rule"></div>' +
      (issue.kicker ? '<p class="cover-kicker">' + esc(issue.kicker) + '</p>' : '<p class="cover-kicker">' + esc(d.week) + '</p>') +
      '<h3 class="cover-title">' + esc(issue.title || '本期版面') + '</h3>' +
      '<div class="cover-foot"><span class="cover-date">' + esc(d.dot) + '</span>' +
      '<span class="cover-more">阅读全文 →</span></div>' +
      '</button>';
  }

  /* ---------------- 目录 ---------------- */

  function loadIndex() {
    return fetch(INDEX_URL, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function boot() {
    loadIndex().then(function (data) {
      var issues = (data && data.issues ? data.issues : []).filter(function (x) { return x && x.date; });
      sortIssues(issues);
      state.issues = issues;

      if (!issues.length) { showEmpty(); return; }

      paint();
      discover();

      if (/^#p=/.test(location.hash)) openByDate(location.hash.slice(3));
    }).catch(function (err) {
      showEmpty(err);
    });
  }

  function sortIssues(list) {
    list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    return list;
  }

  function paint() {
    renderArchive();
    loadHero(state.issues[0]);
    var latest = state.issues[0];
    $('#topbarMeta').textContent = '第 ' + (latest.issue || '—') + ' 期 · ' + dateParts(latest.date).dot;
    $('#factCount').textContent = '共 ' + state.issues.length + ' 期';
  }

  /* 目录之外的新文件：直接问一次仓库目录，发现后自动上架 */
  var REPO_API = 'https://api.github.com/repos/bingyechiang/hualin202502class/contents/papers';
  var CACHE_KEY = 'hl2_discover';

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function discover() {
    var newest = state.issues[0];
    if (!newest || newest.date >= todayStr()) return;

    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { cached = null; }
    if (cached && cached.at && Date.now() - cached.at < 10 * 60 * 1000) { mergeFound(cached.list); return; }

    fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (list) {
        if (!Array.isArray(list)) return;
        var known = {};
        state.issues.forEach(function (i) { known[i.file] = 1; });
        var fresh = list.filter(function (f) {
          return f && /^\d{4}-\d{2}-\d{2}\.txt$/.test(f.name) && !known[f.name] && f.download_url;
        });
        return Promise.all(fresh.map(function (f) {
          return fetch(f.download_url).then(function (r) { return r.text(); }).then(function (t) {
            var p = parsePaper(t), m = p.meta;
            return {
              date: m.date || f.name.slice(0, 10),
              file: f.name,
              issue: m.issue || '',
              title: m.title || '无题',
              kicker: m.kicker || '',
              deck: m.deck || '',
              author: m.author || ''
            };
          }).catch(function () { return null; });
        })).then(function (items) {
          var got = items.filter(Boolean);
          try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), list: got })); } catch (e) {}
          mergeFound(got);
        });
      })
      .catch(function () { /* 离线或限流：用已有目录就好 */ });
  }

  function mergeFound(list) {
    if (!list || !list.length) return;
    var known = {};
    state.issues.forEach(function (i) { known[i.file] = 1; });
    var add = list.filter(function (i) { return i && !known[i.file]; });
    if (!add.length) return;
    state.issues = sortIssues(state.issues.concat(add));
    paint();
    if (state.current) updateNav();
  }

  function showEmpty(err) {
    var msg = '还没有报纸。在 <code>papers/</code> 里放一份 <code>2025-12-05.txt</code>，再推送即可。';
    if (err) msg += '<br><span style="opacity:.7">（本地直接双击打开 html 会读不到文件，请用本地服务器预览：<code>python3 -m http.server</code>）</span>';
    $('#hero').innerHTML = '<div class="sheet" style="min-height:0;padding:56px 32px;text-align:center">' +
      '<p style="font-family:var(--sans);font-size:14px;line-height:2;color:var(--ink-3)">' + msg + '</p></div>';
    $('#archiveEmpty').hidden = false;
    $('#archiveEmpty').innerHTML = '暂无存档。';
    $('#heroHint').textContent = '等待第一期。';
  }

  function loadHero(issue) {
    fetch('papers/' + issue.file, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (txt) {
        var paper = parsePaper(txt);
        var host = $('#hero');
        host.innerHTML = '<article class="sheet">' + renderSheet(paper, issue) + '</article>';
        state.papers = state.papers || {};
        state.papers[issue.date] = paper;

        var chars = txt.replace(/\s/g, '').length;
        var n = paper.blocks.filter(function (b) { return b.type === 'brief'; }).length;
        $('#heroHint').textContent = '本期 ' + chars.toLocaleString('zh-CN') + ' 字' +
          (n ? ' · ' + n + ' 条简讯' : '') + ' · ' + dateParts(issue.date).week;
      })
      .catch(function () {
        $('#hero').innerHTML = '<div class="sheet" style="padding:48px 32px;text-align:center">' +
          '<p style="font-family:var(--sans);font-size:14px;color:var(--ink-3)">这一期的文件读取失败：<code>papers/' + esc(issue.file) + '</code></p></div>';
        $('#heroHint').textContent = '读取失败。';
      });
  }

  /* ---------------- 存档 ---------------- */

  function renderArchive() {
    var months = [];
    state.issues.forEach(function (it) {
      var ym = dateParts(it.date).ym;
      if (ym && months.indexOf(ym) === -1) months.push(ym);
    });
    months.sort().reverse();

    var box = $('#months');
    box.innerHTML = ['all'].concat(months).map(function (m) {
      var label = m === 'all' ? '全部' : m.replace('-', ' 年 ') + ' 月';
      return '<button type="button" role="tab" data-month="' + m + '" aria-selected="' + (state.filter === m) + '">' + label + '</button>';
    }).join('');

    $$('#months button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.filter = b.getAttribute('data-month');
        renderArchive();
      });
    });

    var list = state.issues.filter(function (it) {
      return state.filter === 'all' || dateParts(it.date).ym === state.filter;
    });

    var grid = $('#archiveGrid');
    grid.innerHTML = list.map(function (it) {
      return renderCover(it, state.issues.indexOf(it));
    }).join('');

    $$('.cover', grid).forEach(function (c) {
      c.addEventListener('click', function () { openByDate(c.getAttribute('data-date')); });
    });
  }

  /* ---------------- 阅读器 ---------------- */

  function openByDate(date) {
    var issue = state.issues.filter(function (x) { return x.date === date; })[0];
    if (!issue) return;
    state.current = issue;
    history.replaceState(null, '', '#p=' + date);

    var sheet = $('#readerSheet');
    sheet.innerHTML = '<div class="sheet-in"><p style="font-family:var(--sans);font-size:13px;color:var(--ink-3)">正在调取 ' + esc(dateParts(date).dot) + ' 的版面…</p></div>';

    var reader = $('#reader');
    reader.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#readerScroll').scrollTop = 0;
    updateNav();

    var cached = state.papers && state.papers[date];
    var get = cached ? Promise.resolve(cached) : fetch('papers/' + issue.file, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (t) {
        var p = parsePaper(t);
        state.papers = state.papers || {};
        state.papers[date] = p;
        return p;
      });

    get.then(function (paper) {
      if (state.current !== issue) return;
      sheet.innerHTML = renderSheet(paper, issue);
      sheet.scrollTop = 0;
    }).catch(function () {
      sheet.innerHTML = '<div class="sheet-in"><p style="font-family:var(--sans);font-size:13px">这一期读取失败。</p></div>';
    });
  }

  function closeReader() {
    $('#reader').hidden = true;
    document.body.style.overflow = '';
    state.current = null;
    history.replaceState(null, '', location.pathname + location.search);
    $('#readerSheet').innerHTML = '';
  }

  function updateNav() {
    var i = state.issues.indexOf(state.current);
    $('#readerPrev').disabled = i >= state.issues.length - 1;
    $('#readerNext').disabled = i <= 0;
  }

  function step(delta) {
    var i = state.issues.indexOf(state.current);
    var next = state.issues[i + delta];
    if (next) openByDate(next.date);
  }

  /* ---------------- 事件 ---------------- */

  $('#readerClose').addEventListener('click', closeReader);
  $('#readerPrev').addEventListener('click', function () { step(1); });
  $('#readerNext').addEventListener('click', function () { step(-1); });
  $('#reader').addEventListener('click', function (e) {
    if (e.target === $('#reader')) closeReader();
  });
  document.addEventListener('keydown', function (e) {
    if ($('#reader').hidden) return;
    if (e.key === 'Escape') closeReader();
    if (e.key === 'ArrowLeft') step(1);
    if (e.key === 'ArrowRight') step(-1);
  });
  window.addEventListener('hashchange', function () {
    if (/^#p=/.test(location.hash)) openByDate(location.hash.slice(3));
  });

  boot();
})();
