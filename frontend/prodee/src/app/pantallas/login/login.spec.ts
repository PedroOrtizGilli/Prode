import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  convertToParamMap,
  provideRouter,
  Router,
} from '@angular/router';
import { of, throwError } from 'rxjs';
import { Auth } from '../../Servicios/auth';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let auth: { login: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    auth = { login: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({}) } },
        },
        { provide: Auth, useValue: auth },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  it('no llama al servicio si el formulario está vacío', () => {
    (fixture.componentInstance as any).enviar();

    expect(auth.login).not.toHaveBeenCalled();
    expect(
      (fixture.componentInstance as any).form.controls.identificador.touched,
    ).toBe(true);
  });

  it('envía las credenciales y navega a mis prodes', () => {
    auth.login.mockReturnValue(
      of({ token: 't1', usuario: { id: 'u1' } }),
    );
    (fixture.componentInstance as any).form.setValue({
      identificador: 'ana',
      password: 'secreta123',
    });

    (fixture.componentInstance as any).enviar();

    expect(auth.login).toHaveBeenCalledWith({
      identificador: 'ana',
      password: 'secreta123',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/mis-prodes']);
  });

  it('muestra el error del backend y detiene la carga', () => {
    auth.login.mockReturnValue(
      throwError(() => ({ error: { message: 'Credenciales inválidas' } })),
    );
    (fixture.componentInstance as any).form.setValue({
      identificador: 'ana',
      password: 'incorrecta',
    });

    (fixture.componentInstance as any).enviar();

    expect((fixture.componentInstance as any).error()).toBe(
      'Credenciales inválidas',
    );
    expect((fixture.componentInstance as any).cargando()).toBe(false);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('el botón Ver alterna el tipo del input de contraseña', () => {
    const boton = (fixture.nativeElement as HTMLElement).querySelector(
      '.btn-ver',
    ) as HTMLButtonElement;
    const input = (fixture.nativeElement as HTMLElement).querySelector(
      '#password',
    ) as HTMLInputElement;

    expect(input.type).toBe('password');

    boton.click();
    fixture.detectChanges();

    expect(input.type).toBe('text');
    expect((fixture.componentInstance as any).verPassword()).toBe(true);
  });
});
