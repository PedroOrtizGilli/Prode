import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Pronostico } from '../entities/pronostico.entity';
import { Prode } from '../entities/prode.entity';
import { ResultadoCarrera } from '../entities/resultado-carrera.entity';
import { CorreccionManualProde } from '../entities/correccion-manual-prode.entity';
import { PuntajesService } from './puntajes.service';

@Module({
  imports: [TypeOrmModule.forFeature([Pronostico, ResultadoCarrera, Prode, CorreccionManualProde])],
  providers: [PuntajesService],
  exports: [PuntajesService],
})
export class PuntajesModule {}
