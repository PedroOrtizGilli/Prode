const BASE = 'http://localhost:3000/api';
async function req(method, path, body, token) {
  const r = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, data };
}
(async () => {
  let r = await req('GET', '');
  console.log('GET /api ->', r.status, JSON.stringify(r.data).slice(0, 120));

  r = await req('POST', '/auth/login', { identificador: 'admin@prode.local', password: 'Admin1234!' });
  console.log('login admin ->', r.status, r.data?.usuario?.username, '| rol:', r.data?.usuario?.rol);
  const token = r.data?.token;
  if (!token) return;

  r = await req('GET', '/usuarios', null, token);
  console.log('GET /usuarios ->', r.status, 'cantidad:', Array.isArray(r.data) ? r.data.length : r.data);

  r = await req('POST', '/f1/sync', { que: 'calendario', temporada: 2026 }, token);
  console.log('sync calendario ->', r.status, JSON.stringify(r.data));

  r = await req('GET', '/f1/calendario?temporada=2026');
  const carreras = r.data || [];
  console.log('GET calendario 2026 ->', r.status, 'carreras:', carreras.length);
  if (carreras.length) {
    const c = carreras[0];
    console.log('  primera:', c.ronda, c.nombre, '|', c.fechaCarrera, '| estado:', c.estado);
    const prox = carreras.find(x => new Date(x.fechaCarrera) > new Date());
    console.log('  proxima:', prox ? `${prox.ronda} ${prox.nombre} ${prox.fechaCarrera}` : 'ninguna futura');
  }

  r = await req('POST', '/f1/sync', { que: 'pilotos', temporada: 2026 }, token);
  console.log('sync pilotos ->', r.status, JSON.stringify(r.data));

  r = await req('GET', '/f1/pilotos');
  console.log('GET pilotos ->', r.status, 'cantidad:', Array.isArray(r.data) ? r.data.length : r.data);
  if (Array.isArray(r.data) && r.data.length) console.log('  ejemplo:', r.data[0].nombreCompleto, '| equipo:', r.data[0].equipo?.nombre ?? r.data[0].equipoId);

  r = await req('GET', '/f1/equipos');
  console.log('GET equipos ->', r.status, 'cantidad:', Array.isArray(r.data) ? r.data.length : r.data);
})().catch(e => { console.error('ERROR SMOKE:', e); process.exit(1); });
