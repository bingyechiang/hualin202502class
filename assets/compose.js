/* ============================================================
   排版预览：左边源代码，右边实时排出来的报纸
   依赖 app.js 暴露的 window.PaperKit
   ============================================================ */
(function () {
  'use strict';

  var $ = function (s) { return document.querySelector(s); };

  var TA = $('#src');
  var GUT = $('#gutter');
  var SHEET = $('#liveSheet');
  var FIT = $('#viewFit');
  var SCROLL = $('#viewScroll');
  var SPLIT = $('#split');
  var NOTE = $('#previewNote');
  var MODAL = $('#modal');

  var DRAFT_KEY = 'hl2_compose_draft';
  var SHEET_W = 1240;
  var MAIL = 'qx@mcdirt.cc.cd';

  var SAMPLE = [
    '标题：板报换到第三版，粉笔灰落了一地',
    '引题：班级板报组',
    '副题：从贴纸到粉笔画，四个人用了两个中午',
    '记者：蒋秉烨',
    '日期：' + today(),
    '期号：002',
    '天气：晴　4℃ ~ 12℃',
    '农历：十月廿七',
    '',
    '中午十二点二十，后墙那块两米宽的黑板被擦了三遍。第一遍用湿抹布，第二遍等干，第三遍是李思远用手掌抹的，他说抹布上有粉笔渣。',
    '',
    '== 换了什么 ==',
    '',
    '十月的板报是贴纸拼的，边角翘起来，被值日生用透明胶粘了四次。这次决定全部用粉笔画，主题定成「期末」。',
    '',
    '四个人分了工：李思远画边框，周雨桐写字，另外两个人找资料、递粉笔。',
    '',
    '> 贴纸好看，但贴纸不是我们画的。',
    '',
    '{{编者按|这句话是周雨桐说的。她说完就把袖子挽起来了。}}',
    '',
    '----',
    '',
    '== 花了多久 ==',
    '',
    '两个中午，加起来不到九十分钟。粉笔用了十一根，其中三根断在半截。',
    '',
    "'''最难的是标题那四个字。'''写了擦、擦了写，第五遍才定下来。",
    '',
    '== 简讯 ==',
    '',
    '* 板报｜十二月主题「期末」，已换到第三版',
    '* 值周｜下周轮到本班，早上七点十分到岗',
    '* 失物｜讲台抽屉里有一副黑框眼镜，无人认领'
  ].join('\n');

  var SNIPPETS = {
    meta: '标题：\n引题：\n记者：\n日期：' + today() + '\n期号：\n\n',
    h2: '\n== 小标题 ==\n\n',
    quote: '\n> 一句可以直接引用的话\n\n',
    note: '\n{{编者按|在这里写按语}}\n\n',
    list: '\n* 第一项\n* 第二项\n\n',
    brief: '\n== 简讯 ==\n\n* 标题｜一句话内容\n* 标题｜一句话内容\n'
  };

  /* ---------------- 小工具 ---------------- */

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return String(n).length < 2 ? '0' + n : String(n); }

  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function copyText(text) {
    var ok = false;
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (!ok && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(function () { toast('全文已复制'); });
      return true;
    }
    return ok;
  }

  /* ---------------- 渲染 ---------------- */

  var rafId = 0;
  function schedule() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      render();
    });
  }

  function render() {
    var text = TA.value;
    var paper = PaperKit.parsePaper(text);
    var meta = paper.meta;

    var date = /^\d{4}-\d{2}-\d{2}$/.test(meta.date || '') ? meta.date : today();
    var issue = {
      date: date,
      issue: meta.issue || '',
      title: meta.title || '',
      kicker: meta.kicker || '',
      deck: meta.deck || '',
      author: meta.author || ''
    };

    SHEET.innerHTML = PaperKit.renderSheet(paper, issue, {});
    fit();
    count(text);
    gutter(text);
    updateNote(meta, date);
  }

  function fit() {
    var z = $('#zoomNote');
    var cs = getComputedStyle(SCROLL);
    var avail = SCROLL.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (avail <= 0) return;

    // 手机：报纸按屏幕宽度重排，看得清字；桌面：整版等比缩小，版式不变
    if (window.innerWidth < 760) {
      SHEET.style.transform = 'none';
      SHEET.style.width = '100%';
      FIT.style.width = '100%';
      FIT.style.height = 'auto';
      if (z) z.textContent = '手机版';
      return;
    }

    var s = Math.max(0.18, Math.min(1, avail / SHEET_W));
    SHEET.style.transform = 'scale(' + s + ')';
    SHEET.style.width = SHEET_W + 'px';
    if (z) z.textContent = Math.round(s * 100) + '%';
    FIT.style.width = Math.round(SHEET_W * s) + 'px';
    FIT.style.height = Math.round(SHEET.offsetHeight * s) + 'px';
  }

  function count(text) {
    var chars = text.replace(/\s/g, '').length;
    var paras = text.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length;
    $('#statText').textContent = chars + ' 字　' + paras + ' 段';
  }

  function gutter(text) {
    var n = text.split('\n').length;
    var out = [];
    for (var i = 1; i <= n; i++) out.push(i);
    GUT.innerHTML = out.join('<br>');
  }

  function updateNote(meta, date) {
    var d = PaperKit.dateParts(date);
    var bits = [];
    if (meta.issue) bits.push('第 ' + meta.issue + ' 期');
    bits.push(d.dot || date);
    NOTE.textContent = bits.join(' · ');
    $('#fileName').textContent = date + '.txt';
  }

  /* ---------------- 插入片段 ---------------- */

  function insertAtCursor(str) {
    var start = TA.selectionStart;
    var end = TA.selectionEnd;
    var val = TA.value;
    TA.value = val.slice(0, start) + str + val.slice(end);
    var pos = start + str.length;
    TA.setSelectionRange(pos, pos);
    TA.focus();
    schedule();
    stash();
  }

  function insertSnippet(kind) {
    if (kind === 'meta') {
      if (/^\s*标题[：:]/.test(TA.value)) {
        toast('报头已经有了，直接改就行');
        TA.focus();
        TA.setSelectionRange(0, 0);
        return;
      }
      TA.value = SNIPPETS.meta + TA.value;
      TA.setSelectionRange(3, 3);
      TA.focus();
      schedule();
      stash();
      toast('报头插到最前面了，接着填');
      return;
    }
    insertAtCursor(SNIPPETS[kind] || '');
  }

  /* ---------------- 草稿 ---------------- */

  var stashTimer = null;
  function stash() {
    clearTimeout(stashTimer);
    stashTimer = setTimeout(function () {
      try { localStorage.setItem(DRAFT_KEY, TA.value); } catch (e) { /* 存不下就算了 */ }
    }, 400);
  }

  function restore() {
    var saved = null;
    try { saved = localStorage.getItem(DRAFT_KEY); } catch (e) { saved = null; }
    TA.value = (saved === null) ? SAMPLE : saved;
  }

  /* ---------------- 保存与发送 ---------------- */

  function currentDate() {
    var m = /^日期[：:]\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(TA.value);
    return m ? m[1] : today();
  }

  function currentTitle() {
    var m = /^标题[：:]\s*(.+)$/m.exec(TA.value);
    return m ? m[1].trim() : '班级日报投稿';
  }

  function save() {
    var name = currentDate() + '.txt';
    var text = TA.value;

    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);

    openModal(name, text);
  }

  function openModal(name, text) {
    var chars = text.replace(/\s/g, '').length;
    var issue = (/^期号[：:]\s*(.+)$/m.exec(text) || [])[1];

    $('#modalFile').textContent = name;
    $('#modalStat').textContent = chars + ' 字' + (issue ? ' · 第 ' + issue.trim() + ' 期' : '');

    var subject = '投稿：' + currentTitle();
    var body = text;
    var full = 'mailto:' + MAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    // 太长的 mailto 会被客户端截断，超了就先给个短的，正文靠粘贴
    $('#actMail').href = full.length > 7000
      ? 'mailto:' + MAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent('（全文已复制到剪贴板，请在这里粘贴）')
      : full;

    MODAL.hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { $('#actMail').focus(); }, 40);
  }

  function closeModal() {
    MODAL.hidden = true;
    document.body.style.overflow = '';
  }

  /* ---------------- 事件 ---------------- */

  TA.addEventListener('input', function () { schedule(); stash(); });
  TA.addEventListener('scroll', function () { GUT.scrollTop = TA.scrollTop; });

  // Tab 键插入两个空格，不当焦点切换
  TA.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    insertAtCursor('  ');
  });

  document.addEventListener('click', function (e) {
    var chip = e.target.closest ? e.target.closest('.chip') : null;
    if (chip) { insertSnippet(chip.getAttribute('data-ins')); return; }
  });

  $('#btnSample').addEventListener('click', function () {
    if (TA.value.trim() && !confirm('用示例覆盖现在的内容？')) return;
    TA.value = SAMPLE;
    TA.scrollTop = 0;
    GUT.scrollTop = 0;
    schedule();
    stash();
    toast('示例已载入');
  });

  $('#btnClear').addEventListener('click', function () {
    if (!TA.value.trim()) { TA.focus(); return; }
    if (!confirm('清空现在的内容？清空后只能靠浏览器的撤销（Ctrl+Z）找回。')) return;
    TA.value = '';
    TA.focus();
    schedule();
    stash();
  });

  $('#btnSave').addEventListener('click', function () {
    if (!TA.value.trim()) { toast('还是空的，先写点什么'); TA.focus(); return; }
    save();
  });

  $('#btnClose').addEventListener('click', closeModal);

  $('#btnCopy').addEventListener('click', function () {
    toast(copyText(TA.value) ? '全文已复制' : '复制失败，手动全选复制一下');
  });

  $('#actMail').addEventListener('click', function () {
    copyText(TA.value);
    toast('全文已复制，邮件里按 Ctrl+V 粘贴');
  });

  $('#actWechat').addEventListener('click', function () {
    copyText(TA.value);
    toast('全文已复制。微信没打开的话，手动打开后粘贴发送');
    // wechat:// 不一定是微信注册的 scheme，没跳走就再试一次 weixin://
    setTimeout(function () {
      if (document.visibilityState === 'visible') {
        try { location.href = 'weixin://'; } catch (e) { /* 没有就算了 */ }
      }
    }, 700);
  });

  MODAL.addEventListener('click', function (e) {
    if (e.target === MODAL) closeModal();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !MODAL.hidden) closeModal();
  });

  /* 拖动分栏 */
  (function () {
    var divider = $('#divider');
    var dragging = false;

    function onMove(e) {
      if (!dragging) return;
      var box = SPLIT.getBoundingClientRect();
      var x = (e.touches ? e.touches[0].clientX : e.clientX) - box.left;
      var ratio = Math.min(0.78, Math.max(0.24, x / box.width));
      var edit = $('.pane--edit');
      edit.style.flexBasis = Math.round(ratio * 100) + '%';
      fit();
    }

    function stop() {
      dragging = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      fit();
    }

    divider.addEventListener('pointerdown', function (e) {
      dragging = true;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);

    // 键盘左右微调
    divider.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var edit = $('.pane--edit');
      var cur = edit.getBoundingClientRect().width / SPLIT.getBoundingClientRect().width;
      var next = Math.min(0.78, Math.max(0.24, cur + (e.key === 'ArrowRight' ? 0.03 : -0.03)));
      edit.style.flexBasis = Math.round(next * 100) + '%';
      fit();
    });
  })();

  /* 移动端 tab */
  (function () {
    var tabEdit = $('#tabEdit');
    var tabView = $('#tabView');

    function pick(name) {
      SPLIT.setAttribute('data-tab', name);
      tabEdit.classList.toggle('is-on', name === 'edit');
      tabView.classList.toggle('is-on', name === 'view');
      tabEdit.setAttribute('aria-selected', name === 'edit');
      tabView.setAttribute('aria-selected', name === 'view');
      if (name === 'view') requestAnimationFrame(fit);
    }

    tabEdit.addEventListener('click', function () { pick('edit'); });
    tabView.addEventListener('click', function () { pick('view'); });
    SPLIT.setAttribute('data-tab', 'edit');
  })();

  /* 窗口变化重新适配 */
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fit, 120);
  });

  /* 启动 */
  restore();
  render();
  requestAnimationFrame(fit);
})();
