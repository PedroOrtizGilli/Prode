import { BadGatewayException, Injectable } from '@nestjs/common';

/**
 * Cliente de Jolpica (API compatible con Ergast) para obtener calendario,
 * pilotos, equipos y resultados históricos de Fórmula 1.
 * https://api.jolpi.ca/ergast/f1
 */
@Injectable()
export class JolpicaClient {
  private readonly baseUrl = 'https://api.jolpi.ca/ergast/f1';

  async get<T = unknown>(path: string): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    let respuesta: Response;
    try {
      respuesta = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ProdeF1/1.0 (proyecto educativo)',
        },
        signal: AbortSignal.timeout(20000),
      });
    } catch (error) {
      throw new BadGatewayException(
        `No se pudo conectar con la API de F1: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    if (!respuesta.ok) {
      throw new BadGatewayException(
        `La API de F1 respondió ${respuesta.status} para ${path}`,
      );
    }

    return (await respuesta.json()) as T;
  }

  esperar(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
