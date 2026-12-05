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
import { Equipo } from '../entities/equipo.entity';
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
    @InjectRepository(Equipo)
    private readonly equipos: Repository<Equipo>,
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

    const { respuestas, pilotosAValidar, equiposAValidar } =
      this.validarRespuestas(prode.reglas, dto);

    if (pilotosAValidar.size) {
      const ids = [...pilotosAValidar];
      const encontrados = await this.pilotos.countBy({ id: In(ids) });
      if (encontrados !== ids.length) {
        throw new BadRequestException('Uno o más pilotos no son válidos');
      }
    }

    if (equiposAValidar.size) {
      const ids = [...equiposAValidar];
      const encontrados = await this.equipos.countBy({ id: In(ids) });
      if (encontrados !== ids.length) {
        throw new BadRequestException('Uno o más equipos no son válidos');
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
  ): {
    respuestas: RespuestaRegla[];
    pilotosAValidar: Set<string>;
    equiposAValidar: Set<string>;
  } {
    const lista = Array.isArray(reglas?.reglas) ? reglas.reglas : [];

    if (!lista.length) {
      throw new BadRequestException(
        'Este prode no tiene reglas de puntaje configuradas',
      );
    }

    const reglasPorId = new Map(lista.map((regla) => [regla.id, regla]));
    const respondidas = new Set<string>();
    const pilotosAValidar = new Set<string>();
    const equiposAValidar = new Set<string>();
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
        this.validarRespuesta(regla, respuesta.valor, pilotosAValidar, equiposAValidar),
      );
    }

    if (respuestas.length !== lista.length) {
      throw new BadRequestException('Respondé todas las reglas del prode');
    }

    return { respuestas, pilotosAValidar, equiposAValidar };
  }

  private validarRespuesta(
    regla: ReglaPuntaje,
    valor: unknown,
    pilotosAValidar: Set<string>,
    equiposAValidar: Set<string>,
  ): RespuestaRegla {
    if (regla.pilotoId) pilotosAValidar.add(regla.pilotoId);

    switch (regla.tipo) {
      case 'seleccion': {
        if (typeof valor !== 'string' || !valor.trim()) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera una selección`,
          );
        }

        if (regla.fuente === 'equipo_ganador') {
          equiposAValidar.add(valor);
        } else {
          pilotosAValidar.add(valor);
        }

        return { reglaId: regla.id, valor };
      }

      case 'seleccion_multiple': {
        if (!Array.isArray(valor)) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera una lista de opciones`,
          );
        }

        const ids = valor.map((id) => String(id));
        if (ids.some((id) => !id.trim())) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" tiene una selección inválida`,
          );
        }

        if (new Set(ids).size !== ids.length) {
          throw new BadRequestException(
            `No se puede repetir una opción en "${regla.nombre}"`,
          );
        }

        for (const id of ids) pilotosAValidar.add(id);
        return { reglaId: regla.id, valor: ids };
      }

      case 'ranking': {
        if (!Array.isArray(valor)) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera un orden de pilotos`,
          );
        }

        const pilotos = valor.map((id) => String(id));
        const cantidad = regla.posiciones ?? pilotos.length;

        if (pilotos.length !== cantidad) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" requiere ${cantidad} posiciones`,
          );
        }

        if (pilotos.some((id) => !id.trim())) {
          throw new BadRequestException(
            `Completá todas las posiciones de "${regla.nombre}"`,
          );
        }

        if (new Set(pilotos).size !== pilotos.length) {
          throw new BadRequestException('No se puede repetir un piloto');
        }

        for (const piloto of pilotos) pilotosAValidar.add(piloto);
        return { reglaId: regla.id, valor: pilotos };
      }

      case 'numero': {
        const numero = typeof valor === 'number' ? valor : Number(valor);
        if (!Number.isInteger(numero) || numero < 1 || numero > 99) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera un número entre 1 y 99`,
          );
        }
        return { reglaId: regla.id, valor: numero };
      }

      case 'texto': {
        if (typeof valor !== 'string') {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera un texto`,
          );
        }
        const texto = valor.trim();
        if (!texto) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" no puede estar vacía`,
          );
        }
        if (texto.length > 120) {
          throw new BadRequestException(
            `La regla "${regla.nombre}" supera el máximo de 120 caracteres`,
          );
        }
        return { reglaId: regla.id, valor: texto };
      }

      case 'si_no': {
        if (typeof valor !== 'boolean') {
          throw new BadRequestException(
            `La regla "${regla.nombre}" espera una respuesta de Sí o No`,
          );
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
