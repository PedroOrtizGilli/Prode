import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import {
  CarreraProde,
  MiembroProde,
  ProdeDetalle,
  Prodes,
  Pronostico,
  RankingProde,
} from '../../Servicios/prodes';
import { F1, Piloto } from '../../Servicios/f1';
import { Auth } from '../../Servicios/auth';
import { Usuario } from '../../core/modelos';
import { VerProde } from './ver-prode';

const usuario: Usuario = {
  id: 'u1',
  username: 'ana',
  email: 'ana@test.com',
  nombre: 'Ana',
  rol: 'usuario',
};

function crearPiloto(
  id: string,
  numero: number,
  nombreCompleto: string,
  codigo: string,
  equipo: { id: string; nombre: string; color: string },
): Piloto {
  const [nombre, ...resto] = nombreCompleto.split(' ');
  return {
    id,
    numero,
    codigo,
    nombre,
    apellido: resto.join(' '),
    nombreCompleto,
    nacionalidad: 'XX',
    equipoId: equipo.id,
    equipo: {
      id: equipo.id,
      nombre: equipo.nombre,
      nacionalidad: 'XX',
      color: equipo.color,
    },
  };
}

const pilotos: Piloto[] = [
  crearPiloto('p1', 1, 'Max Verstappen', 'VER', {
    id: 'e1',
    nombre: 'Red Bull',
    color: '#111111',
  }),
  crearPiloto('p2', 2, 'Lando Norris', 'NOR', {
    id: 'e2',
    nombre: 'McLaren',
    color: '#ff8700',
  }),
  crearPiloto('p3', 3, 'Charles Leclerc', 'LEC', {
    id: 'e3',
    nombre: 'Ferrari',
    color: '#dc0000',
  }),
  crearPiloto('p4', 4, 'Oscar Piastri', 'PIA', {
    id: 'e2',
    nombre: 'McLaren',
    color: '#ff8700',
  }),
];

