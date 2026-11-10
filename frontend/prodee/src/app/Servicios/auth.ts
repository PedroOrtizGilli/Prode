import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { API_URL } from '../core/config';
import {
  ActualizarPerfilPayload,
  LoginPayload,
  RegistroPayload,
  Sesion,
  Usuario,
} from '../core/modelos';

const CLAVE_TOKEN = 'prode_token';
const CLAVE_USUARIO = 'prode_usuario';

function leerUsuarioGuardado(): Usuario | null {
  if (typeof localStorage === 'undefined') return null;
  const crudo = localStorage.getItem(CLAVE_USUARIO);
  if (!crudo) return null;
  try {
    return JSON.parse(crudo) as Usuario;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly usuarioActual = signal<Usuario | null>(
    leerUsuarioGuardado(),
  );

  readonly usuario = this.usuarioActual.asReadonly();
  readonly estaLogueado = computed(() => this.usuarioActual() !== null);
  readonly esAdmin = computed(
    () => this.usuarioActual()?.rol === 'administrador',
  );

  login(payload: LoginPayload) {
    return this.http
      .post<Sesion>(`${API_URL}/auth/login`, payload)
      .pipe(tap((sesion) => this.guardarSesion(sesion)));
  }

  registro(payload: RegistroPayload) {
    return this.http
      .post<Sesion>(`${API_URL}/auth/registro`, payload)
      .pipe(tap((sesion) => this.guardarSesion(sesion)));
  }

  actualizarPerfil(payload: ActualizarPerfilPayload) {
    return this.http
      .patch<Usuario>(`${API_URL}/auth/perfil`, payload)
      .pipe(tap((usuario) => this.setUsuario(usuario)));
  }

  cargarPerfil(): void {
    if (!this.getToken()) return;
    this.http.get<Usuario>(`${API_URL}/auth/perfil`).subscribe({
      next: (usuario) => this.setUsuario(usuario),
      error: () => this.limpiar(),
    });
  }

  cerrarSesion(): void {
    this.limpiar();
    void this.router.navigate(['/']);
  }

  getToken(): string | null {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(CLAVE_TOKEN);
  }

  getUsuario(): Usuario | null {
    return this.usuarioActual();
  }

  private guardarSesion(sesion: Sesion): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLAVE_TOKEN, sesion.token);
      localStorage.setItem(CLAVE_USUARIO, JSON.stringify(sesion.usuario));
    }
    this.usuarioActual.set(sesion.usuario);
  }

  private setUsuario(usuario: Usuario): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    }
    this.usuarioActual.set(usuario);
  }

  private limpiar(): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CLAVE_TOKEN);
      localStorage.removeItem(CLAVE_USUARIO);
    }
    this.usuarioActual.set(null);
  }
}
