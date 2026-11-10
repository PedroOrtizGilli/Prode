const host =
  typeof window !== 'undefined' ? window.location.hostname : 'localhost';

/** URL base de la API de NestJS. */
export const API_URL = `http://${host}:3000/api`;
