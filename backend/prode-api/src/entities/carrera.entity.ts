import {
  Column,
  Entity,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { EstadoCarrera } from '../common/types';
import { ResultadoCarrera } from './resultado-carrera.entity';

@Entity('carreras')
@Unique(['temporada', 'ronda'])
export class Carrera {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int' })
  temporada: number;

  @Column({ type: 'int' })
  ronda: number;

  @Column({ length: 120 })
  nombre: string;

  @Column({ length: 120 })
  circuito: string;

  @Column({ type: 'varchar', length: 80, nullable: true })
  ciudad: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  pais: string | null;

  @Column({
    name: 'fecha_clasificacion',
    type: 'timestamptz',
    nullable: true,
  })
  fechaClasificacion: Date | null;

  @Column({ name: 'fecha_carrera', type: 'timestamptz' })
  fechaCarrera: Date;

  @Column({ length: 20, default: 'programada' })
  estado: EstadoCarrera;

  @Column({ name: 'tiene_resultados', default: false })
  tieneResultados: boolean;

  @OneToOne(() => ResultadoCarrera, (resultado) => resultado.carrera)
  resultado?: ResultadoCarrera;
}
