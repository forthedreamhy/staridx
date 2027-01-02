'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const dialog = $('#dialog');
const query = $('#query');
const categories = $('#categories');
const cards = $('#cards');

const messages = {
  zh: {
    pageTitle: 'StarIdx · 网址导航',
    brandHome: 'StarIdx 首页',
    switchNetwork: '切换内外网',
    netWan: '外网',
    netLan: '内网',
    switchedNetwork: '已切换到{mode}模式',
    switchLangLabel: 'Switch to English',
    switchLangShort: 'EN',
    themeToLight: '切换浅色主题',
    themeToDark: '切换深色主题',
    settings: '导航设置',
    loginTitle: '登录 StarIdx',
    loginSubtitle: '输入管理员密码，访问你的私人导航。',
    adminPassword: '管理员密码',
    passwordPlaceholder: '请输入密码',
    showPassword: '显示密码',
    hidePassword: '隐藏密码',
    loginButton: '登录',
    chooseEngine: '选择搜索引擎',
    engineLocal: '站内搜索',
    engineLocalDesc: '筛选当前导航中的全部网站',
    builtIn: '内置',
    searchEngines: '搜索引擎',
    manageEngines: '管理搜索引擎',
    manageEnginesCount: '管理 ({count})',
    addEngine: '添加搜索引擎',
    editEngine: '编辑搜索引擎',
    engineName: '搜索引擎名称',
    engineNamePlaceholder: '例如 DuckDuckGo',
    engineUrl: '搜索网址',
    engineUrlHint: '关键词会附加在网址末尾，也可用 {q} 或 %s 指定位置（可省略 https://）。',
    engineIcon: '搜索引擎图标',
    engineSaved: '已保存搜索引擎',
    engineDeleted: '已删除搜索引擎',
    engineUpdated: '已更新搜索引擎',
    searchWith: '使用 {engine} 搜索',
    searchPlaceholder: '搜索网站或输入关键词',
    clearSearch: '清空搜索',
    search: '搜索',
    categoriesAria: '网站分类',
    addSite: '添加网站',
    editSite: '编辑网站',
    reload: '重新加载',
    close: '关闭',
    siteName: '网站名称',
    siteNamePlaceholder: '例如 GitHub',
    siteGroup: '所属分类',
    siteDesc: '网站描述',
    siteDescPlaceholder: '简单介绍一下这个网站（选填）',
    wanUrl: '外网网址',
    lanUrl: '内网网址',
    urlHint: '至少填写一个网址（可省略 http:// 或 https://）。未填内网网址时，内网模式使用外网网址。',
    siteIcon: '网站图标',
    iconLibrary: '图标库',
    uploadImage: '上传图片',
    textIconAria: '文字或表情图标',
    textIconPlaceholder: '文字或表情',
    autoInitial: '自动使用首字',
    lanOnlyTitle: '此网站仅限内网访问',
    lanOnlyToast: '请先切换到内网模式',
    lanOnlySub: '仅限内网',
    editItem: '编辑 {name}',
    deleteItem: '删除 {name}',
    searchResults: '搜索结果 ({count})',
    groupHeading: '{name}网站',
    emptySearch: '没有找到匹配的网站',
    emptyGroup: '分类为空，点击「添加网站」收藏第一个网址。',
    cancel: '取消',
    save: '保存',
    delete: '删除',
    confirmDeleteTitle: '确认删除',
    confirmDeleteButton: '确认删除',
    confirmDeleteBody: '确定删除「{label}」吗？此操作无法撤销。',
    moveLeft: '前移',
    moveRight: '后移',
    siteDeleted: '已删除网站',
    orderUpdated: '已更新顺序',
    siteSaved: '已保存网站',
    groupName: '分类名称',
    groupIcon: '分类图标',
    addGroup: '添加分类',
    editGroup: '编辑分类',
    deleteGroup: '删除分类',
    groupDeleted: '已删除分类',
    groupSaved: '已保存分类',
    groupUpdated: '已更新分类',
    moveUp: '上移 {name}',
    moveDown: '下移 {name}',
    editGroupAria: '编辑分类 {name}',
    language: '界面语言',
    langZh: '简体中文',
    langEn: 'English',
    openInNewTab: '在新标签页中打开链接',
    manageGroups: '分类管理',
    backup: '数据备份',
    exportBackup: '导出',
    importBackup: '导入',
    backupExported: '已导出备份',
    backupImported: '已导入备份',
    confirmImportTitle: '确认导入备份',
    confirmImportButton: '确认导入',
    confirmImportBody: '确定导入包含 {groups} 个分类、{sites} 个网站、{engines} 个搜索引擎的备份吗？当前导航配置将被替换。',
    demoMode: '体验模式',
    demoNotice1: '修改只保存在当前标签页，关闭后清除。请勿在体验模式保存私密网址。',
    demoNotice2: '启用私人导航时，先停止服务，在服务器运行 staridx set-password，再启动服务。Docker 用户请参阅 README。',
    privateMode: '私人导航',
    privateNotice: '已登录管理员，导航保存在服务器。连续 30 分钟无访问或登录满 12 小时后需要重新登录。',
    logout: '退出登录',
    demoSavedSuffix: ' · 仅保留在本标签页',
    errInvalidUrl: '请填写有效的 http:// 或 https:// 网址，网址中不能包含账号密码。',
    errLimits: '最多支持 24 个分类、500 个网站和 20 个搜索引擎。',
    errTooLarge: '导航数据超过 2 MiB，请减少自定义图片。',
    errStorage: '无法写入浏览器存储，请检查可用空间或隐私设置。',
    errIconFile: '请上传 2 MiB 以内的 PNG、JPEG 或 WebP 图片。',
    errBackupFile: '无效的备份文件，请选择 2 MiB 以内的 StarIdx JSON 文件。',
    errMissingName: '请填写网站名称。',
    errMissingUrl: '请至少填写一个网址。',
    errMissingEngineUrl: '请填写搜索网址。',
    errEngineName: '搜索引擎名称不能为空或重复。',
    errGroupNotEmpty: '请先移动或删除该分类中的网站。',
    errGroupName: '分类名称不能为空或重复。',
    errSessionExpired: '登录已过期，请重新登录。',
    errNetwork: '无法连接到服务器，请检查网络或服务状态。',
    err400: '请求格式不正确。',
    err401: '密码不正确，请重试。',
    err403: '访问来源不匹配，请检查服务器的 STARIDX_ORIGIN 设置。',
    err409: '导航已在其他页面更新，请刷新后再试。',
    err413: '数据过大，请减少上传的图片。',
    err422: '配置数据不符合要求，请检查网址和图标。',
    err429: '尝试过于频繁，请稍后再试。',
    errRequestFailed: '操作失败，请检查服务器状态。',
    errCookieBlocked: '登录未生效，请确认浏览器允许本站 Cookie。',
    errBadServer: '服务器响应异常。',
  },
  en: {
    pageTitle: 'StarIdx · Bookmark Dashboard',
    brandHome: 'StarIdx Home',
    switchNetwork: 'Switch network mode',
    netWan: 'WAN',
    netLan: 'LAN',
    switchedNetwork: 'Switched to {mode} mode',
    switchLangLabel: '切换到简体中文',
    switchLangShort: '中',
    themeToLight: 'Switch to light theme',
    themeToDark: 'Switch to dark theme',
    settings: 'Settings',
    loginTitle: 'Sign in to StarIdx',
    loginSubtitle: 'Enter the admin password to access your private dashboard.',
    adminPassword: 'Admin password',
    passwordPlaceholder: 'Enter password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    loginButton: 'Sign in',
    chooseEngine: 'Choose search engine',
    engineLocal: 'Local search',
    engineLocalDesc: 'Filter all bookmarks on this dashboard',
    builtIn: 'Built-in',
    searchEngines: 'Search engines',
    manageEngines: 'Manage engines',
    manageEnginesCount: 'Manage ({count})',
    addEngine: 'Add engine',
    editEngine: 'Edit engine',
    engineName: 'Engine name',
    engineNamePlaceholder: 'e.g. DuckDuckGo',
    engineUrl: 'Search URL',
    engineUrlHint: 'Query is appended at the end, or use {q} / %s as placeholder (https:// is added if omitted).',
    engineIcon: 'Engine icon',
    engineSaved: 'Search engine saved',
    engineDeleted: 'Search engine deleted',
    engineUpdated: 'Search engines updated',
    searchWith: 'Search with {engine}',
    searchPlaceholder: 'Search sites or the web',
    clearSearch: 'Clear search',
    search: 'Search',
    categoriesAria: 'Categories',
    addSite: 'Add site',
    editSite: 'Edit site',
    reload: 'Reload',
    close: 'Close',
    siteName: 'Site name',
    siteNamePlaceholder: 'e.g. GitHub',
    siteGroup: 'Category',
    siteDesc: 'Description',
    siteDescPlaceholder: 'Short description (optional)',
    wanUrl: 'WAN URL',
    lanUrl: 'LAN URL',
    urlHint: 'Enter at least one URL (http:// or https:// is added automatically if omitted). LAN mode falls back to WAN URL.',
    siteIcon: 'Icon',
    iconLibrary: 'Icons',
    uploadImage: 'Upload',
    textIconAria: 'Text or emoji icon',
    textIconPlaceholder: 'Text or emoji',
    autoInitial: 'Auto initial',
    lanOnlyTitle: 'This site is only accessible on LAN',
    lanOnlyToast: 'Switch to LAN mode first',
    lanOnlySub: 'LAN only',
    editItem: 'Edit {name}',
    deleteItem: 'Delete {name}',
    searchResults: 'Search results ({count})',
    groupHeading: '{name}',
    emptySearch: 'No matching sites found',
    emptyGroup: 'This category is empty. Click "Add site" to save your first bookmark.',
    cancel: 'Cancel',
    save: 'Save',
    delete: 'Delete',
    confirmDeleteTitle: 'Confirm deletion',
    confirmDeleteButton: 'Confirm delete',
    confirmDeleteBody: 'Delete "{label}"? This action cannot be undone.',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    siteDeleted: 'Site deleted',
    orderUpdated: 'Order updated',
    siteSaved: 'Site saved',
    groupName: 'Category name',
    groupIcon: 'Category icon',
    addGroup: 'Add category',
    editGroup: 'Edit category',
    deleteGroup: 'Delete category',
    groupDeleted: 'Category deleted',
    groupSaved: 'Category saved',
    groupUpdated: 'Category updated',
    moveUp: 'Move {name} up',
    moveDown: 'Move {name} down',
    editGroupAria: 'Edit category {name}',
    language: 'Language',
    langZh: '简体中文',
    langEn: 'English',
    openInNewTab: 'Open links in a new tab',
    manageGroups: 'Categories',
    backup: 'Backup',
    exportBackup: 'Export',
    importBackup: 'Import',
    backupExported: 'Backup exported',
    backupImported: 'Backup imported',
    confirmImportTitle: 'Confirm import',
    confirmImportButton: 'Import',
    confirmImportBody: 'Import backup with {groups} categories, {sites} sites, and {engines} search engines? Current data will be replaced.',
    demoMode: 'Demo mode',
    demoNotice1: 'Changes stay in this tab only and clear when closed. Do not save private URLs in demo mode.',
    demoNotice2: 'To enable private mode, stop the server, run staridx set-password on the host, then start it again. Docker users can see the README.',
    privateMode: 'Private mode',
    privateNotice: 'Signed in as admin. Bookmarks are saved on the server. Sessions expire after 30 minutes of inactivity or 12 hours total.',
    logout: 'Sign out',
    demoSavedSuffix: ' · Saved in this tab only',
    errInvalidUrl: 'Enter a valid http:// or https:// URL without credentials.',
    errLimits: 'Up to 24 categories, 500 sites, and 20 search engines are supported.',
    errTooLarge: 'Bookmark data exceeds 2 MiB. Reduce custom images.',
    errStorage: 'Unable to write to browser storage. Check available space or privacy settings.',
    errIconFile: 'Upload a PNG, JPEG, or WebP image up to 2 MiB.',
    errBackupFile: 'Invalid backup file. Choose a StarIdx JSON file up to 2 MiB.',
    errMissingName: 'Enter a site name.',
    errMissingUrl: 'Enter at least one URL.',
    errMissingEngineUrl: 'Enter a search URL.',
    errEngineName: 'Engine name cannot be empty or duplicated.',
    errGroupNotEmpty: 'Move or delete all sites in this category first.',
    errGroupName: 'Category name cannot be empty or duplicated.',
    errSessionExpired: 'Session expired. Please sign in again.',
    errNetwork: 'Unable to reach the server. Check your connection or server status.',
    err400: 'Invalid request format.',
    err401: 'Incorrect password. Please try again.',
    err403: "Origin mismatch. Check the server's STARIDX_ORIGIN setting.",
    err409: 'Bookmarks were updated elsewhere. Reload and try again.',
    err413: 'Payload is too large. Reduce uploaded images.',
    err422: 'Invalid data. Check URLs and icons.',
    err429: 'Too many attempts. Please try again later.',
    errRequestFailed: 'Request failed. Check the server status.',
    errCookieBlocked: 'Sign-in did not persist. Make sure cookies are enabled for this site.',
    errBadServer: 'Unexpected server response.',
  },
};

