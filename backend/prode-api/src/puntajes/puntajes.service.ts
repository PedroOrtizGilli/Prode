import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  DesglosePuntaje,
  ReglasProde,
  RespuestaRegla,
  ValorRespuesta,
} from '../common/types';
import { Pronostico } from '../entities/pronostico.entity';
import { Prode } from '../entities/prode.entity';
import { ResultadoCarrera } from '../entities/resultado-carrera.entity';
import { CorreccionManualProde } from '../entities/correccion-manual-prode.entity';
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
    @InjectRepository(CorreccionManualProde)
    private readonly correcciones: Repository<CorreccionManualProde>,
  ) {}

  calcular(
    respuestas:
      | RespuestaRegla[]
      | Record<string, ValorRespuesta>
      | null
      | undefined,
    resultado: ResultadoCarrera | { polePilotoId: string | null; vueltaRapidaPilotoId: string | null; clasificacion: string[]; abandonos?: string[]; equipoGanadorId?: string | null },
    reglas: ReglasProde,
    correccionesManuales?: RespuestaRegla[] | null,
  ): DesglosePuntaje {
    return calcularPuntaje(respuestas, resultado as any, reglas, correccionesManuales ?? null);
  }

  async recalcularCarrera(carreraId: string): Promise<number> {
    const resultado = await this.resultados.findOneBy({ carreraId });
    const resultadoBase = resultado ?? {
      polePilotoId: null,
      vueltaRapidaPilotoId: null,
      clasificacion: [] as string[],
      abandonos: [] as string[],
      equipoGanadorId: null,
    };

    const pronosticos = await this.pronosticos.find({
      where: { carreraId },
      relations: { prode: true },
    });

    if (!pronosticos.length) return 0;

    const correcciones = await this.correcciones.find({ where: { carreraId } });
    const porProde = new Map(correcciones.map((c) => [c.prodeId, c.respuestas ?? []]));

    for (const pronostico of pronosticos) {
      const desglose = this.calcular(
        pronostico.respuestas,
        resultadoBase,
        pronostico.prode.reglas,
        porProde.get(pronostico.prodeId) ?? null,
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

    const correcciones = await this.correcciones.find({ where: { prodeId } });
    const porCarrera = new Map(correcciones.map((c) => [c.carreraId, c.respuestas ?? []]));

    let actualizados = 0;
    for (const pronostico of pronosticos) {
      const resultado = pronostico.carrera?.resultado ?? {
        polePilotoId: null,
        vueltaRapidaPilotoId: null,
        clasificacion: [] as string[],
        abandonos: [] as string[],
        equipoGanadorId: null,
      };
      const correccion = porCarrera.get(pronostico.carreraId) ?? null;
      // Si no hay resultado real ni correccion manual, no tiene sentido puntuar.
      if (!pronostico.carrera?.resultado && !correccion) continue;

      const desglose = this.calcular(
        pronostico.respuestas,
        resultado,
        prode.reglas,
        correccion,
      );
      pronostico.puntos = desglose.total;
      pronostico.desglose = desglose;
      actualizados++;
    }

    if (actualizados) await this.pronosticos.save(pronosticos);
    return actualizados;
  }
}
