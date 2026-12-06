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

function comoTexto(valor: ValorRespuesta | undefined): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null;
}

function comoNumero(valor: ValorRespuesta | undefined): number | null {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const numero = Number(valor);
    if (Number.isFinite(numero)) return numero;
  }
  return null;
}

function comoLista(valor: ValorRespuesta | undefined): string[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((id): id is string => typeof id === 'string' && id !== '');
}

function mismoConjunto(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  if (setB.size !== b.length) return false;
  return a.every((id) => setB.has(id));
}

function valorReal(regla: ReglaPuntaje, resultado: DatosResultado): ValorRespuesta {
  switch (regla.fuente) {
    case 'ganador':
      return resultado.clasificacion[0] ?? null;
    case 'pole':
      return resultado.polePilotoId;
    case 'vuelta_rapida':
      return resultado.vueltaRapidaPilotoId;
    case 'equipo_ganador':
      return resultado.equipoGanadorId ?? null;
    case 'posicion_piloto': {
      if (!regla.pilotoId) return null;
      const indice = resultado.clasificacion.indexOf(regla.pilotoId);
      return indice >= 0 ? indice + 1 : null;
    }
    case 'clasificacion_final': {
      const n = regla.posiciones ?? 0;
      return n > 0 ? resultado.clasificacion.slice(0, n) : [];
    }
    case 'podio':
      return resultado.clasificacion.slice(0, 3);
    case 'abandonos':
      return resultado.abandonos ?? [];
    case 'manual':
      return null;
    default:
      return null;
  }
}

function evaluarSeleccion(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  real: ValorRespuesta,
): DetalleRegla {
  const pronosticado = comoTexto(valor);
  // Si la corrección manual permite múltiples respuestas correctas, "real" puede ser string[].
  if (regla.permiteMultipleCorrectas && Array.isArray(real)) {
    const correctas = real.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
    const acerto = pronosticado !== null && correctas.includes(pronosticado);
    return {
      reglaId: regla.id,
      nombre: regla.nombre,
      tipo: regla.tipo,
      valorPronosticado: pronosticado,
      valorReal: correctas,
      aciertos: acerto ? 1 : 0,
      acerto,
      puntos: acerto ? regla.puntos : 0,
    };
  }
  const realTexto = typeof real === 'string' ? real : null;
  const acerto = pronosticado !== null && realTexto !== null && pronosticado === realTexto;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: realTexto,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarSeleccionMultiple(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  real: ValorRespuesta,
): DetalleRegla {
  const pronosticado = comoLista(valor);
  const reales = comoLista(real);
  const setReal = new Set(reales);
  const aciertos = pronosticado.filter((id) => setReal.has(id)).length;
  const exacto = pronosticado.length > 0 && mismoConjunto(pronosticado, reales);

  // Si permite múltiples respuestas correctas (manual), puntúa por cantidad de aciertos.
  // Si no, mantiene todo-o-nada.
  const puntos = regla.permiteMultipleCorrectas
    ? aciertos * regla.puntos
    : (exacto ? regla.puntos : 0);

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: reales,
    aciertos,
    acerto: exacto,
    puntos,
  };
}

function evaluarRanking(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  real: ValorRespuesta,
): DetalleRegla {
  const pronosticado = comoLista(valor);
  const posiciones = regla.posiciones && regla.posiciones > 0 ? regla.posiciones : pronosticado.length;
  const reales = Array.isArray(real)
    ? real.filter((id): id is string => typeof id === 'string').slice(0, posiciones)
    : [];

  let aciertos = 0;
  for (let i = 0; i < posiciones; i++) {
    if (pronosticado[i] && pronosticado[i] === reales[i]) {
      aciertos++;
    }
  }

  const acerto = posiciones > 0 && aciertos === posiciones;
  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado.slice(0, posiciones),
    valorReal: reales,
    aciertos,
    acerto,
    puntos: aciertos * regla.puntos,
  };
}

