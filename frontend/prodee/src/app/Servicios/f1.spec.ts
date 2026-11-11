import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { API_URL } from '../core/config';
import { F1 } from './f1';

describe('F1', () => {
  let f1: F1;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    f1 = TestBed.inject(F1);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calendario sin temporada no envía parámetros', () => {
    f1.calendario().subscribe();

    const peticion = http.expectOne(`${API_URL}/f1/calendario`);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.has('temporada')).toBe(false);
    peticion.flush([]);
  });

  it('calendario con temporada envía el parámetro', () => {
    f1.calendario(2024).subscribe();

    const peticion = http.expectOne(
      (req) => req.url === `${API_URL}/f1/calendario`,
    );
    expect(peticion.request.params.get('temporada')).toBe('2024');
    peticion.flush([]);
  });

  it('pilotos y equipos consultan sus endpoints', () => {
    f1.pilotos().subscribe();
    http.expectOne(`${API_URL}/f1/pilotos`).flush([]);

    f1.equipos().subscribe();
    http.expectOne(`${API_URL}/f1/equipos`).flush([]);
  });

  it('proximaCarrera consulta /f1/proxima', () => {
    f1.proximaCarrera().subscribe();

    const peticion = http.expectOne(`${API_URL}/f1/proxima`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(null);
  });

  it('carrera y resultado usan el id de la carrera', () => {
    f1.carrera('c1').subscribe();
    http.expectOne(`${API_URL}/f1/carreras/c1`).flush({});

    f1.resultado('c1').subscribe();
    http.expectOne(`${API_URL}/f1/carreras/c1/resultado`).flush(null);
  });

  it('sincronizar envía el trabajo y la temporada', () => {
    f1.sincronizar('resultados', 2026).subscribe();

    const peticion = http.expectOne(`${API_URL}/f1/sync`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      que: 'resultados',
      temporada: 2026,
    });
    peticion.flush({ temporada: 2026, carrerasConResultados: 20 });
  });
});
