import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { Auth } from '../../Servicios/auth';
import { adminGuard } from './admin-guard';

describe('adminGuard', () => {
  let auth: { getUsuario: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { getUsuario: vi.fn() };
    router = { navigate: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: Auth, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
  });

  function ejecutar(): boolean {
    return TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean;
  }

  it('permite el acceso al administrador', () => {
    auth.getUsuario.mockReturnValue({ rol: 'administrador' });

    expect(ejecutar()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('bloquea a un usuario común', () => {
    auth.getUsuario.mockReturnValue({ rol: 'usuario' });

    expect(ejecutar()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });

  it('bloquea cuando no hay sesión', () => {
    auth.getUsuario.mockReturnValue(null);

    expect(ejecutar()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});
