import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { DesglosePuntaje, RespuestaRegla } from '../common/types';
import { Carrera } from './carrera.entity';
import { Prode } from './prode.entity';
import { Usuario } from './usuario.entity';

@Entity('pronosticos')
@Unique(['prodeId', 'usuarioId', 'carreraId'])
export class Pronostico {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'prode_id' })
  prodeId: string;

  @ManyToOne(() => Prode, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'prode_id' })
  prode: Prode;

  @Column({ name: 'usuario_id' })
  usuarioId: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.pronosticos, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @Column({ name: 'carrera_id' })
  carreraId: string;

  @ManyToOne(() => Carrera, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'carrera_id' })
  carrera: Carrera;

  /** Una respuesta por cada regla de puntaje del prode. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  respuestas: RespuestaRegla[];

  @Column({ type: 'int', default: 0 })
  puntos: number;

  @Column({ type: 'jsonb', nullable: true })
  desglose: DesglosePuntaje | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'timestamptz' })
  actualizadoEn: Date;
}