const groupIcons = 'star code-xml wrench play server heart globe sparkles book-open music house folder'.split(' ');
const groupIconSet = new Set(groupIcons);
const brands = ('github google chatgpt bilibili youtube gmail notion figma deepseek zhihu ' +
  'translate excalidraw canva claude icloud docker rust vercel mdn gitlab spotify netflix twitch ' +
  'steam douban homeassistant jellyfin nextcloud grafana router').split(' ');
const brandSet = new Set(brands);
const rawEngineIcons = new Set(['google', 'bing', 'baidu', 'search', 'globe', 'sparkles']);
const enginePickerIcons = ('google bing baidu globe search sparkles github youtube bilibili zhihu ' +
  'douban translate mdn docker rust gitlab chatgpt claude deepseek steam spotify').split(' ');
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}) : null;
const prefs = {
  get(key) { try { return localStorage.getItem('staridx.' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('staridx.' + key, value); } catch { /* optional */ } }
};

function defaultEnginesFor(targetLang = lang) {
  return targetLang === 'en'
    ? [
        {name: 'Google', url: 'https://www.google.com/search?q=', icon: 'google'},
        {name: 'Bing', url: 'https://www.bing.com/search?q=', icon: 'bing'},
        {name: 'Baidu', url: 'https://www.baidu.com/s?wd=', icon: 'baidu'},
      ]
    : [
        {name: '谷歌', url: 'https://www.google.com/search?q=', icon: 'google'},
        {name: '必应', url: 'https://www.bing.com/search?q=', icon: 'bing'},
        {name: '百度', url: 'https://www.baidu.com/s?wd=', icon: 'baidu'},
      ];
}

function detectLang() {
  const saved = prefs.get('lang');
  if (saved === 'zh' || saved === 'en') return saved;
  const list = navigator.languages?.length ? navigator.languages : [navigator.language || ''];
  for (const item of list) {
    const lower = String(item).toLowerCase();
    if (lower.startsWith('zh')) return 'zh';
    if (lower.startsWith('en')) return 'en';
  }
  return 'en';
}

let lang = detectLang();
let theme = prefs.get('theme') === 'light' ? 'light' : 'dark';
let network = prefs.get('network') === 'lan' ? 'lan' : 'wan';
let engineKey = prefs.get('engine') || '';
let newTab = prefs.get('newTab') !== 'false';
let index, prepared = [], mode, active = 0, saving = false, toastTimer, lockTimer, deadline, demoEdited = false;
const demoKey = 'staridx.demo.1';

function t(key, vars) {
  let text = messages[lang][key] ?? messages.zh[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll('{' + k + '}', String(v));
  }
  return text;
}

function graphemes(text) {
  return segmenter ? [...segmenter.segment(text)].map(s => s.segment) : [...text];
}

function allEngines() {
  const configured = (index?.engines || []).map((e, idx) => ({
    name: e.name, url: e.url, icon: e.icon, key: e.url, idx, local: false,
  }));
  configured.push({
    name: t('engineLocal'), url: '', icon: 'search', key: 'local', idx: -1, local: true,
  });
  return configured;
}

function currentEngine() {
  const list = allEngines();
  if (engineKey === 'local' || engineKey === 'search') return list[list.length - 1];
  return list.find(e => !e.local && (e.key === engineKey || (e.icon && e.icon === engineKey))) || list[0];
}

function buildSearchUrl(template, q) {
  const encoded = encodeURIComponent(q);
  if (template.includes('{q}') || template.includes('%s')) {
    return template.replaceAll('{q}', encoded).replaceAll('%s', encoded);
  }
  return template + encoded;
}

function applyI18n(root = document) {
  for (const node of $$('[data-i18n]', root)) node.textContent = t(node.dataset.i18n);
  for (const node of $$('[data-i18n-placeholder]', root)) node.placeholder = t(node.dataset.i18nPlaceholder);
  for (const node of $$('[data-i18n-title]', root)) node.title = t(node.dataset.i18nTitle);
  for (const node of $$('[data-i18n-aria]', root)) node.setAttribute('aria-label', t(node.dataset.i18nAria));
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name, small = false) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '/icons.svg#' + name);
  svg.setAttribute('class', 'ico' + (small ? ' small' : ''));
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function button(label, className, handler, glyph, iconOnly = false) {
  const b = el('button', className);
  b.type = 'button';
  if (glyph) b.append(typeof glyph === 'string' ? icon(glyph) : glyph);
  if (iconOnly) {
    b.title = label;
    b.setAttribute('aria-label', label);
  } else b.append(label);
  b.onclick = handler;
  return b;
}

