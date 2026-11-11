import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Carrera, F1, Piloto } from '../../Servicios/f1';
import { Calendario } from './calendario';

function carrera(overrides: Partial<Carrera> = {}): Carrera {
  return {
    id: 'c1',
    temporada: 2026,
    ronda: 1,
    nombre: 'Gran Premio de Prueba',
    circuito: 'Circuito de Prueba',
    ciudad: 'Ciudad',
    pais: 'País',
    fechaClasificacion: null,
    fechaCarrera: '2026-03-08T15:00:00Z',
    estado: 'programada',
    tieneResultados: false,
    resultado: null,
    ...overrides,
  };
}

function piloto(id: string, nombreCompleto: string): Piloto {
  return {
    id,
    numero: 1,
    codigo: 'XXX',
    nombre: nombreCompleto.split(' ')[0],
    apellido: nombreCompleto.split(' ').slice(1).join(' '),
    nombreCompleto,
    nacionalidad: 'XX',
    equipoId: 'e1',
    equipo: null,
  };
}

describe('Calendario', () => {
  let fixture: ComponentFixture<Calendario>;
  let f1: {
    pilotos: ReturnType<typeof vi.fn>;
    proximaCarrera: ReturnType<typeof vi.fn>;
    calendario: ReturnType<typeof vi.fn>;
  };

  async function crear(
    carreras: Carrera[] = [carrera()],
    fallarCalendario = false,
  ): Promise<void> {
    f1 = {
      pilotos: vi.fn(() => of([piloto('p1', 'Max Verstappen')])),
      proximaCarrera: vi.fn(() => of(carrera({ id: 'c1' }))),
      calendario: fallarCalendario
        ? vi.fn(() => throwError(() => ({ status: 0 })))
        : vi.fn(() => of(carreras)),
    };

    await TestBed.configureTestingModule({
      imports: [Calendario],
      providers: [{ provide: F1, useValue: f1 }],
    }).compileComponents();

    fixture = TestBed.createComponent(Calendario);
    fixture.detectChanges();
  }

  const c = () => fixture.componentInstance as any;

  it('carga carreras, pilotos y la próxima carrera', async () => {
    await crear([carrera(), carrera({ id: 'c2', ronda: 2 })]);

    expect(c().carreras()).toHaveLength(2);
    expect(c().pilotos()['p1'].nombreCompleto).toBe('Max Verstappen');
    expect(c().proximaId()).toBe('c1');
    expect(c().cargando()).toBe(false);
    expect(c().error()).toBeNull();
  });

  it('vuelve a cargar el calendario al cambiar de temporada', async () => {
    await crear();
    const nuevaTemporada = c().temporada() - 1;

    c().cambiarTemporada(nuevaTemporada);

    expect(c().temporada()).toBe(nuevaTemporada);
    expect(f1.calendario).toHaveBeenLastCalledWith(nuevaTemporada);
    expect(c().cargando()).toBe(false);
  });

  it('muestra un error si falla la carga del calendario', async () => {
    await crear([], true);

    expect(c().error()).toBe(
      'No se pudo conectar con el servidor. Verificá que la API esté corriendo.',
    );
    expect(c().cargando()).toBe(false);
  });

  it('resuelve el nombre del piloto y devuelve guion si falta', async () => {
    await crear();

    expect(c().nombrePiloto('p1')).toBe('Max Verstappen');
    expect(c().nombrePiloto(null)).toBe('—');
    expect(c().nombrePiloto('desconocido')).toBe('desconocido');
  });

  it('devuelve el podio con los tres primeros de la clasificación', async () => {
    await crear();

    expect(
      c().podio(
        carrera({
          resultado: {
            id: 'r1',
            carreraId: 'c1',
            polePilotoId: 'p1',
            vueltaRapidaPilotoId: 'p1',
            clasificacion: ['p1', 'p2', 'p3', 'p4'],
            actualizadoEn: '2026-03-08T15:00:00Z',
          },
        }),
      ),
    ).toEqual(['p1', 'p2', 'p3']);
    expect(c().podio(carrera())).toEqual([]);
  });

  it('etiqueta el estado de cada carrera y destaca la próxima', async () => {
    await crear();

    expect(c().etiquetaEstado(carrera({ id: 'c1' }))).toBe('Próxima');
    expect(
      c().etiquetaEstado(carrera({ id: 'otra', estado: 'en_curso' })),
    ).toBe('En curso');
    expect(
      c().etiquetaEstado(carrera({ id: 'otra', estado: 'finalizada' })),
    ).toBe('Finalizada');
    expect(
      c().etiquetaEstado(carrera({ id: 'otra', estado: 'programada' })),
    ).toBe('Programada');
  });
});
