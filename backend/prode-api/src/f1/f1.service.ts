import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import type { EstadoCarrera } from '../common/types';
import { Carrera } from '../entities/carrera.entity';
import { Equipo } from '../entities/equipo.entity';
import { Piloto } from '../entities/piloto.entity';
import { ResultadoCarrera } from '../entities/resultado-carrera.entity';
import { PuntajesService } from '../puntajes/puntajes.service';
import { esAbandono } from './abandonos';
import { JolpicaClient } from './jolpica.client';

interface JolpicaRace {
  round: string;
  raceName: string;
  date: string;
  time?: string;
  Circuit: {
    circuitName: string;
    Location?: { locality?: string; country?: string };
  };
  Qualifying?: { date: string; time?: string };
}

interface JolpicaRaceTable {
  MRData: { RaceTable: { Races: JolpicaRace[] } };
}

interface JolpicaDriver {
  driverId: string;
  permanentNumber?: string;
  code?: string;
  givenName: string;
  familyName: string;
  nationality?: string;
}

interface JolpicaConstructor {
  constructorId: string;
  name: string;
  nationality?: string;
}

interface JolpicaStanding {
  Driver: JolpicaDriver;
  Constructors?: JolpicaConstructor[];
}

interface JolpicaStandings {
  MRData: {
    StandingsTable: {
      StandingsLists: Array<{ DriverStandings: JolpicaStanding[] }>;
    };
  };
}

interface JolpicaDrivers {
  MRData: { DriverTable: { Drivers: JolpicaDriver[] } };
}

interface JolpicaResult {
  position: string;
  positionText?: string;
  status?: string;
  Driver: JolpicaDriver;
  Constructor?: JolpicaConstructor;
  FastestLap?: { rank: string };
}

interface JolpicaResults {
  MRData: {
    RaceTable: { Races: Array<{ Results: JolpicaResult[] }> };
  };
}

interface JolpicaQualifying {
  MRData: {
    RaceTable: {
      Races: Array<{
        QualifyingResults: Array<{ position: string; Driver: JolpicaDriver }>;
      }>;
    };
  };
}

const COLORES_EQUIPO: Record<string, string> = {
  red_bull: '#3671C6',
  ferrari: '#E8002D',
  mercedes: '#27F4D2',
  mclaren: '#FF8000',
  aston_martin: '#229971',
  alpine: '#FF87BC',
  williams: '#64C4FF',
  rb: '#6692FF',
  racing_bulls: '#6692FF',
  alphatauri: '#6692FF',
  toro_rosso: '#4E5B8A',
  sauber: '#52E252',
  kick_sauber: '#52E252',
  alfa: '#C92D4B',
  haas: '#B6BABD',
  audi: '#F50537',
  cadillac: '#C6A972',
  renault: '#FFF500',
  racing_point: '#F596C8',
  force_india: '#F596C8',
  lotus_f1: '#FFB800',
};

@Injectable()
export class F1Service {
  private readonly logger = new Logger(F1Service.name);

  constructor(
    @InjectRepository(Carrera)
    private readonly carreras: Repository<Carrera>,
    @InjectRepository(Piloto)
    private readonly pilotos: Repository<Piloto>,
    @InjectRepository(Equipo)
    private readonly equipos: Repository<Equipo>,
    @InjectRepository(ResultadoCarrera)
    private readonly resultados: Repository<ResultadoCarrera>,
    private readonly jolpica: JolpicaClient,
    private readonly puntajes: PuntajesService,
  ) {}

  async calendario(temporada?: number) {
    return this.carreras.find({
      where: { temporada: temporada ?? new Date().getFullYear() },
      relations: { resultado: true },
      order: { ronda: 'ASC' },
    });
  }

  pilotosConEquipo() {
    return this.pilotos.find({ order: { apellido: 'ASC' } });
  }

  equiposDeLaGrilla() {
    return this.equipos.find({ order: { nombre: 'ASC' } });
  }

  proximaCarrera() {
    return this.carreras.findOne({
      where: { fechaCarrera: MoreThan(new Date()) },
      order: { fechaCarrera: 'ASC' },
    });
  }

  async carrera(id: string) {
    const carrera = await this.carreras.findOne({
      where: { id },
      relations: { resultado: true },
    });
    if (!carrera) throw new NotFoundException('Carrera no encontrada');
    return carrera;
  }

  async resultado(carreraId: string) {
    const resultado = await this.resultados.findOneBy({ carreraId });
    if (!resultado) return null;
    return resultado;
  }

