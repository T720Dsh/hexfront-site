// Shared offline status. Updates never reload an ongoing match.
export function initOffline()       {
  const box = document.getElementById('offlineStatus');
  const say = (text        ) => { if (box) box.textContent = text; };
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    say('离线安装不可用：请使用 HTTPS 或本机地址。'); return;
  }
  const offline = () => say(navigator.onLine ? '已联网；正在检查离线资源…' : '当前离线；仅支持已缓存的单人内容。');
  window.addEventListener('offline', offline);
  const start = async () => {
    say('正在下载离线资源，请保持页面打开…');
    try {
      const registration = await navigator.serviceWorker.register('sw.js');
      const update = () => {
        if (registration.waiting) say('新版本已下载。完成对局后关闭所有游戏窗口，再打开即可更新。');
        else if (registration.active) say(navigator.onLine ? '离线资源已就绪 · 单人战役可离线游玩' : '离线资源已就绪 · 当前离线');
      };
      update();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        if (!worker) return;
        say('正在下载离线资源…');
        worker.addEventListener('statechange', () => {
          if (worker.state === 'redundant') say('离线下载失败。请联网后重新打开游戏；现有存档不受影响。');
          else update();
        });
      });
      navigator.serviceWorker.addEventListener('controllerchange', update);
      window.addEventListener('online', update);
      navigator.serviceWorker.ready.then(update).catch(() => {});
    } catch { say('离线下载失败，请检查网络或浏览器存储权限。'); }
  };
  void start();
}
initOffline();
