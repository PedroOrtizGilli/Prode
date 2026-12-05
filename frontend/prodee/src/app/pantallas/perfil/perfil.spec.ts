import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Usuario } from '../../core/modelos';
import { Auth } from '../../Servicios/auth';
import { ProdeResumen, Prodes } from '../../Servicios/prodes';
import { Perfil } from './perfil';

const usuario: Usuario = {
  id: 'u1',
  username: 'ana',
  email: 'ana@test.com',
  nombre: 'Ana',
  rol: 'usuario',
};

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

describe('Perfil', () => {
  let fixture: ComponentFixture<Perfil>;
  let auth: {
    usuario: ReturnType<typeof signal<Usuario | null>>;
    actualizarPerfil: ReturnType<typeof vi.fn>;
  };
  let prodes: { mios: ReturnType<typeof vi.fn> };

  async function crear(
    usuarioActual: Usuario | null = usuario,
    lista: ProdeResumen[] = [
      prode(),
      prode({ id: 'p2', nombre: 'Otro prode', misPuntos: 5, pronosticosCargados: 0 }),
    ],
  ): Promise<void> {
    auth = {
      usuario: signal(usuarioActual),
      actualizarPerfil: vi.fn(),
    };
    prodes = { mios: vi.fn(() => of(lista)) };

    await TestBed.configureTestingModule({
      imports: [Perfil],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Auth, useValue: auth },
        { provide: Prodes, useValue: prodes },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Perfil);
    fixture.detectChanges();
  }

  it('precarga los datos del usuario y sus prodes', async () => {
    await crear();
    const c = fixture.componentInstance as any;

    expect(c.datosForm.getRawValue()).toEqual({
      nombre: 'Ana',
      email: 'ana@test.com',
    });
    expect(c.prodes()).toHaveLength(2);
    expect(c.totalPuntos()).toBe(35);
    expect(c.totalPronosticos()).toBe(2);
    expect(c.cargandoProdes()).toBe(false);
  });

  it('no guarda los datos si el formulario es inválido', async () => {
    await crear();
    const c = fixture.componentInstance as any;
    c.datosForm.controls.email.setValue('no-es-email');

    c.guardarDatos();

    expect(auth.actualizarPerfil).not.toHaveBeenCalled();
  });

  it('guarda los datos personales', async () => {
    await crear();
    auth.actualizarPerfil.mockReturnValue(of({ ...usuario, nombre: 'Ana Editada' }));
    const c = fixture.componentInstance as any;
    c.datosForm.setValue({ nombre: 'Ana Editada', email: 'ana@test.com' });

    c.guardarDatos();

    expect(auth.actualizarPerfil).toHaveBeenCalledWith({
      nombre: 'Ana Editada',
      email: 'ana@test.com',
    });
    expect(c.okDatos()).toContain('Datos actualizados');
    expect(c.guardandoDatos()).toBe(false);
  });

  it('muestra el error al guardar los datos', async () => {
    await crear();
    auth.actualizarPerfil.mockReturnValue(
      throwError(() => ({ error: { message: 'Email ya registrado' } })),
    );
    const c = fixture.componentInstance as any;

    c.guardarDatos();

    expect(c.errorDatos()).toBe('Email ya registrado');
    expect(c.guardandoDatos()).toBe(false);
  });

  it('no cambia la contraseña si no coinciden', async () => {
    await crear();
    const c = fixture.componentInstance as any;
    c.passwordForm.setValue({
      passwordActual: 'vieja123',
      nuevaPassword: 'nueva1234',
      confirmarPassword: 'otra12345',
    });

    c.cambiarPassword();

    expect(auth.actualizarPerfil).not.toHaveBeenCalled();
    expect(c.passwordForm.hasError('noCoinciden')).toBe(true);
  });

  it('cambia la contraseña y limpia el formulario', async () => {
    await crear();
    auth.actualizarPerfil.mockReturnValue(of(usuario));
    const c = fixture.componentInstance as any;
    c.passwordForm.setValue({
      passwordActual: 'vieja123',
      nuevaPassword: 'nueva1234',
      confirmarPassword: 'nueva1234',
    });

    c.cambiarPassword();

    expect(auth.actualizarPerfil).toHaveBeenCalledWith({
      passwordActual: 'vieja123',
      nuevaPassword: 'nueva1234',
    });
    expect(c.okPassword()).toContain('Contraseña actualizada');
    expect(c.passwordForm.getRawValue()).toEqual({
      passwordActual: '',
      nuevaPassword: '',
      confirmarPassword: '',
    });
  });

  it('muestra el error al cambiar la contraseña', async () => {
    await crear();
    auth.actualizarPerfil.mockReturnValue(
      throwError(() => ({ error: { message: 'Contraseña actual incorrecta' } })),
    );
    const c = fixture.componentInstance as any;
    c.passwordForm.setValue({
      passwordActual: 'mal',
      nuevaPassword: 'nueva1234',
      confirmarPassword: 'nueva1234',
    });

    c.cambiarPassword();

    expect(c.errorPassword()).toBe('Contraseña actual incorrecta');
    expect(c.guardandoPassword()).toBe(false);
  });
});
