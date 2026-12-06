import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../core/config';

export type TipoControl =
  | 'seleccion'
  | 'seleccion_multiple'
  | 'ranking'
  | 'numero'
  | 'texto'
  | 'si_no';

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

export interface ReglaPuntaje {
  id: string;
  nombre: string;
  tipo: TipoControl;
  fuente: FuenteDatoF1;
  puntos: number;
  posiciones?: number;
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
  aciertos: number;
  acerto: boolean;
  puntos: number;
}

export interface DesglosePuntaje {
  reglas: DetalleRegla[];
  total: number;
}

export interface UsuarioPublico {
  id: string;
  username: string;
  nombre: string;
}

export interface ProdeResumen {
  id: string;
  nombre: string;
  descripcion: string | null;
  temporada: number;
  codigoInvitacion: string;
  reglas: ReglasProde;
  creadoEn: string;
  creador: UsuarioPublico;
  miRol: 'creador' | 'miembro';
  cantidadMiembros: number;
  misPuntos: number;
  pronosticosCargados: number;
}

export interface ProdeDetalle {
  id: string;
  nombre: string;
  descripcion: string | null;
  temporada: number;
  codigoInvitacion: string;
  reglas: ReglasProde;
  creadoEn: string;
  creador: UsuarioPublico;
  miRol: 'creador' | 'miembro';
  cantidadMiembros: number;
  misPuntos: number;
}

export interface MiembroProde extends UsuarioPublico {
  rol: 'creador' | 'miembro';
  unidoEn: string;
  puntos: number;
}

export interface RankingProde extends UsuarioPublico {
  rol: 'creador' | 'miembro';
  puntos: number;
  pronosticosCargados: number;
  posicion: number;
}

export interface Pronostico {
  id: string;
  prodeId: string;
  usuarioId: string;
  carreraId: string;
  respuestas: RespuestaRegla[];
  puntos: number;
  desglose: DesglosePuntaje | null;
  creadoEn: string;
  actualizadoEn: string;
  usuario?: UsuarioPublico;
}

export interface ResultadoProde {
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
  equipoGanadorId: string | null;
  abandonos: string[];
  clasificacion: string[];
}

export interface CarreraProde {
  id: string;
  temporada: number;
  ronda: number;
  nombre: string;
  circuito: string;
  ciudad: string | null;
  pais: string | null;
  fechaClasificacion: string | null;
  fechaCarrera: string;
  estado: 'programada' | 'en_curso' | 'finalizada';
  tieneResultados: boolean;
  resultado: ResultadoProde | null;
  miPronostico: Pronostico | null;
}

export interface CrearProdePayload {
  nombre: string;
  descripcion?: string;
  reglas: ReglasProde;
}

export interface CorreccionManual {
  id: string;
  prodeId: string;
  carreraId: string;
  respuestas: RespuestaRegla[];
  actualizadoEn: string;
}

export interface GuardarPronosticoPayload {
  respuestas: RespuestaRegla[];
}

export const ETIQUETAS_TIPO_CONTROL: Record<TipoControl, string> = {
  seleccion: 'Selección de una lista',
  seleccion_multiple: 'Selección múltiple (checkboxes)',
  ranking: 'Ranking / orden',
  numero: 'Número',
  texto: 'Texto',
  si_no: 'Sí / No',
};

export const TIPOS_CONTROL: TipoControl[] = [
  'seleccion',
  'seleccion_multiple',
  'ranking',
  'numero',
  'texto',
  'si_no',
];

export interface DefinicionFuente {
  valor: FuenteDatoF1;
  etiqueta: string;
  tiposCompatibles: TipoControl[];
  /** Si necesita elegir un piloto al configurar la regla. */
  requierePiloto?: boolean;
  /** Si la selección es de equipos (en vez de pilotos). */
  usaEquipos?: boolean;
}

