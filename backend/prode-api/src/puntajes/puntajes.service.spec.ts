import type { ReglasProde, RespuestaRegla } from '../common/types';
import { calcularPuntaje } from './calcular-puntaje';

const REGLAS: ReglasProde = {
  reglas: [
    {
      id: 'podio',
      nombre: 'Podio',
      tipo: 'ranking',
      fuente: 'clasificacion_final',
      puntos: 5,
      posiciones: 3,
    },
    {
      id: 'pos-norris',
      nombre: 'Posición de Norris',
      tipo: 'numero',
      fuente: 'posicion_piloto',
      puntos: 4,
      pilotoId: 'norris',
    },
    { id: 'pole', nombre: 'Pole', tipo: 'seleccion', fuente: 'pole', puntos: 3 },
    {
      id: 'vr',
      nombre: 'Vuelta rápida',
      tipo: 'seleccion',
      fuente: 'vuelta_rapida',
      puntos: 2,
    },
    {
      id: 'ganador',
      nombre: 'Ganador',
      tipo: 'seleccion',
      fuente: 'ganador',
      puntos: 10,
    },
    {
      id: 'equipo-ganador',
      nombre: 'Equipo ganador',
      tipo: 'seleccion',
      fuente: 'equipo_ganador',
      puntos: 5,
    },
    {
      id: 'podio-multi',
      nombre: 'Pilotos en el podio',
      tipo: 'seleccion_multiple',
      fuente: 'podio',
      puntos: 6,
    },
    {
      id: 'abandonos',
      nombre: 'Abandonos',
      tipo: 'seleccion_multiple',
      fuente: 'abandonos',
      puntos: 3,
    },
  ],
};

const RESULTADO = {
  polePilotoId: 'verstappen',
  vueltaRapidaPilotoId: 'norris',
  clasificacion: ['verstappen', 'norris', 'leclerc', 'piastri'],
  abandonos: ['hamilton', 'alonso'],
  equipoGanadorId: 'red_bull',
};

const RESPUESTAS: RespuestaRegla[] = [
  { reglaId: 'podio', valor: ['verstappen', 'norris', 'leclerc'] },
  { reglaId: 'pos-norris', valor: 2 },
  { reglaId: 'pole', valor: 'verstappen' },
  { reglaId: 'vr', valor: 'norris' },
  { reglaId: 'ganador', valor: 'verstappen' },
  { reglaId: 'equipo-ganador', valor: 'red_bull' },
  { reglaId: 'podio-multi', valor: ['norris', 'verstappen', 'leclerc'] },
  { reglaId: 'abandonos', valor: ['alonso', 'hamilton'] },
];

function detalle(
  desglose: ReturnType<typeof calcularPuntaje>,
  reglaId: string,
) {
  return desglose.reglas.find((regla) => regla.reglaId === reglaId);
}

