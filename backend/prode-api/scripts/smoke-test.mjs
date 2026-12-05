import { readFileSync } from 'node:fs';
import { Client } from 'pg';

const BASE = 'http://localhost:3000/api';

function leerEnv() {
  const texto = readFileSync(new URL('../.env', import.meta.url), 'utf8');
  const env = {};
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2];
  }
  return env;
}

const env = leerEnv();

const db = new Client({
  connectionString: env.DATABASE_URL,
  ssl: env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
});

const resultados = [];
function check(nombre, condicion, detalle = '') {
  resultados.push({ nombre, ok: Boolean(condicion), detalle });
  const icono = condicion ? 'PASS' : 'FAIL';
  console.log(`[${icono}] ${nombre}${detalle ? ` -> ${detalle}` : ''}`);
}

async function req(method, path, { token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const texto = await res.text();
  let data;
  try {
    data = texto ? JSON.parse(texto) : null;
  } catch {
    data = texto;
  }
  if (!res.ok) {
    const error = new Error(
      `${method} ${path} -> ${res.status}: ${
        typeof data === 'string' ? data : JSON.stringify(data)
      }`,
    );
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

const temporada = new Date().getFullYear();
const sufijo = Date.now().toString().slice(-7);
const nombreProde = `Smoke Dynamico ${sufijo}`;
const usernameSmoke = `smoke_${sufijo}`;
const emailSmoke = `${usernameSmoke}@prode.local`;
const passwordSmoke = 'Smoke1234!';

let tokenAdmin;
let idAdmin;
let tokenSmoke;
let idSmoke;
let prodeId;

try {
  await db.connect();
  console.log('Conectado a la base de datos.\n');

  // 1. Login admin
  const loginAdmin = await req('POST', '/auth/login', {
    body: {
      identificador: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    },
  });
  tokenAdmin = loginAdmin.token;
  idAdmin = loginAdmin.usuario.id;
  check('Login admin', Boolean(tokenAdmin && idAdmin), loginAdmin.usuario.username);

  // 2. Sincronizar resultados para completar equipo ganador y abandonos
  const sync = await req('POST', '/f1/sync', {
    token: tokenAdmin,
    body: { temporada, que: 'resultados' },
  });
  check(
    `Sync Jolpica resultados ${temporada}`,
    sync.carrerasConResultados > 0,
    `${sync.carrerasConResultados} carreras`,
  );

  const australia = await db.query(
    `select c.id as carrera_id, rc.pole_piloto_id, rc.vuelta_rapida_piloto_id,
            rc.equipo_ganador_id, rc.abandonos, rc.clasificacion
     from carreras c
     join resultados_carrera rc on rc.carrera_id = c.id
     where c.temporada = $1 and c.ronda = 1`,
    [temporada],
  );
  const res = australia.rows[0];
  check('Resultado Australia disponible', Boolean(res));
  check(
    'Australia tiene equipo ganador',
    Boolean(res?.equipo_ganador_id),
    res?.equipo_ganador_id ?? 'null',
  );
  check(
    'Australia tiene lista de abandonos',
    Array.isArray(res?.abandonos),
    `${res?.abandonos?.length ?? 0} abandonos`,
  );

  const clasificacion = res.clasificacion;
  const pole = res.pole_piloto_id;
  const vuelta = res.vuelta_rapida_piloto_id;
  const equipoGanador = res.equipo_ganador_id;
  const abandono = res.abandonos?.[0];

  // 3. Reglas dinamicas de todos los tipos
  const reglas = [
    {
      id: 'r-top',
      nombre: 'Podio de la carrera',
      tipo: 'top',
      puntos: 5,
      posiciones: 3,
    },
    {
      id: 'r-pos',
      nombre: `Posicion final de ${clasificacion[0]}`,
      tipo: 'posicion',
      puntos: 3,
      pilotoId: clasificacion[0],
    },
    { id: 'r-pole', nombre: 'Pole position', tipo: 'pole', puntos: 4 },
    {
      id: 'r-vuelta',
      nombre: 'Vuelta rapida',
      tipo: 'vuelta_rapida',
      puntos: 4,
    },
    {
      id: 'r-pole-gana',
      nombre: 'La pole gana la carrera',
      tipo: 'booleano',
      puntos: 2,
      condicion: 'pole_gana',
    },
  ];

  if (equipoGanador) {
    reglas.push({
      id: 'r-equipo',
      nombre: 'Gana el equipo ganador',
      tipo: 'booleano',
      puntos: 2,
      condicion: 'equipo_gana',
      objetivoId: equipoGanador,
    });
  }
  if (abandono) {
    reglas.push({
      id: 'r-abandona',
      nombre: 'Un piloto abandona',
      tipo: 'booleano',
      puntos: 2,
      condicion: 'piloto_abandona',
      objetivoId: abandono,
    });
  }

  const prode = await req('POST', '/prodes', {
    token: tokenAdmin,
    body: {
      nombre: nombreProde,
      descripcion: 'Prode de smoke test con reglas dinamicas',
      reglas: { reglas },
    },
  });
  prodeId = prode.id;
  check('Crear prode con reglas dinamicas', Boolean(prodeId));
  check(
    `Temporada automatica ${temporada}`,
    prode.temporada === temporada,
    String(prode.temporada),
  );
  check(
    'Reglas guardadas completas',
    prode.reglas?.reglas?.length === reglas.length,
    `${prode.reglas?.reglas?.length} reglas`,
  );

  // 4. Registro de segundo usuario y union con codigo
  const registro = await req('POST', '/auth/registro', {
    body: {
      username: usernameSmoke,
      email: emailSmoke,
      password: passwordSmoke,
      nombre: 'Smoke Test',
    },
  });
  tokenSmoke = registro.token;
  idSmoke = registro.usuario.id;
  check('Registro de usuario nuevo', Boolean(tokenSmoke && idSmoke), usernameSmoke);

  const union = await req('POST', '/prodes/unirse', {
    token: tokenSmoke,
    body: { codigo: prode.codigoInvitacion },
  });
  check('Unirse con codigo de invitacion', union.id === prodeId);

  // 5. Pronostico de la proxima carrera (abierta)
  const proxima = await req('GET', '/f1/proxima');
  check('Proxima carrera disponible', Boolean(proxima?.id), proxima?.nombre);

  const pilotos = await req('GET', '/f1/pilotos');
  const topProxima = pilotos.slice(0, 3).map((p) => p.id);
  const respuestasProxima = [
    { reglaId: 'r-top', valor: topProxima },
    { reglaId: 'r-pos', valor: 1 },
    { reglaId: 'r-pole', valor: pilotos[0].id },
    { reglaId: 'r-vuelta', valor: pilotos[1].id },
    { reglaId: 'r-pole-gana', valor: true },
  ];
  if (equipoGanador) {
    respuestasProxima.push({ reglaId: 'r-equipo', valor: true });
  }
  if (abandono) {
    respuestasProxima.push({ reglaId: 'r-abandona', valor: false });
  }

  const guardado = await req(
    'PUT',
    `/prodes/${prodeId}/pronosticos/carrera/${proxima.id}`,
    { token: tokenSmoke, body: { respuestas: respuestasProxima } },
  );
  check(
    'Guardar pronostico dinamico',
    guardado.respuestas?.length === respuestasProxima.length,
    `${guardado.respuestas?.length} respuestas`,
  );

  const recuperado = await req(
    'GET',
    `/prodes/${prodeId}/pronosticos/carrera/${proxima.id}`,
    { token: tokenSmoke },
  );
  check(
    'Pronostico recuperado con respuestas JSONB',
    recuperado.respuestas?.length === respuestasProxima.length,
  );

  // 6. Auto-calculo: insertamos pronosticos de una carrera ya finalizada
  //    (el endpoint bloquea guardar cuando la carrera ya cerro, por eso SQL).
  const respuestasAdmin = [
    { reglaId: 'r-top', valor: clasificacion.slice(0, 3) },
    { reglaId: 'r-pos', valor: 1 },
    { reglaId: 'r-pole', valor: pole },
    { reglaId: 'r-vuelta', valor: vuelta },
    { reglaId: 'r-pole-gana', valor: pole === clasificacion[0] },
  ];
  if (equipoGanador) respuestasAdmin.push({ reglaId: 'r-equipo', valor: true });
  if (abandono) respuestasAdmin.push({ reglaId: 'r-abandona', valor: true });

  const respuestasSmoke = [
    { reglaId: 'r-top', valor: clasificacion.slice(-3) },
    { reglaId: 'r-pos', valor: 20 },
    { reglaId: 'r-pole', valor: clasificacion[clasificacion.length - 1] },
    { reglaId: 'r-vuelta', valor: clasificacion[clasificacion.length - 1] },
    { reglaId: 'r-pole-gana', valor: pole !== clasificacion[0] },
  ];
  if (equipoGanador) respuestasSmoke.push({ reglaId: 'r-equipo', valor: false });
  if (abandono) respuestasSmoke.push({ reglaId: 'r-abandona', valor: false });

  const insertar = async (usuarioId, respuestas) => {
    await db.query(
      `insert into pronosticos (prode_id, usuario_id, carrera_id, respuestas, puntos)
       values ($1, $2, $3, $4::jsonb, 0)
       on conflict (prode_id, usuario_id, carrera_id)
       do update set respuestas = excluded.respuestas`,
      [prodeId, usuarioId, res.carrera_id, JSON.stringify(respuestas)],
    );
  };
  await insertar(idAdmin, respuestasAdmin);
  await insertar(idSmoke, respuestasSmoke);

  const recalc = await req('POST', `/prodes/${prodeId}/recalcular`, {
    token: tokenAdmin,
  });
  check('Recalcular puntajes', recalc.actualizados >= 2, `${recalc.actualizados} pronosticos`);

  const puntosAdmin = await db.query(
    `select puntos, desglose from pronosticos where prode_id=$1 and usuario_id=$2 and carrera_id=$3`,
    [prodeId, idAdmin, res.carrera_id],
  );
  const puntosSmoke = await db.query(
    `select puntos from pronosticos where prode_id=$1 and usuario_id=$2 and carrera_id=$3`,
    [prodeId, idSmoke, res.carrera_id],
  );

  const esperadoAdmin = reglas.reduce((total, regla) => {
    if (regla.tipo === 'top') return total + regla.posiciones * regla.puntos;
    return total + regla.puntos;
  }, 0);

  check(
    'Puntaje automatico del pronostico correcto',
    puntosAdmin.rows[0]?.puntos === esperadoAdmin,
    `${puntosAdmin.rows[0]?.puntos} / esperado ${esperadoAdmin}`,
  );
  check(
    'Desglose por regla guardado',
    puntosAdmin.rows[0]?.desglose?.reglas?.length === reglas.length,
    `${puntosAdmin.rows[0]?.desglose?.reglas?.length} reglas`,
  );
  check(
    'Pronostico incorrecto suma 0',
    puntosSmoke.rows[0]?.puntos === 0,
    String(puntosSmoke.rows[0]?.puntos),
  );

  // 7. Ranking y detalle
  const ranking = await req('GET', `/prodes/${prodeId}/ranking`, { token: tokenAdmin });
  check('Ranking con dos miembros', ranking.length === 2, `${ranking.length} miembros`);
  check(
    'Ranking ordenado por puntos',
    ranking[0]?.id === idAdmin && ranking[0]?.puntos === esperadoAdmin,
    `${ranking[0]?.username}: ${ranking[0]?.puntos}`,
  );

  const detalle = await req('GET', `/prodes/${prodeId}`, { token: tokenAdmin });
  check(
    'Detalle suma puntos del usuario',
    detalle.misPuntos === esperadoAdmin,
    String(detalle.misPuntos),
  );

  const carreras = await req('GET', `/prodes/${prodeId}/carreras`, {
    token: tokenAdmin,
  });
  const carreraAustralia = carreras.find((c) => c.ronda === 1);
  check(
    'Carreras exponen equipo ganador y abandonos',
    Boolean(carreraAustralia?.resultado?.equipoGanadorId) &&
      Array.isArray(carreraAustralia?.resultado?.abandonos),
  );

  const todos = await req(
    'GET',
    `/prodes/${prodeId}/pronosticos/carrera/${res.carrera_id}/todos`,
    { token: tokenAdmin },
  );
  check(
    'Pronosticos de carrera cerrada visibles para miembros',
    todos.length === 2,
    `${todos.length} pronosticos`,
  );
} catch (error) {
  check('Smoke test sin excepciones', false, error.message);
} finally {
  // Limpieza
  try {
    if (prodeId && tokenAdmin) {
      await req('DELETE', `/prodes/${prodeId}`, { token: tokenAdmin });
      console.log('Prode de prueba eliminado.');
    }
  } catch (error) {
    console.log('No se pudo eliminar el prode:', error.message);
  }

  try {
    if (idSmoke) {
      await db.query('delete from usuarios where id = $1', [idSmoke]);
      console.log('Usuario de prueba eliminado.');
    }
  } catch (error) {
    console.log('No se pudo eliminar el usuario:', error.message);
  }

  await db.end().catch(() => {});

  const fallidos = resultados.filter((r) => !r.ok);
  console.log('\n================ RESUMEN ================');
  console.log(`${resultados.length - fallidos.length}/${resultados.length} verificaciones OK`);
  if (fallidos.length) {
    console.log('Fallaron:');
    for (const f of fallidos) console.log(` - ${f.nombre}: ${f.detalle}`);
    process.exitCode = 1;
  }
}