  async guardarResultado(
    carreraId: string,
    datos: {
      polePilotoId?: string | null;
      vueltaRapidaPilotoId?: string | null;
      equipoGanadorId?: string | null;
      abandonos?: string[];
      clasificacion?: string[];
    },
  ) {
    const carrera = await this.carreras.findOneBy({ id: carreraId });
    if (!carrera) throw new NotFoundException('Carrera no encontrada');

    const actual = await this.resultados.findOneBy({ carreraId });

    const clasificacion = Array.isArray(datos.clasificacion)
      ? datos.clasificacion.filter((id) => typeof id === 'string' && id.trim() !== '')
      : (actual?.clasificacion ?? []);
    const abandonos = Array.isArray(datos.abandonos)
      ? [...new Set(datos.abandonos.filter((id) => typeof id === 'string' && id.trim() !== ''))]
      : (actual?.abandonos ?? []);

    const normalizarId = (valor: unknown): string | null => {
      if (typeof valor !== 'string') return null;
      const limpio = valor.trim();
      return limpio || null;
    };

    await this.resultados.upsert(
      {
        carreraId,
        polePilotoId:
          datos.polePilotoId !== undefined
            ? normalizarId(datos.polePilotoId)
            : (actual?.polePilotoId ?? null),
        vueltaRapidaPilotoId:
          datos.vueltaRapidaPilotoId !== undefined
            ? normalizarId(datos.vueltaRapidaPilotoId)
            : (actual?.vueltaRapidaPilotoId ?? null),
        equipoGanadorId:
          datos.equipoGanadorId !== undefined
            ? normalizarId(datos.equipoGanadorId)
            : (actual?.equipoGanadorId ?? null),
        abandonos,
        clasificacion,
      },
      ['carreraId'],
    );

    await this.carreras.update(carreraId, {
      tieneResultados: true,
      estado: 'finalizada',
    });

    const actualizados = await this.puntajes.recalcularCarrera(carreraId);
    const resultado = await this.resultados.findOneBy({ carreraId });

    return { resultado, pronosticosActualizados: actualizados };
  }

  async sincronizarCalendario(temporada: number) {
    const data = await this.jolpica.get<JolpicaRaceTable>(
      `/${temporada}.json?limit=100`,
    );
    const races = data.MRData.RaceTable.Races ?? [];

    if (!races.length) {
      throw new BadGatewayException(
        `La API de F1 no devolvió carreras para la temporada ${temporada}`,
      );
    }

    for (const race of races) {
      const ronda = Number(race.round);
      const fechaCarrera = this.parseFecha(race.date, race.time);
      const existente = await this.carreras.findOneBy({
        temporada,
        ronda,
      });

      const datos = {
        temporada,
        ronda,
        nombre: race.raceName,
        circuito: race.Circuit.circuitName,
        ciudad: race.Circuit.Location?.locality ?? null,
        pais: race.Circuit.Location?.country ?? null,
        fechaClasificacion: race.Qualifying
          ? this.parseFecha(race.Qualifying.date, race.Qualifying.time)
          : null,
        fechaCarrera,
        tieneResultados: existente?.tieneResultados ?? false,
        estado: this.calcularEstado(
          fechaCarrera,
          existente?.tieneResultados ?? false,
        ),
      };

      if (existente) {
        await this.carreras.update(existente.id, datos);
      } else {
        await this.carreras.save(this.carreras.create(datos));
      }
    }

    return { temporada, carreras: races.length };
  }

  async sincronizarPilotos(temporada: number) {
    const standings = await this.jolpica.get<JolpicaStandings>(
      `/${temporada}/driverStandings.json?limit=100`,
    );

    const lista =
      standings.MRData.StandingsTable.StandingsLists?.[0]?.DriverStandings ??
      [];

    if (!lista.length) {
      const drivers = await this.jolpica.get<JolpicaDrivers>(
        `/${temporada}/drivers.json?limit=100`,
      );
      const pilotos = drivers.MRData.DriverTable.Drivers ?? [];

      for (const driver of pilotos) {
        await this.pilotos.upsert(this.mapearPiloto(driver, null), ['id']);
      }

      return {
        temporada,
        pilotos: pilotos.length,
        equipos: 0,
        aviso:
          'La temporada todavía no tiene posiciones; se importaron pilotos sin equipo.',
      };
    }

    const equiposVistos = new Set<string>();

    for (const standing of lista) {
      const constructor = standing.Constructors?.[0] ?? null;

      if (constructor) {
        await this.equipos.upsert(
          {
            id: constructor.constructorId,
            nombre: constructor.name,
            nacionalidad: constructor.nationality ?? null,
            color:
              COLORES_EQUIPO[constructor.constructorId] ?? '#888888',
          },
          ['id'],
        );
        equiposVistos.add(constructor.constructorId);
      }

      await this.pilotos.upsert(
        this.mapearPiloto(
          standing.Driver,
          constructor?.constructorId ?? null,
        ),
        ['id'],
      );
    }

    return {
      temporada,
      pilotos: lista.length,
      equipos: equiposVistos.size,
    };
  }

