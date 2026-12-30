/* 医疗百宝箱 V11.0 · 本地存储（兼容旧键 g7.config；新 UI 偏好单独放 g7_ui） */
window.Store = (function () {
  var SET_KEY = 'g7.config';
  var UI_KEY = 'g7_ui';
  var RECENT_KEY = 'g7_recent';

  const DEEPSEEK_MODEL = 'deepseek-flash';
  const deepseekModels = [DEEPSEEK_MODEL, 'deepseek-v4-pro'];
  function migrateModel(s) {
    if (s.apiVendor==='deepseek' && !deepseekModels.includes(s.apiModel)) s.apiModel=DEEPSEEK_MODEL;
  }
  var DEFAULTS = {
    theme: 'light',
    fontSize: 1,
    apiEnabled: false,
    apiVendor: 'deepseek',
    apiEndpoint: '',
    apiKey: '',
    apiModel: DEEPSEEK_MODEL,
    aiProxy: '',
    aiProxyAuto: true,
    aiStyle: 'medical',
    aiMaxTokens: 8000,
    aiTimeoutSec: 60,
    aiTemperature: 0.25,
    aiStream: true,
    apiTestOk: false,
    apiTestMsg: '',
    apiTestAt: 0,
  };
  var UI_DEFAULT = { theme: 'aurora', font: 'md' };
  function normTheme(t) {
    if (t === 'soft' || t === 'graphite') return 'soft';
    if (t === 'woodland') return 'woodland';
    return 'aurora';
  }
  var THEME_COLOR = { aurora: '#3b4bb8', woodland: '#3f7e6a', soft: '#f6f7f9' };
  var THEME_NAME = { aurora: '极光雾玻璃', woodland: '森系雾玻璃', soft: '轻透柔光玻璃' };
  var settings = Object.assign({}, DEFAULTS);
  var ui = Object.assign({}, UI_DEFAULT);

  var VENDORS = [
    {
      id: 'deepseek',
      name: 'DeepSeek',
      ico: '🐳',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      models: deepseekModels,
      keyUrl: 'https://platform.deepseek.com/api_keys',
    },
    {
      id: 'qwen',
      name: '通义千问',
      ico: '☁️',
      endpoint: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      models: ['qwen-max', 'qwen-plus', 'qwen-turbo', 'qwen-long'],
      keyUrl: 'https://dashscope.console.aliyun.com/apiKey',
    },
    {
      id: 'zhipu',
      name: '智谱GLM',
      ico: '🧠',
      endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      models: ['glm-4-plus', 'glm-4-air', 'glm-4-flash'],
      keyUrl: 'https://open.bigmodel.cn/usercenter/apikeys',
    },
    {
      id: 'kimi',
      name: 'Kimi',
      ico: '🌙',
      endpoint: 'https://api.moonshot.cn/v1/chat/completions',
      models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
      keyUrl: 'https://platform.moonshot.cn/console/api-keys',
    },
    {
      id: 'ernie',
      name: '百度文心',
      ico: '🔷',
      endpoint: 'https://qianfan.baidubce.com/v2/chat/completions',
      models: ['ernie-4.0-turbo-8k', 'ernie-3.5-8k', 'ernie-speed-8k'],
      keyUrl: 'https://console.bce.baidu.com/qianfan/',
    },
    {
      id: 'spark',
      name: '讯飞星火',
      ico: '✨',
      endpoint: 'https://spark-api-open.xf-yun.com/v1/chat/completions',
      models: ['generalv3.5', '4.0Ultra', 'lite'],
      keyUrl: 'https://console.xfyun.cn/services/cbm',
    },
    {
      id: 'openai',
      name: 'OpenAI',
      ico: '🤖',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'],
      keyUrl: 'https://platform.openai.com/api-keys',
    },
    {
      id: 'ollama',
      name: '本地Ollama',
      ico: '💻',
      endpoint: 'http://localhost:11434/v1/chat/completions',
      models: ['qwen2.5:7b', 'qwen2.5:14b', 'llama3.1:8b', 'deepseek-r1:7b'],
      keyUrl: 'https://ollama.com/download',
    },
    { id: 'custom', name: '自定义', ico: '⚙️', endpoint: '', models: [], keyUrl: '' },
  ];

  function readJSON(key, def) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return def;
      var v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : def;
    } catch (e) {
      return def;
    }
  }
  function writeJSON(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      toastErr('本机存储写入失败：' + (e && e.message ? e.message : e));
      return false;
    }
  }
  function toastErr(m) {
    try {
      if (window.U && U.toast) U.toast(m);
    } catch (e) {}
  }

  function load() {
    var raw = readJSON(SET_KEY, {});
    settings = Object.assign({}, DEFAULTS, raw);
    const oldModel=settings.apiModel;
    migrateModel(settings);
    if(!settings.apiEndpoint && !Object.hasOwn(raw,'apiEndpoint'))
      settings.apiEndpoint=VENDORS.find(v=>v.id===settings.apiVendor)?.endpoint||'';
    settings.apiEnabled=!!String(settings.apiKey||'').trim()||settings.apiVendor==='ollama';
    if(settings.apiEnabled){
      try{Assistant.check(settings)}catch{settings.apiEnabled=false}
    }
    if(!settings.apiEnabled||oldModel!==settings.apiModel)
      Object.assign(settings,{apiTestOk:false,apiTestMsg:'',apiTestAt:0});
    ui = Object.assign({}, UI_DEFAULT, readJSON(UI_KEY, {}));
    ui.theme = normTheme(ui.theme);
    applyUI();
    return settings;
  }
  function get() {
    return settings;
  }
  function saveSettings(patch) {
    var previous = settings;
    settings = Object.assign({}, settings, patch || {});
    migrateModel(settings);
    const stored=Object.assign({},settings);
    if (writeJSON(SET_KEY, stored)) return true;
    settings = previous;
    return false;
  }
  function getUI() {
    return ui;
  }
  function saveUI(patch) {
    var next = Object.assign({}, ui, patch || {});
    if (!writeJSON(UI_KEY, next)) return false;
    ui = next;
    applyUI();
    return true;
  }
  function applyUI() {
    var de = document.documentElement;
    ui.theme = normTheme(ui.theme);
    de.setAttribute('data-theme', ui.theme);
    de.setAttribute('data-font', ['sm', 'md', 'lg', 'xl'].indexOf(ui.font) >= 0 ? ui.font : 'md');
    G.appearance(ui);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[ui.theme] || '#3b4bb8');
  }
  function recent() {
    var r = readJSON(RECENT_KEY, []);
    return Array.isArray(r) ? r : [];
  }
  function pushRecent(item) {
    if (!item || item.k == null || !item.t) return;
    var list = recent().filter(function (x) {
      return !(x.t === item.t && x.k === String(item.k));
    });
    list.unshift({ t: item.t, k: String(item.k), n: item.n || '', s: item.s || '', ts: Date.now() });
    if (list.length > 12) list.length = 12;
    writeJSON(RECENT_KEY, list);
  }
  function clearRecent() {
    writeJSON(RECENT_KEY, []);
  }

  return {
    VENDORS: VENDORS,
    SET_KEY: SET_KEY,
    UI_KEY: UI_KEY,
    RECENT_KEY: RECENT_KEY,
    THEME_NAME: THEME_NAME,
    DEFAULTS: DEFAULTS,
    load: load,
    get: get,
    saveSettings: saveSettings,
    getUI: getUI,
    saveUI: saveUI,
    applyUI: applyUI,
    recent: recent,
    pushRecent: pushRecent,
    clearRecent: clearRecent,
  };
})();
