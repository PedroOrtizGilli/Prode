import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { RespuestaRegla } from '../common/types';
import { Carrera } from './carrera.entity';
import { Prode } from './prode.entity';

@Entity('correcciones_manual_prode')
@Unique(['prodeId', 'carreraId'])
export class CorreccionManualProde {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'prode_id' })
  prodeId: string;

  @ManyToOne(() => Prode, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'prode_id' })
  prode: Prode;

  @Column({ name: 'carrera_id' })
  carreraId: string;

  @ManyToOne(() => Carrera, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'carrera_id' })
  carrera: Carrera;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  respuestas: RespuestaRegla[];

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