function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 2600);
}

function updateTheme() {
  document.documentElement.dataset.theme = theme;
  const b = $('#theme');
  b.title = theme === 'dark' ? t('themeToLight') : t('themeToDark');
  b.setAttribute('aria-label', b.title);
  b.replaceChildren(icon(theme === 'dark' ? 'sun' : 'moon'));
}

function updateLangButton() {
  const b = $('#lang');
  b.textContent = t('switchLangShort');
  b.title = t('switchLangLabel');
  b.setAttribute('aria-label', b.title);
}

function updateReveal() {
  const shown = $('#password').type === 'text';
  $('#reveal').replaceChildren(icon(shown ? 'eye-off' : 'eye'));
  $('#reveal').setAttribute('aria-label', shown ? t('hidePassword') : t('showPassword'));
}

function updateAccount() {
  const account = $('#account');
  if (mode !== 'demo' && mode !== 'private') return;
  account.hidden = false;
  account.replaceChildren(icon(mode === 'demo' ? 'monitor' : 'log-out'), mode === 'demo' ? t('demoMode') : t('logout'));
  account.onclick = mode === 'demo' ? settings : logout;
}

async function loadDefaults(targetLang = lang) {
  let response;
  try {
    response = await fetch(targetLang === 'en' ? '/defaults.en.json' : '/defaults.json');
  } catch {
    throw new Error(t('errNetwork'));
  }
  if (!response.ok) throw new Error(t('errRequestFailed'));
  return response.json();
}

function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = t('pageTitle');
  applyI18n(document);
  updateLangButton();
  updateTheme();
  updateReveal();
  updateAccount();
  if (index) {
    menus();
    renderCards();
  }
}

async function setLang(next, { persist = true, reopenSettings = false } = {}) {
  lang = next === 'en' ? 'en' : 'zh';
  if (persist) prefs.set('lang', lang);
  applyLang();
  if (reopenSettings && dialog.open) settings();
  if (mode === 'demo' && !demoEdited) {
    const requested = lang;
    try {
      const nextIndex = await loadDefaults(requested);
      if (lang === requested && mode === 'demo' && !demoEdited) {
        setIndex(nextIndex);
        active = Math.min(active, Math.max(0, index.groups.length - 1));
        render();
        menus();
        if (reopenSettings && dialog.open) settings();
      }
    } catch { /* keep current demo data */ }
  }
}

$('#lang').onclick = () => setLang(lang === 'zh' ? 'en' : 'zh');
$('#theme').onclick = () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  prefs.set('theme', theme);
  updateTheme();
};
applyLang();
$('#year').textContent = new Date().getFullYear();

function closeMenus(restoreFocus = false) {
  let trigger = null;
  for (const b of $$('[aria-expanded="true"]')) {
    trigger = b;
    b.setAttribute('aria-expanded', 'false');
    b.nextElementSibling.hidden = true;
  }
  if (restoreFocus && trigger) trigger.focus();
  return !!trigger;
}

function bindMenuKeyNav(menu) {
  menu.onkeydown = e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = $$('button', menu);
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    const next = (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  };
}

