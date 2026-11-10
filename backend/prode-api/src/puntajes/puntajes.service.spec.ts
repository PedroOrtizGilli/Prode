import type { ReglasProde } from '../common/types';
import { calcularPuntaje } from './calcular-puntaje';

const REGLAS: ReglasProde = {
  posiciones: 3,
  puntosPorPosicion: [10, 6, 4],
  puntosPole: 3,
  puntosVueltaRapida: 2,
};

const RESULTADO = {
  polePilotoId: 'verstappen',
  vueltaRapidaPilotoId: 'norris',
  clasificacion: ['verstappen', 'norris', 'leclerc', 'piastri'],
};

describe('calcularPuntaje', () => {
  it('suma puntos por posiciones acertadas, pole y vuelta rápida', () => {
    const desglose = calcularPuntaje(
      ['verstappen', 'hamilton', 'leclerc'],
      'verstappen',
      'norris',
      RESULTADO,
      REGLAS,
    );

    expect(desglose.posiciones).toHaveLength(3);
    expect(desglose.posiciones[0]).toMatchObject({ acerto: true, puntos: 10 });
    expect(desglose.posiciones[1]).toMatchObject({ acerto: false, puntos: 0 });
    expect(desglose.posiciones[2]).toMatchObject({ acerto: true, puntos: 4 });
    expect(desglose.pole).toEqual({ acerto: true, puntos: 3 });
    expect(desglose.vueltaRapida).toEqual({ acerto: true, puntos: 2 });
    expect(desglose.total).toBe(19);
  });

  it('no otorga puntos cuando no hay coincidencias', () => {
    const desglose = calcularPuntaje(
      ['hamilton', 'russell', 'sainz'],
      'leclerc',
      'piastri',
      RESULTADO,
      REGLAS,
    );

    expect(desglose.total).toBe(0);
    expect(desglose.pole.acerto).toBe(false);
    expect(desglose.vueltaRapida.acerto).toBe(false);
  });

  it('ignora posiciones nulas sin romper el cálculo', () => {
    const desglose = calcularPuntaje(
      ['verstappen', null as unknown as string, null as unknown as string],
      null,
      null,
      RESULTADO,
      REGLAS,
    );

    expect(desglose.posiciones[0].puntos).toBe(10);
    expect(desglose.posiciones[1].acerto).toBe(false);
    expect(desglose.total).toBe(10);
  });
});
