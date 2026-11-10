export interface Usuario {
  id: string;
  username: string;
  email: string;
  nombre: string;
  rol: 'usuario' | 'administrador';
  creadoEn?: string;
}

export interface Sesion {
  token: string;
  usuario: Usuario;
}

export interface LoginPayload {
  identificador: string;
  password: string;
}

export interface RegistroPayload {
  username: string;
  email: string;
  password: string;
  nombre: string;
}

export interface ActualizarPerfilPayload {
  nombre?: string;
  email?: string;
  nuevaPassword?: string;
  passwordActual?: string;
}
