import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Carrera } from './carrera.entity';

@Entity('resultados_carrera')
export class ResultadoCarrera {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'carrera_id', unique: true })
  carreraId: string;

  @OneToOne(() => Carrera, (carrera) => carrera.resultado, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'carrera_id' })
  carrera: Carrera;

  @Column({
    type: 'varchar',
    name: 'pole_piloto_id',
    length: 40,
    nullable: true,
  })
  polePilotoId: string | null;

  @Column({
    type: 'varchar',
    name: 'vuelta_rapida_piloto_id',
    length: 40,
    nullable: true,
  })
  vueltaRapidaPilotoId: string | null;

  /** ID del equipo del piloto ganador (para reglas de tipo "equipo gana"). */
  @Column({
    type: 'varchar',
    name: 'equipo_ganador_id',
    length: 40,
    nullable: true,
  })
  equipoGanadorId: string | null;

  /** IDs de pilotos que no terminaron la carrera. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  abandonos: string[];

  /** IDs de pilotos ordenados por posición final (índice 0 = 1º). */
  @Column({ type: 'jsonb' })
  clasificacion: string[];

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
