import type {
  DesglosePuntaje,
  DetalleRegla,
  ReglaPuntaje,
  ReglasProde,
  RespuestaRegla,
  ValorRespuesta,
} from '../common/types';

export interface DatosResultado {
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
  clasificacion: string[];
  abandonos?: string[];
  equipoGanadorId?: string | null;
}

const RESPUESTAS_VACIAS = new Map<string, ValorRespuesta>();

function normalizarRespuestas(
  respuestas:
    | RespuestaRegla[]
    | Record<string, ValorRespuesta>
    | null
    | undefined,
): Map<string, ValorRespuesta> {
  if (!respuestas) return RESPUESTAS_VACIAS;

  if (Array.isArray(respuestas)) {
    const mapa = new Map<string, ValorRespuesta>();
    for (const respuesta of respuestas) {
      if (respuesta && typeof respuesta === 'object' && 'reglaId' in respuesta) {
        mapa.set(respuesta.reglaId, respuesta.valor);
      }
    }
    return mapa;
  }

  if (typeof respuestas === 'object') {
    return new Map(Object.entries(respuestas));
  }

  return RESPUESTAS_VACIAS;
}

function respuestaVacia(valor: ValorRespuesta | undefined): boolean {
  if (valor === null || valor === undefined) return true;
  if (typeof valor === 'string') return valor.trim() === '';
  if (Array.isArray(valor)) return valor.length === 0;
  return false;
}

function valorBooleanoReal(
  regla: ReglaPuntaje,
  resultado: DatosResultado,
): boolean {
  const ganador = resultado.clasificacion[0] ?? null;
  const podio = resultado.clasificacion.slice(0, 3);
  const abandonos = resultado.abandonos ?? [];

  switch (regla.condicion) {
    case 'pole_gana':
      return (
        resultado.polePilotoId !== null &&
        resultado.polePilotoId === ganador
      );
    case 'piloto_gana':
      return regla.objetivoId != null && regla.objetivoId === ganador;
    case 'piloto_podio':
      return regla.objetivoId != null && podio.includes(regla.objetivoId);
    case 'equipo_gana':
      return (
        regla.objetivoId != null &&
        resultado.equipoGanadorId != null &&
        regla.objetivoId === resultado.equipoGanadorId
      );
    case 'piloto_abandona':
      return regla.objetivoId != null && abandonos.includes(regla.objetivoId);
    default:
      return false;
  }
}

function evaluarTop(
  regla: ReglaPuntaje,
  valor: ValorRespuesta,
  resultado: DatosResultado,
): DetalleRegla {
  const pronosticados = Array.isArray(valor)
    ? valor.filter((id): id is string => typeof id === 'string')
    : [];
  const posiciones =
    regla.posiciones && regla.posiciones > 0
      ? regla.posiciones
      : pronosticados.length;
  const reales = resultado.clasificacion.slice(0, posiciones);

  let aciertos = 0;
  for (let i = 0; i < posiciones; i++) {
    if (
      pronosticados[i] &&
      pronosticados[i] === resultado.clasificacion[i]
    ) {
      aciertos++;
    }
  }

  const acerto = posiciones > 0 && aciertos === posiciones;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticados,
    valorReal: reales,
    aciertos,
    acerto,
    puntos: aciertos * regla.puntos,
  };
}

function evaluarPosicion(
  regla: ReglaPuntaje,
  valor: ValorRespuesta,
  resultado: DatosResultado,
): DetalleRegla {
  const pronosticada =
    typeof valor === 'number'
      ? valor
      : typeof valor === 'string' && valor.trim() !== ''
        ? Number(valor)
        : null;
  const indiceReal = regla.pilotoId
    ? resultado.clasificacion.indexOf(regla.pilotoId)
    : -1;
  const real = indiceReal >= 0 ? indiceReal + 1 : null;
  const acerto =
    pronosticada !== null &&
    Number.isInteger(pronosticada) &&
    real !== null &&
    pronosticada === real;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticada,
    valorReal: real,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarPilotoUnico(
  regla: ReglaPuntaje,
  valor: ValorRespuesta,
  real: string | null,
): DetalleRegla {
  const pronosticado = typeof valor === 'string' ? valor : null;
  const acerto = pronosticado !== null && pronosticado === real;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: real,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarBooleano(
  regla: ReglaPuntaje,
  valor: ValorRespuesta,
  real: boolean,
): DetalleRegla {
  const pronosticado = typeof valor === 'boolean' ? valor : null;
  const acerto = pronosticado !== null && pronosticado === real;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: real,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarRegla(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  resultado: DatosResultado,
): DetalleRegla {
  if (respuestaVacia(valor)) {
    return evaluarReglaVacia(regla, resultado);
  }

  switch (regla.tipo) {
    case 'top':
      return evaluarTop(regla, valor ?? null, resultado);
    case 'posicion':
      return evaluarPosicion(regla, valor ?? null, resultado);
    case 'pole':
      return evaluarPilotoUnico(regla, valor ?? null, resultado.polePilotoId);
    case 'vuelta_rapida':
      return evaluarPilotoUnico(
        regla,
        valor ?? null,
        resultado.vueltaRapidaPilotoId,
      );
    case 'booleano':
      return evaluarBooleano(regla, valor ?? null, valorBooleanoReal(regla, resultado));
    default:
      return evaluarReglaVacia(regla, resultado);
  }
}

function evaluarReglaVacia(
  regla: ReglaPuntaje,
  resultado: DatosResultado,
): DetalleRegla {
  let valorReal: ValorRespuesta = null;

  if (regla.tipo === 'pole') valorReal = resultado.polePilotoId;
  if (regla.tipo === 'vuelta_rapida')
    valorReal = resultado.vueltaRapidaPilotoId;
  if (regla.tipo === 'top')
    valorReal = resultado.clasificacion.slice(0, regla.posiciones ?? 0);
  if (regla.tipo === 'posicion') {
    const indice = regla.pilotoId
      ? resultado.clasificacion.indexOf(regla.pilotoId)
      : -1;
    valorReal = indice >= 0 ? indice + 1 : null;
  }
  if (regla.tipo === 'booleano')
    valorReal = valorBooleanoReal(regla, resultado);

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: null,
    valorReal,
    aciertos: 0,
    acerto: false,
    puntos: 0,
  };
}

/**
 * Calcula el puntaje de un pronóstico contra el resultado real de una carrera.
 * Función pura para poder testearla sin base de datos.
 */
export function calcularPuntaje(
  respuestas:
    | RespuestaRegla[]
    | Record<string, ValorRespuesta>
    | null
    | undefined,
  resultado: DatosResultado,
  reglas: ReglasProde | null | undefined,
): DesglosePuntaje {
  const listaReglas = Array.isArray(reglas?.reglas) ? reglas.reglas : [];
  const mapa = normalizarRespuestas(respuestas);

  const detalles = listaReglas.map((regla) =>
    evaluarRegla(regla, mapa.get(regla.id), resultado),
  );

  return {
    reglas: detalles,
    total: detalles.reduce((total, detalle) => total + detalle.puntos, 0),
  };
}
