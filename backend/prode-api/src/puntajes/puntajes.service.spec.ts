import type { ReglasProde, RespuestaRegla } from '../common/types';
import { calcularPuntaje } from './calcular-puntaje';

const REGLAS: ReglasProde = {
  reglas: [
    { id: 'podio', nombre: 'Podio', tipo: 'top', puntos: 5, posiciones: 3 },
    {
      id: 'pos-norris',
      nombre: 'Posición de Norris',
      tipo: 'posicion',
      puntos: 4,
      pilotoId: 'norris',
    },
    { id: 'pole', nombre: 'Pole', tipo: 'pole', puntos: 3 },
    {
      id: 'vr',
      nombre: 'Vuelta rápida',
      tipo: 'vuelta_rapida',
      puntos: 2,
    },
    {
      id: 'pole-gana',
      nombre: 'La pole gana',
      tipo: 'booleano',
      puntos: 3,
      condicion: 'pole_gana',
    },
    {
      id: 'ver-gana',
      nombre: 'Verstappen gana',
      tipo: 'booleano',
      puntos: 4,
      condicion: 'piloto_gana',
      objetivoId: 'verstappen',
    },
    {
      id: 'lec-podio',
      nombre: 'Leclerc podio',
      tipo: 'booleano',
      puntos: 2,
      condicion: 'piloto_podio',
      objetivoId: 'leclerc',
    },
    {
      id: 'mclaren-gana',
      nombre: 'McLaren gana',
      tipo: 'booleano',
      puntos: 5,
      condicion: 'equipo_gana',
      objetivoId: 'mclaren',
    },
    {
      id: 'ham-abandona',
      nombre: 'Hamilton abandona',
      tipo: 'booleano',
      puntos: 3,
      condicion: 'piloto_abandona',
      objetivoId: 'hamilton',
    },
  ],
};

const RESULTADO = {
  polePilotoId: 'verstappen',
  vueltaRapidaPilotoId: 'norris',
  clasificacion: ['verstappen', 'norris', 'leclerc', 'piastri'],
  abandonos: ['hamilton'],
  equipoGanadorId: 'red_bull',
};

const RESPUESTAS: RespuestaRegla[] = [
  { reglaId: 'podio', valor: ['verstappen', 'norris', 'leclerc'] },
  { reglaId: 'pos-norris', valor: 2 },
  { reglaId: 'pole', valor: 'verstappen' },
  { reglaId: 'vr', valor: 'norris' },
  { reglaId: 'pole-gana', valor: true },
  { reglaId: 'ver-gana', valor: true },
  { reglaId: 'lec-podio', valor: true },
  { reglaId: 'mclaren-gana', valor: false },
  { reglaId: 'ham-abandona', valor: true },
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
    expect(desglose.total).toBe(41);
  });

  it('otorga puntos por cada posición correcta en un top', () => {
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
    expect(desglose.total).toBe(5);
  });

  it('marca el top como acertado solo si coinciden todas las posiciones', () => {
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

  it('evalúa pole y vuelta rápida', () => {
    const desglose = calcularPuntaje(
      [
        { reglaId: 'pole', valor: 'verstappen' },
        { reglaId: 'vr', valor: 'hamilton' },
      ],
      RESULTADO,
      REGLAS,
    );

    expect(detalle(desglose, 'pole')).toMatchObject({
      acerto: true,
      puntos: 3,
    });
    expect(detalle(desglose, 'vr')).toMatchObject({ acerto: false, puntos: 0 });
    expect(desglose.total).toBe(3);
  });

  it('resuelve las condiciones booleanas desde el resultado', () => {
    const desglose = calcularPuntaje(RESPUESTAS, RESULTADO, REGLAS);

    expect(detalle(desglose, 'pole-gana')).toMatchObject({
      acerto: true,
      valorReal: true,
    });
    expect(detalle(desglose, 'ver-gana')).toMatchObject({
      acerto: true,
      valorReal: true,
    });
    expect(detalle(desglose, 'lec-podio')).toMatchObject({
      acerto: true,
      valorReal: true,
    });
    expect(detalle(desglose, 'mclaren-gana')).toMatchObject({
      acerto: true,
      valorReal: false,
      puntos: 5,
    });
    expect(detalle(desglose, 'ham-abandona')).toMatchObject({
      acerto: true,
      valorReal: true,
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
    });
    expect(desglose.total).toBe(15);
  });

  it('ignora reglas viejas o respuestas desconocidas sin romper', () => {
    const viejo = {
      posiciones: 3,
      puntosPorPosicion: [10, 6, 4],
    } as unknown as ReglasProde;

    const desglose = calcularPuntaje(RESPUESTAS, RESULTADO, viejo);

    expect(desglose.reglas).toEqual([]);
    expect(desglose.total).toBe(0);
  });

  it('tolera que falten datos de abandonos o equipo ganador', () => {
    const desglose = calcularPuntaje(
      [
        { reglaId: 'mclaren-gana', valor: false },
        { reglaId: 'ham-abandona', valor: false },
      ],
      {
        polePilotoId: 'verstappen',
        vueltaRapidaPilotoId: null,
        clasificacion: ['verstappen'],
      },
      REGLAS,
    );

    expect(detalle(desglose, 'mclaren-gana')).toMatchObject({
      acerto: true,
      valorReal: false,
    });
    expect(detalle(desglose, 'ham-abandona')).toMatchObject({
      acerto: true,
      valorReal: false,
    });
    expect(desglose.total).toBe(8);
  });
});
