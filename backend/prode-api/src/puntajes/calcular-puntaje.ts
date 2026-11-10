import type { DesglosePuntaje, ReglasProde } from '../common/types';

export interface DatosResultado {
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
  clasificacion: string[];
}

/**
 * Calcula el puntaje de un pronóstico contra el resultado real de una carrera.
 * Función pura para poder testearla sin base de datos.
 */
export function calcularPuntaje(
  pilotoIds: string[],
  polePilotoId: string | null,
  vueltaRapidaPilotoId: string | null,
  resultado: DatosResultado,
  reglas: ReglasProde,
): DesglosePuntaje {
  const posiciones: DesglosePuntaje['posiciones'] = [];
  let total = 0;

  for (let i = 0; i < reglas.posiciones; i++) {
    const pilotoPronosticadoId = pilotoIds[i] ?? null;
    const pilotoRealId = resultado.clasificacion[i] ?? null;
    const acerto =
      pilotoPronosticadoId !== null && pilotoPronosticadoId === pilotoRealId;
    const puntos = acerto ? (reglas.puntosPorPosicion[i] ?? 0) : 0;

    posiciones.push({
      posicion: i + 1,
      pilotoPronosticadoId,
      pilotoRealId,
      acerto,
      puntos,
    });
    total += puntos;
  }

  const poleAcerto =
    polePilotoId !== null && polePilotoId === resultado.polePilotoId;
  const polePuntos = poleAcerto ? reglas.puntosPole : 0;

  const vueltaAcerto =
    vueltaRapidaPilotoId !== null &&
    vueltaRapidaPilotoId === resultado.vueltaRapidaPilotoId;
  const vueltaPuntos = vueltaAcerto ? reglas.puntosVueltaRapida : 0;

  return {
    posiciones,
    pole: { acerto: poleAcerto, puntos: polePuntos },
    vueltaRapida: { acerto: vueltaAcerto, puntos: vueltaPuntos },
    total: total + polePuntos + vueltaPuntos,
  };
}
