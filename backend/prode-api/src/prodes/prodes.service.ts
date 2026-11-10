import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { ReglasProde } from '../common/types';
import { Carrera } from '../entities/carrera.entity';
import { ProdeMiembro } from '../entities/prode-miembro.entity';
import { Prode } from '../entities/prode.entity';
import { Pronostico } from '../entities/pronostico.entity';
import { Usuario } from '../entities/usuario.entity';
import { PuntajesService } from '../puntajes/puntajes.service';
import { CrearProdeDto } from './dto/crear-prode.dto';

const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class ProdesService {
  constructor(
    @InjectRepository(Prode)
    private readonly prodes: Repository<Prode>,
    @InjectRepository(ProdeMiembro)
    private readonly miembros: Repository<ProdeMiembro>,
    @InjectRepository(Pronostico)
    private readonly pronosticos: Repository<Pronostico>,
    @InjectRepository(Carrera)
    private readonly carreras: Repository<Carrera>,
    private readonly puntajes: PuntajesService,
  ) {}

  async crear(usuarioId: string, dto: CrearProdeDto) {
    this.validarReglas(dto.reglas);

    const prode = await this.prodes.save(
      this.prodes.create({
        nombre: dto.nombre.trim(),
        descripcion: dto.descripcion?.trim() || null,
        temporada: dto.temporada ?? new Date().getFullYear(),
        codigoInvitacion: await this.generarCodigo(),
        creadorId: usuarioId,
        reglas: dto.reglas,
      }),
    );

    await this.miembros.save(
      this.miembros.create({
        prodeId: prode.id,
        usuarioId,
        rol: 'creador',
      }),
    );

    return this.detalle(prode.id, usuarioId);
  }

  async unirse(usuarioId: string, codigo: string) {
    const prode = await this.prodes.findOneBy({
      codigoInvitacion: codigo.trim().toUpperCase(),
    });

    if (!prode) {
      throw new NotFoundException('No existe un prode con ese código');
    }

    const yaEsMiembro = await this.miembros.findOneBy({
      prodeId: prode.id,
      usuarioId,
    });

    if (yaEsMiembro) {
      throw new ConflictException('Ya formás parte de este prode');
    }

    await this.miembros.save(
      this.miembros.create({
        prodeId: prode.id,
        usuarioId,
        rol: 'miembro',
      }),
    );

    return this.detalle(prode.id, usuarioId);
  }

  async mios(usuarioId: string) {
    const membresias = await this.miembros.find({
      where: { usuarioId },
      relations: { prode: { creador: true } },
      order: { unidoEn: 'DESC' },
    });

    if (!membresias.length) return [];

    const ids = membresias.map((m) => m.prodeId);

    const [conteos, puntos] = await Promise.all([
      this.miembros
        .createQueryBuilder('m')
        .select('m.prodeId', 'prodeId')
        .addSelect('COUNT(*)', 'cantidad')
        .where('m.prodeId IN (:...ids)', { ids })
        .groupBy('m.prodeId')
        .getRawMany<{ prodeId: string; cantidad: string }>(),
      this.pronosticos
        .createQueryBuilder('p')
        .select('p.prodeId', 'prodeId')
        .addSelect('COALESCE(SUM(p.puntos), 0)', 'puntos')
        .addSelect('COUNT(p.id)', 'cargados')
        .where('p.usuarioId = :usuarioId', { usuarioId })
        .andWhere('p.prodeId IN (:...ids)', { ids })
        .groupBy('p.prodeId')
        .getRawMany<{ prodeId: string; puntos: string; cargados: string }>(),
    ]);

    const mapaConteos = new Map(conteos.map((c) => [c.prodeId, c]));
    const mapaPuntos = new Map(puntos.map((p) => [p.prodeId, p]));

    return membresias.map((membresia) => ({
      id: membresia.prode.id,
      nombre: membresia.prode.nombre,
      descripcion: membresia.prode.descripcion,
      temporada: membresia.prode.temporada,
      codigoInvitacion: membresia.prode.codigoInvitacion,
      reglas: membresia.prode.reglas,
      creadoEn: membresia.prode.creadoEn,
      creador: this.usuarioPublico(membresia.prode.creador),
      miRol: membresia.rol,
      cantidadMiembros: Number(
        mapaConteos.get(membresia.prodeId)?.cantidad ?? 1,
      ),
      misPuntos: Number(mapaPuntos.get(membresia.prodeId)?.puntos ?? 0),
      pronosticosCargados: Number(
        mapaPuntos.get(membresia.prodeId)?.cargados ?? 0,
      ),
    }));
  }

  async detalle(prodeId: string, usuarioId: string) {
    const { prode, membresia } = await this.asegurarMiembro(
      prodeId,
      usuarioId,
    );

    const [cantidadMiembros, misPuntos] = await Promise.all([
      this.miembros.count({ where: { prodeId } }),
      this.pronosticos
        .createQueryBuilder('p')
        .select('COALESCE(SUM(p.puntos), 0)', 'total')
        .where('p.prodeId = :prodeId', { prodeId })
        .andWhere('p.usuarioId = :usuarioId', { usuarioId })
        .getRawOne<{ total: string }>(),
    ]);

    return {
      id: prode.id,
      nombre: prode.nombre,
      descripcion: prode.descripcion,
      temporada: prode.temporada,
      codigoInvitacion: prode.codigoInvitacion,
      reglas: prode.reglas,
      creadoEn: prode.creadoEn,
      creador: this.usuarioPublico(prode.creador),
      miRol: membresia.rol,
      cantidadMiembros,
      misPuntos: Number(misPuntos?.total ?? 0),
    };
  }

  async miembrosDe(prodeId: string, usuarioId: string) {
    await this.asegurarMiembro(prodeId, usuarioId);

    const miembros = await this.miembros.find({
      where: { prodeId },
      relations: { usuario: true },
      order: { unidoEn: 'ASC' },
    });

    const puntos = await this.pronosticos
      .createQueryBuilder('p')
      .select('p.usuarioId', 'usuarioId')
      .addSelect('COALESCE(SUM(p.puntos), 0)', 'puntos')
      .where('p.prodeId = :prodeId', { prodeId })
      .groupBy('p.usuarioId')
      .getRawMany<{ usuarioId: string; puntos: string }>();

    const mapaPuntos = new Map(puntos.map((p) => [p.usuarioId, p.puntos]));

    return miembros.map((miembro) => ({
      ...this.usuarioPublico(miembro.usuario),
      rol: miembro.rol,
      unidoEn: miembro.unidoEn,
      puntos: Number(mapaPuntos.get(miembro.usuarioId) ?? 0),
    }));
  }

  async ranking(prodeId: string, usuarioId: string) {
    await this.asegurarMiembro(prodeId, usuarioId);

    const miembros = await this.miembros.find({
      where: { prodeId },
      relations: { usuario: true },
    });

    const filas = await this.pronosticos
      .createQueryBuilder('p')
      .select('p.usuarioId', 'usuarioId')
      .addSelect('COALESCE(SUM(p.puntos), 0)', 'puntos')
      .addSelect('COUNT(p.id)', 'cargados')
      .where('p.prodeId = :prodeId', { prodeId })
      .groupBy('p.usuarioId')
      .getRawMany<{
        usuarioId: string;
        puntos: string;
        cargados: string;
      }>();

    const mapa = new Map(filas.map((fila) => [fila.usuarioId, fila]));

    return miembros
      .map((miembro) => {
        const fila = mapa.get(miembro.usuarioId);
        return {
          ...this.usuarioPublico(miembro.usuario),
          rol: miembro.rol,
          puntos: Number(fila?.puntos ?? 0),
          pronosticosCargados: Number(fila?.cargados ?? 0),
        };
      })
      .sort((a, b) => b.puntos - a.puntos || a.username.localeCompare(b.username))
      .map((fila, indice) => ({ ...fila, posicion: indice + 1 }));
  }

  async carrerasDe(prodeId: string, usuarioId: string) {
    const { prode } = await this.asegurarMiembro(prodeId, usuarioId);

    const [carreras, misPronosticos] = await Promise.all([
      this.carreras.find({
        where: { temporada: prode.temporada },
        relations: { resultado: true },
        order: { ronda: 'ASC' },
      }),
      this.pronosticos.find({ where: { prodeId, usuarioId } }),
    ]);

    const mapa = new Map(
      misPronosticos.map((pronostico) => [pronostico.carreraId, pronostico]),
    );

    return carreras.map((carrera) => ({
      id: carrera.id,
      temporada: carrera.temporada,
      ronda: carrera.ronda,
      nombre: carrera.nombre,
      circuito: carrera.circuito,
      ciudad: carrera.ciudad,
      pais: carrera.pais,
      fechaClasificacion: carrera.fechaClasificacion,
      fechaCarrera: carrera.fechaCarrera,
      estado: carrera.estado,
      tieneResultados: carrera.tieneResultados,
      resultado:
        carrera.tieneResultados && carrera.resultado
          ? {
              polePilotoId: carrera.resultado.polePilotoId,
              vueltaRapidaPilotoId: carrera.resultado.vueltaRapidaPilotoId,
              clasificacion: carrera.resultado.clasificacion,
            }
          : null,
      miPronostico: mapa.get(carrera.id) ?? null,
    }));
  }

  async eliminar(prodeId: string, usuarioId: string) {
    const { prode, membresia } = await this.asegurarMiembro(
      prodeId,
      usuarioId,
    );

    if (membresia.rol !== 'creador' && prode.creadorId !== usuarioId) {
      throw new ForbiddenException('Solo el creador puede eliminar el prode');
    }

    await this.prodes.remove(prode);
    return { eliminado: true };
  }

  async recalcular(prodeId: string, usuarioId: string) {
    const { prode } = await this.asegurarMiembro(prodeId, usuarioId);

    if (prode.creadorId !== usuarioId) {
      throw new ForbiddenException(
        'Solo el creador puede recalcular los puntajes',
      );
    }

    const actualizados = await this.puntajes.recalcularProde(prodeId);
    return { actualizados };
  }

  async asegurarMiembro(
    prodeId: string,
    usuarioId: string,
  ): Promise<{ prode: Prode; membresia: ProdeMiembro }> {
    const prode = await this.prodes.findOne({
      where: { id: prodeId },
      relations: { creador: true },
    });

    if (!prode) throw new NotFoundException('Prode no encontrado');

    const membresia = await this.miembros.findOneBy({
      prodeId,
      usuarioId,
    });

    if (!membresia) {
      throw new ForbiddenException('No formás parte de este prode');
    }

    return { prode, membresia };
  }

  async obtenerProde(prodeId: string): Promise<Prode> {
    const prode = await this.prodes.findOneBy({ id: prodeId });
    if (!prode) throw new NotFoundException('Prode no encontrado');
    return prode;
  }

  private usuarioPublico(usuario: Usuario) {
    return {
      id: usuario.id,
      username: usuario.username,
      nombre: usuario.nombre,
    };
  }

  private validarReglas(reglas: ReglasProde): void {
    if (reglas.puntosPorPosicion.length !== reglas.posiciones) {
      throw new BadRequestException(
        'La cantidad de valores de puntos debe coincidir con las posiciones',
      );
    }
  }

  private async generarCodigo(): Promise<string> {
    for (let intento = 0; intento < 20; intento++) {
      let codigo = '';
      for (let i = 0; i < 6; i++) {
        codigo += ALFABETO_CODIGO.charAt(
          Math.floor(Math.random() * ALFABETO_CODIGO.length),
        );
      }

      const existente = await this.prodes.findOneBy({
        codigoInvitacion: codigo,
      });
      if (!existente) return codigo;
    }

    throw new ConflictException(
      'No se pudo generar un código de invitación, intentá de nuevo',
    );
  }
}
