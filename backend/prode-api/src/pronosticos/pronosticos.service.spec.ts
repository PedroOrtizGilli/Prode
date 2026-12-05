import { PronosticosService } from './pronosticos.service';

describe('PronosticosService.estaCerrada', () => {
  const service = new PronosticosService(
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );

  const base = {
    id: 'c1',
    temporada: 2026,
    ronda: 1,
    nombre: 'GP Test',
    circuito: 'Test',
    ciudad: null,
    pais: null,
    fechaClasificacion: null,
    fechaCarrera: new Date(),
    estado: 'programada',
    tieneResultados: false,
  } as any;

  afterEach(() => {
    jest.useRealTimers();
  });

  it('permite pronosticar hasta 10 minutos antes de la carrera', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T10:00:00Z'));

    const carrera = { ...base, fechaCarrera: new Date('2026-12-06T10:11:00Z') };
    expect(service.estaCerrada(carrera)).toBe(false);
  });

  it('cierra a los 10 minutos antes de la carrera', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T10:00:00Z'));

    const carrera = { ...base, fechaCarrera: new Date('2026-12-06T10:10:00Z') };
    expect(service.estaCerrada(carrera)).toBe(true);
  });

  it('cierra cuando ya paso la hora de la carrera', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T12:00:00Z'));

    const carrera = { ...base, fechaCarrera: new Date('2026-12-06T10:00:00Z') };
    expect(service.estaCerrada(carrera)).toBe(true);
  });

  it('usa la hora de la carrera aunque haya clasificacion anterior', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-06T09:00:00Z'));

    const carrera = {
      ...base,
      fechaClasificacion: new Date('2026-12-05T10:00:00Z'),
      fechaCarrera: new Date('2026-12-06T10:00:00Z'),
    };
    // Falta mas de 10 minutos para la carrera: debe seguir abierto.
    expect(service.estaCerrada(carrera)).toBe(false);
  });
});
