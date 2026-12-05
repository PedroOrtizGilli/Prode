import { BadGatewayException, Injectable } from '@nestjs/common';

/**
 * Cliente de Jolpica (API compatible con Ergast) para obtener calendario,
 * pilotos, equipos y resultados históricos de Fórmula 1.
 * https://api.jolpi.ca/ergast/f1
 *
 * Jolpica limita la cantidad de pedidos por segundo. Serializamos las
 * peticiones con un intervalo mínimo y reintentamos con backoff cuando la API
 * responde 429 (o un error transitorio 5xx), para que la sincronización de una
 * temporada completa no se corte a mitad de camino.
 */
@Injectable()
export class JolpicaClient {
  private readonly baseUrl = 'https://api.jolpi.ca/ergast/f1';
  private readonly intervaloMinimoMs = 350;
  private readonly maxIntentos = 5;

  private ultimaPeticion = 0;
  private cola: Promise<void> = Promise.resolve();

  async get<T = unknown>(path: string): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    for (let intento = 1; intento <= this.maxIntentos; intento++) {
      await this.esperarTurno();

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
        if (intento < this.maxIntentos) {
          await this.esperar(this.backoffMs(intento));
          continue;
        }

        throw new BadGatewayException(
          `No se pudo conectar con la API de F1: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }

      if (respuesta.ok) {
        return (await respuesta.json()) as T;
      }

      const reintentable = respuesta.status === 429 || respuesta.status >= 500;

      if (reintentable && intento < this.maxIntentos) {
        await this.esperar(this.esperaReintentoMs(respuesta, intento));
        continue;
      }

      throw new BadGatewayException(
        `La API de F1 respondió ${respuesta.status} para ${path}`,
      );
    }

    // Inalcanzable: el bucle siempre retorna o lanza.
    throw new BadGatewayException(`No se pudo consultar ${path}`);
  }

  esperar(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Serializa las peticiones para respetar el límite de Jolpica y deja pasar
   * al menos `intervaloMinimoMs` entre el inicio de una y otra.
   */
  private async esperarTurno(): Promise<void> {
    const anterior = this.cola;
    let liberar: () => void = () => {};
    this.cola = new Promise<void>((resolve) => {
      liberar = resolve;
    });

    await anterior;

    const transcurrido = Date.now() - this.ultimaPeticion;
    const faltante = this.intervaloMinimoMs - transcurrido;
    if (faltante > 0) await this.esperar(faltante);

    this.ultimaPeticion = Date.now();
    liberar();
  }

  private esperaReintentoMs(respuesta: Response, intento: number): number {
    const retryAfter = Number(respuesta.headers.get('retry-after'));

    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 30000);
    }

    return this.backoffMs(intento);
  }

  private backoffMs(intento: number): number {
    return Math.min(500 * 2 ** (intento - 1), 8000);
  }
}
