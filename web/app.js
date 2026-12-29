'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const dialog = $('#dialog');
const query = $('#query');
const categories = $('#categories');
const cards = $('#cards');
const engines = [
  ['Google', 'google', 'https://www.google.com/search?q='],
  ['必应', 'bing', 'https://www.bing.com/search?q='],
  ['百度', 'baidu', 'https://www.baidu.com/s?wd='],
  ['站内搜索', 'search', ''],
];
const groupIcons = 'star code-xml wrench play server heart globe sparkles book-open music house folder'.split(' ');
const brands = ('github google chatgpt bilibili youtube gmail notion figma deepseek zhihu ' +
  'translate excalidraw canva claude icloud docker rust vercel mdn gitlab spotify netflix twitch ' +
  'steam douban homeassistant jellyfin nextcloud grafana router').split(' ');
const prefs = {
  get(key) { try { return localStorage.getItem('staridx.' + key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('staridx.' + key, value); } catch { /* optional */ } }
};
let theme = prefs.get('theme') === 'light' ? 'light' : 'dark';
let network = prefs.get('network') === 'lan' ? 'lan' : 'wan';
let engine = engines.find(item => item[1] === prefs.get('engine')) || engines[0];
let newTab = prefs.get('newTab') !== 'false';
let index, mode, active = 0, saving = false, toastTimer, lockTimer, deadline;
const demoKey = 'staridx.demo.1';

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
  if (glyph) b.append(icon(glyph));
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
  b.title = theme === 'dark' ? '切换浅色主题' : '切换深色主题';
  b.setAttribute('aria-label', b.title);
  b.replaceChildren(icon(theme === 'dark' ? 'sun' : 'moon'));
}
$('#theme').onclick = () => {
  theme = theme === 'dark' ? 'light' : 'dark';
  prefs.set('theme', theme);
  updateTheme();
};
updateTheme();
$('#year').textContent = new Date().getFullYear();

function closeMenus() {
  for (const b of $$('[aria-expanded="true"]')) {
    b.setAttribute('aria-expanded', 'false');
    b.nextElementSibling.hidden = true;
  }
}
function dropdown(trigger, choices, selected, change) {
  const menu = trigger.nextElementSibling;
  trigger.replaceChildren(icon(selected[1]));
  if (trigger.id !== 'engine') trigger.append(el('span', '', selected[0]));
  trigger.append(icon('chevron-down', true));
  menu.replaceChildren(...choices.map(choice => {
    const b = button(choice[0], '', () => {
      closeMenus();
      change(choice);
      trigger.focus();
    }, choice[1]);
    b.setAttribute('aria-pressed', choice[1] === selected[1]);
    if (choice[1] === selected[1]) b.append(icon('check', true));
    return b;
  }));
  trigger.onclick = () => {
    const open = menu.hidden;
    closeMenus();
    trigger.setAttribute('aria-expanded', open);
    menu.hidden = !open;
  };
}
function menus() {
  const nets = [['外网', 'globe', 'wan'], ['内网', 'network', 'lan']];
  dropdown($('.net-btn'), nets, nets.find(n => n[2] === network), n => {
    network = n[2];
    prefs.set('network', network);
    menus();
    renderCards();
    toast('已切换到' + n[0] + '模式');
  });
  dropdown($('#engine'), engines, engine, choice => {
    engine = choice;
    prefs.set('engine', engine[1]);
    menus();
  });
  $('#submit-search').title = engine[2] ? '使用 ' + engine[0] + ' 搜索' : '站内搜索';
}
document.addEventListener('click', e => { if (!e.target.closest('.dropdown')) closeMenus(); });
document.addEventListener('keydown', e => {
  if (dialog.open || !index) return;
  if (e.key === 'Escape') {
    closeMenus();
    if (document.activeElement === query) query.blur();
  }
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && document.activeElement !== query) {
    e.preventDefault();
    query.focus();
  }
});
$('#search').onsubmit = e => {
  e.preventDefault();
  const q = query.value.trim();
  if (!q) return query.focus();
  if (!engine[2]) {
    renderCards();
    $('.site[href]')?.focus();
    return;
  }
  const target = engine[2] + encodeURIComponent(q);
  if (newTab) window.open(target, '_blank', 'noopener,noreferrer');
  else location.assign(target);
};
query.oninput = renderCards;
$('#clear').onclick = () => {
  query.value = '';
  renderCards();
  query.focus();
};

