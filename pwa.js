// PWA: registra el service worker solo en http(s) normal; en visores que no lo permiten, se ignora.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  addEventListener('load', () => { try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* sin SW */ } });
}
