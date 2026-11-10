import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Equipo } from './equipo.entity';

@Entity('pilotos')
export class Piloto {
  @PrimaryColumn({ length: 40 })
  id: string;

  @Column({ type: 'int', nullable: true })
  numero: number | null;

  @Column({ type: 'varchar', length: 3, nullable: true })
  codigo: string | null;

  @Column({ length: 60 })
  nombre: string;

  @Column({ length: 60 })
  apellido: string;

  @Column({ name: 'nombre_completo', length: 120 })
  nombreCompleto: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  nacionalidad: string | null;

  @Column({ type: 'varchar', name: 'equipo_id', length: 40, nullable: true })
  equipoId: string | null;

  @ManyToOne(() => Equipo, (equipo) => equipo.pilotos, {
    nullable: true,
    eager: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'equipo_id' })
  equipo: Equipo | null;
}