function dropdown(trigger, choices, selected, changeFn) {
  const menu = trigger.nextElementSibling;
  trigger.replaceChildren(icon(selected[1]), el('span', '', selected[0]), icon('chevron-down', true));
  menu.replaceChildren(...choices.map(choice => {
    const b = button(choice[0], '', () => {
      closeMenus();
      changeFn(choice);
      trigger.focus();
    }, choice[1]);
    b.setAttribute('aria-pressed', choice[1] === selected[1]);
    if (choice[1] === selected[1]) b.append(icon('check', true));
    return b;
  }));
  bindMenuKeyNav(menu);
  trigger.onclick = () => {
    const open = menu.hidden;
    closeMenus();
    trigger.setAttribute('aria-expanded', open);
    menu.hidden = !open;
  };
}

function engineVisual(engine) {
  if (engine.local) return icon('search');
  if (rawEngineIcons.has(engine.icon)) return icon(engine.icon);
  const node = badge(engine.icon, engine.name);
  node.classList.add('engine-badge');
  return node;
}

function renderEngineMenu() {
  const trigger = $('#engine');
  const menu = $('#engine-menu');
  const list = allEngines();
  const selected = currentEngine();
  trigger.replaceChildren(engineVisual(selected), icon('chevron-down', true));
  const items = list.map(choice => {
    const b = button(choice.name, '', () => {
      closeMenus();
      engineKey = choice.key;
      prefs.set('engine', engineKey);
      renderEngineMenu();
      trigger.focus();
    }, engineVisual(choice));
    b.setAttribute('aria-pressed', choice.key === selected.key);
    if (choice.key === selected.key) b.append(icon('check', true));
    return b;
  });
  const sep = el('div', 'menu-sep');
  sep.setAttribute('role', 'separator');
  const manage = button(t('manageEngines'), 'menu-manage', () => {
    closeMenus();
    manageEngines();
  }, 'settings');
  menu.replaceChildren(...items, sep, manage);
  bindMenuKeyNav(menu);
  trigger.onclick = () => {
    const open = menu.hidden;
    closeMenus();
    trigger.setAttribute('aria-expanded', open);
    menu.hidden = !open;
  };
  $('#submit-search').title = selected.local ? t('engineLocal') : t('searchWith', {engine: selected.name});
}

function menus() {
  const nets = [[t('netWan'), 'globe', 'wan'], [t('netLan'), 'network', 'lan']];
  dropdown($('.net-btn'), nets, nets.find(n => n[2] === network), n => {
    network = n[2];
    prefs.set('network', network);
    menus();
    renderCards();
    toast(t('switchedNetwork', {mode: n[0]}));
  });
  renderEngineMenu();
}

document.addEventListener('click', e => { if (!e.target.closest('.dropdown')) closeMenus(); });
document.addEventListener('keydown', e => {
  if (dialog.open || !index) return;
  if (e.key === 'Escape') {
    if (closeMenus(true)) return;
    if (document.activeElement === query) {
      if (query.value) {
        query.value = '';
        renderCards();
      } else {
        query.blur();
      }
    }
    return;
  }
  if (
    e.key === '/' &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    document.activeElement !== query &&
    !e.target.closest('input, textarea, select, [contenteditable]')
  ) {
    e.preventDefault();
    query.focus();
  }
});
query.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') {
    const first = $('.site[href]');
    if (first) {
      e.preventDefault();
      first.focus();
    }
  }
});
$('#search').onsubmit = e => {
  e.preventDefault();
  const q = query.value.trim();
  if (!q) return query.focus();
  const engine = currentEngine();
  if (engine.local) {
    renderCards();
    $('.site[href]')?.focus();
    return;
  }
  const target = buildSearchUrl(engine.url, q);
  if (newTab) window.open(target, '_blank', 'noopener,noreferrer');
  else location.assign(target);
};
query.oninput = renderCards;
$('#clear').onclick = () => {
  query.value = '';
  renderCards();
  query.focus();
};

