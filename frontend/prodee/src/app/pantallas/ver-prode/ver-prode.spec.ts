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
  ReglasProde,
  RespuestaRegla,
} from '../../Servicios/prodes';
import { Equipo, F1, Piloto } from '../../Servicios/f1';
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

const equipos: Equipo[] = [
  { id: 'e1', nombre: 'Red Bull', nacionalidad: 'AT', color: '#111111' },
  { id: 'e2', nombre: 'McLaren', nacionalidad: 'GB', color: '#ff8700' },
  { id: 'e3', nombre: 'Ferrari', nacionalidad: 'IT', color: '#dc0000' },
];

const reglas: ReglasProde = {
  reglas: [
    { id: 'podio', nombre: 'Podio', tipo: 'top', puntos: 5, posiciones: 3 },
    { id: 'pole', nombre: 'Pole', tipo: 'pole', puntos: 3 },
    { id: 'vr', nombre: 'Vuelta rápida', tipo: 'vuelta_rapida', puntos: 2 },
    {
      id: 'ver-gana',
      nombre: 'Verstappen gana',
      tipo: 'booleano',
      puntos: 4,
      condicion: 'piloto_gana',
      objetivoId: 'p1',
    },
  ],
};

const respuestasBase: RespuestaRegla[] = [
  { reglaId: 'podio', valor: ['p1', 'p2', 'p3'] },
  { reglaId: 'pole', valor: 'p1' },
  { reglaId: 'vr', valor: 'p2' },
  { reglaId: 'ver-gana', valor: true },
];

