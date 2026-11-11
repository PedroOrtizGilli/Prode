import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { API_URL } from '../core/config';
import { Admin } from './admin';

describe('Admin', () => {
  let admin: Admin;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    admin = TestBed.inject(Admin);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usuarios consulta el listado de cuentas', () => {
    admin.usuarios().subscribe();

    const peticion = http.expectOne(`${API_URL}/usuarios`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush([]);
  });

  it('estadisticas consulta los totales del sistema', () => {
    let datos: unknown;
    admin.estadisticas().subscribe((r) => (datos = r));

    const peticion = http.expectOne(`${API_URL}/usuarios/estadisticas`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush({ usuarios: 3, prodes: 2, pronosticos: 10 });

    expect(datos).toEqual({ usuarios: 3, prodes: 2, pronosticos: 10 });
  });
});
