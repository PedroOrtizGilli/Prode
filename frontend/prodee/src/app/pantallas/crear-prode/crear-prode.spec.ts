import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Prodes } from '../../Servicios/prodes';
import { CrearProde } from './crear-prode';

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
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CrearProde);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('arranca con top 10 y el puntaje por defecto', () => {
    const c = fixture.componentInstance as any;

    expect(c.posiciones()).toBe(10);
    expect(c.puntos()).toEqual([10, 6, 4, 3, 2, 1, 0, 0, 0, 0]);
    expect(c.totalMaximo()).toBe(31);
  });

  it('cambiar la cantidad de posiciones recorta o completa los puntos', () => {
    const c = fixture.componentInstance as any;

    c.cambiarPosiciones(3);
    expect(c.posiciones()).toBe(3);
    expect(c.puntos()).toEqual([10, 6, 4]);

    c.cambiarPosiciones(6);
    expect(c.puntos()).toEqual([10, 6, 4, 3, 2, 1]);
  });

  it('normaliza los puntos ingresados entre 0 y 100', () => {
    const c = fixture.componentInstance as any;

    c.setPunto(0, '150');
    c.setPunto(1, '-20');
    c.setPunto(2, 'abc');
    c.setPunto(3, '7.6');

    expect(c.puntos().slice(0, 4)).toEqual([100, 0, 0, 8]);
  });

  it('normaliza los puntos de pole y vuelta rápida', () => {
    const c = fixture.componentInstance as any;

    c.setPuntosPole('250');
    c.setPuntosVueltaRapida('-1');

    expect(c.puntosPole()).toBe(100);
    expect(c.puntosVueltaRapida()).toBe(0);
  });

  it('no crea el prode si el nombre es demasiado corto', () => {
    const c = fixture.componentInstance as any;
    c.nombre.set('  ab  ');

    c.crear();

    expect(prodes.crear).not.toHaveBeenCalled();
    expect(c.error()).toContain('al menos 3 caracteres');
  });

  it('crea el prode con los datos y reglas elegidas', () => {
    const creado = { id: 'p1', codigoInvitacion: 'ABC123' };
    prodes.crear.mockReturnValue(of(creado));
    const c = fixture.componentInstance as any;
    c.nombre.set('  Los pibes  ');
    c.descripcion.set('  Grupo de amigos  ');
    c.temporada.set(2026);
    c.cambiarPosiciones(5);

    c.crear();

    expect(prodes.crear).toHaveBeenCalledWith({
      nombre: 'Los pibes',
      descripcion: 'Grupo de amigos',
      temporada: 2026,
      reglas: {
        posiciones: 5,
        puntosPorPosicion: [10, 6, 4, 3, 2],
        puntosPole: 3,
        puntosVueltaRapida: 2,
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

    c.crear();

    expect(prodes.crear.mock.calls[0][0].descripcion).toBeUndefined();
  });

  it('muestra el error del backend si no se puede crear', () => {
    prodes.crear.mockReturnValue(
      throwError(() => ({ error: { message: 'Ya existe un prode con ese nombre' } })),
    );
    const c = fixture.componentInstance as any;
    c.nombre.set('Los pibes');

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