export const DEFINICIONES_FUENTE: DefinicionFuente[] = [
  { valor: 'ganador', etiqueta: 'Ganador de la carrera', tiposCompatibles: ['seleccion'] },
  { valor: 'pole', etiqueta: 'Pole position', tiposCompatibles: ['seleccion'] },
  { valor: 'vuelta_rapida', etiqueta: 'Vuelta rápida', tiposCompatibles: ['seleccion'] },
  { valor: 'equipo_ganador', etiqueta: 'Equipo ganador', tiposCompatibles: ['seleccion'], usaEquipos: true },
  { valor: 'clasificacion_final', etiqueta: 'Clasificación final (top)', tiposCompatibles: ['ranking'] },
  { valor: 'podio', etiqueta: 'Pilotos en el podio', tiposCompatibles: ['seleccion_multiple'] },
  { valor: 'abandonos', etiqueta: 'Pilotos que abandonan', tiposCompatibles: ['seleccion_multiple'] },
  { valor: 'posicion_piloto', etiqueta: 'Posición final de un piloto', tiposCompatibles: ['numero'], requierePiloto: true },
  { valor: 'manual', etiqueta: 'Corrección manual (sin automático)', tiposCompatibles: ['seleccion', 'seleccion_multiple', 'ranking', 'numero', 'texto', 'si_no'] },
];

export function fuentesParaTipo(tipo: TipoControl): DefinicionFuente[] {
  return DEFINICIONES_FUENTE.filter((f) => f.tiposCompatibles.includes(tipo));
}

export function definicionFuente(
  fuente: FuenteDatoF1 | undefined,
): DefinicionFuente | undefined {
  return DEFINICIONES_FUENTE.find((f) => f.valor === fuente);
}

@Injectable({ providedIn: 'root' })
export class Prodes {
  private readonly http = inject(HttpClient);

  crear(payload: CrearProdePayload) {
    return this.http.post<ProdeDetalle>(`${API_URL}/prodes`, payload);
  }

  mios() {
    return this.http.get<ProdeResumen[]>(`${API_URL}/prodes/mios`);
  }

  unirse(codigo: string) {
    return this.http.post<ProdeDetalle>(`${API_URL}/prodes/unirse`, {
      codigo,
    });
  }

  detalle(id: string) {
    return this.http.get<ProdeDetalle>(`${API_URL}/prodes/${id}`);
  }

  miembros(id: string) {
    return this.http.get<MiembroProde[]>(`${API_URL}/prodes/${id}/miembros`);
  }

  ranking(id: string) {
    return this.http.get<RankingProde[]>(`${API_URL}/prodes/${id}/ranking`);
  }

  carreras(id: string) {
    return this.http.get<CarreraProde[]>(
      `${API_URL}/prodes/${id}/carreras`,
    );
  }

  guardarPronostico(
    prodeId: string,
    carreraId: string,
    payload: GuardarPronosticoPayload,
  ) {
    return this.http.put<Pronostico>(
      `${API_URL}/prodes/${prodeId}/pronosticos/carrera/${carreraId}`,
      payload,
    );
  }

  pronosticosDelGrupo(prodeId: string, carreraId: string) {
    return this.http.get<Pronostico[]>(
      `${API_URL}/prodes/${prodeId}/pronosticos/carrera/${carreraId}/todos`,
    );
  }

  recalcular(id: string) {
    return this.http.post<{ actualizados: number }>(
      `${API_URL}/prodes/${id}/recalcular`,
      {},
    );
  }

  obtenerCorreccionManual(prodeId: string, carreraId: string) {
    return this.http.get<CorreccionManual | null>(
      `${API_URL}/prodes/${prodeId}/correcciones/${carreraId}`,
    );
  }

  guardarCorreccionManual(prodeId: string, carreraId: string, respuestas: RespuestaRegla[]) {
    return this.http.put<{ correccion: CorreccionManual; pronosticosActualizados: number }>(
      `${API_URL}/prodes/${prodeId}/correcciones/${carreraId}`,
      { respuestas },
    );
  }

  eliminar(id: string) {
    return this.http.delete<{ eliminado: boolean }>(
      `${API_URL}/prodes/${id}`,
    );
  }
}
