export interface EstadoResultadoJolpica {
  positionText?: string;
  status?: string;
}

/** positionText de Ergast/Jolpica para resultados no clasificados. */
const TEXTOS_NO_CLASIFICADO = new Set(['R', 'D', 'E', 'W', 'F', 'N']);

/** Estados que indican que el piloto terminó la carrera. */
const ESTADOS_QUE_TERMINAN = /^(Finished|Lapped|\+\d+ Laps?)$/i;

/**
 * Determina si un piloto abandonó (no terminó o no fue clasificado).
 *
 * `Lapped` y `+N Laps` son pilotos que completaron la carrera aunque hayan
 * perdido vueltas, por lo que NO cuentan como abandono. Este detalle es
 * importante para las reglas de tipo "piloto abandona".
 */
export function esAbandono(resultado: EstadoResultadoJolpica): boolean {
  const positionText = resultado.positionText?.trim().toUpperCase();

  if (positionText && TEXTOS_NO_CLASIFICADO.has(positionText)) {
    return true;
  }

  const status = resultado.status?.trim();
  if (!status) return false;

  return !ESTADOS_QUE_TERMINAN.test(status);
}
