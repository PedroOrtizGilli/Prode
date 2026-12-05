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
  crearPiloto('p1', 1, 'Max Verstappen', 'VER', { id: 'e1', nombre: 'Red Bull', color: '#111111' }),
  crearPiloto('p2', 2, 'Lando Norris', 'NOR', { id: 'e2', nombre: 'McLaren', color: '#ff8700' }),
  crearPiloto('p3', 3, 'Charles Leclerc', 'LEC', { id: 'e3', nombre: 'Ferrari', color: '#dc0000' }),
  crearPiloto('p4', 4, 'Oscar Piastri', 'PIA', { id: 'e2', nombre: 'McLaren', color: '#ff8700' }),
];

const equipos: Equipo[] = [
  { id: 'e1', nombre: 'Red Bull', nacionalidad: 'AT', color: '#111111' },
  { id: 'e2', nombre: 'McLaren', nacionalidad: 'GB', color: '#ff8700' },
  { id: 'e3', nombre: 'Ferrari', nacionalidad: 'IT', color: '#dc0000' },
];

const reglas: ReglasProde = {
  reglas: [
    { id: 'podio', nombre: 'Podio', tipo: 'ranking', fuente: 'clasificacion_final', puntos: 5, posiciones: 3 },
    { id: 'pole', nombre: 'Pole', tipo: 'seleccion', fuente: 'pole', puntos: 3 },
    { id: 'ganador', nombre: 'Ganador', tipo: 'seleccion', fuente: 'ganador', puntos: 10 },
    { id: 'abandonos', nombre: 'Abandonos', tipo: 'seleccion_multiple', fuente: 'abandonos', puntos: 2 },
  ],
};

const respuestasBase: RespuestaRegla[] = [
  { reglaId: 'podio', valor: ['p1', 'p2', 'p3'] },
  { reglaId: 'pole', valor: 'p1' },
  { reglaId: 'ganador', valor: 'p1' },
  { reglaId: 'abandonos', valor: ['p4'] },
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
  { id: 'u1', username: 'ana', nombre: 'Ana', rol: 'creador', puntos: 30, pronosticosCargados: 2, posicion: 1 },
  { id: 'u2', username: 'beto', nombre: 'Beto', rol: 'miembro', puntos: 10, pronosticosCargados: 1, posicion: 2 },
];

