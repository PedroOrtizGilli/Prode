import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { API_URL } from '../core/config';

export interface Equipo {
  id: string;
  nombre: string;
  nacionalidad: string | null;
  color: string;
}

export interface Piloto {
  id: string;
  numero: number | null;
  codigo: string | null;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  nacionalidad: string | null;
  equipoId: string | null;
  equipo: Equipo | null;
}

export interface Carrera {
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
  resultado?: ResultadoCarrera | null;
}

export interface ResultadoCarrera {
  id: string;
  carreraId: string;
  polePilotoId: string | null;
  vueltaRapidaPilotoId: string | null;
  equipoGanadorId: string | null;
  abandonos: string[];
  clasificacion: string[];
  actualizadoEn: string;
}

export interface GuardarResultadoPayload {
  polePilotoId?: string | null;
  vueltaRapidaPilotoId?: string | null;
  equipoGanadorId?: string | null;
  abandonos?: string[];
  clasificacion?: string[];
}

export interface ResumenSincronizacion {
  temporada: number;
  calendario?: { carreras: number };
  pilotos?: { pilotos: number; equipos: number; aviso?: string };
  resultados?: { carrerasConResultados: number };
  carreras?: number;
  carrerasConResultados?: number;
}

@Injectable({ providedIn: 'root' })
export class F1 {
  private readonly http = inject(HttpClient);

  calendario(temporada?: number) {
    let params = new HttpParams();
    if (temporada) params = params.set('temporada', temporada);
    return this.http.get<Carrera[]>(`${API_URL}/f1/calendario`, { params });
  }

  pilotos() {
    return this.http.get<Piloto[]>(`${API_URL}/f1/pilotos`);
  }

  equipos() {
    return this.http.get<Equipo[]>(`${API_URL}/f1/equipos`);
  }

  proximaCarrera() {
    return this.http.get<Carrera | null>(`${API_URL}/f1/proxima`);
  }

  carrera(id: string) {
    return this.http.get<Carrera & { resultado?: ResultadoCarrera }>(
      `${API_URL}/f1/carreras/${id}`,
    );
  }

  resultado(id: string) {
    return this.http.get<ResultadoCarrera | null>(
      `${API_URL}/f1/carreras/${id}/resultado`,
    );
  }

  guardarResultado(id: string, payload: GuardarResultadoPayload) {
    return this.http.put<{ resultado: ResultadoCarrera; pronosticosActualizados: number }>(
      `${API_URL}/f1/carreras/${id}/resultado`,
      payload,
    );
  }

  sincronizar(
    que: 'todo' | 'calendario' | 'pilotos' | 'resultados',
    temporada?: number,
  ) {
    return this.http.post<ResumenSincronizacion>(
      `${API_URL}/f1/sync`,
      { que, temporada },
    );
  }
}
