import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Carrera, F1 } from '../../Servicios/f1';
import { Noticia, Noticias } from '../../Servicios/noticias';
import { Inicio } from './inicio';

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
    fechaCarrera: new Date(Date.now() + 86_400_000).toISOString(),
    estado: 'programada',
    tieneResultados: false,
    resultado: null,
    ...overrides,
  };
}

function noticia(id: number): Noticia {
  return {
    id,
    titulo: `Noticia ${id}`,
    resumen: 'Resumen',
    imagen: 'https://img.test/foto.jpg',
    fuente: 'Formula 1',
    fecha: '01/01/2026',
    url: 'https://formula1.com',
  };
}

describe('Inicio', () => {
  let fixture: ComponentFixture<Inicio>;
  let noticiasSvc: { obtenerNoticias: ReturnType<typeof vi.fn> };
  let f1: {
    proximaCarrera: ReturnType<typeof vi.fn>;
    calendario: ReturnType<typeof vi.fn>;
  };

  async function crear(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Noticias, useValue: noticiasSvc },
        { provide: F1, useValue: f1 },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Inicio);
    fixture.detectChanges();
  }

  beforeEach(() => {
    noticiasSvc = {
      obtenerNoticias: vi.fn(() =>
        of(Array.from({ length: 6 }, (_, i) => noticia(i + 1))),
      ),
    };
    f1 = {
      proximaCarrera: vi.fn(() => of(carrera({ id: 'proxima' }))),
      calendario: vi.fn(() =>
        of([
          carrera({ id: 'pasada-1', fechaCarrera: '2020-01-01T00:00:00Z' }),
          carrera({ id: 'futura-1' }),
          carrera({ id: 'futura-2' }),
          carrera({ id: 'futura-3' }),
          carrera({ id: 'futura-4' }),
        ]),
      ),
    };
  });

  afterEach(() => fixture?.destroy());

  it('carga la próxima carrera y las próximas fechas', async () => {
    await crear();
    const c = fixture.componentInstance as any;

    expect(c.proxima()?.id).toBe('proxima');
    expect(c.proximasCarreras().map((x: Carrera) => x.id)).toEqual([
      'futura-1',
      'futura-2',
      'futura-3',
    ]);
    expect(c.cuentaRegresiva()).not.toBe('—');
  });

  it('carga la primera tanda de noticias', async () => {
    await crear();
    const c = fixture.componentInstance as any;

    expect(noticiasSvc.obtenerNoticias).toHaveBeenCalledWith(0, 6);
    expect(c.noticias()).toHaveLength(6);
    expect(c.hayMas()).toBe(true);
    expect(c.cargando()).toBe(false);
  });

  it('agrega la siguiente tanda y marca el final cuando no hay más', async () => {
    await crear();
    const c = fixture.componentInstance as any;
    noticiasSvc.obtenerNoticias.mockReturnValue(of([]));

    c.cargarNoticias();

    expect(noticiasSvc.obtenerNoticias).toHaveBeenLastCalledWith(6, 6);
    expect(c.noticias()).toHaveLength(6);
    expect(c.hayMas()).toBe(false);
  });

  it('no vuelve a pedir noticias mientras está cargando o no hay más', async () => {
    await crear();
    const c = fixture.componentInstance as any;
    noticiasSvc.obtenerNoticias.mockReturnValue(of([]));
    c.cargarNoticias();
    const llamadas = noticiasSvc.obtenerNoticias.mock.calls.length;

    c.cargarNoticias();

    expect(noticiasSvc.obtenerNoticias).toHaveBeenCalledTimes(llamadas);
  });

  it('marca el error de noticias y detiene la carga', async () => {
    noticiasSvc.obtenerNoticias = vi.fn(() =>
      throwError(() => ({ status: 500 })),
    );
    await crear();
    const c = fixture.componentInstance as any;

    expect(c.errorNoticias()).toBe(true);
    expect(c.cargando()).toBe(false);
    expect(c.noticias()).toHaveLength(0);
  });

  it('sin próxima carrera deja la cuenta regresiva vacía', async () => {
    f1.proximaCarrera = vi.fn(() => of(null));
    await crear();
    const c = fixture.componentInstance as any;

    expect(c.proxima()).toBeNull();
    expect(c.cuentaRegresiva()).toBe('—');
  });
});
