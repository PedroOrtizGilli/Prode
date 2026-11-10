import { Column, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { Piloto } from './piloto.entity';

@Entity('equipos')
export class Equipo {
  @PrimaryColumn({ length: 40 })
  id: string;

  @Column({ length: 80 })
  nombre: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  nacionalidad: string | null;

  @Column({ length: 9, default: '#888888' })
  color: string;

  @OneToMany(() => Piloto, (piloto) => piloto.equipo)
  pilotos: Piloto[];
}
