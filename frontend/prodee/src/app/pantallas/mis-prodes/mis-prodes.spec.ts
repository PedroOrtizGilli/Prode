import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { ProdeResumen, Prodes } from '../../Servicios/prodes';
import { MisProdes } from './mis-prodes';

function prode(overrides: Partial<ProdeResumen> = {}): ProdeResumen {
  return {
    id: 'p1',
    nombre: 'Prode de prueba',
    descripcion: null,
    temporada: 2026,
    codigoInvitacion: 'ABC123',
    reglas: {
      reglas: [
        { id: 'podio', nombre: 'Podio', tipo: 'ranking', fuente: 'clasificacion_final', puntos: 5, posiciones: 3 },
      ],
    },
    creadoEn: '2026-01-01T00:00:00Z',
    creador: { id: 'u1', username: 'ana', nombre: 'Ana' },
    miRol: 'creador',
    cantidadMiembros: 2,
    misPuntos: 30,
    pronosticosCargados: 2,
    ...overrides,
  };
}

describe('MisProdes', () => {
  let fixture: ComponentFixture<MisProdes>;
  let prodes: { mios: ReturnType<typeof vi.fn> };

  async function crear(
    respuesta: ProdeResumen[] = [prode()],
    fallar = false,
  ): Promise<void> {
    prodes = {
      mios: fallar
        ? vi.fn(() => throwError(() => ({ status: 0 })))
        : vi.fn(() => of(respuesta)),
    };

    await TestBed.configureTestingModule({
      imports: [MisProdes],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Prodes, useValue: prodes },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MisProdes);
    fixture.detectChanges();
  }

  const c = () => fixture.componentInstance as any;

  afterEach(() => vi.useRealTimers());

  it('carga los prodes del usuario', async () => {
    await crear([prode(), prode({ id: 'p2', nombre: 'Otro prode' })]);

    expect(prodes.mios).toHaveBeenCalledTimes(1);
    expect(c().lista()).toHaveLength(2);
    expect(c().cargando()).toBe(false);
    expect(c().error()).toBeNull();
  });

  it('deja la lista vacía si el usuario no participa en ningún prode', async () => {
    await crear([]);

    expect(c().lista()).toEqual([]);
    expect(c().cargando()).toBe(false);
  });

  it('muestra un error si falla la carga', async () => {
    await crear([], true);

    expect(c().error()).toBe(
      'No se pudo conectar con el servidor. Verificá que la API esté corriendo.',
    );
    expect(c().cargando()).toBe(false);
  });

  it('copia el código de invitación y limpia el aviso a los 2 segundos', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    await crear();
    vi.useFakeTimers();

    c().copiarCodigo(prode());
    await Promise.resolve();

    expect(writeText).toHaveBeenCalledWith('ABC123');
    expect(c().copiadoId()).toBe('p1');

    vi.advanceTimersByTime(2000);
    expect(c().copiadoId()).toBeNull();
  });
});