function crearPronostico(overrides: Partial<Pronostico> = {}): Pronostico {
  return {
    id: 'pr1',
    prodeId: 'p1',
    usuarioId: 'u1',
    carreraId: 'c1',
    pilotoIds: ['p1', 'p2', 'p3'],
    polePilotoId: 'p1',
    vueltaRapidaPilotoId: 'p2',
    puntos: 0,
    desglose: null,
    creadoEn: '2026-01-01T00:00:00Z',
    actualizadoEn: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function crearCarrera(overrides: Partial<CarreraProde> = {}): CarreraProde {
  return {
    id: 'c1',
    temporada: 2026,
    ronda: 1,
    nombre: 'GP Abierto',
    circuito: 'Circuito',
    ciudad: 'Ciudad',
    pais: 'País',
    fechaClasificacion: null,
    fechaCarrera: new Date(Date.now() + 10 * 86_400_000).toISOString(),
    estado: 'programada',
    tieneResultados: false,
    resultado: null,
    miPronostico: null,
    ...overrides,
  };
}

const prode: ProdeDetalle = {
  id: 'p1',
  nombre: 'Prode Test',
  descripcion: 'Un prode',
  temporada: 2026,
  codigoInvitacion: 'ABC123',
  reglas: {
    posiciones: 3,
    puntosPorPosicion: [10, 6, 4],
    puntosPole: 3,
    puntosVueltaRapida: 2,
  },
  creadoEn: '2026-01-01T00:00:00Z',
  creador: { id: 'u1', username: 'ana', nombre: 'Ana' },
  miRol: 'creador',
  cantidadMiembros: 2,
  misPuntos: 30,
};

const ranking: RankingProde[] = [
  {
    id: 'u1',
    username: 'ana',
    nombre: 'Ana',
    rol: 'creador',
    puntos: 30,
    pronosticosCargados: 2,
    posicion: 1,
  },
  {
    id: 'u2',
    username: 'beto',
    nombre: 'Beto',
    rol: 'miembro',
    puntos: 10,
    pronosticosCargados: 1,
    posicion: 2,
  },
];

const miembros: MiembroProde[] = [
  {
    id: 'u1',
    username: 'ana',
    nombre: 'Ana',
    rol: 'creador',
    unidoEn: '2026-01-01T00:00:00Z',
    puntos: 30,
  },
  {
    id: 'u2',
    username: 'beto',
    nombre: 'Beto',
    rol: 'miembro',
    unidoEn: '2026-01-02T00:00:00Z',
    puntos: 10,
  },
];

const abierta = crearCarrera({ id: 'c1', miPronostico: crearPronostico() });
const cerrada = crearCarrera({
  id: 'c2',
  ronda: 2,
  nombre: 'GP Cerrado',
  fechaCarrera: new Date(Date.now() - 10 * 86_400_000).toISOString(),
  estado: 'finalizada',
  tieneResultados: true,
  resultado: {
    polePilotoId: 'p1',
    vueltaRapidaPilotoId: 'p2',
    clasificacion: ['p1', 'p2', 'p4'],
  },
  miPronostico: crearPronostico({
    id: 'pr2',
    carreraId: 'c2',
    vueltaRapidaPilotoId: 'p3',
    puntos: 22,
  }),
});

describe('VerProde', () => {
  let fixture: ComponentFixture<VerProde>;
  let prodes: {
    detalle: ReturnType<typeof vi.fn>;
    carreras: ReturnType<typeof vi.fn>;
    ranking: ReturnType<typeof vi.fn>;
    miembros: ReturnType<typeof vi.fn>;
    guardarPronostico: ReturnType<typeof vi.fn>;
    pronosticosDelGrupo: ReturnType<typeof vi.fn>;
    recalcular: ReturnType<typeof vi.fn>;
    eliminar: ReturnType<typeof vi.fn>;
  };
  let f1: { pilotos: ReturnType<typeof vi.fn> };
  let router: Router;

  async function crear(
    id: string | null = 'p1',
    fallarCarga = false,
  ): Promise<void> {
    prodes = {
      detalle: fallarCarga
        ? vi.fn(() =>
            throwError(() => ({ error: { message: 'Prode no encontrado' } })),
          )
        : vi.fn(() => of(prode)),
      carreras: vi.fn(() => of([abierta, cerrada])),
      ranking: vi.fn(() => of(ranking)),
      miembros: vi.fn(() => of(miembros)),
      guardarPronostico: vi.fn(),
      pronosticosDelGrupo: vi.fn(),
      recalcular: vi.fn(),
      eliminar: vi.fn(),
    };
    f1 = { pilotos: vi.fn(() => of(pilotos)) };

    await TestBed.configureTestingModule({
      imports: [VerProde],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(id ? { id } : {}),
            },
          },
        },
        { provide: Prodes, useValue: prodes },
        { provide: F1, useValue: f1 },
        { provide: Auth, useValue: { usuario: signal<Usuario | null>(usuario) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerProde);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  }

  const c = () => fixture.componentInstance as any;

  it('carga prode, carreras, ranking, miembros y pilotos', async () => {
    await crear();

    expect(c().prode()?.id).toBe('p1');
    expect(c().carreras()).toHaveLength(2);
    expect(c().ranking()).toHaveLength(2);
    expect(c().miembros()).toHaveLength(2);
    expect(c().pilotos()).toHaveLength(4);
    expect(c().cargando()).toBe(false);
    expect(prodes.detalle).toHaveBeenCalledWith('p1');
    expect(prodes.carreras).toHaveBeenCalledWith('p1');
  });

  it('selecciona la primera carrera abierta y precarga el pronóstico', async () => {
    await crear();

    expect(c().carreraSel()?.id).toBe('c1');
    expect(c().seleccion()).toEqual(['p1', 'p2', 'p3']);
    expect(c().pole()).toBe('p1');
    expect(c().vuelta()).toBe('p2');
    expect(c().totalPronosticos()).toBe(2);
  });

  it('refleja la selección precargada en los select del formulario', async () => {
    await crear();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const posiciones =
      el.querySelectorAll<HTMLSelectElement>('.posiciones-grid select');

    expect(posiciones).toHaveLength(3);
    expect(posiciones[0].value).toBe('p1');
    expect(posiciones[1].value).toBe('p2');
    expect(posiciones[2].value).toBe('p3');
    expect(el.querySelector<HTMLSelectElement>('#pole')?.value).toBe('p1');
    expect(el.querySelector<HTMLSelectElement>('#vuelta')?.value).toBe('p2');
  });

  it('marca como cerradas las carreras cuya clasificación ya empezó', async () => {
    await crear();

    expect(c().cerrada(abierta)).toBe(false);
    expect(c().cerrada(cerrada)).toBe(true);
  });

  it('excluye de las opciones a los pilotos ya elegidos en otras posiciones', async () => {
    await crear();

    const opciones = c()
      .opciones(0)
      .map((piloto: Piloto) => piloto.id);

    expect(opciones).toContain('p1');
    expect(opciones).toContain('p4');
    expect(opciones).not.toContain('p2');
    expect(opciones).not.toContain('p3');
  });

  it('actualiza la selección y los extras', async () => {
    await crear();

    c().setPiloto(0, 'p4');
    expect(c().seleccion()[0]).toBe('p4');

    c().setPiloto(0, '');
    expect(c().seleccion()[0]).toBeNull();

    c().setPole('p2');
    expect(c().pole()).toBe('p2');

    c().setPole('');
    expect(c().pole()).toBeNull();

    c().setVuelta('p3');
    expect(c().vuelta()).toBe('p3');
  });

  it('no guarda si falta completar alguna posición', async () => {
    await crear();
    c().seleccion.set(['p1', null, 'p3']);

    c().guardar();

    expect(prodes.guardarPronostico).not.toHaveBeenCalled();
    expect(c().errorForm()).toContain('Completá todas las posiciones');
  });

  it('guarda el pronóstico y actualiza la carrera seleccionada', async () => {
    await crear();
    const guardado = crearPronostico({
      pilotoIds: ['p4', 'p2', 'p3'],
    });
    prodes.guardarPronostico.mockReturnValue(of(guardado));
    c().setPiloto(0, 'p4');

    c().guardar();

    expect(prodes.guardarPronostico).toHaveBeenCalledWith('p1', 'c1', {
      pilotoIds: ['p4', 'p2', 'p3'],
      polePilotoId: 'p1',
      vueltaRapidaPilotoId: 'p2',
    });
    expect(c().carreraSel()?.miPronostico).toEqual(guardado);
    expect(c().mensaje()).toBe('Pronóstico guardado correctamente.');
    expect(c().guardando()).toBe(false);
    expect(prodes.ranking).toHaveBeenCalledTimes(2);
  });

  it('muestra el error del backend al guardar', async () => {
    await crear();
    prodes.guardarPronostico.mockReturnValue(
      throwError(() => ({ error: { message: 'La carrera ya cerró' } })),
    );

    c().guardar();

    expect(c().errorForm()).toBe('La carrera ya cerró');
    expect(c().guardando()).toBe(false);
  });

  it('arma la comparativa entre resultado real y pronóstico', async () => {
    await crear();
    c().seleccionarCarrera(cerrada);

    expect(c().comparativa()).toEqual([
      { posicion: 1, realId: 'p1', mioId: 'p1', acerto: true },
      { posicion: 2, realId: 'p2', mioId: 'p2', acerto: true },
      { posicion: 3, realId: 'p4', mioId: 'p3', acerto: false },
    ]);
  });

  it('resuelve nombre, siglas y color de los pilotos', async () => {
    await crear();

    expect(c().nombrePiloto('p2')).toBe('Lando Norris');
    expect(c().siglasPiloto('p2')).toBe('NOR');
    expect(c().colorPiloto('p2')).toBe('#ff8700');
    expect(c().nombrePiloto(null)).toBe('—');
    expect(c().siglasPiloto(null)).toBe('—');
    expect(c().colorPiloto(null)).toBe('#888888');
    expect(c().nombrePiloto('desconocido')).toBe('desconocido');
  });

  it('carga los pronósticos del grupo de la carrera seleccionada', async () => {
    await crear();
    const grupo = [
      crearPronostico({
        id: 'pr9',
        usuario: { id: 'u2', username: 'beto', nombre: 'Beto' },
        puntos: 12,
      }),
    ];
    prodes.pronosticosDelGrupo.mockReturnValue(of(grupo));
    c().seleccionarCarrera(cerrada);

    c().verPronosticosDelGrupo();

    expect(prodes.pronosticosDelGrupo).toHaveBeenCalledWith('p1', 'c2');
    expect(c().pronosticosGrupo()).toEqual(grupo);
    expect(c().cargandoGrupo()).toBe(false);
  });

  it('recalcula y conserva el mensaje tras recargar las carreras', async () => {
    await crear();
    prodes.recalcular.mockReturnValue(of({ actualizados: 3 }));

    c().recalcular();

    expect(prodes.recalcular).toHaveBeenCalledWith('p1');
    expect(c().mensaje()).toBe('Puntajes recalculados (3 pronósticos).');
    expect(prodes.carreras).toHaveBeenCalledTimes(2);
    expect(c().carreraSel()?.id).toBe('c1');
  });

  it('elimina el prode tras confirmar y vuelve a mis prodes', async () => {
    await crear();
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(true);
    prodes.eliminar.mockReturnValue(of({ eliminado: true }));

    c().eliminar();

    expect(confirmar).toHaveBeenCalled();
    expect(prodes.eliminar).toHaveBeenCalledWith('p1');
    expect(router.navigate).toHaveBeenCalledWith(['/mis-prodes']);
  });

  it('no elimina si el usuario cancela', async () => {
    await crear();
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    c().eliminar();

    expect(prodes.eliminar).not.toHaveBeenCalled();
  });

  it('cambia de pestaña', async () => {
    await crear();

    c().cambiarTab('ranking');

    expect(c().tab()).toBe('ranking');
  });

  it('muestra el error si no puede cargar el prode', async () => {
    await crear('p1', true);

    expect(c().error()).toBe('Prode no encontrado');
    expect(c().cargando()).toBe(false);
  });

  it('vuelve a mis prodes cuando falta el id en la ruta', async () => {
    await crear(null);

    expect(router.navigate).toHaveBeenCalledWith(['/mis-prodes']);
  });
});
