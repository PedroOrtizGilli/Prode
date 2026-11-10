import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import type { RolProde } from '../common/types';
import { Prode } from './prode.entity';
import { Usuario } from './usuario.entity';

@Entity('prode_miembros')
@Unique(['prodeId', 'usuarioId'])
export class ProdeMiembro {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'prode_id' })
  prodeId: string;

  @ManyToOne(() => Prode, (prode) => prode.miembros, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'prode_id' })
  prode: Prode;

  @Column({ name: 'usuario_id' })
  usuarioId: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.membresias, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario: Usuario;

  @Column({ length: 20, default: 'miembro' })
  rol: RolProde;

  @CreateDateColumn({ name: 'unido_en', type: 'timestamptz' })
  unidoEn: Date;
}