function crearPronostico(overrides: Partial<Pronostico> = {}): Pronostico {
  return {
    id: 'pr1',
    prodeId: 'p1',
    usuarioId: 'u1',
    carreraId: 'c1',
    respuestas: respuestasBase,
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
  reglas,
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
    equipoGanadorId: 'e1',
    abandonos: [],
    clasificacion: ['p1', 'p2', 'p4'],
  },
  miPronostico: crearPronostico({
    id: 'pr2',
    carreraId: 'c2',
    puntos: 22,
    respuestas: [
      { reglaId: 'podio', valor: ['p1', 'p2', 'p3'] },
      { reglaId: 'pole', valor: 'p1' },
      { reglaId: 'vr', valor: 'p3' },
      { reglaId: 'ver-gana', valor: true },
    ],
    desglose: {
      reglas: [
        {
          reglaId: 'podio',
          nombre: 'Podio',
          tipo: 'top',
          valorPronosticado: ['p1', 'p2', 'p3'],
          valorReal: ['p1', 'p2', 'p4'],
          aciertos: 2,
          acerto: false,
          puntos: 10,
        },
        {
          reglaId: 'pole',
          nombre: 'Pole',
          tipo: 'pole',
          valorPronosticado: 'p1',
          valorReal: 'p1',
          aciertos: 1,
          acerto: true,
          puntos: 3,
        },
        {
          reglaId: 'vr',
          nombre: 'Vuelta rápida',
          tipo: 'vuelta_rapida',
          valorPronosticado: 'p3',
          valorReal: 'p2',
          aciertos: 0,
          acerto: false,
          puntos: 0,
        },
        {
          reglaId: 'ver-gana',
          nombre: 'Verstappen gana',
          tipo: 'booleano',
          valorPronosticado: true,
          valorReal: true,
          aciertos: 1,
          acerto: true,
          puntos: 4,
        },
      ],
      total: 17,
    },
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
  let f1: {
    pilotos: ReturnType<typeof vi.fn>;
    equipos: ReturnType<typeof vi.fn>;
  };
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
    f1 = {
      pilotos: vi.fn(() => of(pilotos)),
      equipos: vi.fn(() => of(equipos)),
    };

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

  it('carga prode, carreras, ranking, miembros, pilotos y equipos', async () => {
    await crear();

    expect(c().prode()?.id).toBe('p1');
    expect(c().carreras()).toHaveLength(2);
    expect(c().ranking()).toHaveLength(2);
    expect(c().miembros()).toHaveLength(2);
    expect(c().pilotos()).toHaveLength(4);
    expect(c().equipos()).toHaveLength(3);
    expect(c().cargando()).toBe(false);
    expect(prodes.detalle).toHaveBeenCalledWith('p1');
    expect(prodes.carreras).toHaveBeenCalledWith('p1');
    expect(f1.equipos).toHaveBeenCalled();
  });

  it('selecciona la primera carrera abierta y precarga las respuestas', async () => {
    await crear();

    expect(c().carreraSel()?.id).toBe('c1');
    expect(c().respuestas()).toEqual({
      podio: ['p1', 'p2', 'p3'],
      pole: 'p1',
      vr: 'p2',
      'ver-gana': true,
    });
    expect(c().totalPronosticos()).toBe(2);
  });

  it('refleja las respuestas precargadas en el formulario', async () => {
    await crear();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const posiciones =
      el.querySelectorAll<HTMLSelectElement>('.posiciones-grid select');

    expect(posiciones).toHaveLength(3);
    expect(posiciones[0].value).toBe('p1');
    expect(posiciones[1].value).toBe('p2');
    expect(posiciones[2].value).toBe('p3');

    const selects = el.querySelectorAll<HTMLSelectElement>('.regla-form select');
    expect(selects).toHaveLength(5);
    expect(selects[3].value).toBe('p1');
    expect(selects[4].value).toBe('p2');
  });

  it('marca como cerradas las carreras cuya clasificación ya empezó', async () => {
    await crear();

    expect(c().cerrada(abierta)).toBe(false);
    expect(c().cerrada(cerrada)).toBe(true);
  });

  it('excluye de las opciones a los pilotos ya elegidos en el mismo top', async () => {
    await crear();

    const opciones = c()
      .opcionesTop('podio', 0)
      .map((piloto: Piloto) => piloto.id);

    expect(opciones).toContain('p1');
    expect(opciones).toContain('p4');
    expect(opciones).not.toContain('p2');
    expect(opciones).not.toContain('p3');
  });

  it('actualiza las respuestas del formulario', async () => {
    await crear();

    c().setTop('podio', 0, 'p4');
    expect(c().valorTop('podio', 0)).toBe('p4');

    c().setTop('podio', 0, '');
    expect(c().valorTop('podio', 0)).toBe('');

    c().setPilotoRespuesta('pole', 'p2');
    expect(c().valor('pole')).toBe('p2');

    c().setPilotoRespuesta('vr', '');
    expect(c().valor('vr')).toBeNull();

    c().setBooleano('ver-gana', false);
    expect(c().valor('ver-gana')).toBe(false);
  });

  it('no guarda si falta completar alguna posición', async () => {
    await crear();
    c().respuestas.update((actuales: Record<string, unknown>) => ({
      ...actuales,
      podio: ['p1', '', 'p3'],
    }));

    c().guardar();

    expect(prodes.guardarPronostico).not.toHaveBeenCalled();
    expect(c().errorForm()).toContain('Completá las 3 posiciones');
  });

  it('no guarda si no se eligió un piloto de pole', async () => {
    await crear();
    c().setPilotoRespuesta('pole', '');

    c().guardar();

    expect(prodes.guardarPronostico).not.toHaveBeenCalled();
    expect(c().errorForm()).toContain('Elegí un piloto en "Pole"');
  });

  it('guarda el pronóstico y actualiza la carrera seleccionada', async () => {
    await crear();
    const guardado = crearPronostico({
      respuestas: [
        { reglaId: 'podio', valor: ['p4', 'p2', 'p3'] },
        { reglaId: 'pole', valor: 'p1' },
        { reglaId: 'vr', valor: 'p2' },
        { reglaId: 'ver-gana', valor: true },
      ],
    });
    prodes.guardarPronostico.mockReturnValue(of(guardado));
    c().setTop('podio', 0, 'p4');

    c().guardar();

    expect(prodes.guardarPronostico).toHaveBeenCalledWith('p1', 'c1', {
      respuestas: [
        { reglaId: 'podio', valor: ['p4', 'p2', 'p3'] },
        { reglaId: 'pole', valor: 'p1' },
        { reglaId: 'vr', valor: 'p2' },
        { reglaId: 'ver-gana', valor: true },
      ],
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

  it('formatea los valores según el tipo de regla', async () => {
    await crear();

    const podio = c().reglas().find((regla: any) => regla.id === 'podio');
    const boolean = c().reglas().find((regla: any) => regla.id === 'ver-gana');

    expect(c().formatearValor(podio, ['p1', 'p2', 'p3'])).toBe(
      'Max Verstappen, Lando Norris, Charles Leclerc',
    );
    expect(c().formatearValor(podio, null)).toBe('—');
    expect(c().formatearValor(boolean, true)).toBe('Sí');
    expect(c().formatearValor(boolean, false)).toBe('No');
    expect(c().descripcionRegla(podio)).toBe('Top 3 · 5 pts por posición');
  });

  it('busca el detalle del desglose por regla', async () => {
    await crear();
    c().seleccionarCarrera(cerrada);

    expect(c().detalleDe('podio')).toMatchObject({
      aciertos: 2,
      acerto: false,
      puntos: 10,
    });
    expect(c().detalleDe('pole')).toMatchObject({ acerto: true, puntos: 3 });
    expect(c().detalleDe('inexistente')).toBeNull();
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