function evaluarNumero(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  real: ValorRespuesta,
): DetalleRegla {
  const pronosticado = comoNumero(valor);
  if (regla.permiteMultipleCorrectas && Array.isArray(real)) {
    const correctas = real
      .map((v) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN))
      .filter((n) => Number.isFinite(n));
    const acerto = pronosticado !== null && correctas.includes(pronosticado);
    return {
      reglaId: regla.id,
      nombre: regla.nombre,
      tipo: regla.tipo,
      valorPronosticado: pronosticado,
      valorReal: correctas,
      aciertos: acerto ? 1 : 0,
      acerto,
      puntos: acerto ? regla.puntos : 0,
    };
  }
  const realNum = typeof real === 'number' && Number.isFinite(real) ? real : null;
  const acerto =
    pronosticado !== null &&
    realNum !== null &&
    Number.isInteger(pronosticado) &&
    pronosticado === realNum;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: realNum,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarTexto(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  real: ValorRespuesta,
): DetalleRegla {
  const pronosticado = comoTexto(valor);
  if (regla.permiteMultipleCorrectas && Array.isArray(real)) {
    const correctas = real.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
    const pronNorm = pronosticado?.trim().toLowerCase() ?? null;
    const acerto = pronNorm !== null && correctas.some((c) => c.trim().toLowerCase() === pronNorm);
    return {
      reglaId: regla.id,
      nombre: regla.nombre,
      tipo: regla.tipo,
      valorPronosticado: pronosticado,
      valorReal: correctas,
      aciertos: acerto ? 1 : 0,
      acerto,
      puntos: acerto ? regla.puntos : 0,
    };
  }
  const realTexto = comoTexto(real);
  // Texto solo se autocorrige si hay un valor real (fuente manual => null).
  const acerto =
    pronosticado !== null &&
    realTexto !== null &&
    pronosticado.trim().toLowerCase() === realTexto.trim().toLowerCase();

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: realTexto,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarSiNo(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  real: ValorRespuesta,
): DetalleRegla {
  const pronosticado = typeof valor === 'boolean' ? valor : null;
  const realBool = typeof real === 'boolean' ? real : null;
  const acerto = pronosticado !== null && realBool !== null && pronosticado === realBool;

  return {
    reglaId: regla.id,
    nombre: regla.nombre,
    tipo: regla.tipo,
    valorPronosticado: pronosticado,
    valorReal: realBool,
    aciertos: acerto ? 1 : 0,
    acerto,
    puntos: acerto ? regla.puntos : 0,
  };
}

function evaluarRegla(
  regla: ReglaPuntaje,
  valor: ValorRespuesta | undefined,
  resultado: DatosResultado,
  correccionManual?: ValorRespuesta,
): DetalleRegla {
  const real = correccionManual !== undefined ? correccionManual : valorReal(regla, resultado);

  if (respuestaVacia(valor)) {
    return {
      reglaId: regla.id,
      nombre: regla.nombre,
      tipo: regla.tipo,
      valorPronosticado: null,
      valorReal: real,
      aciertos: 0,
      acerto: false,
      puntos: 0,
    };
  }

  switch (regla.tipo) {
    case 'seleccion':
      return evaluarSeleccion(regla, valor, real);
    case 'seleccion_multiple':
      return evaluarSeleccionMultiple(regla, valor, real);
    case 'ranking':
      return evaluarRanking(regla, valor, real);
    case 'numero':
      return evaluarNumero(regla, valor, real);
    case 'texto':
      return evaluarTexto(regla, valor, real);
    case 'si_no':
      return evaluarSiNo(regla, valor, real);
    default:
      return {
        reglaId: regla.id,
        nombre: regla.nombre,
        tipo: regla.tipo,
        valorPronosticado: valor ?? null,
        valorReal: real,
        aciertos: 0,
        acerto: false,
        puntos: 0,
      };
  }
}

/**
 * Calcula el puntaje de un pronostico contra el resultado real de una carrera.
 * Funcion pura para poder testearla sin base de datos.
 */
export function calcularPuntaje(
  respuestas:
    | RespuestaRegla[]
    | Record<string, ValorRespuesta>
    | null
    | undefined,
  resultado: DatosResultado,
  reglas: ReglasProde | null | undefined,
  correccionesManuales?:
    | RespuestaRegla[]
    | Record<string, ValorRespuesta>
    | null,
): DesglosePuntaje {
  const listaReglas = Array.isArray(reglas?.reglas) ? reglas.reglas : [];
  const mapa = normalizarRespuestas(respuestas);
  const mapaCorrecciones = normalizarRespuestas(correccionesManuales ?? null);

  const detalles = listaReglas.map((regla) =>
    evaluarRegla(regla, mapa.get(regla.id), resultado, mapaCorrecciones.has(regla.id) ? mapaCorrecciones.get(regla.id) : undefined),
  );

  return {
    reglas: detalles,
    total: detalles.reduce((total, detalle) => total + detalle.puntos, 0),
  };
}
