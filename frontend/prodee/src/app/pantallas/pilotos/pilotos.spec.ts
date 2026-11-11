import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Equipo, F1, Piloto } from '../../Servicios/f1';
import { Pilotos } from './pilotos';

function equipo(id: string, nombre: string): Equipo {
  return { id, nombre, nacionalidad: 'XX', color: '#000000' };
}

function piloto(
  id: string,
  numero: number | null,
  nombreCompleto: string,
  equipoDatos: Equipo | null,
): Piloto {
  const [nombre, ...resto] = nombreCompleto.split(' ');
  return {
    id,
    numero,
    codigo: 'XXX',
    nombre,
    apellido: resto.join(' '),
    nombreCompleto,
    nacionalidad: 'XX',
    equipoId: equipoDatos?.id ?? null,
    equipo: equipoDatos,
  };
}

describe('Pilotos', () => {
  let fixture: ComponentFixture<Pilotos>;
  let f1: {
    pilotos: ReturnType<typeof vi.fn>;
    equipos: ReturnType<typeof vi.fn>;
  };

  async function crear(fallarPilotos = false): Promise<void> {
    const mclaren = equipo('e2', 'McLaren');
    const redBull = equipo('e1', 'Red Bull');

    f1 = {
      pilotos: fallarPilotos
        ? vi.fn(() => throwError(() => ({ status: 0 })))
        : vi.fn(() =>
            of([
              piloto('p4', 81, 'Oscar Piastri', mclaren),
              piloto('p1', 1, 'Max Verstappen', redBull),
              piloto('p2', 4, 'Lando Norris', mclaren),
              piloto('p9', null, 'Piloto Libre', null),
            ]),
          ),
      equipos: vi.fn(() => of([mclaren, redBull])),
    };

    await TestBed.configureTestingModule({
      imports: [Pilotos],
      providers: [{ provide: F1, useValue: f1 }],
    }).compileComponents();

    fixture = TestBed.createComponent(Pilotos);
    fixture.detectChanges();
  }

  const c = () => fixture.componentInstance as any;

  it('agrupa a los pilotos por equipo y los ordena por número', async () => {
    await crear();

    const grupos = c().grupos();
    expect(grupos).toHaveLength(3);
    expect(grupos[0].equipo?.nombre).toBe('McLaren');
    expect(grupos[0].pilotos.map((p: Piloto) => p.id)).toEqual(['p2', 'p4']);
    expect(grupos[1].equipo?.nombre).toBe('Red Bull');
    expect(grupos[1].pilotos.map((p: Piloto) => p.id)).toEqual(['p1']);
    expect(grupos[2].equipo).toBeNull();
    expect(grupos[2].pilotos.map((p: Piloto) => p.id)).toEqual(['p9']);
    expect(c().cargando()).toBe(false);
  });

  it('carga el listado de equipos', async () => {
    await crear();

    expect(c().equipos()).toHaveLength(2);
    expect(f1.equipos).toHaveBeenCalledTimes(1);
  });

  it('muestra un error si falla la carga de pilotos', async () => {
    await crear(true);

    expect(c().error()).toBe(
      'No se pudo conectar con el servidor. Verificá que la API esté corriendo.',
    );
    expect(c().cargando()).toBe(false);
  });
});