  async sincronizarResultados(temporada: number) {
    const carreras = await this.carreras.find({
      where: { temporada },
      order: { ronda: 'ASC' },
    });

    let actualizadas = 0;

    for (const carrera of carreras) {
      if (new Date(carrera.fechaCarrera).getTime() > Date.now()) continue;

      try {
        const data = await this.jolpica.get<JolpicaResults>(
          `/${temporada}/${carrera.ronda}/results.json?limit=100`,
        );
        const race = data.MRData.RaceTable.Races?.[0];

        if (!race?.Results?.length) continue;

        const clasificacion = race.Results.map(
          (resultado) => resultado.Driver.driverId,
        );
        const vueltaRapida =
          race.Results.find(
            (resultado) => resultado.FastestLap?.rank === '1',
          )?.Driver.driverId ?? null;
        const equipoGanadorId =
          race.Results[0]?.Constructor?.constructorId ?? null;
        const abandonos = race.Results.filter((resultado) =>
          esAbandono(resultado),
        ).map((resultado) => resultado.Driver.driverId);

        const pole = await this.obtenerPole(temporada, carrera.ronda);

        await this.resultados.upsert(
          {
            carreraId: carrera.id,
            polePilotoId: pole,
            vueltaRapidaPilotoId: vueltaRapida,
            equipoGanadorId,
            abandonos,
            clasificacion,
          },
          ['carreraId'],
        );

        await this.carreras.update(carrera.id, {
          tieneResultados: true,
          estado: 'finalizada',
        });

        await this.puntajes.recalcularCarrera(carrera.id);
        actualizadas++;
      } catch (error) {
        this.logger.warn(
          `No se pudieron sincronizar los resultados de ${carrera.nombre}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }

      await this.jolpica.esperar(200);
    }

    return { temporada, carrerasConResultados: actualizadas };
  }

  async sincronizarTodo(temporada: number) {
    const calendario = await this.sincronizarCalendario(temporada);
    const pilotos = await this.sincronizarPilotos(temporada);
    const resultados = await this.sincronizarResultados(temporada);

    return {
      temporada,
      calendario,
      pilotos,
      resultados,
    };
  }

  private async obtenerPole(
    temporada: number,
    ronda: number,
  ): Promise<string | null> {
    try {
      const data = await this.jolpica.get<JolpicaQualifying>(
        `/${temporada}/${ronda}/qualifying.json?limit=100`,
      );
      return (
        data.MRData.RaceTable.Races?.[0]?.QualifyingResults?.[0]?.Driver
          ?.driverId ?? null
      );
    } catch {
      return null;
    }
  }

  private mapearPiloto(
    driver: JolpicaDriver,
    equipoId: string | null,
  ): Partial<Piloto> {    return {
      id: driver.driverId,
      numero: driver.permanentNumber ? Number(driver.permanentNumber) : null,
      codigo: driver.code ?? null,
      nombre: driver.givenName,
      apellido: driver.familyName,
      nombreCompleto: `${driver.givenName} ${driver.familyName}`,
      nacionalidad: driver.nationality ?? null,
      equipoId,
    };
  }

  private parseFecha(fecha: string, hora?: string): Date {
    return new Date(`${fecha}T${hora ?? '12:00:00Z'}`);
  }

  private calcularEstado(
    fechaCarrera: Date,
    tieneResultados: boolean,
  ): EstadoCarrera {
    if (tieneResultados) return 'finalizada';

    const ahora = Date.now();
    const inicio = fechaCarrera.getTime();
    const tresHoras = 3 * 60 * 60 * 1000;

    if (ahora < inicio) return 'programada';
    if (ahora < inicio + tresHoras) return 'en_curso';
    return 'finalizada';
  }
}
