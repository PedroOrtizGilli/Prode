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
async function asegurarUsuario(username, email, nombre) {
  let r = await req('POST', '/auth/registro', { username, email, password: 'Test1234!', nombre });
  if (r.status === 409) r = await req('POST', '/auth/login', { identificador: username, password: 'Test1234!' });
  if (!r.data?.token) throw new Error('No se pudo registrar/loguear ' + username + ': ' + JSON.stringify(r.data));
  return { token: r.data.token, usuario: r.data.usuario };
}
(async () => {
  const u1 = await asegurarUsuario('prode_test1', 'prode_test1@example.com', 'Tester Uno');
  const u2 = await asegurarUsuario('prode_test2', 'prode_test2@example.com', 'Tester Dos');
  console.log('usuarios listos:', u1.usuario.username, '/', u2.usuario.username);

  let r = await req('POST', '/prodes', {
    nombre: 'Prode Smoke Test',
    descripcion: 'Prode de prueba automatizada',
    temporada: 2026,
    reglas: { posiciones: 5, puntosPorPosicion: [10, 6, 4, 3, 2], puntosPole: 3, puntosVueltaRapida: 2 },
  }, u1.token);
  console.log('crear prode ->', r.status, r.data?.nombre, '| codigo:', r.data?.codigoInvitacion);
  if (r.status >= 400) { console.log(JSON.stringify(r.data)); return; }
  const prode = r.data;

  r = await req('POST', '/prodes/unirse', { codigo: prode.codigoInvitacion }, u2.token);
  console.log('unirse ->', r.status, 'miembros:', r.data?.cantidadMiembros);

  r = await req('GET', '/prodes/mios', null, u1.token);
  console.log('mis prodes u1 ->', r.status, 'cantidad:', Array.isArray(r.data) ? r.data.length : r.data);

  r = await req('GET', `/prodes/${prode.id}/miembros`, null, u1.token);
  console.log('miembros ->', r.status, (r.data || []).map(m => m.username + ':' + m.rol).join(', '));

  r = await req('GET', `/prodes/${prode.id}/carreras`, null, u1.token);
  const carreras = r.data || [];
  console.log('carreras del prode ->', r.status, 'cantidad:', carreras.length);
  const ahora = Date.now();
  const abierta = carreras.find(c => new Date(c.fechaClasificacion ?? c.fechaCarrera).getTime() > ahora);
  if (!abierta) { console.log('No hay carreras abiertas para pronosticar'); return; }
  console.log('carrera elegida:', abierta.ronda, abierta.nombre, '| clasificacion:', abierta.fechaClasificacion);

  r = await req('GET', '/f1/pilotos');
  const pilotos = (r.data || []).slice(0, 8).map(p => p.id);
  console.log('pilotos para pronostico:', pilotos.slice(0, 5).join(', '));

  const pron = { pilotoIds: pilotos.slice(0, 5), polePilotoId: pilotos[0], vueltaRapidaPilotoId: pilotos[1] };
  r = await req('PUT', `/prodes/${prode.id}/pronosticos/carrera/${abierta.id}`, pron, u1.token);
  console.log('pronostico u1 ->', r.status, 'puntos:', r.data?.puntos);

  const pron2 = { pilotoIds: pilotos.slice(2, 7), polePilotoId: pilotos[2], vueltaRapidaPilotoId: pilotos[3] };
  r = await req('PUT', `/prodes/${prode.id}/pronosticos/carrera/${abierta.id}`, pron2, u2.token);
  console.log('pronostico u2 ->', r.status, 'puntos:', r.data?.puntos);

  r = await req('GET', `/prodes/${prode.id}/pronosticos/carrera/${abierta.id}`, null, u1.token);
  console.log('mi pronostico ->', r.status, r.data?.pilotoIds?.length, 'pilotos');

  r = await req('GET', `/prodes/${prode.id}/pronosticos/carrera/${abierta.id}/todos`, null, u1.token);
  console.log('todos (carrera abierta) ->', r.status, 'visibles:', Array.isArray(r.data) ? r.data.length : r.data);

  r = await req('GET', `/prodes/${prode.id}/ranking`, null, u1.token);
  console.log('ranking ->', r.status, (r.data || []).map(x => `${x.posicion}.${x.username}=${x.puntos}`).join(' '));

  r = await req('PATCH', '/auth/perfil', { nombre: 'Tester Uno Editado' }, u1.token);
  console.log('editar perfil ->', r.status, r.data?.nombre);

  r = await req('GET', '/usuarios/estadisticas', null, (await req('POST', '/auth/login', { identificador: 'admin@prode.local', password: 'Admin1234!' })).data.token);
  console.log('estadisticas admin ->', r.status, JSON.stringify(r.data));

  console.log('PRODE_ID=' + prode.id);
  console.log('CARRERA_ID=' + abierta.id);
})().catch(e => { console.error('ERROR:', e.message); process.exit(1); });