function hasImplicitHost(value) {
  if (value.startsWith('//')) return false;
  if (/^https?:\/\//i.test(value)) return false;
  if (/^\[[0-9a-fA-F:]+\](:\d+)?(\/|$|\?|#)/.test(value)) return true;
  if (/^(localhost|[^/:?#\s]+\.[^/:?#\s]+)(:\d+)?(\/|$|\?|#)/i.test(value)) return true;
  return !value.includes(':');
}

function normalizeAddress(value, defaultProtocol = '') {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const candidate = defaultProtocol && hasImplicitHost(trimmed) ? defaultProtocol + '//' + trimmed : trimmed;
  let url;
  try { url = new URL(candidate); } catch { /* handled below */ }
  if (
    !url ||
    !['https:', 'http:'].includes(url.protocol) ||
    !url.hostname ||
    url.hostname.includes('%') ||
    url.username ||
    url.password ||
    url.href.length > 2048 ||
    /[\s\\]/.test(url.href)
  ) {
    throw new Error(t('errInvalidUrl'));
  }
  return url.href;
}

function normalizeSearchUrl(value) {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(t('errMissingEngineUrl'));
  const qTok = '__STARIDX_Q__';
  const sTok = '__STARIDX_S__';
  const replaced = trimmed.replaceAll('{q}', qTok).replaceAll('%s', sTok);
  const normalized = normalizeAddress(replaced, 'https:');
  const restored = normalized.replaceAll(qTok, '{q}').replaceAll(sTok, '%s');
  if (restored.length > 2048 || /[\s\\]/.test(restored)) {
    throw new Error(t('errInvalidUrl'));
  }
  return restored;
}

function safeParsed(address) {
  if (!address) return null;
  try {
    const href = normalizeAddress(address);
    return {href, host: new URL(href).host};
  } catch {
    return null;
  }
}

function setIndex(next) {
  if (!Array.isArray(next.engines)) next.engines = defaultEnginesFor();
  index = next;
  prepared = index.groups.map((g, groupId) => ({
    group: g,
    groupId,
    sites: g.sites.map((site, siteId) => ({
      site,
      siteId,
      wan: safeParsed(site.url),
      lan: safeParsed(site.lan),
      haystack: [site.name, site.description, site.url, site.lan, g.name].join('\0').toLowerCase(),
    })),
  }));
}

function validIcon(value) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('text:')) {
    const text = value.slice(5);
    return !!text.trim() && [...text].length <= 8 && !/[\x00-\x1f\x7f]/.test(text);
  }
  if (value.startsWith('data:image/png;base64,')) {
    return value.startsWith('data:image/png;base64,iVBORw0KGgo') && value.length <= 56022;
  }
  return value.length <= 32 && /^[a-z0-9-]*$/.test(value);
}

function sanitizeIndex(raw, fallbackEngines = null) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.groups)) return null;
  if (raw.groups.length < 1 || raw.groups.length > 24) return null;
  let engines;
  if (raw.engines === undefined) {
    engines = fallbackEngines ? structuredClone(fallbackEngines) : defaultEnginesFor();
  } else {
    if (!Array.isArray(raw.engines) || raw.engines.length > 20) return null;
    engines = [];
    const seenEngines = new Set();
    for (const e of raw.engines) {
      if (!e || typeof e !== 'object' || typeof e.name !== 'string' || typeof e.url !== 'string' || typeof e.icon !== 'string') {
        return null;
      }
      const name = e.name.trim();
      if (!name || [...name].length > 24 || /[\x00-\x1f\x7f]/.test(name) || seenEngines.has(name) || !validIcon(e.icon)) {
        return null;
      }
      let url;
      try { url = normalizeSearchUrl(e.url); } catch { return null; }
      seenEngines.add(name);
      engines.push({name, url, icon: e.icon});
    }
  }
  let totalSites = 0;
  const seenNames = new Set();
  const groups = [];
  for (const g of raw.groups) {
    if (!g || typeof g !== 'object' || typeof g.name !== 'string' || typeof g.icon !== 'string' || !Array.isArray(g.sites)) {
      return null;
    }
    const name = g.name.trim();
    if (!name || [...name].length > 24 || /[\x00-\x1f\x7f]/.test(name) || seenNames.has(name) || !groupIconSet.has(g.icon)) {
      return null;
    }
    seenNames.add(name);
    const sites = [];
    for (const s of g.sites) {
      totalSites++;
      if (totalSites > 500 || !s || typeof s !== 'object') return null;
      if (typeof s.name !== 'string' || typeof s.description !== 'string' || typeof s.url !== 'string' || typeof s.lan !== 'string' || typeof s.icon !== 'string') {
        return null;
      }
      const siteName = s.name.trim();
      const desc = s.description.trim();
      if (!siteName || [...siteName].length > 50 || /[\x00-\x1f\x7f]/.test(siteName)) return null;
      if (desc && ([...desc].length > 100 || /[\x00-\x1f\x7f]/.test(desc))) return null;
      let url, lan;
      try {
        url = normalizeAddress(s.url);
        lan = normalizeAddress(s.lan);
      } catch {
        return null;
      }
      if ((!url && !lan) || !validIcon(s.icon)) return null;
      sites.push({name: siteName, description: desc, url, lan, icon: s.icon});
    }
    groups.push({name, icon: g.icon, sites});
  }
  return {engines, groups, totalSites};
}

function badge(value, name) {
  const node = el('span', 'badge');
  node.setAttribute('aria-hidden', 'true');
  if (brandSet.has(value) || rawEngineIcons.has(value)) {
    node.classList.add(value);
    node.append(icon(value));
  } else if (value.startsWith('data:image/png;base64,')) {
    const img = el('img');
    img.src = value;
    img.alt = '';
    img.decoding = 'async';
    img.loading = 'lazy';
    node.classList.add('custom');
    node.append(img);
  } else {
    const text = value.startsWith('text:') ? value.slice(5) : name;
    node.textContent = graphemes(text).slice(0, value.startsWith('text:') ? 2 : 1).join('').toUpperCase();
  }
  return node;
}

function render() {
  const scroll = categories.scrollLeft;
  categories.replaceChildren(...index.groups.map((group, i) => {
    const tab = button(group.name, '', () => {
      active = i;
      query.value = '';
      render();
      categories.children[active].scrollIntoView({block:'nearest', inline:'nearest'});
    }, group.icon);
    tab.setAttribute('aria-pressed', i === active);
    return tab;
  }));
  categories.scrollLeft = scroll;
  $('#add-group').disabled = index.groups.length >= 24;
  renderCards();
}

function renderCards() {
  if (!index) return;
  const q = query.value.trim().toLowerCase();
  $('kbd').hidden = !!q;
  $('#clear').hidden = !q;
  const group = index.groups[active];
  const items = document.createDocumentFragment();
  for (const entry of prepared) {
    if (!q && entry.groupId !== active) continue;
    for (const item of entry.sites) {
      if (q && !item.haystack.includes(q)) continue;
      const {site, siteId} = item;
      const article = el('article', 'card');
      const link = el('a', 'site');
      const target = network === 'lan' && item.lan ? item.lan : item.wan;
      if (target) {
        link.href = target.href;
        link.rel = 'noopener noreferrer';
        link.target = newTab ? '_blank' : '_self';
        link.title = target.href;
      } else {
        link.setAttribute('aria-disabled', 'true');
        link.title = t('lanOnlyTitle');
        link.onclick = () => toast(t('lanOnlyToast'));
      }
      const copy = el('span', 'copy');
      copy.append(el('strong', '', site.name), el('span', '', target ?
        (site.description || target.host) : t('lanOnlySub')));
      link.append(badge(site.icon, site.name), copy);
      article.append(link, button(t('editItem', {name: site.name}), 'edit', () => siteEditor(entry.groupId, siteId), 'pen-line', true));
      items.append(article);
    }
  }
  const count = items.childElementCount;
  $('#title').replaceChildren(
    icon(q ? 'search' : group.icon),
    q ? t('searchResults', {count}) : t('groupHeading', {name: group.name})
  );
  const editGroupBtn = $('#edit-group');
  editGroupBtn.hidden = !!q;
  if (!q) {
    const label = t('editGroupAria', {name: group.name});
    editGroupBtn.title = label;
    editGroupBtn.setAttribute('aria-label', label);
  }
  cards.replaceChildren(items);
  $('#empty').hidden = count > 0;
  $('#empty').textContent = q ? t('emptySearch') : t('emptyGroup');
}

function showDialog(title, content, cancel = null) {
  $('#dialog-title').textContent = title;
  $('#content').replaceChildren(content);
  $('#dialog-error').textContent = '';
  dialog.oncancel = e => {
    e.preventDefault();
    if (!saving) cancel ? cancel() : dialog.close();
  };
  $('#close').onclick = () => { if (!saving) cancel ? cancel() : dialog.close(); };
  if (!dialog.open) dialog.showModal();
  else $('[autofocus]', dialog)?.focus();
  dialog.scrollTop = 0;
}
dialog.onclick = e => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
    $('#close').click();
  }
};
function showError(err) {
  $('#dialog-error').textContent = err.message;
  $('#dialog-error').scrollIntoView({block:'nearest'});
}
function confirmDelete(label, remove, cancel) {
  const panel = el('div');
  const foot = el('div', 'editor-foot');
  foot.append(button(t('cancel'), 'secondary', cancel), button(t('confirmDeleteButton'), 'primary', remove));
  panel.append(el('p', 'muted', t('confirmDeleteBody', {label})), foot);
  showDialog(t('confirmDeleteTitle'), panel, cancel);
}

// Copy before editing. A rejected save never replaces the current in-memory index.
async function change(mutator, nextActive, message, after) {
  if (saving) return;
  saving = true;
  $('#content').inert = true;
  try {
    const copy = structuredClone(index);
    mutator(copy);
    if (
      copy.groups.length > 24 ||
      copy.groups.reduce((n, g) => n + g.sites.length, 0) > 500 ||
      copy.engines.length > 20
    ) {
      throw new Error(t('errLimits'));
    }
    const body = JSON.stringify(copy);
    if (new Blob([body]).size > 2097152) throw new Error(t('errTooLarge'));
    if (mode === 'demo') {
      try { sessionStorage.setItem(demoKey, body); }
      catch { throw new Error(t('errStorage')); }
      demoEdited = true;
    } else {
      const response = await api('sites', 'PUT', body);
      copy.revision = await response.json();
    }
    setIndex(copy);
    active = Math.min(nextActive, Math.max(0, index.groups.length - 1));
    query.value = '';
    menus();
    render();
    if (after) after();
    else {
      dialog.close();
      categories.children[active]?.scrollIntoView({block:'nearest', inline:'nearest'});
      toast(message + (mode === 'demo' ? t('demoSavedSuffix') : ''));
    }
  } catch (error) { showError(error); }
  finally { saving = false; $('#content').inert = false; }
}

