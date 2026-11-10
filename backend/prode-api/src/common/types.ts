export type RolUsuario = 'usuario' | 'administrador';

export type RolProde = 'creador' | 'miembro';

export type EstadoCarrera = 'programada' | 'en_curso' | 'finalizada';

export interface ReglasProde {
  /** Cantidad de posiciones a pronosticar (3 a 10). */
  posiciones: number;
  /** Puntos por acertar cada posición. El índice 0 corresponde al 1º. */
  puntosPorPosicion: number[];
  puntosPole: number;
  puntosVueltaRapida: number;
}

export interface DetallePosicion {
  posicion: number;
  pilotoPronosticadoId: string | null;
  pilotoRealId: string | null;
  acerto: boolean;
  puntos: number;
}

export interface DesglosePuntaje {
  posiciones: DetallePosicion[];
  pole: { acerto: boolean; puntos: number };
  vueltaRapida: { acerto: boolean; puntos: number };
  total: number;
}

export const REGLAS_POR_DEFECTO: ReglasProde = {
  posiciones: 10,
  puntosPorPosicion: [10, 6, 4, 3, 2, 1, 0, 0, 0, 0],
  puntosPole: 3,
  puntosVueltaRapida: 2,
};
