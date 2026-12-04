import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type {
  ReglaPuntaje,
  ReglasProde,
  RespuestaRegla,
} from '../common/types';
import { Carrera } from '../entities/carrera.entity';
import { Piloto } from '../entities/piloto.entity';
import { Pronostico } from '../entities/pronostico.entity';
import { PuntajesService } from '../puntajes/puntajes.service';
import { ProdesService } from '../prodes/prodes.service';
import { GuardarPronosticoDto } from './dto/guardar-pronostico.dto';

@Injectable()
export class PronosticosService {
  constructor(
    @InjectRepository(Pronostico)
    private readonly pronosticos: Repository<Pronostico>,
    @InjectRepository(Carrera)
    private readonly carreras: Repository<Carrera>,
    @InjectRepository(Piloto)
    private readonly pilotos: Repository<Piloto>,
    private readonly prodes: ProdesService,
    private readonly puntajes: PuntajesService,
  ) {}

  async guardar(
    prodeId: string,
    carreraId: string,
    usuarioId: string,
    dto: GuardarPronosticoDto,
  ) {
    const { prode } = await this.prodes.asegurarMiembro(
      prodeId,
      usuarioId,
    );

    const carrera = await this.carreras.findOne({
      where: { id: carreraId },
      relations: { resultado: true },
    });

    if (!carrera) throw new NotFoundException('Carrera no encontrada');
    if (carrera.temporada !== prode.temporada) {
      throw new BadRequestException(
        'La carrera no pertenece a la temporada de este prode',
      );
    }

    if (this.estaCerrada(carrera)) {
      throw new BadRequestException(
        'La carrera ya comenzó: no se pueden modificar los pronósticos',
      );
    }

    const { respuestas, pilotosAValidar } = this.validarRespuestas(
      prode.reglas,
      dto,
    );

    if (pilotosAValidar.size) {
      const ids = [...pilotosAValidar];
      const encontrados = await this.pilotos.countBy({ id: In(ids) });
      if (encontrados !== ids.length) {
        throw new BadRequestException('Uno o más pilotos no son válidos');
      }
    }

    let pronostico = await this.pronosticos.findOneBy({
      prodeId,
      carreraId,
      usuarioId,
    });

    if (!pronostico) {
      pronostico = this.pronosticos.create({
        prodeId,
        carreraId,
        usuarioId,
      });
    }

    pronostico.respuestas = respuestas;

    const guardado = await this.pronosticos.save(pronostico);

    if (carrera.resultado) {
      const desglose = this.puntajes.calcular(
        guardado.respuestas,
        carrera.resultado,
        prode.reglas,
      );
      guardado.puntos = desglose.total;
      guardado.desglose = desglose;
      await this.pronosticos.save(guardado);
    }

    return guardado;
  }

  async obtener(prodeId: string, carreraId: string, usuarioId: string) {
    await this.prodes.asegurarMiembro(prodeId, usuarioId);

    const pronostico = await this.pronosticos.findOneBy({
      prodeId,
      carreraId,
      usuarioId,
    });

    if (!pronostico) {
      throw new NotFoundException('Todavía no cargaste un pronóstico');
    }

    return pronostico;
  }

  async listar(prodeId: string, usuarioId: string) {
    await this.prodes.asegurarMiembro(prodeId, usuarioId);
    return this.pronosticos.find({
      where: { prodeId, usuarioId },
      order: { creadoEn: 'ASC' },
    });
  }

  async todos(prodeId: string, carreraId: string, usuarioId: string) {
    await this.prodes.asegurarMiembro(prodeId, usuarioId);

    const carrera = await this.carreras.findOneBy({ id: carreraId });
    if (!carrera) throw new NotFoundException('Carrera no encontrada');

    if (!this.estaCerrada(carrera)) {
      return this.pronosticos.find({
        where: { prodeId, carreraId, usuarioId },
      });
    }

    return this.pronosticos.find({
      where: { prodeId, carreraId },
      relations: { usuario: true },
      order: { puntos: 'DESC' },
    });
  }

  /** El pronóstico se cierra al inicio de la clasificación (o de la carrera si no hay clasificación). */
  estaCerrada(carrera: Carrera): boolean {
    const limite = carrera.fechaClasificacion ?? carrera.fechaCarrera;
    return new Date(limite).getTime() <= Date.now();
  }

  private validarRespuestas(
    reglas: ReglasProde,
    dto: GuardarPronosticoDto,
  ): { respuestas: RespuestaRegla[]; pilotosAValidar: Set<string> } {
    const lista = Array.isArray(reglas?.reglas) ? reglas.reglas : [];

    if (!lista.length) {
      throw new BadRequestException(
        'Este prode no tiene reglas de puntaje configuradas',
      );
    }

    const reglasPorId = new Map(lista.map((regla) => [regla.id, regla]));
    const respondidas = new Set<string>();
    const pilotosAValidar = new Set<string>();
    const respuestas: RespuestaRegla[] = [];

    for (const respuesta of dto.respuestas) {
      const regla = reglasPorId.get(respuesta.reglaId);

      if (!regla) {
        throw new BadRequestException(
          'Una de las respuestas no pertenece a este prode',
        );
      }

      if (respondidas.has(regla.id)) {
        throw new BadRequestException(
          `La regla "${regla.nombre}" está respondida dos veces`,
        );
      }
      respondidas.add(regla.id);

      respuestas.push(
        this.validarRespuesta(regla, respuesta.valor, pilotosAValidar),
      );
    }

    if (respuestas.length !== lista.length) {
      throw new BadRequestException('Respondé todas las reglas del prode');
    }

    return { respuestas, pilotosAValidar };
  }

  private validarRespuesta(
    regla: ReglaPuntaje,
    valor: unknown,
    pilotosAValidar: Set<string>,
  ): RespuestaRegla {
    if (regla.pilotoId) pilotosAValidar.add(regla.pilotoId);

    switch (regla.tipo) {
      case 'top': {
        if (!Array.isArray(valor)) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera una lista de pilotos`,
          );
        }

        const pilotos = valor.map((id) => String(id));
        const cantidad = regla.posiciones ?? pilotos.length;

        if (pilotos.length !== cantidad) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" requiere ${cantidad} pilotos`,
          );
        }

        if (new Set(pilotos).size !== pilotos.length) {
          throw new BadRequestException('No se puede repetir un piloto');
        }

        for (const piloto of pilotos) pilotosAValidar.add(piloto);

        return { reglaId: regla.id, valor: pilotos };
      }

      case 'posicion': {
        const posicion =
          typeof valor === 'number' ? valor : Number(valor);

        if (!Number.isInteger(posicion) || posicion < 1 || posicion > 20) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera una posición entre 1 y 20`,
          );
        }

        return { reglaId: regla.id, valor: posicion };
      }

      case 'pole':
      case 'vuelta_rapida': {
        if (typeof valor !== 'string' || !valor) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera un piloto`,
          );
        }

        pilotosAValidar.add(valor);
        return { reglaId: regla.id, valor };
      }

      case 'booleano': {
        if (typeof valor !== 'boolean') {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera una respuesta de sí o no`,
          );
        }

        if (
          regla.condicion !== 'pole_gana' &&
          regla.condicion !== 'equipo_gana' &&
          regla.objetivoId
        ) {
          pilotosAValidar.add(regla.objetivoId);
        }

        return { reglaId: regla.id, valor };
      }

      default:
        throw new BadRequestException(
          `La regla "${regla.nombre}" tiene un tipo inválido`,
        );
    }
  }
}
