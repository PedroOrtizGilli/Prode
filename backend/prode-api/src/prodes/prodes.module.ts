import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Carrera } from '../entities/carrera.entity';
import { ProdeMiembro } from '../entities/prode-miembro.entity';
import { Prode } from '../entities/prode.entity';
import { Pronostico } from '../entities/pronostico.entity';
import { CorreccionManualProde } from '../entities/correccion-manual-prode.entity';
import { PuntajesModule } from '../puntajes/puntajes.module';
import { ProdesController } from './prodes.controller';
import { ProdesService } from './prodes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Prode, ProdeMiembro, Pronostico, Carrera, CorreccionManualProde]),
    PuntajesModule,
  ],
  controllers: [ProdesController],
  providers: [ProdesService],
  exports: [ProdesService],
})
export class ProdesModule {}
