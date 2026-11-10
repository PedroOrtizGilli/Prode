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
  let r = await req('POST', '/auth/login', { identificador: 'admin@prode.local', password: 'Admin1234!' });
  const token = r.data.token;
  console.log('admin listo');

  const t0 = Date.now();
  r = await req('POST', '/f1/sync', { que: 'resultados', temporada: 2026 }, token);
  console.log('sync resultados ->', r.status, JSON.stringify(r.data), '| seg:', ((Date.now() - t0) / 1000).toFixed(1));

  r = await req('GET', '/f1/calendario?temporada=2026');
  const conResultados = (r.data || []).filter(c => c.tieneResultados);
  console.log('carreras con resultados:', conResultados.length, 'de', (r.data || []).length);
  const ultima = conResultados[conResultados.length - 1];
  if (ultima) {
    console.log('ultima con resultado:', ultima.ronda, ultima.nombre, '| pole:', ultima.resultado?.polePilotoId, '| VR:', ultima.resultado?.vueltaRapidaPilotoId, '| top3:', (ultima.resultado?.clasificacion || []).slice(0, 3).join(','));
  }
  r = await req('GET', '/f1/proxima');
  console.log('proxima carrera ->', r.status, r.data?.nombre, r.data?.fechaCarrera);
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