function normalizeAddress(value) {
  if (!value.trim()) return '';
  let url;
  try { url = new URL(value.trim()); } catch { /* handled below */ }
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.href.length > 2048) {
    throw new Error('请填写有效的 http:// 或 https:// 网址，网址中不能包含账号密码。');
  }
  return url.href;
}

function badge(value, name) {
  const node = el('span', 'badge');
  node.setAttribute('aria-hidden', 'true');
  if (brands.includes(value)) {
    node.classList.add(value);
    node.append(icon(value));
  } else if (value.startsWith('data:image/png;base64,')) {
    const img = el('img');
    img.src = value;
    img.alt = '';
    node.classList.add('custom');
    node.append(img);
  } else {
    const text = value.startsWith('text:') ? value.slice(5) : name;
    node.textContent = [...text].slice(0, value.startsWith('text:') ? 2 : 1).join('').toUpperCase();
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
  renderCards();
}

function renderCards() {
  if (!index) return;
  const q = query.value.trim().toLowerCase();
  $('kbd').hidden = !!q;
  $('#clear').hidden = !q;
  const group = index.groups[active];
  const items = document.createDocumentFragment();
  index.groups.forEach((g, groupId) => {
    if (!q && groupId !== active) return;
    g.sites.forEach((site, siteId) => {
      if (q && ![site.name, site.description, site.url, site.lan, g.name].some(v => v.toLowerCase().includes(q))) return;
      const article = el('article', 'card');
      const link = el('a', 'site');
      const address = network === 'lan' && site.lan ? site.lan : site.url;
      if (address) {
        link.href = normalizeAddress(address);
        link.rel = 'noopener noreferrer';
        link.target = newTab ? '_blank' : '_self';
        link.title = address;
      } else {
        link.setAttribute('aria-disabled', 'true');
        link.title = '此网站仅限内网访问';
        link.onclick = () => toast('请先切换到内网模式');
      }
      const copy = el('span', 'copy');
      copy.append(el('strong', '', site.name), el('span', '', address ?
        (site.description || new URL(link.href).host) : '仅限内网'));
      link.append(badge(site.icon, site.name), copy);
      article.append(link, button('编辑 ' + site.name, 'edit', () => siteEditor(groupId, siteId), 'pen-line', true));
      items.append(article);
    });
  });
  const count = items.childElementCount;
  $('#title').replaceChildren(icon(q ? 'search' : group.icon), q ? '搜索结果 (' + count + ')' : group.name + '网站');
  cards.replaceChildren(items);
  $('#empty').hidden = count > 0;
  $('#empty').textContent = q ? '没有找到匹配的网站' : '分类为空，点击「添加网站」收藏第一个网址。';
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
  foot.append(button('取消', 'secondary', cancel), button('确认删除', 'primary', remove));
  panel.append(el('p', 'muted', '确定删除「' + label + '」吗？此操作无法撤销。'), foot);
  showDialog('确认删除', panel, cancel);
}

// Copy before editing. A rejected save never replaces the current in-memory index.
async function change(mutator, nextActive, message, after) {
  if (saving) return;
  saving = true;
  $('#content').inert = true;
  try {
    const copy = structuredClone(index);
    mutator(copy.groups);
    if (copy.groups.length > 24 || copy.groups.reduce((n,g) => n + g.sites.length, 0) > 500) {
      throw new Error('最多支持 24 个分类和 500 个网站。');
    }
    const body = JSON.stringify(copy);
    if (new Blob([body]).size > 2097152) throw new Error('导航数据超过 2 MiB，请减少自定义图片。');
    if (mode === 'demo') {
      try { sessionStorage.setItem(demoKey, body); }
      catch { throw new Error('无法写入浏览器存储，请检查可用空间或隐私设置。'); }
    } else {
      const response = await api('sites', 'PUT', body);
      copy.revision = await response.json();
    }
    index = copy;
    active = nextActive;
    query.value = '';
    render();
    if (after) after();
    else {
      dialog.close();
      categories.children[active].scrollIntoView({block:'nearest', inline:'nearest'});
      toast(message + (mode === 'demo' ? ' · 仅保留在本标签页' : ''));
    }
  } catch (error) { showError(error); }
  finally { saving = false; $('#content').inert = false; }
}

async function readIcon(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
    throw new Error('请上传 2 MiB 以内的 PNG、JPEG 或 WebP 图片。');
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

function siteEditor(groupId, siteId) {
  const group = index.groups[groupId];
  const site = group.sites[siteId];
  const form = $('#site-form').content.firstElementChild.cloneNode(true);
  const fields = form.elements;
  const sample = $('.sample', form);
  const chooser = $('.chooser', form);
  const upload = $('input[type=file]', form);
  const foot = $('.editor-foot', form);
  let value = site?.icon || '';
  fields.siteName.value = site?.name || '';
  fields.description.value = site?.description || '';
  fields.url.value = site?.url || '';
  fields.lan.value = site?.lan || '';
  index.groups.forEach(({name}, i) => fields.group.add(new Option(name, i, false, groupId === i)));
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
      b.title = id || '自动使用首字';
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
  if (site) {
    const remove = () => change(groups => groups[groupId].sites.splice(siteId, 1), groupId, '已删除网站');
    foot.append(button('删除', 'subtle danger', () => confirmDelete(site.name, remove, () => siteEditor(groupId, siteId)), 'trash'));
    for (const offset of [-1, 1]) {
      const move = () => change(groups => {
        const sites = groups[groupId].sites;
        sites.splice(siteId + offset, 0, sites.splice(siteId, 1)[0]);
      }, groupId, '已更新顺序');
      const b = button(offset < 0 ? '前移' : '后移', 'subtle', move, offset < 0 ? 'chevron-left' : 'chevron-right', true);
      b.disabled = !group.sites[siteId + offset];
      foot.append(b);
    }
  }
  const submit = el('button', 'primary', '保存');
  foot.append(el('span', 'spacer'), button('取消', 'secondary', () => dialog.close()), submit);
  form.onsubmit = e => {
    e.preventDefault();
    try {
      const entry = {
        name: fields.siteName.value.trim(), description: fields.description.value.trim(),
        url: normalizeAddress(fields.url.value), lan: normalizeAddress(fields.lan.value), icon: value
      };
      if (!entry.name) throw new Error('请填写网站名称。');
      if (!entry.url && !entry.lan) throw new Error('请至少填写一个网址。');
      const dest = Number(fields.group.value);
      change(groups => {
        if (site && dest === groupId) groups[groupId].sites[siteId] = entry;
        else {
          if (site) groups[groupId].sites.splice(siteId, 1);
          groups[dest].sites.push(entry);
        }
      }, dest, '已保存网站');
    } catch (err) { showError(err); }
  };
  showDialog(site ? '编辑网站' : '添加网站', form);
}
$('#add').onclick = () => siteEditor(active);

function editGroup(i) {
  const group = index.groups[i];
  let glyph = group?.icon || 'star';
  const form = el('form', 'editor');
  const label = el('label', '', '分类名称');
  const input = el('input');
  input.value = group?.name || '';
  input.maxLength = 12;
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
    const del = button('删除分类', 'subtle danger', () => {
      if (group.sites.length) return showError(new Error('请先移动或删除该分类中的网站。'));
      confirmDelete(group.name, () => change(groups => groups.splice(i,1), 0, '已删除分类', settings), () => editGroup(i));
    }, 'trash');
    del.disabled = index.groups.length === 1;
    foot.append(del);
  }
  foot.append(el('span', 'spacer'), button('取消', 'secondary', settings), el('button', 'primary', '保存'));
  form.append(label, el('span', 'form-label', '分类图标'), chooser, foot);
  form.onsubmit = e => {
    e.preventDefault();
    const name = input.value.trim();
    if (!name || index.groups.some((g, n) => g.name === name && n !== i)) {
      return showError(new Error('分类名称不能为空或重复。'));
    }
    change(groups => {
      if (group) Object.assign(groups[i], {name, icon:glyph});
      else groups.push({name, icon:glyph, sites:[]});
    }, group ? i : index.groups.length, '已保存分类');
  };
  showDialog(group ? '编辑分类' : '添加分类', form, settings);
}

function settings() {
  const panel = el('div');
  const label = el('label', 'option', '在新标签页中打开链接');
  const check = el('input');
  check.type = 'checkbox';
  check.checked = newTab;
  check.onchange = () => {
    newTab = check.checked;
    prefs.set('newTab', newTab);
    renderCards();
  };
  label.append(check);
  const row = el('div', 'option', '分类管理');
  row.append(button('添加分类', 'subtle', () => editGroup(), 'plus'));
  panel.append(label, row);
  index.groups.forEach(({name, icon:glyph, sites}, i) => {
    const item = el('div', 'group-item');
    item.append(icon(glyph), el('span', '', name), el('div','muted', sites.length));
    for (const offset of [-1,1]) {
      const dest = i + offset;
      const move = () => change(groups => {
        [groups[i], groups[dest]] = [groups[dest], groups[i]];
      }, active === dest ? i : (active === i ? dest : active), '已更新分类', settings);
      const b = button((offset < 0 ? '上移' : '下移') + name, '', move, offset < 0 ? 'arrow-up' : 'arrow-down', true);
      b.disabled = !index.groups[dest];
      item.append(b);
    }
    item.append(button('编辑分类 ' + name, '', () => editGroup(i), 'pen-line', true));
    panel.append(item);
  });
  const info = el('div', 'info');
  if (mode === 'demo') {
    info.append(icon('monitor'), '体验模式',
      el('p','muted','修改只保存在当前标签页，关闭后清除。请勿在体验模式保存私密网址。'),
      el('p','muted','启用私人导航时，先停止服务，在服务器运行 staridx set-password，再启动服务。Docker 用户请参阅 README。'));
  } else {
    info.append(icon('shield-check'), '私人导航',
      el('p','muted','已登录管理员，导航保存在服务器。连续 30 分钟无访问或登录满 12 小时后需要重新登录。'),
      button('退出登录', 'secondary', logout, 'log-out'));
  }
  panel.append(info);
  showDialog('导航设置', panel);
}
$('#settings').onclick = settings;

async function api(path, method = 'GET', body) {
  const response = await fetch('/api/' + path, {
    method, body, cache:'no-store', credentials:'same-origin',
    headers: method === 'GET' ? {} : {'Content-Type':'application/json', 'X-StarIdx':'1'}
  });
  if (!response.ok) {
    if (response.status === 401 && path !== 'login') {
      lock();
      throw new Error('登录已过期，请重新登录。');
    }
    const errors = {
      400:'请求格式不正确。', 401:'密码不正确，请重试。', 403:'访问来源不匹配，请检查服务器的 STARIDX_ORIGIN 设置。',
      409:'导航已在其他页面更新，请刷新后再试。', 413:'数据过大，请减少上传的图片。',
      422:'网站信息不符合要求，请检查网址和图标。', 429:'尝试过于频繁，请稍后再试。'
    };
    throw new Error(errors[response.status] || '操作失败，请检查服务器状态。');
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
  $('#reveal').replaceChildren(icon('eye'));
  $('#reveal').setAttribute('aria-label','显示密码');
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
  $('#reveal').replaceChildren(icon(hide ? 'eye' : 'eye-off'));
  $('#reveal').setAttribute('aria-label', hide ? '显示密码' : '隐藏密码');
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
    if (mode === 'locked') error.textContent = '登录未生效，请确认浏览器允许本站 Cookie。';
  } catch (err) {
    error.textContent = err.message;
    $('#password').select();
  } finally { b.disabled = false; }
};

async function start() {
  try {
    mode = await (await api('session')).text();
    if (mode === 'locked') return lock();
    if (mode === 'demo') {
      let saved;
      try { saved = JSON.parse(sessionStorage.getItem(demoKey)); } catch { /* start with samples */ }
      index = saved || await (await fetch('/defaults.json')).json();
    } else if (mode === 'private') {
      index = await (await api('sites')).json();
    } else throw new Error('服务器响应异常。');
    menus();
    render();
    const account = $('#account');
    account.hidden = false;
    account.replaceChildren(icon(mode === 'demo' ? 'monitor' : 'log-out'), mode === 'demo' ? '体验模式' : '退出登录');
    account.onclick = mode === 'demo' ? settings : logout;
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
