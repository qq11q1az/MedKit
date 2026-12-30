/* 医疗百宝箱 V11 · 应用壳：路由分发 / 顶栏 / 底部标签 / 滚动记忆 / 全局点击 */
window.App = (function () {
  var views = Object.create(null);
  var state = {};
  var topbar, view, tabbar, device;
  var scrollMemo = {};
  var currentKey = '';

  var TABS = [
    { page: 'hub', label: '速查', icon: 'search' },
    { page: 'write', label: '文书', icon: 'pen' },
    { page: 'archive', label: '病例', icon: 'folder' },
    { page: 'settings', label: '设置', icon: 'gear' },
  ];

  function register(name, fn) {
    views[name] = fn;
  }

  function syncTab(name) {
    if (!tabbar) return;
    U.qsa('.tab', tabbar).forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-page') === name);
    });
  }

  function setChrome(opt) {
    opt = opt || {};
    if (!topbar) return;
    var bare = !!opt.bare;
    view.classList.toggle('no-top', bare);
    if (bare) {
      topbar.hidden = true;
      topbar.innerHTML = '';
    } else {
      topbar.hidden = false;
      var h =
        '<div class="tb-left">' +
        (opt.back
          ? '<button class="puck small" type="button" data-back aria-label="返回">' +
            U.icon('back', 16) +
            '</button>'
          : '') +
        (opt.title ? '<div class="tb-title">' + U.esc(opt.title) + '</div>' : '') +
        '</div>';
      if (opt.right) h += '<div class="tb-right">' + opt.right + '</div>';
      topbar.innerHTML = h;
    }
    var showTab = !!opt.tab;
    tabbar.hidden = !showTab;
    view.classList.toggle('no-tab', !showTab);
    syncTab(opt.tabPage || '');
  }

  function render(route) {
    if (!view) return;
    var key = location.hash || '#/hub';
    if (currentKey) scrollMemo[currentKey] = view.scrollTop;
    G.leave();
    currentKey = key;
    const root = document.createElement('div');
    view.replaceChildren(root);
    view.scrollTop = 0;
    const fn = views[route.name] || views.hub;
    const fail = (e) => {
      if (root.isConnected)
        root.innerHTML =
          '<div class="empty">载入失败：' +
          U.esc(e.message) +
          '<br><button class="btn" data-go="#/hub">返回速查</button></div>';
      console.error(e);
    };
    try {
      Promise.resolve(fn(root, route, key)).catch(fail);
    } catch (e) {
      fail(e);
    }
    const want = scrollMemo[key] || 0;
    if (want) {
      const restore = () => {
        if (root.isConnected) view.scrollTop = want;
      };
      restore();
      const ob = new ResizeObserver(restore);
      ob.observe(root);
      const stop = () => ob.disconnect();
      for (const ev of ['pointerdown', 'touchstart', 'wheel', 'keydown'])
        view.addEventListener(ev, stop, { once: true, passive: true, signal: G.signal() });
      G.onLeave(stop);
      setTimeout(stop, 1500);
    }
  }

  function buildTabs() {
    tabbar.innerHTML = TABS.map(function (t) {
      return (
        '<button class="tab" type="button" data-page="' +
        t.page +
        '" data-go="#/' +
        t.page +
        '" aria-label="' +
        t.label +
        '">' +
        U.icon(t.icon, 19) +
        '<span>' +
        t.label +
        '</span></button>'
      );
    }).join('');
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var back = t.closest('[data-back]');
    if (back) {
      Router.back();
      return;
    }
    var fs = t.closest('[data-focus-search]');
    if (fs) {
      var i = document.getElementById('hubQ');
      if (i) {
        i.focus();
        try {
          i.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch (er) {}
      }
      return;
    }
    var go = t.closest('[data-go]');
    if (go) {
      var href = go.getAttribute('data-go');
      if (!href) return;
      if (location.hash === href || (location.hash === '' && href === '#/hub')) {
        Router.refresh();
      } else Router.go(href);
    }
  }

  function boot() {
    topbar = document.getElementById('topbar');
    view = document.getElementById('view');
    tabbar = document.getElementById('tabbar');
    device = document.getElementById('device');
    Store.load();
    G.init();
    buildTabs();
    document.addEventListener('click', onClick);
    Router.start(render);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return { register: register, setChrome: setChrome, state: state };
})();

window.__mbBack=()=>{
  const poster=document.querySelector('.poster');
  if(poster){poster.click();return true}
  const m=document.getElementById('modal');
  if(!m.hidden){(m.querySelector('[data-act="cancel"], [data-do="close"]')||m).click();return true}
  const q=document.getElementById('hubQ');
  if(q){if(!q.value)return false;q.value='';q.dispatchEvent(new Event('input'));q.blur();return true}
  Router.back();return true;
};
