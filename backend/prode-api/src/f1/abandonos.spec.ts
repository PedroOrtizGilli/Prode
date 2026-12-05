import { esAbandono } from './abandonos';

describe('esAbandono', () => {
  it('no cuenta como abandono a los pilotos que terminaron', () => {
    expect(esAbandono({ positionText: '1', status: 'Finished' })).toBe(false);
    expect(esAbandono({ positionText: '7', status: '+1 Lap' })).toBe(false);
    expect(esAbandono({ positionText: '12', status: '+2 Laps' })).toBe(false);
  });

  it('no cuenta como abandono a los pilotos que terminaron con vueltas perdidas', () => {
    // "Lapped" es un piloto clasificado, no un abandono.
    expect(esAbandono({ positionText: '8', status: 'Lapped' })).toBe(false);
    expect(esAbandono({ positionText: '16', status: 'lapped' })).toBe(false);
  });

  it('cuenta como abandono a los retirados por posición o estado', () => {
    expect(esAbandono({ positionText: 'R', status: 'Retired' })).toBe(true);
    expect(esAbandono({ positionText: 'R', status: 'Lapped' })).toBe(true);
    expect(esAbandono({ positionText: '18', status: 'Engine' })).toBe(true);
    expect(
      esAbandono({ positionText: '19', status: 'Collision damage' }),
    ).toBe(true);
  });

  it('cuenta como abandono a los que no largaron o fueron descalificados', () => {
    expect(esAbandono({ positionText: 'W', status: 'Did not start' })).toBe(
      true,
    );
    expect(esAbandono({ positionText: 'D', status: 'Disqualified' })).toBe(true);
    expect(esAbandono({ positionText: 'E', status: 'Excluded' })).toBe(true);
  });

  it('tolera datos incompletos', () => {
    expect(esAbandono({})).toBe(false);
    expect(esAbandono({ positionText: '', status: '' })).toBe(false);
    expect(esAbandono({ status: 'Finished' })).toBe(false);
    expect(esAbandono({ status: '  Finished  ' })).toBe(false);
  });
});
