export type RolUsuario = 'usuario' | 'administrador';

export type RolProde = 'creador' | 'miembro';

export type EstadoCarrera = 'programada' | 'en_curso' | 'finalizada';

/** Tipos de regla que el creador puede agregar al prode. */
export type TipoRegla =
  | 'top'
  | 'posicion'
  | 'pole'
  | 'vuelta_rapida'
  | 'booleano';

/** Condiciones de sí/no que se pueden resolver automáticamente con Jolpica. */
export type CondicionBooleana =
  | 'pole_gana'
  | 'piloto_gana'
  | 'piloto_podio'
  | 'equipo_gana'
  | 'piloto_abandona';

export const TIPOS_REGLA: TipoRegla[] = [
  'top',
  'posicion',
  'pole',
  'vuelta_rapida',
  'booleano',
];

export const CONDICIONES_BOOLEANAS: CondicionBooleana[] = [
  'pole_gana',
  'piloto_gana',
  'piloto_podio',
  'equipo_gana',
  'piloto_abandona',
];

export interface ReglaPuntaje {
  /** Identificador estable dentro del prode. */
  id: string;
  /** Nombre libre que ve el jugador. */
  nombre: string;
  tipo: TipoRegla;
  /** Puntos por acierto (en "top", por cada posición acertada). */
  puntos: number;
  /** Solo para tipo "top": cantidad de posiciones a pronosticar. */
  posiciones?: number;
  /** Solo para tipo "posicion": piloto cuya posición final se pronostica. */
  pilotoId?: string;
  /** Solo para tipo "booleano": condición que se evalúa. */
  condicion?: CondicionBooleana;
  /** Solo para tipo "booleano": piloto o equipo objetivo de la condición. */
  objetivoId?: string;
}

export interface ReglasProde {
  reglas: ReglaPuntaje[];
}

export type ValorRespuesta = string | number | boolean | string[] | null;

export interface RespuestaRegla {
  reglaId: string;
  valor: ValorRespuesta;
}

export interface DetalleRegla {
  reglaId: string;
  nombre: string;
  tipo: TipoRegla;
  valorPronosticado: ValorRespuesta;
  valorReal: ValorRespuesta;
  /** En "top" indica cuántas posiciones se acertaron; en el resto, 0 o 1. */
  aciertos: number;
  /** En "top" es true solo si se acertaron todas las posiciones. */
  acerto: boolean;
  puntos: number;
}

export interface DesglosePuntaje {
  reglas: DetalleRegla[];
  total: number;
}
