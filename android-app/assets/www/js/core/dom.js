/* 医疗百宝箱 V11 · DOM / 图标 / 提示 / 弹窗 基础工具 */
window.U = (function () {
  var ICONS = {
    clipboard:
      '<rect x="4" y="4" width="16" height="18" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M12 10v7m-3.5-3.5h7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    back: '<path d="M15 5 8 12l7 7"/>',
    chev: '<path d="M9 5l7 7-7 7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    pen: '<path d="M4 20h4l10-10a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5z"/><path d="M13.5 6.5 17.5 10.5"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    layers:
      '<path d="M12 3 3 8l9 5 9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5" opacity=".45"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.5 2.5a7.6 7.6 0 0 0-2.6 1.5l-2.3-.9-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.6 1.5l.5 2.5h4l.5-2.5a7.6 7.6 0 0 0 2.6-1.5l2.3.9 2-3.4z"/>',
    pill: '<rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M8.6 8.6l6.8 6.8"/>',
    steth:
      '<path d="M5 4v5a4 4 0 0 0 8 0V4"/><path d="M9 13v2a5 5 0 0 0 10 0v-2"/><circle cx="19" cy="9" r="2"/>',
    activity: '<path d="M3 12h4l2.2-6 4 12 2.2-6H21"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M8.5 12h1M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    heart:
      '<path d="M12 20s-7.5-4.6-7.5-9.6A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 3.1C19.5 15.4 12 20 12 20z"/>',
    star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.8 1-5.9L3.5 9.8l5.9-.8z"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-8A2.5 2.5 0 0 0 3 6.5v8A2.5 2.5 0 0 0 5.5 17H8"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.6" r=".8" fill="currentColor" stroke="none"/>',
    download: '<path d="M12 4v11M7.5 11 12 15.5 16.5 11"/><path d="M5 19.5h14"/>',
    upload: '<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5"/><path d="M5 19.5h14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6"/><path d="M20 5v6h-6"/>',
    eye: '<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    shield:
      '<path d="M12 3 5 5.8v5.7c0 4.2 3 7.6 7 9.5 4-1.9 7-5.3 7-9.5V5.8z"/><path d="m9 12 2.2 2.2L15.2 10"/>',
    clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.5V12l3 1.8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7L11.3 7"/><path d="M14 10a4 4 0 0 0-5.7 0l-2.6 2.6a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>',
    spark: '<path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9z"/>',
  };

  function icon(name, size) {
    var s = size || 20;
    return (
      '<svg viewBox="0 0 24 24" width="' +
      s +
      '" height="' +
      s +
      '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (ICONS[name] || '') +
      '</svg>'
    );
  }
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }
  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function space(s) {
    return String(s == null ? '' : s).replace(/\u3000+/g, ' · ');
  }
  function debounce(fn, ms) {
    var t = 0;
    return function () {
      var self = this,
        args = arguments;
      clearTimeout(t);
      t = setTimeout(function () {
        fn.apply(self, args);
      }, ms || 160);
    };
  }
  function highlight(text, q) {
    var s = String(text == null ? '' : text);
    if (!q) return esc(s);
    var ql = String(q).toLowerCase(),
      sl = s.toLowerCase();
    var out = '',
      i = 0,
      n = ql.length;
    while (n > 0) {
      var k = sl.indexOf(ql, i);
      if (k < 0) break;
      out += esc(s.slice(i, k)) + '<mark class="hl">' + esc(s.slice(k, k + n)) + '</mark>';
      i = k + n;
    }
    return out + esc(s.slice(i));
  }

  var toastTimer = 0;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = String(msg || '');
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('on');
    }, 2400);
  }
  function copy(text, okMsg) {
    var t = String(text == null ? '' : text);
    function done(ok) {
      toast(ok ? okMsg || '已复制' : '复制失败，请长按手动复制');
    }
    if (navigator.clipboard && window.isSecureContext !== false) {
      navigator.clipboard.writeText(t).then(
        function () {
          done(true);
        },
        function () {
          fallback();
        },
      );
    } else {
      fallback();
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = t;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        done(!!ok);
      } catch (e) {
        done(false);
      }
    }
  }

  /* 弹层确认：U.confirm({title, text, ok, cancel, danger}) -> Promise<boolean> */
  function confirm(opt) {
    opt = opt || {};
    return new Promise(function (resolve) {
      var modal = document.getElementById('modal');
      if (!modal) {
        resolve(window.confirm((opt.title ? opt.title + '\n' : '') + (opt.text || '')));
        return;
      }
      modal.innerHTML =
        '<div class="sheet" role="dialog" aria-modal="true">' +
        '<h3>' +
        esc(opt.title || '确认操作') +
        '</h3>' +
        '<p>' +
        esc(opt.text || '') +
        '</p>' +
        '<div class="row"><button class="btn" data-act="cancel">' +
        esc(opt.cancel || '取消') +
        '</button>' +
        '<button class="btn ' +
        (opt.danger ? 'danger' : 'primary') +
        '" data-act="ok">' +
        esc(opt.ok || '确定') +
        '</button></div></div>';
      modal.hidden = false;
      modal.classList.add('on');
      function close(v) {
        modal.classList.remove('on');
        modal.hidden = true;
        modal.innerHTML = '';
        modal.onclick = null;
        resolve(v);
      }
      modal.onclick = function (e) {
        if (e.target === modal) return close(false);
        var act = e.target.closest && e.target.closest('[data-act]');
        if (act) close(act.getAttribute('data-act') === 'ok');
      };
    });
  }

  return {
    icon: icon,
    esc: esc,
    qs: qs,
    qsa: qsa,
    fmt: fmt,
    space: space,
    debounce: debounce,
    highlight: highlight,
    toast: toast,
    copy: copy,
    confirm: confirm,
  };
})();
