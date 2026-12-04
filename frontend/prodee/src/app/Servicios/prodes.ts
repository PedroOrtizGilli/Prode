import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../core/config';

export type TipoRegla =
  | 'top'
  | 'posicion'
  | 'pole'
  | 'vuelta_rapida'
  | 'booleano';

export type CondicionBooleana =
  | 'pole_gana'
  | 'piloto_gana'
  | 'piloto_podio'
  | 'equipo_gana'
  | 'piloto_abandona';

export interface ReglaPuntaje {
  id: string;
  nombre: string;
  tipo: TipoRegla;
  puntos: number;
  posiciones?: number;
  pilotoId?: string;
  condicion?: CondicionBooleana;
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

export interface GuardarPronosticoPayload {
  respuestas: RespuestaRegla[];
}

export const ETIQUETAS_TIPO_REGLA: Record<TipoRegla, string> = {
  top: 'Top / podio',
  posicion: 'Posición de un piloto',
  pole: 'Pole position',
  vuelta_rapida: 'Vuelta rápida',
  booleano: 'Sí / No',
};

export const TIPOS_REGLA: TipoRegla[] = [
  'top',
  'posicion',
  'pole',
  'vuelta_rapida',
  'booleano',
];

export interface DefinicionCondicion {
  valor: CondicionBooleana;
  etiqueta: string;
  objetivo: 'piloto' | 'equipo' | null;
}

export const DEFINICIONES_CONDICION: DefinicionCondicion[] = [
  { valor: 'pole_gana', etiqueta: 'La pole gana la carrera', objetivo: null },
  {
    valor: 'piloto_gana',
    etiqueta: 'Un piloto gana la carrera',
    objetivo: 'piloto',
  },
  {
    valor: 'piloto_podio',
    etiqueta: 'Un piloto termina en el podio',
    objetivo: 'piloto',
  },
  {
    valor: 'equipo_gana',
    etiqueta: 'Un equipo gana la carrera',
    objetivo: 'equipo',
  },
  {
    valor: 'piloto_abandona',
    etiqueta: 'Un piloto abandona la carrera',
    objetivo: 'piloto',
  },
];

export function definicionCondicion(
  condicion: CondicionBooleana | undefined,
): DefinicionCondicion | undefined {
  return DEFINICIONES_CONDICION.find((item) => item.valor === condicion);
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

  eliminar(id: string) {
    return this.http.delete<{ eliminado: boolean }>(
      `${API_URL}/prodes/${id}`,
    );
  }
}
