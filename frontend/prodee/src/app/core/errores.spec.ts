import { mensajeError } from './errores';

describe('mensajeError', () => {
  it('devuelve el mensaje de texto que envía el backend', () => {
    expect(
      mensajeError({ error: { message: 'Credenciales inválidas' } }),
    ).toBe('Credenciales inválidas');
  });

  it('une los mensajes cuando el backend responde un array', () => {
    expect(
      mensajeError({ error: { message: ['El nombre es obligatorio', 'Email inválido'] } }),
    ).toBe('El nombre es obligatorio. Email inválido');
  });

  it('ignora mensajes vacíos y devuelve el mensaje genérico', () => {
    expect(
      mensajeError({ error: { message: '   ' }, status: 400 }),
    ).toBe('Ocurrió un error inesperado. Intentá de nuevo.');
  });

  it('avisa cuando no hay conexión con la API', () => {
    expect(mensajeError({ status: 0 })).toContain(
      'No se pudo conectar con el servidor',
    );
  });

  it('devuelve el mensaje genérico ante un error desconocido', () => {
    expect(mensajeError(null)).toBe(
      'Ocurrió un error inesperado. Intentá de nuevo.',
    );
    expect(mensajeError(undefined)).toBe(
      'Ocurrió un error inesperado. Intentá de nuevo.',
    );
  });
});
