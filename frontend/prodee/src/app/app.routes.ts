import { Routes } from '@angular/router';
import { authGuard } from './guards/auth/auth-guard';
import { adminGuard } from './guards/admin/admin-guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pantallas/inicio/inicio').then((m) => m.Inicio),
  },
  {
    path: 'calendario',
    loadComponent: () =>
      import('./pantallas/calendario/calendario').then((m) => m.Calendario),
  },
  {
    path: 'pilotos',
    loadComponent: () =>
      import('./pantallas/pilotos/pilotos').then((m) => m.Pilotos),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pantallas/login/login').then((m) => m.Login),
  },
  {
    path: 'registro',
    loadComponent: () =>
      import('./pantallas/registro/registro').then((m) => m.Registro),
  },
  {
    path: 'mi-perfil',
    loadComponent: () =>
      import('./pantallas/perfil/perfil').then((m) => m.Perfil),
    canActivate: [authGuard],
  },
  {
    path: 'mis-prodes',
    loadComponent: () =>
      import('./pantallas/mis-prodes/mis-prodes').then((m) => m.MisProdes),
    canActivate: [authGuard],
  },
  {
    path: 'crear-prode',
    loadComponent: () =>
      import('./pantallas/crear-prode/crear-prode').then(
        (m) => m.CrearProde,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'unirse-prode',
    loadComponent: () =>
      import('./pantallas/unirse-prode/unirse-prode').then(
        (m) => m.UnirseProde,
      ),
    canActivate: [authGuard],
  },
  {
    path: 'ver-prode/:id',
    loadComponent: () =>
      import('./pantallas/ver-prode/ver-prode').then((m) => m.VerProde),
    canActivate: [authGuard],
  },
  {
    path: 'admin/usuarios',
    loadComponent: () =>
      import('./pantallas/admin/usuarios/usuarios').then(
        (m) => m.AdminUsuarios,
      ),
    canActivate: [authGuard, adminGuard],
  },
  {
    path: 'admin/resultados',
    loadComponent: () =>
      import('./pantallas/admin/resultados/resultados').then(
        (m) => m.AdminResultados,
      ),
    canActivate: [authGuard, adminGuard],
  },
  {
    path: 'admin/estadisticas',
    loadComponent: () =>
      import('./pantallas/admin/estadisticas/estadisticas').then(
        (m) => m.AdminEstadisticas,
      ),
    canActivate: [authGuard, adminGuard],
  },
  {
    path: 'logout',
    redirectTo: '',
  },
  {
    path: '**',
    redirectTo: '',
  },
];