async function readIcon(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error(t('errIconFile'));
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = el('canvas');
    canvas.width = canvas.height = 96;
    const scale = 96 / Math.max(image.width, image.height);
    const w = image.width * scale, h = image.height * scale;
    canvas.getContext('2d').drawImage(image, (96 - w) / 2, (96 - h) / 2, w, h);
    return canvas.toDataURL('image/png');
  } finally { image.close(); }
}

function siteEditor(groupId, siteId, draft = null, focusDir = 0) {
  const group = index.groups[groupId];
  const site = group.sites[siteId];
  const source = draft || site;
  const form = $('#site-form').content.firstElementChild.cloneNode(true);
  applyI18n(form);
  const fields = form.elements;
  const sample = $('.sample', form);
  const chooser = $('.chooser', form);
  const upload = $('input[type=file]', form);
  const foot = $('.editor-foot', form);
  let value = source?.icon || '';
  fields.siteName.value = source?.name || '';
  fields.description.value = source?.description || '';
  fields.url.value = source?.url || '';
  fields.lan.value = source?.lan || '';
  const selectedGroup = draft ? draft.group : groupId;
  index.groups.forEach(({name}, i) => fields.group.add(new Option(name, i, false, selectedGroup === i)));
  function selectIcon(next) {
    value = next;
    fields.textIcon.value = next.startsWith('text:') ? next.slice(5) : '';
    sample.replaceChildren(badge(value, fields.siteName.value || 'S'));
    chooser.hidden = true;
  }
  selectIcon(value);
  fields.siteName.oninput = () => { if (!value) selectIcon(''); };
  fields.textIcon.oninput = () => {
    const text = fields.textIcon.value.trim();
    value = text ? 'text:' + text : '';
    sample.replaceChildren(badge(value, fields.siteName.value || 'S'));
  };
  $('.pick', form).onclick = () => {
    chooser.hidden = !chooser.hidden;
    chooser.replaceChildren(...['', ...brands].map(id => {
      const b = button('', '', () => selectIcon(id));
      b.title = id || t('autoInitial');
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', id === value);
      b.append(badge(id, fields.siteName.value || 'S'));
      return b;
    }));
  };
  $('.upload', form).onclick = () => upload.click();
  upload.onchange = async () => {
    if (!upload.files.length) return;
    submit.disabled = true;
    $('#dialog-error').textContent = '';
    try { selectIcon(await readIcon(upload.files[0])); }
    catch (err) { showError(err); }
    finally { upload.value = ''; submit.disabled = false; }
  };
  const moveButtons = {};
  if (site) {
    const remove = () => change(copy => copy.groups[groupId].sites.splice(siteId, 1), groupId, t('siteDeleted'));
    foot.append(button(t('delete'), 'subtle danger', () => confirmDelete(site.name, remove, () => siteEditor(groupId, siteId, draft)), 'trash'));
    for (const offset of [-1, 1]) {
      const move = () => {
        const nextDraft = {
          name: fields.siteName.value,
          description: fields.description.value,
          url: fields.url.value,
          lan: fields.lan.value,
          group: Number(fields.group.value),
          icon: value,
        };
        change(copy => {
          const sites = copy.groups[groupId].sites;
          sites.splice(siteId + offset, 0, sites.splice(siteId, 1)[0]);
        }, groupId, t('orderUpdated'), () => {
          toast(t('orderUpdated') + (mode === 'demo' ? t('demoSavedSuffix') : ''));
          siteEditor(groupId, siteId + offset, nextDraft, offset);
        });
      };
      const b = button(offset < 0 ? t('moveLeft') : t('moveRight'), 'subtle', move, offset < 0 ? 'chevron-left' : 'chevron-right', true);
      b.disabled = !group.sites[siteId + offset];
      moveButtons[offset] = b;
      foot.append(b);
    }
  }
  const submit = el('button', 'primary', t('save'));
  foot.append(el('span', 'spacer'), button(t('cancel'), 'secondary', () => dialog.close()), submit);
  form.onsubmit = e => {
    e.preventDefault();
    try {
      const entry = {
        name: fields.siteName.value.trim(), description: fields.description.value.trim(),
        url: normalizeAddress(fields.url.value, 'https:'), lan: normalizeAddress(fields.lan.value, 'http:'), icon: value
      };
      if (!entry.name) throw new Error(t('errMissingName'));
      if (!entry.url && !entry.lan) throw new Error(t('errMissingUrl'));
      const dest = Number(fields.group.value);
      change(copy => {
        if (site && dest === groupId) copy.groups[groupId].sites[siteId] = entry;
        else {
          if (site) copy.groups[groupId].sites.splice(siteId, 1);
          copy.groups[dest].sites.push(entry);
        }
      }, dest, t('siteSaved'));
    } catch (err) { showError(err); }
  };
  showDialog(site ? t('editSite') : t('addSite'), form);
  if (focusDir) {
    const targetBtn = !moveButtons[focusDir]?.disabled ? moveButtons[focusDir] : moveButtons[-focusDir];
    if (targetBtn && !targetBtn.disabled) targetBtn.focus();
  }
}
$('#add').onclick = () => siteEditor(active);
$('#add-group').onclick = () => editGroup(undefined, () => dialog.close());
$('#edit-group').onclick = () => editGroup(active, () => dialog.close());

