import { BadGatewayException } from '@nestjs/common';
import { JolpicaClient } from './jolpica.client';

function respuesta(
  status: number,
  body: unknown = {},
  headers: Record<string, string> = {},
): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => body,
  } as unknown as Response;
}

describe('JolpicaClient', () => {
  let cliente: JolpicaClient;
  let fetchMock: jest.Mock;
  let esperar: jest.SpyInstance;

  beforeEach(() => {
    cliente = new JolpicaClient();
    esperar = jest
      .spyOn(cliente, 'esperar')
      .mockResolvedValue(undefined as never);
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('devuelve el JSON cuando la respuesta es correcta', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(200, { ok: true }));

    await expect(cliente.get('/2026.json')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reintenta cuando recibe 429 y respeta Retry-After', async () => {
    fetchMock
      .mockResolvedValueOnce(respuesta(429, {}, { 'retry-after': '1' }))
      .mockResolvedValueOnce(respuesta(200, { ok: true }));

    await expect(cliente.get('/2026/1/results.json')).resolves.toEqual({
      ok: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(esperar).toHaveBeenCalledWith(1000);
  });

  it('reintenta errores 5xx con backoff exponencial', async () => {
    fetchMock
      .mockResolvedValueOnce(respuesta(503))
      .mockResolvedValueOnce(respuesta(500))
      .mockResolvedValueOnce(respuesta(200, { ok: true }));

    await expect(cliente.get('/x')).resolves.toEqual({ ok: true });

    expect(esperar).toHaveBeenCalledWith(500);
    expect(esperar).toHaveBeenCalledWith(1000);
  });

  it('reintenta errores de red', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(respuesta(200, { ok: true }));

    await expect(cliente.get('/x')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('lanza BadGateway cuando se agotan los intentos', async () => {
    fetchMock.mockResolvedValue(respuesta(429));

    await expect(cliente.get('/x')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it('no reintenta errores no transitorios como 404', async () => {
    fetchMock.mockResolvedValueOnce(respuesta(404));

    await expect(cliente.get('/x')).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
