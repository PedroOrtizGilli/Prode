import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { API_URL } from '../core/config';
import { Prodes } from './prodes';

describe('Prodes', () => {
  let prodes: Prodes;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    prodes = TestBed.inject(Prodes);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crear hace POST con las reglas del prode', () => {
    const payload = {
      nombre: 'Los pibes',
      descripcion: 'Grupo de amigos',
      reglas: {
        reglas: [
          {
            id: 'podio',
            nombre: 'Podio',
            tipo: 'ranking' as const,
            fuente: 'clasificacion_final' as const,
            puntos: 5,
            posiciones: 3,
          },
          {
            id: 'pole',
            nombre: 'Pole',
            tipo: 'seleccion' as const,
            fuente: 'pole' as const,
            puntos: 3,
          },
        ],
      },
    };

    prodes.crear(payload).subscribe();

    const peticion = http.expectOne(`${API_URL}/prodes`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual(payload);
    peticion.flush({ id: 'p1' });
  });

  it('mios hace GET a /prodes/mios', () => {
    prodes.mios().subscribe();

    const peticion = http.expectOne(`${API_URL}/prodes/mios`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush([]);
  });

  it('unirse hace POST con el código', () => {
    prodes.unirse('ABC123').subscribe();

    const peticion = http.expectOne(`${API_URL}/prodes/unirse`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ codigo: 'ABC123' });
    peticion.flush({ id: 'p1' });
  });

  it('detalle, miembros, ranking y carreras usan el id del prode', () => {
    prodes.detalle('p1').subscribe();
    http.expectOne(`${API_URL}/prodes/p1`).flush({});

    prodes.miembros('p1').subscribe();
    http.expectOne(`${API_URL}/prodes/p1/miembros`).flush([]);

    prodes.ranking('p1').subscribe();
    http.expectOne(`${API_URL}/prodes/p1/ranking`).flush([]);

    prodes.carreras('p1').subscribe();
    http.expectOne(`${API_URL}/prodes/p1/carreras`).flush([]);
  });

  it('guardarPronostico hace PUT con las respuestas por regla', () => {
    const payload = {
      respuestas: [
        { reglaId: 'podio', valor: ['a', 'b', 'c'] },
        { reglaId: 'pole', valor: 'a' },
      ],
    };

    prodes.guardarPronostico('p1', 'c1', payload).subscribe();

    const peticion = http.expectOne(
      `${API_URL}/prodes/p1/pronosticos/carrera/c1`,
    );
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual(payload);
    peticion.flush({ id: 'pr1' });
  });

  it('pronosticosDelGrupo consulta la carrera indicada', () => {
    prodes.pronosticosDelGrupo('p1', 'c1').subscribe();

    const peticion = http.expectOne(
      `${API_URL}/prodes/p1/pronosticos/carrera/c1/todos`,
    );
    expect(peticion.request.method).toBe('GET');
    peticion.flush([]);
  });

  it('recalcular hace POST sin cuerpo relevante', () => {
    prodes.recalcular('p1').subscribe();

    const peticion = http.expectOne(`${API_URL}/prodes/p1/recalcular`);
    expect(peticion.request.method).toBe('POST');
    peticion.flush({ actualizados: 3 });
  });

  it('eliminar hace DELETE del prode', () => {
    prodes.eliminar('p1').subscribe();

    const peticion = http.expectOne(`${API_URL}/prodes/p1`);
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush({ eliminado: true });
  });
});
