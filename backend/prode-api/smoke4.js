const fs = require('fs');
const { parse } = require('pg-connection-string');
const { Client } = require('pg');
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
  let r = await req('POST', '/auth/login', { identificador: 'prode_test1', password: 'Test1234!' });
  const u1 = r.data;
  r = await req('POST', '/auth/login', { identificador: 'prode_test2', password: 'Test1234!' });
  const u2 = r.data;

  r = await req('GET', '/prodes/mios', null, u1.token);
  const prode = (r.data || []).find(p => p.nombre === 'Prode Smoke Test');
  if (!prode) throw new Error('No se encontro el prode');
  console.log('prode:', prode.id);

  r = await req('GET', `/prodes/${prode.id}/carreras`, null, u1.token);
  const carrera = (r.data || []).filter(c => c.tieneResultados && c.resultado).pop();
  if (!carrera) throw new Error('No hay carrera con resultado');
  console.log('carrera:', carrera.ronda, carrera.nombre);
  console.log('  pole:', carrera.resultado.polePilotoId, '| VR:', carrera.resultado.vueltaRapidaPilotoId);
  console.log('  top5:', carrera.resultado.clasificacion.slice(0, 5).join(', '));

  const line = fs.readFileSync('.env', 'utf8').split(/\r?\n/).find(l => l.startsWith('DATABASE_URL='));
  const cfg = parse(line.slice('DATABASE_URL='.length));
  const db = new Client({ ...cfg, ssl: { rejectUnauthorized: false } });
  await db.connect();

  const exacto = {
    pilotoIds: carrera.resultado.clasificacion.slice(0, 5),
    pole: carrera.resultado.polePilotoId,
    vr: carrera.resultado.vueltaRapidaPilotoId,
  };
  const malo = {
    pilotoIds: ['zzz_no_existe1', 'zzz_no_existe2', 'zzz_no_existe3', 'zzz_no_existe4', 'zzz_no_existe5'],
    pole: null,
    vr: null,
  };

  await db.query(
    `insert into pronosticos (prode_id, usuario_id, carrera_id, piloto_ids, pole_piloto_id, vuelta_rapida_piloto_id, puntos)
     values ($1,$2,$3,$4::jsonb,$5,$6,0)
     on conflict (prode_id, usuario_id, carrera_id) do update set piloto_ids=$4::jsonb, pole_piloto_id=$5, vuelta_rapida_piloto_id=$6`,
    [prode.id, u1.usuario.id, carrera.id, JSON.stringify(exacto.pilotoIds), exacto.pole, exacto.vr],
  );
  await db.query(
    `insert into pronosticos (prode_id, usuario_id, carrera_id, piloto_ids, pole_piloto_id, vuelta_rapida_piloto_id, puntos)
     values ($1,$2,$3,$4::jsonb,$5,$6,0)
     on conflict (prode_id, usuario_id, carrera_id) do update set piloto_ids=$4::jsonb, pole_piloto_id=$5, vuelta_rapida_piloto_id=$6`,
    [prode.id, u2.usuario.id, carrera.id, JSON.stringify(malo.pilotoIds), malo.pole, malo.vr],
  );
  await db.end();
  console.log('pronosticos de prueba insertados');

  r = await req('POST', `/prodes/${prode.id}/recalcular`, null, u1.token);
  console.log('recalcular ->', r.status, JSON.stringify(r.data));

  r = await req('GET', `/prodes/${prode.id}/ranking`, null, u1.token);
  console.log('ranking ->', (r.data || []).map(x => `${x.posicion}.${x.username}=${x.puntos}pts(${x.pronosticosCargados})`).join(' '));

  r = await req('GET', `/prodes/${prode.id}/pronosticos/carrera/${carrera.id}/todos`, null, u1.token);
  console.log('todos (carrera cerrada) ->', r.status, 'filas:', Array.isArray(r.data) ? r.data.length : r.data);
  if (Array.isArray(r.data)) {
    for (const p of r.data) console.log('  ', p.usuario?.username ?? p.usuarioId, '->', p.puntos, 'pts | desglose total:', p.desglose?.total);
  }

  r = await req('GET', `/prodes/${prode.id}`, null, u1.token);
  console.log('detalle misPuntos ->', r.status, r.data?.misPuntos);
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
