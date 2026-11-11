import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { Usuario } from '../../core/modelos';
import { Auth } from '../../Servicios/auth';
import { Navbar } from './navbar';

const usuario: Usuario = {
  id: 'u1',
  username: 'ana',
  email: 'ana@test.com',
  nombre: 'Ana',
  rol: 'usuario',
};

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;
  let auth: {
    usuario: ReturnType<typeof signal<Usuario | null>>;
    estaLogueado: ReturnType<typeof signal<boolean>>;
    esAdmin: ReturnType<typeof signal<boolean>>;
    cerrarSesion: ReturnType<typeof vi.fn>;
  };

  function crear(usuarioActual: Usuario | null): void {
    auth = {
      usuario: signal(usuarioActual),
      estaLogueado: signal(usuarioActual !== null),
      esAdmin: signal(usuarioActual?.rol === 'administrador'),
      cerrarSesion: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Auth, useValue: auth },
      ],
    });

    fixture = TestBed.createComponent(Navbar);
    fixture.detectChanges();
  }

  it('abre y cierra el menú', () => {
    crear(null);

    expect((fixture.componentInstance as any).menuAbierto()).toBe(false);
    (fixture.componentInstance as any).alternarMenu();
    expect((fixture.componentInstance as any).menuAbierto()).toBe(true);
    (fixture.componentInstance as any).cerrarMenu();
    expect((fixture.componentInstance as any).menuAbierto()).toBe(false);
  });

  it('muestra los accesos privados y de admin con sesión de administrador', () => {
    crear({ ...usuario, rol: 'administrador' });

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Mis prodes');
    expect(texto).toContain('Crear');
    expect(texto).toContain('Unirse');
    expect(texto).toContain('Usuarios');
    expect(texto).toContain('Admin');
    expect(texto).toContain('Salir');
  });

  it('oculta los accesos privados sin sesión', () => {
    crear(null);

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).not.toContain('Mis prodes');
    expect(texto).not.toContain('Salir');
    expect(texto).toContain('Ingresar');
    expect(texto).toContain('Registrarse');
  });

  it('logout cierra el menú y la sesión', () => {
    crear(usuario);
    (fixture.componentInstance as any).alternarMenu();

    (fixture.componentInstance as any).logout();

    expect((fixture.componentInstance as any).menuAbierto()).toBe(false);
    expect(auth.cerrarSesion).toHaveBeenCalledTimes(1);
  });
});
