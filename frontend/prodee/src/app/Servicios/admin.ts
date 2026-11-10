import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '../core/config';
import { Usuario } from '../core/modelos';

export interface EstadisticasAdmin {
  usuarios: number;
  prodes: number;
  pronosticos: number;
}

@Injectable({ providedIn: 'root' })
export class Admin {
  private readonly http = inject(HttpClient);

  usuarios() {
    return this.http.get<Usuario[]>(`${API_URL}/usuarios`);
  }

  estadisticas() {
    return this.http.get<EstadisticasAdmin>(
      `${API_URL}/usuarios/estadisticas`,
    );
  }
}
