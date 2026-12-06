export type RolUsuario = 'usuario' | 'administrador';

export type RolProde = 'creador' | 'miembro';

export type EstadoCarrera = 'programada' | 'en_curso' | 'finalizada';

/** Control del formulario que ve el jugador al cargar su pronóstico. */
export type TipoControl =
  | 'seleccion'
  | 'seleccion_multiple'
  | 'ranking'
  | 'numero'
  | 'texto'
  | 'si_no';

/** Dato real de F1 usado para corregir automáticamente la regla. */
export type FuenteDatoF1 =
  | 'ganador'
  | 'pole'
  | 'vuelta_rapida'
  | 'equipo_ganador'
  | 'posicion_piloto'
  | 'clasificacion_final'
  | 'podio'
  | 'abandonos'
  | 'manual';

export const TIPOS_CONTROL: TipoControl[] = [
  'seleccion',
  'seleccion_multiple',
  'ranking',
  'numero',
  'texto',
  'si_no',
];

export const FUENTES_DATO_F1: FuenteDatoF1[] = [
  'ganador',
  'pole',
  'vuelta_rapida',
  'equipo_ganador',
  'posicion_piloto',
  'clasificacion_final',
  'podio',
  'abandonos',
  'manual',
];

export interface ReglaPuntaje {
  /** Identificador estable dentro del prode. */
  id: string;
  /** Nombre libre que ve el jugador. */
  nombre: string;
  /** Tipo de control del formulario. */
  tipo: TipoControl;
  /** Dato de F1 con el que se corrige automáticamente. */
  fuente: FuenteDatoF1;
  /** Puntos por acierto (en ranking, por cada posición acertada). */
  puntos: number;
  /** Para ranking/clasificación: cantidad de posiciones. */
  posiciones?: number;
  /** Para posición de un piloto: piloto a evaluar. */
  pilotoId?: string;
  /** Si la corrección manual acepta más de una respuesta correcta (no aplica a ranking ni si_no). */
  permiteMultipleCorrectas?: boolean;
}

export interface ReglasProde {
  reglas: ReglaPuntaje[];
}

export type ValorRespuesta = string | number | boolean | string[] | number[] | null;

export interface RespuestaRegla {
  reglaId: string;
  valor: ValorRespuesta;
}

export interface DetalleRegla {
  reglaId: string;
  nombre: string;
  tipo: TipoControl;
  valorPronosticado: ValorRespuesta;
  valorReal: ValorRespuesta;
  /** En ranking indica cuántas posiciones se acertaron; en el resto, 0 o 1. */
  aciertos: number;
  /** En ranking es true solo si se acertaron todas las posiciones. */
  acerto: boolean;
  puntos: number;
}

export interface DesglosePuntaje {
  reglas: DetalleRegla[];
  total: number;
}
