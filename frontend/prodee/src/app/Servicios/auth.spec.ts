import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { API_URL } from '../core/config';
import { Usuario } from '../core/modelos';
import { Auth } from './auth';

const usuario: Usuario = {
  id: 'u1',
  username: 'ana',
  email: 'ana@test.com',
  nombre: 'Ana',
  rol: 'usuario',
};

describe('Auth', () => {
  let http: HttpTestingController;
  let router: { navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    router = { navigate: vi.fn().mockResolvedValue(true) };
  });

  afterEach(() => http.verify());

  /** Configura el TestBed y crea Auth DESPUÉS de preparar localStorage. */
  function crearAuth(): Auth {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });

    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(Auth);
  }

  it('arranca sin sesión cuando no hay datos guardados', () => {
    const auth = crearAuth();

    expect(auth.estaLogueado()).toBe(false);
    expect(auth.usuario()).toBeNull();
    expect(auth.esAdmin()).toBe(false);
  });

  it('restaura la sesión guardada en localStorage', () => {
    localStorage.setItem('prode_token', 'token-previo');
    localStorage.setItem('prode_usuario', JSON.stringify(usuario));

    const auth = crearAuth();

    expect(auth.estaLogueado()).toBe(true);
    expect(auth.usuario()).toEqual(usuario);
    expect(auth.getToken()).toBe('token-previo');
  });

  it('ignora un usuario guardado con JSON inválido', () => {
    localStorage.setItem('prode_usuario', '{no-es-json');

    const auth = crearAuth();

    expect(auth.usuario()).toBeNull();
    expect(auth.estaLogueado()).toBe(false);
  });

  it('detecta al administrador', () => {
    localStorage.setItem(
      'prode_usuario',
      JSON.stringify({ ...usuario, rol: 'administrador' }),
    );

    const auth = crearAuth();

    expect(auth.esAdmin()).toBe(true);
  });

  it('login guarda token y usuario', () => {
    const auth = crearAuth();

    auth
      .login({ identificador: 'ana', password: 'secreta123' })
      .subscribe();

    const peticion = http.expectOne(`${API_URL}/auth/login`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      identificador: 'ana',
      password: 'secreta123',
    });

    peticion.flush({ token: 'token-nuevo', usuario });

    expect(auth.estaLogueado()).toBe(true);
    expect(auth.usuario()).toEqual(usuario);
    expect(auth.getUsuario()).toEqual(usuario);
    expect(localStorage.getItem('prode_token')).toBe('token-nuevo');
    expect(JSON.parse(localStorage.getItem('prode_usuario') ?? '')).toEqual(
      usuario,
    );
  });

  it('registro guarda la sesión devuelta', () => {
    const auth = crearAuth();

    auth
      .registro({
        username: 'ana',
        email: 'ana@test.com',
        password: 'secreta123',
        nombre: 'Ana',
      })
      .subscribe();

    const peticion = http.expectOne(`${API_URL}/auth/registro`);
    expect(peticion.request.method).toBe('POST');
    peticion.flush({ token: 'token-registro', usuario });

    expect(auth.estaLogueado()).toBe(true);
    expect(auth.getToken()).toBe('token-registro');
  });

  it('actualizarPerfil actualiza el usuario en memoria y en storage', () => {
    localStorage.setItem('prode_token', 'token');
    localStorage.setItem('prode_usuario', JSON.stringify(usuario));
    const auth = crearAuth();

    const editado: Usuario = { ...usuario, nombre: 'Ana Editada' };
    auth.actualizarPerfil({ nombre: 'Ana Editada' }).subscribe();

    const peticion = http.expectOne(`${API_URL}/auth/perfil`);
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toEqual({ nombre: 'Ana Editada' });
    peticion.flush(editado);

    expect(auth.usuario()?.nombre).toBe('Ana Editada');
    expect(JSON.parse(localStorage.getItem('prode_usuario') ?? '')).toEqual(
      editado,
    );
  });

  it('cargarPerfil no hace nada si no hay token', () => {
    const auth = crearAuth();

    auth.cargarPerfil();

    http.expectNone(`${API_URL}/auth/perfil`);
    expect(auth.usuario()).toBeNull();
  });

  it('cargarPerfil obtiene el usuario cuando hay token', () => {
    localStorage.setItem('prode_token', 'token');
    const auth = crearAuth();

    auth.cargarPerfil();

    const peticion = http.expectOne(`${API_URL}/auth/perfil`);
    expect(peticion.request.method).toBe('GET');
    peticion.flush(usuario);

    expect(auth.usuario()).toEqual(usuario);
  });

  it('cargarPerfil limpia la sesión si el token es inválido', () => {
    localStorage.setItem('prode_token', 'token');
    localStorage.setItem('prode_usuario', JSON.stringify(usuario));
    const auth = crearAuth();

    auth.cargarPerfil();
    http
      .expectOne(`${API_URL}/auth/perfil`)
      .flush('No autorizado', { status: 401, statusText: 'Unauthorized' });

    expect(auth.estaLogueado()).toBe(false);
    expect(localStorage.getItem('prode_token')).toBeNull();
    expect(localStorage.getItem('prode_usuario')).toBeNull();
  });

  it('cerrarSesion limpia todo y navega al inicio', () => {
    localStorage.setItem('prode_token', 'token');
    localStorage.setItem('prode_usuario', JSON.stringify(usuario));
    const auth = crearAuth();

    auth.cerrarSesion();

    expect(auth.estaLogueado()).toBe(false);
    expect(auth.getToken()).toBeNull();
    expect(localStorage.getItem('prode_usuario')).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/']);
  });
});
