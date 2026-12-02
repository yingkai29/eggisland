(() => {
  const channel = 'egg-island:loading';
  const origin = location.origin;
  const bypass = new URLSearchParams(location.search).get('loader') === 'off';
  let overlay = null;
  let state = null;
  let mounted = false;
  const locked = [];

  function send(type, detail = {}) {
    const target = overlay ? overlay.contentWindow : window.parent;
    if (target && target !== window) target.postMessage({channel, type, ...detail}, origin);
  }

  function settle(type) {
    if (state) return;
    state = type;
    if (!overlay || mounted) send(type);
    window.eggIslandLoading = undefined;
  }

  if (bypass && window.parent === window) return;
  window.eggIslandLoading = { ready: () => settle('ready'), failed: () => settle('failed') };
  if (bypass) {
    send('progress', {value: 12, stage: '正在读取场景…'});
    return;
  }

  overlay = document.createElement('iframe');
  overlay.title = '重返蛋岛加载页';
  Object.assign(overlay.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%', border: '0',
    zIndex: '2147483647', background: '#080909'
  });
  const challenge = setTimeout(() => {
    if (!mounted) dismiss();
  }, 8000);
  function dismiss() {
    clearTimeout(challenge);
    overlay.remove();
    for (const element of locked) element.inert = false;
  }
  window.addEventListener('message', event => {
    if (event.origin !== origin || event.source !== overlay.contentWindow ||
        event.data?.channel !== channel) return;
    if (event.data.type === 'mounted' && !mounted) {
      mounted = true;
      if (state) send(state);
      else send('progress', {value: 12, stage: '正在读取场景…'});
    } else if (event.data.type === 'dismiss' && state === 'ready') {
      dismiss();
    } else if (event.data.type === 'retry') {
      location.reload();
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    if (!overlay.isConnected) return;
    for (const element of document.body.children) {
      if (element === overlay || element.inert || element.tagName === 'SCRIPT') continue;
      element.inert = true;
      locked.push(element);
    }
  }, {once: true});
  overlay.src = './loading.html?overlay=1';
  document.body.append(overlay);
})();
