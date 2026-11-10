import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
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

    const reglas = prode.reglas;

    if (dto.pilotoIds.length !== reglas.posiciones) {
      throw new BadRequestException(
        `Debés elegir exactamente ${reglas.posiciones} pilotos`,
      );
    }

    if (new Set(dto.pilotoIds).size !== dto.pilotoIds.length) {
      throw new BadRequestException('No se puede repetir un piloto');
    }

    const idsAValidar = [
      ...dto.pilotoIds,
      dto.polePilotoId ?? '',
      dto.vueltaRapidaPilotoId ?? '',
    ].filter(Boolean);

    const encontrados = await this.pilotos.countBy({
      id: In([...new Set(idsAValidar)]),
    });
    if (encontrados !== new Set(idsAValidar).size) {
      throw new BadRequestException('Uno o más pilotos no son válidos');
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

    pronostico.pilotoIds = dto.pilotoIds;
    pronostico.polePilotoId = dto.polePilotoId ?? null;
    pronostico.vueltaRapidaPilotoId = dto.vueltaRapidaPilotoId ?? null;

    const guardado = await this.pronosticos.save(pronostico);

    if (carrera.resultado) {
      const desglose = this.puntajes.calcular(
        guardado.pilotoIds,
        guardado.polePilotoId,
        guardado.vueltaRapidaPilotoId,
        carrera.resultado,
        reglas,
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
}
