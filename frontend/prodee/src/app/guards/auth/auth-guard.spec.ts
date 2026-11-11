import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { Auth } from '../../Servicios/auth';
import { authGuard } from './auth-guard';

describe('authGuard', () => {
  let auth: { estaLogueado: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { estaLogueado: vi.fn() };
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
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean;
  }

  it('permite el acceso cuando hay sesión', () => {
    auth.estaLogueado.mockReturnValue(true);

    expect(ejecutar()).toBe(true);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('redirige al login cuando no hay sesión', () => {
    auth.estaLogueado.mockReturnValue(false);

    expect(ejecutar()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
});