describe('calcularPuntaje', () => {
  it('suma los puntos de todas las reglas acertadas', () => {
    const desglose = calcularPuntaje(RESPUESTAS, RESULTADO, REGLAS);

    expect(desglose.reglas).toHaveLength(REGLAS.reglas.length);
    expect(desglose.total).toBe(48);
  });

  it('otorga puntos por cada posición correcta en un ranking', () => {
    const desglose = calcularPuntaje(
      [{ reglaId: 'podio', valor: ['verstappen', 'leclerc', 'norris'] }],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'podio')).toMatchObject({
      aciertos: 1,
      acerto: false,
      puntos: 5,
      valorReal: ['verstappen', 'norris', 'leclerc'],
    });
  });

  it('marca el ranking como acertado solo si coinciden todas las posiciones', () => {
    const desglose = calcularPuntaje(
      [{ reglaId: 'podio', valor: ['verstappen', 'norris', 'leclerc'] }],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'podio')).toMatchObject({
      aciertos: 3,
      acerto: true,
      puntos: 15,
    });
  });

  it('evalúa la posición final de un piloto', () => {
    const acierto = calcularPuntaje(
      [{ reglaId: 'pos-norris', valor: 2 }],
      RESULTADO,
      REGLAS,
    );
    const error = calcularPuntaje(
      [{ reglaId: 'pos-norris', valor: 4 }],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(acierto, 'pos-norris')).toMatchObject({
      acerto: true,
      puntos: 4,
      valorReal: 2,
    });
    expect(detalle(error, 'pos-norris')).toMatchObject({
      acerto: false,
      puntos: 0,
      valorReal: 2,
    });
  });

  it('evalúa selección simple de piloto y de equipo', () => {
    const desglose = calcularPuntaje(
      [
        { reglaId: 'pole', valor: 'verstappen' },
        { reglaId: 'vr', valor: 'hamilton' },
        { reglaId: 'ganador', valor: 'verstappen' },
        { reglaId: 'equipo-ganador', valor: 'mclaren' },
      ],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'pole')).toMatchObject({ acerto: true, puntos: 3 });
    expect(detalle(desglose, 'vr')).toMatchObject({ acerto: false, puntos: 0 });
    expect(detalle(desglose, 'ganador')).toMatchObject({
      acerto: true,
      puntos: 10,
    });
    expect(detalle(desglose, 'equipo-ganador')).toMatchObject({
      acerto: false,
      puntos: 0,
      valorReal: 'red_bull',
    });
  });

  it('evalúa selección múltiple como conjunto (sin importar el orden)', () => {
    const desglose = calcularPuntaje(
      [
        { reglaId: 'podio-multi', valor: ['leclerc', 'norris', 'verstappen'] },
        { reglaId: 'abandonos', valor: ['hamilton', 'alonso'] },
      ],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'podio-multi')).toMatchObject({
      acerto: true,
      puntos: 6,
      aciertos: 3,
    });
    expect(detalle(desglose, 'abandonos')).toMatchObject({
      acerto: true,
      puntos: 3,
      aciertos: 2,
    });
  });

  it('no da puntos si la selección múltiple no coincide exactamente', () => {
    const desglose = calcularPuntaje(
      [{ reglaId: 'abandonos', valor: ['hamilton'] }],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'abandonos')).toMatchObject({
      acerto: false,
      puntos: 0,
      aciertos: 1,
      valorReal: ['hamilton', 'alonso'],
    });
  });

  it('no suma puntos por reglas sin responder', () => {
    const desglose = calcularPuntaje(
      [{ reglaId: 'podio', valor: ['verstappen', 'norris', 'leclerc'] }],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'pole')).toMatchObject({
      acerto: false,
      puntos: 0,
      valorPronosticado: null,
      valorReal: 'verstappen',
    });
    expect(desglose.total).toBe(15);
  });

  it('ignora reglas viejas o desconocidas sin romper', () => {
    const viejo = {
      posiciones: 3,
      puntosPorPosicion: [10, 6, 4],
      reglas: [{ id: 'x', nombre: 'Vieja', tipo: 'booleano', puntos: 5 }],
    } as unknown as ReglasProde;

    const desglose = calcularPuntaje(RESPUESTAS, RESULTADO, viejo);

    expect(desglose.total).toBe(0);
  });

  it('tolera que falten datos de abandonos o equipo ganador', () => {
    const desglose = calcularPuntaje(
      [
        { reglaId: 'equipo-ganador', valor: 'red_bull' },
        { reglaId: 'abandonos', valor: [] },
      ],
      {
        polePilotoId: 'verstappen',
        vueltaRapidaPilotoId: null,
        clasificacion: ['verstappen'],
      },
      REGLAS,
    );

    expect(detalle(desglose, 'equipo-ganador')).toMatchObject({
      acerto: false,
      valorReal: null,
    });
    expect(detalle(desglose, 'abandonos')).toMatchObject({
      acerto: false,
      valorReal: [],
    });
  });
});
