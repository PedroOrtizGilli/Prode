import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Prodes } from '../../Servicios/prodes';
import { F1, Piloto } from '../../Servicios/f1';
import { CrearProde } from './crear-prode';

const pilotos: Piloto[] = [
  {
    id: 'p1',
    numero: 1,
    codigo: 'VER',
    nombre: 'Max',
    apellido: 'Verstappen',
    nombreCompleto: 'Max Verstappen',
    nacionalidad: 'NL',
    equipoId: 'e1',
    equipo: null,
  },
  {
    id: 'p2',
    numero: 4,
    codigo: 'NOR',
    nombre: 'Lando',
    apellido: 'Norris',
    nombreCompleto: 'Lando Norris',
    nacionalidad: 'GB',
    equipoId: 'e2',
    equipo: null,
  },
];

describe('CrearProde', () => {
  let fixture: ComponentFixture<CrearProde>;
  let prodes: { crear: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    prodes = { crear: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [CrearProde],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Prodes, useValue: prodes },
        {
          provide: F1,
          useValue: {
            pilotos: vi.fn(() => of(pilotos)),
            equipos: vi.fn(() => of([])),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CrearProde);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('arranca sin reglas y con la temporada en curso', () => {
    const c = fixture.componentInstance as any;

    expect(c.reglas()).toEqual([]);
    expect(c.anioActual).toBe(new Date().getFullYear());
    expect(c.totalMaximo()).toBe(0);
    expect(c.pilotos()).toHaveLength(2);
  });

  it('agrega una regla con el botón +', () => {
    const c = fixture.componentInstance as any;

    c.agregarRegla();

    expect(c.reglas()).toHaveLength(1);
    expect(c.reglas()[0]).toMatchObject({
      nombre: 'Ganador de la carrera',
      tipo: 'seleccion',
      fuente: 'ganador',
      puntos: 5,
    });
    expect(c.totalMaximo()).toBe(5);
  });

  it('cambia el tipo de control y ajusta fuente/campos', () => {
    const c = fixture.componentInstance as any;
    c.agregarRegla();
    const id = c.reglas()[0].id;

    c.setTipo(id, 'ranking');
    expect(c.reglas()[0]).toMatchObject({
      tipo: 'ranking',
      fuente: 'clasificacion_final',
      posiciones: 3,
    });

    c.setTipo(id, 'numero');
    expect(c.reglas()[0]).toMatchObject({
      tipo: 'numero',
      fuente: 'posicion_piloto',
      pilotoId: 'p1',
    });

    c.setTipo(id, 'seleccion_multiple');
    expect(c.reglas()[0]).toMatchObject({
      tipo: 'seleccion_multiple',
      fuente: 'podio',
    });

    c.setFuente(id, 'abandonos');
    expect(c.reglas()[0].fuente).toBe('abandonos');
  });

  it('normaliza los puntos y las posiciones', () => {
    const c = fixture.componentInstance as any;
    c.agregarRegla();
    const id = c.reglas()[0].id;
    c.setTipo(id, 'ranking');

    c.setPuntos(id, '150');
    expect(c.reglas()[0].puntos).toBe(100);

    c.setPuntos(id, '-5');
    expect(c.reglas()[0].puntos).toBe(0);

    c.setPuntos(id, '7.6');
    expect(c.reglas()[0].puntos).toBe(8);

    c.setPosiciones(id, '0');
    expect(c.reglas()[0].posiciones).toBe(1);

    c.setPosiciones(id, '50');
    expect(c.reglas()[0].posiciones).toBe(20);
  });

  it('elimina una regla', () => {
    const c = fixture.componentInstance as any;
    c.agregarRegla();
    c.agregarRegla();
    const id = c.reglas()[0].id;

    c.eliminarRegla(id);

    expect(c.reglas()).toHaveLength(1);
    expect(c.reglas()[0].id).not.toBe(id);
  });

  it('no crea el prode si el nombre es demasiado corto', () => {
    const c = fixture.componentInstance as any;
    c.nombre.set('  ab  ');
    c.agregarRegla();

    c.crear();

    expect(prodes.crear).not.toHaveBeenCalled();
    expect(c.error()).toContain('al menos 3 caracteres');
  });

  it('no crea el prode sin reglas', () => {
    const c = fixture.componentInstance as any;
    c.nombre.set('Los pibes');

    c.crear();

    expect(prodes.crear).not.toHaveBeenCalled();
    expect(c.error()).toContain('al menos una regla');
  });

  it('crea el prode con las reglas armadas', () => {
    const creado = { id: 'p1', codigoInvitacion: 'ABC123' };
    prodes.crear.mockReturnValue(of(creado));
    const c = fixture.componentInstance as any;
    c.nombre.set('  Los pibes  ');
    c.descripcion.set('  Grupo de amigos  ');
    c.agregarRegla();
    const id = c.reglas()[0].id;
    c.setTipo(id, 'ranking');
    c.setNombre(id, '  Podio  ');
    c.setPuntos(id, '5');
    c.setPosiciones(id, '3');

    c.crear();

    expect(prodes.crear).toHaveBeenCalledWith({
      nombre: 'Los pibes',
      descripcion: 'Grupo de amigos',
      reglas: {
        reglas: [
          {
            id,
            nombre: 'Podio',
            tipo: 'ranking',
            fuente: 'clasificacion_final',
            puntos: 5,
            posiciones: 3,
          },
        ],
      },
    });
    expect(c.creado()).toEqual(creado);
    expect(c.cargando()).toBe(false);
  });

  it('omite la descripción si está vacía', () => {
    prodes.crear.mockReturnValue(of({ id: 'p1' }));
    const c = fixture.componentInstance as any;
    c.nombre.set('Los pibes');
    c.descripcion.set('   ');
    c.agregarRegla();

    c.crear();

    expect(prodes.crear.mock.calls[0][0].descripcion).toBeUndefined();
  });

  it('muestra el error del backend si no se puede crear', () => {
    prodes.crear.mockReturnValue(
      throwError(() => ({
        error: { message: 'Ya existe un prode con ese nombre' },
      })),
    );
    const c = fixture.componentInstance as any;
    c.nombre.set('Los pibes');
    c.agregarRegla();

    c.crear();

    expect(c.error()).toBe('Ya existe un prode con ese nombre');
    expect(c.cargando()).toBe(false);
  });

  it('navega al prode creado', () => {
    const c = fixture.componentInstance as any;
    c.creado.set({ id: 'p1' });

    c.irAlProde();

    expect(router.navigate).toHaveBeenCalledWith(['/ver-prode', 'p1']);
  });
});