const miembros: MiembroProde[] = [
  { id: 'u1', username: 'ana', nombre: 'Ana', rol: 'creador', unidoEn: '2026-01-01T00:00:00Z', puntos: 30 },
  { id: 'u2', username: 'beto', nombre: 'Beto', rol: 'miembro', unidoEn: '2026-01-02T00:00:00Z', puntos: 10 },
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
    abandonos: ['p4'],
    clasificacion: ['p1', 'p2', 'p3'],
  },
  miPronostico: crearPronostico({
    id: 'pr2',
    carreraId: 'c2',
    puntos: 22,
    respuestas: [
      { reglaId: 'podio', valor: ['p1', 'p2', 'p3'] },
      { reglaId: 'pole', valor: 'p1' },
      { reglaId: 'ganador', valor: 'p1' },
      { reglaId: 'abandonos', valor: ['p4'] },
    ],
    desglose: {
      reglas: [
        { reglaId: 'podio', nombre: 'Podio', tipo: 'ranking', valorPronosticado: ['p1', 'p2', 'p3'], valorReal: ['p1', 'p2', 'p3'], aciertos: 3, acerto: true, puntos: 15 },
        { reglaId: 'pole', nombre: 'Pole', tipo: 'seleccion', valorPronosticado: 'p1', valorReal: 'p1', aciertos: 1, acerto: true, puntos: 3 },
        { reglaId: 'ganador', nombre: 'Ganador', tipo: 'seleccion', valorPronosticado: 'p1', valorReal: 'p1', aciertos: 1, acerto: true, puntos: 10 },
        { reglaId: 'abandonos', nombre: 'Abandonos', tipo: 'seleccion_multiple', valorPronosticado: ['p4'], valorReal: ['p4'], aciertos: 1, acerto: true, puntos: 2 },
      ],
      total: 30,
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

  async function crear(id: string | null = 'p1', fallarCarga = false): Promise<void> {
    prodes = {
      detalle: fallarCarga
        ? vi.fn(() => throwError(() => ({ error: { message: 'Prode no encontrado' } })))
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
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } } },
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
  });

  it('selecciona la primera carrera abierta y precarga las respuestas', async () => {
    await crear();

    expect(c().carreraSel()?.id).toBe('c1');
    expect(c().respuestas()).toEqual({
      podio: ['p1', 'p2', 'p3'],
      pole: 'p1',
      ganador: 'p1',
      abandonos: ['p4'],
    });
  });

  it('refleja las respuestas precargadas en el formulario', async () => {
    await crear();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const posiciones = el.querySelectorAll<HTMLSelectElement>('.posiciones-grid select');
    expect(posiciones).toHaveLength(3);
    expect(posiciones[0].value).toBe('p1');
    expect(posiciones[1].value).toBe('p2');
    expect(posiciones[2].value).toBe('p3');
  });

  it('excluye de las opciones a los pilotos ya elegidos en el mismo ranking', async () => {
    await crear();

    const opciones = c().opcionesTop('podio', 0).map((piloto: Piloto) => piloto.id);
    expect(opciones).toContain('p1');
    expect(opciones).toContain('p4');
    expect(opciones).not.toContain('p2');
    expect(opciones).not.toContain('p3');
  });

  it('actualiza respuestas de ranking, selección y selección múltiple', async () => {
    await crear();

    c().setTop('podio', 0, 'p4');
    expect(c().valorTop('podio', 0)).toBe('p4');

    c().setPilotoRespuesta('pole', 'p2');
    expect(c().valor('pole')).toBe('p2');

    c().toggleMultiple('abandonos', 'p4'); // quita
    expect(c().estaSeleccionadoMultiple('abandonos', 'p4')).toBe(false);
    c().toggleMultiple('abandonos', 'p2'); // agrega
    expect(c().estaSeleccionadoMultiple('abandonos', 'p2')).toBe(true);
  });

  it('no guarda si falta completar alguna posición del ranking', async () => {
    await crear();
    c().respuestas.update((actuales: Record<string, unknown>) => ({
      ...actuales,
      podio: ['p1', '', 'p3'],
    }));

    c().guardar();

    expect(prodes.guardarPronostico).not.toHaveBeenCalled();
    expect(c().errorForm()).toContain('Completá las 3 posiciones');
  });

  it('no guarda si no se eligió una selección', async () => {
    await crear();
    c().setPilotoRespuesta('pole', '');

    c().guardar();

    expect(prodes.guardarPronostico).not.toHaveBeenCalled();
    expect(c().errorForm()).toContain('Elegí una opción en "Pole"');
  });

  it('guarda el pronóstico y actualiza la carrera seleccionada', async () => {
    await crear();
    const guardado = crearPronostico({
      respuestas: [
        { reglaId: 'podio', valor: ['p4', 'p2', 'p3'] },
        { reglaId: 'pole', valor: 'p1' },
        { reglaId: 'ganador', valor: 'p1' },
        { reglaId: 'abandonos', valor: ['p4'] },
      ],
    });
    prodes.guardarPronostico.mockReturnValue(of(guardado));
    c().setTop('podio', 0, 'p4');

    c().guardar();

    expect(prodes.guardarPronostico).toHaveBeenCalledWith('p1', 'c1', {
      respuestas: [
        { reglaId: 'podio', valor: ['p4', 'p2', 'p3'] },
        { reglaId: 'pole', valor: 'p1' },
        { reglaId: 'ganador', valor: 'p1' },
        { reglaId: 'abandonos', valor: ['p4'] },
      ],
    });
    expect(c().carreraSel()?.miPronostico).toEqual(guardado);
    expect(c().mensaje()).toBe('Pronóstico guardado correctamente.');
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

  it('formatea valores según tipo y fuente', async () => {
    await crear();
    const podio = c().reglas().find((r: any) => r.id === 'podio');
    const pole = c().reglas().find((r: any) => r.id === 'pole');
    const abandonos = c().reglas().find((r: any) => r.id === 'abandonos');

    expect(c().formatearValor(podio, ['p1', 'p2', 'p3'])).toBe('Max Verstappen, Lando Norris, Charles Leclerc');
    expect(c().formatearValor(pole, 'p1')).toBe('Max Verstappen');
    expect(c().formatearValor(abandonos, ['p4'])).toBe('Oscar Piastri');
    expect(c().formatearValor(abandonos, [])).toBe('Ninguno');
  });

  it('busca el detalle del desglose por regla', async () => {
    await crear();
    c().seleccionarCarrera(cerrada);

    expect(c().detalleDe('podio')).toMatchObject({ aciertos: 3, acerto: true, puntos: 15 });
    expect(c().detalleDe('inexistente')).toBeNull();
  });

  it('carga los pronósticos del grupo de la carrera seleccionada', async () => {
    await crear();
    const grupo = [crearPronostico({ id: 'pr9', usuario: { id: 'u2', username: 'beto', nombre: 'Beto' }, puntos: 12 })];
    prodes.pronosticosDelGrupo.mockReturnValue(of(grupo));
    c().seleccionarCarrera(cerrada);

    c().verPronosticosDelGrupo();

    expect(prodes.pronosticosDelGrupo).toHaveBeenCalledWith('p1', 'c2');
    expect(c().pronosticosGrupo()).toEqual(grupo);
  });

  it('recalcula y conserva el mensaje tras recargar las carreras', async () => {
    await crear();
    prodes.recalcular.mockReturnValue(of({ actualizados: 3 }));

    c().recalcular();

    expect(prodes.recalcular).toHaveBeenCalledWith('p1');
    expect(c().mensaje()).toBe('Puntajes recalculados (3 pronósticos).');
    expect(prodes.carreras).toHaveBeenCalledTimes(2);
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

  it('muestra el error si no puede cargar el prode', async () => {
    await crear('p1', true);
    expect(c().error()).toBe('Prode no encontrado');
    expect(c().cargando()).toBe(false);
  });
});
