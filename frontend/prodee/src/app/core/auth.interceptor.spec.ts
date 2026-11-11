import { HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  beforeEach(() => localStorage.clear());

  function ejecutar(): HttpRequest<unknown> {
    const peticion = new HttpRequest('GET', '/api/prodes');
    const siguiente = vi.fn((req: HttpRequest<unknown>) =>
      of(new HttpResponse({ status: 200 })),
    );

    authInterceptor(peticion, siguiente).subscribe();

    expect(siguiente).toHaveBeenCalledTimes(1);
    return siguiente.mock.calls[0][0] as HttpRequest<unknown>;
  }

  it('agrega el header Authorization cuando hay token guardado', () => {
    localStorage.setItem('prode_token', 'token-123');

    const peticion = ejecutar();

    expect(peticion.headers.get('Authorization')).toBe('Bearer token-123');
  });

  it('deja la petición intacta cuando no hay token', () => {
    const peticion = ejecutar();

    expect(peticion.headers.has('Authorization')).toBe(false);
  });
});
