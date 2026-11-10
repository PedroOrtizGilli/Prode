import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Carrera } from '../entities/carrera.entity';
import { Equipo } from '../entities/equipo.entity';
import { Piloto } from '../entities/piloto.entity';
import { ResultadoCarrera } from '../entities/resultado-carrera.entity';
import { PuntajesModule } from '../puntajes/puntajes.module';
import { F1Controller } from './f1.controller';
import { F1Service } from './f1.service';
import { JolpicaClient } from './jolpica.client';

@Module({
  imports: [
    TypeOrmModule.forFeature([Carrera, Piloto, Equipo, ResultadoCarrera]),
    PuntajesModule,
  ],
  controllers: [F1Controller],
  providers: [F1Service, JolpicaClient],
  exports: [F1Service],
})
export class F1Module {}
