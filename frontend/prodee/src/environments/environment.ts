const host =
  typeof window !== 'undefined' ? window.location.hostname : 'localhost';

/**
 * Configuración para desarrollo.
 * En producción se reemplaza por `environment.prod.ts`, generado en el build
 * a partir de la variable de entorno `API_URL`.
 */
export const environment = {
  production: false,
  apiUrl: `http://${host}:3000/api`,
};
