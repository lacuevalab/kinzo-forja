// Contador anónimo de Kinzo y los Engranajes.
// Solo totales por día/evento/fuente en D1. Sin IP, sin huella, sin identificador, sin cookies.
const EVENTOS = new Set(['partida_iniciada', 'partida_terminada', 'compartido', 'clic_tienda']);
const FUENTES = new Set(['directo', 'instagram', 'tiktok', 'facebook', 'youtube', 'cults', 'whatsapp', 'prueba', 'otro']);
const MAX_POR_MINUTO = 600;

function respuesta(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function contar(request, env) {
  if (request.method !== 'POST') return respuesta({ ok: false }, 405);
  const url = new URL(request.url);
  const origen = request.headers.get('origin');
  if (origen && origen !== url.origin) return respuesta({ ok: false }, 403);
  if (!(request.headers.get('content-type') || '').includes('application/json')) return respuesta({ ok: false }, 415);
  const texto = await request.text();
  if (texto.length > 200) return respuesta({ ok: false }, 413);
  let datos;
  try { datos = JSON.parse(texto); } catch { return respuesta({ ok: false }, 400); }
  const evento = datos?.evento;
  const fuente = FUENTES.has(datos?.fuente) ? datos.fuente : 'otro';
  if (!EVENTOS.has(evento) || !env.CONTADOR) return respuesta({ ok: false }, 400);

  const ahora = new Date();
  const dia = ahora.toISOString().slice(0, 10);
  const minuto = ahora.toISOString().slice(0, 16);
  // Freno básico global contra spam: no identifica a nadie, solo capa el total por minuto.
  const limite = await env.CONTADOR.prepare(
    'INSERT INTO limite (minuto, n) VALUES (?1, 1) ON CONFLICT(minuto) DO UPDATE SET n = n + 1 RETURNING n'
  ).bind(minuto).first();
  if (!limite || limite.n > MAX_POR_MINUTO) return respuesta({ ok: false }, 429);
  await env.CONTADOR.prepare(
    'INSERT INTO contadores (dia, evento, fuente, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(dia, evento, fuente) DO UPDATE SET n = n + 1'
  ).bind(dia, evento, fuente).run();
  // Limpieza ocasional de minutos viejos.
  if (limite.n === 1) {
    await env.CONTADOR.prepare("DELETE FROM limite WHERE minuto < strftime('%Y-%m-%dT%H:%M', 'now', '-1 day')").run();
  }
  return respuesta({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contador') {
      try { return await contar(request, env); }
      catch { return respuesta({ ok: false }, 500); }
    }
    if (url.pathname.startsWith('/api/')) return respuesta({ ok: false }, 404);
    return env.ASSETS.fetch(request);
  },
};
