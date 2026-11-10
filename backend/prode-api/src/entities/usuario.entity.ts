import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { RolUsuario } from '../common/types';
import { ProdeMiembro } from './prode-miembro.entity';
import { Prode } from './prode.entity';
import { Pronostico } from './pronostico.entity';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 30, unique: true })
  username: string;

  @Column({ length: 120, unique: true })
  email: string;

  @Column({ name: 'password_hash', select: false })
  passwordHash: string;

  @Column({ length: 80 })
  nombre: string;

  @Column({ length: 20, default: 'usuario' })
  rol: RolUsuario;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creadoEn: Date;

  @OneToMany(() => Prode, (prode) => prode.creador)
  prodesCreados: Prode[];

  @OneToMany(() => ProdeMiembro, (miembro) => miembro.usuario)
  membresias: ProdeMiembro[];

  @OneToMany(() => Pronostico, (pronostico) => pronostico.usuario)
  pronosticos: Pronostico[];
}
