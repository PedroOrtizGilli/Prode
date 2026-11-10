import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ReglasProde } from '../common/types';
import { ProdeMiembro } from './prode-miembro.entity';
import { Usuario } from './usuario.entity';

@Entity('prodes')
export class Prode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 60 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  @Column({ name: 'codigo_invitacion', length: 8, unique: true })
  codigoInvitacion: string;

  @Column({ type: 'int' })
  temporada: number;

  @Column({ name: 'creador_id' })
  creadorId: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.prodesCreados, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'creador_id' })
  creador: Usuario;

  @Column({ type: 'jsonb' })
  reglas: ReglasProde;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @OneToMany(() => ProdeMiembro, (miembro) => miembro.prode)
  miembros: ProdeMiembro[];
}