function editEngine(i, returnTo = manageEngines) {
  const engine = index.engines[i];
  const form = $('#engine-form').content.firstElementChild.cloneNode(true);
  applyI18n(form);
  const fields = form.elements;
  const sample = $('.sample', form);
  const chooser = $('.chooser', form);
  const upload = $('input[type=file]', form);
  const foot = $('.editor-foot', form);
  let value = engine?.icon || '';
  fields.engineName.value = engine?.name || '';
  fields.engineUrl.value = engine?.url || '';
  function selectIcon(next) {
    value = next;
    fields.textIcon.value = next.startsWith('text:') ? next.slice(5) : '';
    sample.replaceChildren(badge(value, fields.engineName.value || 'S'));
    chooser.hidden = true;
  }
  selectIcon(value);
  fields.engineName.oninput = () => { if (!value) selectIcon(''); };
  fields.textIcon.oninput = () => {
    const text = fields.textIcon.value.trim();
    value = text ? 'text:' + text : '';
    sample.replaceChildren(badge(value, fields.engineName.value || 'S'));
  };
  $('.pick', form).onclick = () => {
    chooser.hidden = !chooser.hidden;
    chooser.replaceChildren(...['', ...enginePickerIcons].map(id => {
      const b = button('', '', () => selectIcon(id));
      b.title = id || t('autoInitial');
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', id === value);
      b.append(badge(id, fields.engineName.value || 'S'));
      return b;
    }));
  };
  $('.upload', form).onclick = () => upload.click();
  upload.onchange = async () => {
    if (!upload.files.length) return;
    submit.disabled = true;
    $('#dialog-error').textContent = '';
    try { selectIcon(await readIcon(upload.files[0])); }
    catch (err) { showError(err); }
    finally { upload.value = ''; submit.disabled = false; }
  };
  if (engine) {
    const remove = () => change(
      copy => copy.engines.splice(i, 1),
      active,
      t('engineDeleted'),
      () => {
        toast(t('engineDeleted') + (mode === 'demo' ? t('demoSavedSuffix') : ''));
        returnTo();
      }
    );
    foot.append(button(t('delete'), 'subtle danger', () => confirmDelete(engine.name, remove, () => editEngine(i, returnTo)), 'trash'));
  }
  const submit = el('button', 'primary', t('save'));
  foot.append(el('span', 'spacer'), button(t('cancel'), 'secondary', returnTo), submit);
  form.onsubmit = e => {
    e.preventDefault();
    try {
      const name = fields.engineName.value.trim();
      if (!name || index.engines.some((item, n) => item.name === name && n !== i)) {
        throw new Error(t('errEngineName'));
      }
      const url = normalizeSearchUrl(fields.engineUrl.value);
      const entry = {name, url, icon: value};
      change(copy => {
        if (engine) copy.engines[i] = entry;
        else copy.engines.push(entry);
      }, active, t('engineSaved'), () => {
        if (engine && engineKey === engine.url) {
          engineKey = entry.url;
          prefs.set('engine', engineKey);
          renderEngineMenu();
        }
        toast(t('engineSaved') + (mode === 'demo' ? t('demoSavedSuffix') : ''));
        returnTo();
      });
    } catch (err) { showError(err); }
  };
  showDialog(engine ? t('editEngine') : t('addEngine'), form, returnTo);
}

function manageEngines(returnTo = null) {
  const reopen = () => manageEngines(returnTo);
  const panel = el('div');
  const head = el('div', 'option', t('searchEngines'));
  const addBtn = button(t('addEngine'), 'subtle', () => editEngine(undefined, reopen), 'plus');
  addBtn.disabled = index.engines.length >= 20;
  head.append(addBtn);
  panel.append(head);

  index.engines.forEach((engine, i) => {
    const item = el('div', 'group-item');
    const meta = el('div', 'item-meta');
    let host = engine.url;
    try { host = new URL(engine.url.replaceAll('{q}', 'q').replaceAll('%s', 'q')).host; } catch { /* keep raw */ }
    meta.append(el('span', '', engine.name), el('small', 'muted', host));
    item.append(engineVisual(engine), meta);
    for (const offset of [-1, 1]) {
      const dest = i + offset;
      const move = () => change(copy => {
        [copy.engines[i], copy.engines[dest]] = [copy.engines[dest], copy.engines[i]];
      }, active, t('engineUpdated'), reopen);
      const b = button(t(offset < 0 ? 'moveUp' : 'moveDown', {name: engine.name}), '', move, offset < 0 ? 'arrow-up' : 'arrow-down', true);
      b.disabled = !index.engines[dest];
      item.append(b);
    }
    item.append(
      button(t('editItem', {name: engine.name}), '', () => editEngine(i, reopen), 'pen-line', true),
      button(t('deleteItem', {name: engine.name}), 'danger', () => confirmDelete(
        engine.name,
        () => change(copy => copy.engines.splice(i, 1), active, t('engineDeleted'), () => {
          toast(t('engineDeleted') + (mode === 'demo' ? t('demoSavedSuffix') : ''));
          reopen();
        }),
        reopen
      ), 'trash', true)
    );
    panel.append(item);
  });

  // Built-in local search row (always present, cannot be deleted).
  const localItem = el('div', 'group-item');
  const localMeta = el('div', 'item-meta');
  localMeta.append(el('span', '', t('engineLocal')), el('small', 'muted', t('engineLocalDesc')));
  localItem.append(icon('search'), localMeta, el('span', 'pill-tag', t('builtIn')));
  panel.append(localItem);

  showDialog(t('manageEngines'), panel, returnTo);
}

function editGroup(i, returnTo = settings) {
  const group = index.groups[i];
  let glyph = group?.icon || 'star';
  const form = el('form', 'editor');
  const label = el('label', '', t('groupName'));
  const input = el('input');
  input.value = group?.name || '';
  input.maxLength = 24;
  input.required = true;
  input.autofocus = true;
  label.append(input);
  const chooser = el('div', 'chooser');
  for (const id of groupIcons) {
    const b = button(id, '', () => {
      glyph = id;
      for (const item of chooser.children) item.setAttribute('aria-pressed', b === item);
    }, id, true);
    b.setAttribute('aria-pressed', id === glyph);
    chooser.append(b);
  }
  const foot = el('div', 'editor-foot');
  if (group) {
    const del = button(t('deleteGroup'), 'subtle danger', () => {
      if (group.sites.length) return showError(new Error(t('errGroupNotEmpty')));
      const afterDelete = returnTo === settings ? settings : null;
      confirmDelete(
        group.name,
        () => change(copy => copy.groups.splice(i, 1), 0, t('groupDeleted'), afterDelete),
        () => editGroup(i, returnTo)
      );
    }, 'trash');
    del.disabled = index.groups.length === 1;
    foot.append(del);
  }
  foot.append(el('span', 'spacer'), button(t('cancel'), 'secondary', returnTo), el('button', 'primary', t('save')));
  form.append(label, el('span', 'form-label', t('groupIcon')), chooser, foot);
  form.onsubmit = e => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name || index.groups.some((g, n) => g.name === name && n !== i)) {
      return showError(new Error(t('errGroupName')));
    }
    change(copy => {
      if (group) Object.assign(copy.groups[i], {name, icon:glyph});
      else copy.groups.push({name, icon:glyph, sites:[]});
    }, group ? i : index.groups.length, t('groupSaved'));
  };
  showDialog(group ? t('editGroup') : t('addGroup'), form, returnTo);
}

function exportBackup() {
  const payload = JSON.stringify({revision: 0, engines: index.engines, groups: index.groups}, null, 2);
  const blob = new Blob([payload], {type: 'application/json'});
  const href = URL.createObjectURL(blob);
  const a = el('a');
  a.href = href;
  a.download = 'staridx-bookmarks-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  toast(t('backupExported'));
}

async function importBackup(file) {
  if (!file || file.size > 2097152) throw new Error(t('errBackupFile'));
  let parsed;
  try { parsed = JSON.parse(await file.text()); } catch { throw new Error(t('errBackupFile')); }
  const cleaned = sanitizeIndex(parsed, index.engines);
  if (!cleaned) throw new Error(t('errBackupFile'));
  const panel = el('div');
  const foot = el('div', 'editor-foot');
  const apply = () => change(copy => {
    copy.engines = cleaned.engines;
    copy.groups = cleaned.groups;
  }, 0, t('backupImported'));
  foot.append(button(t('cancel'), 'secondary', settings), button(t('confirmImportButton'), 'primary', apply));
  panel.append(el('p', 'muted', t('confirmImportBody', {
    groups: cleaned.groups.length,
    sites: cleaned.totalSites,
    engines: cleaned.engines.length,
  })), foot);
  showDialog(t('confirmImportTitle'), panel, settings);
}

