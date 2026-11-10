import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../core/config';

export interface ReglasProde {
  posiciones: number;
  puntosPorPosicion: number[];
  puntosPole: number;
  puntosVueltaRapida: number;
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

export interface DesglosePuntaje {
  posiciones: Array<{
    posicion: number;
    pilotoPronosticadoId: string | null;
    pilotoRealId: string | null;
    acerto: boolean;
    puntos: number;
  }>;
  pole: { acerto: boolean; puntos: number };
  vueltaRapida: { acerto: boolean; puntos: number };
  total: number;
}

export interface Pronostico {
  id: string;
  prodeId: string;
  usuarioId: string;
  carreraId: string;
  pilotoIds: string[];
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
  puntos: number;
  desglose: DesglosePuntaje | null;
  creadoEn: string;
  actualizadoEn: string;
  usuario?: UsuarioPublico;
}

export interface ResultadoProde {
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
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
  temporada?: number;
  reglas: ReglasProde;
}

export interface GuardarPronosticoPayload {
  pilotoIds: string[];
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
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
