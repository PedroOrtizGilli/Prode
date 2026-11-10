import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  DesglosePuntaje,
  ReglasProde,
} from '../common/types';
import { Pronostico } from '../entities/pronostico.entity';
import { Prode } from '../entities/prode.entity';
import { ResultadoCarrera } from '../entities/resultado-carrera.entity';
import { calcularPuntaje } from './calcular-puntaje';

@Injectable()
export class PuntajesService {
  constructor(
    @InjectRepository(Pronostico)
    private readonly pronosticos: Repository<Pronostico>,
    @InjectRepository(ResultadoCarrera)
    private readonly resultados: Repository<ResultadoCarrera>,
    @InjectRepository(Prode)
    private readonly prodes: Repository<Prode>,
  ) {}

  calcular(
    pilotoIds: string[],
    polePilotoId: string | null,
    vueltaRapidaPilotoId: string | null,
    resultado: ResultadoCarrera,
    reglas: ReglasProde,
  ): DesglosePuntaje {
    return calcularPuntaje(
      pilotoIds,
      polePilotoId,
      vueltaRapidaPilotoId,
      resultado,
      reglas,
    );
  }

  async recalcularCarrera(carreraId: string): Promise<number> {
    const resultado = await this.resultados.findOneBy({ carreraId });
    if (!resultado) return 0;

    const pronosticos = await this.pronosticos.find({
      where: { carreraId },
      relations: { prode: true },
    });

    if (!pronosticos.length) return 0;

    for (const pronostico of pronosticos) {
      const desglose = this.calcular(
        pronostico.pilotoIds,
        pronostico.polePilotoId,
        pronostico.vueltaRapidaPilotoId,
        resultado,
        pronostico.prode.reglas,
      );
      pronostico.puntos = desglose.total;
      pronostico.desglose = desglose;
    }

    await this.pronosticos.save(pronosticos);
    return pronosticos.length;
  }

  async recalcularProde(prodeId: string): Promise<number> {
    const prode = await this.prodes.findOneBy({ id: prodeId });
    if (!prode) throw new NotFoundException('Prode no encontrado');

    const pronosticos = await this.pronosticos.find({
      where: { prodeId },
      relations: { carrera: { resultado: true } },
    });

    let actualizados = 0;
    for (const pronostico of pronosticos) {
      const resultado = pronostico.carrera?.resultado;
      if (!resultado) continue;

      const desglose = this.calcular(
        pronostico.pilotoIds,
        pronostico.polePilotoId,
        pronostico.vueltaRapidaPilotoId,
        resultado,
        prode.reglas,
      );
      pronostico.puntos = desglose.total;
      pronostico.desglose = desglose;
      actualizados++;
    }

    if (actualizados) await this.pronosticos.save(pronosticos);
    return actualizados;
  }
}
