import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Carrera } from '../entities/carrera.entity';
import { Piloto } from '../entities/piloto.entity';
import { Pronostico } from '../entities/pronostico.entity';
import { ProdesModule } from '../prodes/prodes.module';
import { PuntajesModule } from '../puntajes/puntajes.module';
import { PronosticosController } from './pronosticos.controller';
import { PronosticosService } from './pronosticos.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pronostico, Carrera, Piloto]),
    ProdesModule,
    PuntajesModule,
  ],
  controllers: [PronosticosController],
  providers: [PronosticosService],
  exports: [PronosticosService],
})
export class PronosticosModule {}
