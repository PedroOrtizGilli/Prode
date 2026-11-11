import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Admin } from '../../../Servicios/admin';
import { Usuario } from '../../../core/modelos';
import { AdminUsuarios } from './usuarios';

const usuarios: Usuario[] = [
  {
    id: 'u1',
    username: 'ana',
    email: 'ana@test.com',
    nombre: 'Ana Gómez',
    rol: 'usuario',
    creadoEn: '2026-01-01T00:00:00Z',
  },
  {
    id: 'u2',
    username: 'admin',
    email: 'admin@prode.local',
    nombre: 'Administrador',
    rol: 'administrador',
    creadoEn: '2026-01-02T00:00:00Z',
  },
  {
    id: 'u3',
    username: 'beto',
    email: 'beto@correo.com',
    nombre: 'Beto Pérez',
    rol: 'usuario',
    creadoEn: '2026-01-03T00:00:00Z',
  },
];

describe('AdminUsuarios', () => {
  let fixture: ComponentFixture<AdminUsuarios>;
  let admin: { usuarios: ReturnType<typeof vi.fn> };

  async function crear(fallar = false): Promise<void> {
    admin = {
      usuarios: fallar
        ? vi.fn(() => throwError(() => ({ status: 0 })))
        : vi.fn(() => of(usuarios)),
    };

    await TestBed.configureTestingModule({
      imports: [AdminUsuarios],
      providers: [{ provide: Admin, useValue: admin }],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminUsuarios);
    fixture.detectChanges();
  }

  const c = () => fixture.componentInstance as any;

  it('carga los usuarios y cuenta los administradores', async () => {
    await crear();

    expect(c().usuarios()).toHaveLength(3);
    expect(c().cantidadAdmins()).toBe(1);
    expect(c().cargando()).toBe(false);
    expect(c().error()).toBeNull();
  });

  it('filtra por usuario, nombre o email sin distinguir mayúsculas', async () => {
    await crear();

    c().actualizarBusqueda('ANA');
    expect(c().filtrados().map((u: Usuario) => u.id)).toEqual(['u1']);

    c().actualizarBusqueda('pérez');
    expect(c().filtrados().map((u: Usuario) => u.id)).toEqual(['u3']);

    c().actualizarBusqueda('prode.local');
    expect(c().filtrados().map((u: Usuario) => u.id)).toEqual(['u2']);
  });

  it('devuelve todos los usuarios cuando la búsqueda está vacía', async () => {
    await crear();

    c().actualizarBusqueda('   ');

    expect(c().filtrados()).toHaveLength(3);
  });

  it('no devuelve resultados si no hay coincidencias', async () => {
    await crear();

    c().actualizarBusqueda('inexistente');

    expect(c().filtrados()).toEqual([]);
  });

  it('muestra un error si falla la carga', async () => {
    await crear(true);

    expect(c().error()).toBe(
      'No se pudo conectar con el servidor. Verificá que la API esté corriendo.',
    );
    expect(c().cargando()).toBe(false);
  });
});
