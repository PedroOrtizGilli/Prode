export function mensajeError(error: unknown): string {
  const err = error as {
    error?: { message?: string | string[] };
    status?: number;
  };

  const mensaje = err?.error?.message;
  if (Array.isArray(mensaje)) return mensaje.join('. ');
  if (typeof mensaje === 'string' && mensaje.trim()) return mensaje;
  if (err?.status === 0) {
    return 'No se pudo conectar con el servidor. Verificá que la API esté corriendo.';
  }
  return 'Ocurrió un error inesperado. Intentá de nuevo.';
}