function settings() {
  const panel = el('div');
  const langRow = el('div', 'option', t('language'));
  const langSwitch = el('div', 'lang-switch');
  for (const [code, labelKey] of [['zh', 'langZh'], ['en', 'langEn']]) {
    const b = button(t(labelKey), '', () => setLang(code, {reopenSettings: true}));
    b.setAttribute('aria-pressed', lang === code);
    langSwitch.append(b);
  }
  langRow.append(langSwitch);

  const label = el('label', 'option', t('openInNewTab'));
  const check = el('input');
  check.type = 'checkbox';
  check.checked = newTab;
  check.onchange = () => {
    newTab = check.checked;
    prefs.set('newTab', newTab);
    renderCards();
  };
  label.append(check);

  const engineRow = el('div', 'option', t('searchEngines'));
  engineRow.append(button(t('manageEnginesCount', {count: index.engines.length + 1}), 'subtle', () => manageEngines(settings), 'search'));

  const backupRow = el('div', 'option', t('backup'));
  const backupActions = el('div', 'backup-actions');
  const fileInput = el('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.hidden = true;
  fileInput.onchange = async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    $('#dialog-error').textContent = '';
    try { await importBackup(file); }
    catch (err) { showError(err); }
  };
  backupActions.append(
    button(t('exportBackup'), 'subtle', exportBackup, 'file-down'),
    button(t('importBackup'), 'subtle', () => fileInput.click(), 'file-up'),
    fileInput
  );
  backupRow.append(backupActions);

  const row = el('div', 'option', t('manageGroups'));
  const addGroupBtn = button(t('addGroup'), 'subtle', () => editGroup(undefined, settings), 'plus');
  addGroupBtn.disabled = index.groups.length >= 24;
  row.append(addGroupBtn);
  panel.append(langRow, label, engineRow, backupRow, row);
  index.groups.forEach(({name, icon:glyph, sites}, i) => {
    const item = el('div', 'group-item');
    item.append(icon(glyph), el('span', '', name), el('div','muted', sites.length));
    for (const offset of [-1,1]) {
      const dest = i + offset;
      const move = () => change(copy => {
        [copy.groups[i], copy.groups[dest]] = [copy.groups[dest], copy.groups[i]];
      }, active === dest ? i : (active === i ? dest : active), t('groupUpdated'), settings);
      const b = button(t(offset < 0 ? 'moveUp' : 'moveDown', {name}), '', move, offset < 0 ? 'arrow-up' : 'arrow-down', true);
      b.disabled = !index.groups[dest];
      item.append(b);
    }
    item.append(button(t('editGroupAria', {name}), '', () => editGroup(i, settings), 'pen-line', true));
    panel.append(item);
  });
  const info = el('div', 'info');
  if (mode === 'demo') {
    info.append(icon('monitor'), t('demoMode'),
      el('p','muted', t('demoNotice1')),
      el('p','muted', t('demoNotice2')));
  } else {
    info.append(icon('shield-check'), t('privateMode'),
      el('p','muted', t('privateNotice')),
      button(t('logout'), 'secondary', logout, 'log-out'));
  }
  panel.append(info);
  showDialog(t('settings'), panel);
}
$('#settings').onclick = settings;

async function api(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch('/api/' + path, {
      method, body, cache:'no-store', credentials:'same-origin',
      headers: method === 'GET' ? {} : {'Content-Type':'application/json', 'X-StarIdx':'1'}
    });
  } catch {
    throw new Error(t('errNetwork'));
  }
  if (!response.ok) {
    if (response.status === 401 && path !== 'login') {
      lock();
      throw new Error(t('errSessionExpired'));
    }
    const errors = {
      400: t('err400'), 401: t('err401'), 403: t('err403'),
      409: t('err409'), 413: t('err413'),
      422: t('err422'), 429: t('err429')
    };
    throw new Error(errors[response.status] || t('errRequestFailed'));
  }
  const seconds = Number(response.headers.get('x-session-seconds'));
  if (seconds) {
    clearTimeout(lockTimer);
    deadline = Date.now() + seconds * 1000;
    lockTimer = setTimeout(lock, seconds * 1000);
  }
  return response;
}

function lock() {
  clearTimeout(lockTimer);
  deadline = null;
  index = null;
  prepared = [];
  mode = 'locked';
  active = 0;
  query.value = '';
  dialog.close();
  closeMenus();
  for (const node of [cards,categories,$('#content'),$('#title')]) node.replaceChildren();
  $('#dashboard').hidden = $('#network').hidden = $('#settings').hidden = true;
  $('#account').hidden = true;
  $('#login').hidden = false;
  $('#password').value = '';
  $('#password').type = 'password';
  updateReveal();
  $('#password').focus({preventScroll:true});
}

async function logout() {
  try {
    await api('logout','POST','{}');
    lock();
    prefs.set('signedOut', Date.now());
  } catch (err) { dialog.open ? showError(err) : toast(err.message); }
}
window.addEventListener('storage', e => {
  if (e.key === 'staridx.signedOut' && mode === 'private') lock();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && deadline && Date.now() >= deadline) lock();
});
window.addEventListener('pagehide', () => { if (mode === 'private') lock(); });
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
$('#reveal').onclick = () => {
  const hide = $('#password').type === 'text';
  $('#password').type = hide ? 'password' : 'text';
  updateReveal();
};
$('#login-form').onsubmit = async e => {
  e.preventDefault();
  const b = $('#login-form .primary');
  const error = $('#login-form .error');
  b.disabled = true;
  error.textContent = '';
  try {
    await api('login', 'POST', JSON.stringify({password:$('#password').value}));
    $('#password').value = '';
    await start();
    if (mode === 'locked') error.textContent = t('errCookieBlocked');
  } catch (err) {
    error.textContent = err.message;
    $('#password').select();
  } finally { b.disabled = false; }
};

async function start() {
  try {
    const sessionRes = await api('session');
    const serverLang = sessionRes.headers.get('x-default-lang');
    if (!prefs.get('lang') && (serverLang === 'zh' || serverLang === 'en') && serverLang !== lang) {
      lang = serverLang;
      applyLang();
    }
    mode = await sessionRes.text();
    if (mode === 'locked') return lock();
    if (mode === 'demo') {
      let saved;
      try {
        const parsed = JSON.parse(sessionStorage.getItem(demoKey));
        const cleaned = sanitizeIndex(parsed);
        if (cleaned) saved = {revision: 0, engines: cleaned.engines, groups: cleaned.groups};
      } catch { /* start with samples */ }
      demoEdited = !!saved;
      setIndex(saved || await loadDefaults());
    } else if (mode === 'private') {
      setIndex(await (await api('sites')).json());
    } else throw new Error(t('errBadServer'));
    menus();
    render();
    updateAccount();
    $('#dashboard').hidden = $('#network').hidden = $('#settings').hidden = false;
    $('#login').hidden = true;
  } catch (err) {
    $('#fault').hidden = false;
    $('#fault p').textContent = err.message;
    $('#login').hidden = true;
  }
}
$('#retry').onclick = () => location.reload();
start();
