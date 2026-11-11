import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Admin, EstadisticasAdmin } from '../../../Servicios/admin';
import { F1, ResumenSincronizacion } from '../../../Servicios/f1';
import { AdminEstadisticas } from './estadisticas';

const estadisticas: EstadisticasAdmin = {
  usuarios: 3,
  prodes: 2,
  pronosticos: 10,
};

const resumenCalendario: ResumenSincronizacion = {
  temporada: 2026,
  carreras: 23,
};

const resumenPilotos: ResumenSincronizacion = {
  temporada: 2026,
  pilotos: { pilotos: 20, equipos: 10 },
};

const resumenResultados: ResumenSincronizacion = {
  temporada: 2026,
  carrerasConResultados: 20,
};

const resumenTodo: ResumenSincronizacion = {
  temporada: 2026,
  calendario: { carreras: 23 },
  pilotos: { pilotos: 20, equipos: 10 },
  resultados: { carrerasConResultados: 20 },
};

describe('AdminEstadisticas', () => {
  let fixture: ComponentFixture<AdminEstadisticas>;
  let admin: { estadisticas: ReturnType<typeof vi.fn> };
  let f1: { sincronizar: ReturnType<typeof vi.fn> };

  async function crear(fallarEstadisticas = false): Promise<void> {
    admin = {
      estadisticas: fallarEstadisticas
        ? vi.fn(() => throwError(() => ({ status: 0 })))
        : vi.fn(() => of(estadisticas)),
    };
    f1 = { sincronizar: vi.fn(() => of(resumenCalendario)) };

    await TestBed.configureTestingModule({
      imports: [AdminEstadisticas],
      providers: [
        { provide: Admin, useValue: admin },
        { provide: F1, useValue: f1 },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminEstadisticas);
    fixture.detectChanges();
  }

  const c = () => fixture.componentInstance as any;

  it('carga las estadísticas del sistema', async () => {
    await crear();

    expect(admin.estadisticas).toHaveBeenCalledTimes(1);
    expect(c().estadisticas()).toEqual(estadisticas);
    expect(c().cargando()).toBe(false);
    expect(c().error()).toBeNull();
  });

  it('muestra un error si falla la carga de estadísticas', async () => {
    await crear(true);

    expect(c().error()).toBe(
      'No se pudo conectar con el servidor. Verificá que la API esté corriendo.',
    );
    expect(c().cargando()).toBe(false);
  });

  it('solo acepta temporadas válidas', async () => {
    await crear();
    const inicial = c().temporada();

    c().cambiarTemporada('2025');
    expect(c().temporada()).toBe(2025);

    c().cambiarTemporada('1949');
    expect(c().temporada()).toBe(2025);

    c().cambiarTemporada('2101');
    expect(c().temporada()).toBe(2025);

    c().cambiarTemporada('abc');
    expect(c().temporada()).toBe(2025);

    c().cambiarTemporada('2025.5');
    expect(c().temporada()).toBe(2025);

    c().cambiarTemporada(String(inicial));
    expect(c().temporada()).toBe(inicial);
  });

  it('etiqueta los botones según el trabajo en curso', async () => {
    await crear();

    expect(c().etiquetaBoton('todo')).toBe('Sincronizar todo');
    expect(c().etiquetaBoton('calendario')).toBe('Sincronizar calendario');
    expect(c().etiquetaBoton('pilotos')).toBe('Sincronizar pilotos');
    expect(c().etiquetaBoton('resultados')).toBe('Sincronizar resultados');

    c().sincronizando.set('pilotos');
    expect(c().etiquetaBoton('pilotos')).toBe('Sincronizando…');
    expect(c().etiquetaBoton('calendario')).toBe('Sincronizar calendario');
  });

  it('sincroniza el calendario y recarga las estadísticas', async () => {
    await crear();

    c().sincronizar('calendario');

    expect(f1.sincronizar).toHaveBeenCalledWith('calendario', c().temporada());
    expect(c().ultimoResumen()).toEqual(resumenCalendario);
    expect(c().okSync()).toBe('Calendario 2026: 23 carreras.');
    expect(c().sincronizando()).toBeNull();
    expect(admin.estadisticas).toHaveBeenCalledTimes(2);
  });

  it('describe el resultado de sincronizar pilotos', async () => {
    await crear();
    f1.sincronizar.mockReturnValue(of(resumenPilotos));

    c().sincronizar('pilotos');

    expect(c().okSync()).toBe('Pilotos 2026: 20 pilotos, 10 equipos.');
  });

  it('describe el resultado de sincronizar resultados', async () => {
    await crear();
    f1.sincronizar.mockReturnValue(of(resumenResultados));

    c().sincronizar('resultados');

    expect(c().okSync()).toBe('Resultados 2026: 20 carreras actualizadas.');
  });

  it('describe el resultado de sincronizar todo', async () => {
    await crear();
    f1.sincronizar.mockReturnValue(of(resumenTodo));

    c().sincronizar('todo');

    expect(c().okSync()).toBe(
      'Sincronización completa de 2026: 23 carreras, 20 pilotos y 20 resultados.',
    );
  });

  it('muestra el error de sincronización y detiene la carga', async () => {
    await crear();
    f1.sincronizar.mockReturnValue(
      throwError(() => ({ error: { message: 'La API de F1 no responde' } })),
    );

    c().sincronizar('todo');

    expect(c().errorSync()).toBe('La API de F1 no responde');
    expect(c().sincronizando()).toBeNull();
    expect(c().okSync()).toBeNull();
  });
});
