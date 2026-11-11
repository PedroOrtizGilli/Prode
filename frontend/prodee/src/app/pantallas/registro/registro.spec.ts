import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Auth } from '../../Servicios/auth';
import { Registro } from './registro';

describe('Registro', () => {
  let fixture: ComponentFixture<Registro>;
  let auth: { registro: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    auth = { registro: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [Registro],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Auth, useValue: auth },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Registro);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  function completar(confirmar = 'secreta123'): void {
    (fixture.componentInstance as any).form.setValue({
      username: 'ana',
      nombre: 'Ana',
      email: 'ana@test.com',
      password: 'secreta123',
      confirmar,
    });
  }

  it('no registra si las contraseñas no coinciden', () => {
    completar('otra-clave');

    (fixture.componentInstance as any).enviar();

    expect(auth.registro).not.toHaveBeenCalled();
    expect(
      (fixture.componentInstance as any).form.hasError('noCoinciden'),
    ).toBe(true);
  });

  it('no registra si el username tiene caracteres inválidos', () => {
    completar();
    (fixture.componentInstance as any).form.controls.username.setValue(
      'ana maria',
    );

    (fixture.componentInstance as any).enviar();

    expect(auth.registro).not.toHaveBeenCalled();
  });

  it('registra y navega a mis prodes sin enviar la confirmación', () => {
    auth.registro.mockReturnValue(of({ token: 't1', usuario: { id: 'u1' } }));
    completar();

    (fixture.componentInstance as any).enviar();

    expect(auth.registro).toHaveBeenCalledWith({
      username: 'ana',
      nombre: 'Ana',
      email: 'ana@test.com',
      password: 'secreta123',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/mis-prodes']);
  });

  it('muestra el error del backend y detiene la carga', () => {
    auth.registro.mockReturnValue(
      throwError(() => ({
        error: { message: ['El email ya está registrado'] },
      })),
    );
    completar();

    (fixture.componentInstance as any).enviar();

    expect((fixture.componentInstance as any).error()).toBe(
      'El email ya está registrado',
    );
    expect((fixture.componentInstance as any).cargando()).toBe(false);
  });
});
