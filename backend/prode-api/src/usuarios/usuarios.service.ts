import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Prode } from '../entities/prode.entity';
import { Pronostico } from '../entities/pronostico.entity';
import { Usuario } from '../entities/usuario.entity';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto';
import { RegistroDto } from '../auth/dto/registro.dto';

const RONDAS_BCRYPT = 10;

@Injectable()
export class UsuariosService implements OnModuleInit {
  private readonly logger = new Logger(UsuariosService.name);

  constructor(
    @InjectRepository(Usuario)
    private readonly usuarios: Repository<Usuario>,
    @InjectRepository(Prode)
    private readonly prodes: Repository<Prode>,
    @InjectRepository(Pronostico)
    private readonly pronosticos: Repository<Pronostico>,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) return;

    try {
      const existe = await this.usuarios.findOne({
        where: { rol: 'administrador' },
      });
      if (existe) return;

      await this.crear({
        username: this.config.get<string>('ADMIN_USERNAME') ?? 'admin',
        email,
        password,
        nombre: 'Administrador',
        rol: 'administrador',
      } as RegistroDto & { rol: 'administrador' });
      this.logger.log(`Usuario administrador creado: ${email}`);
    } catch (error) {
      this.logger.warn(
        `No se pudo crear el administrador inicial: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async buscarPorId(id: string): Promise<Usuario> {
    const usuario = await this.usuarios.findOne({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    return usuario;
  }

  async buscarPorIdentificador(identificador: string): Promise<Usuario | null> {
    return this.usuarios
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('LOWER(u.username) = LOWER(:identificador)', { identificador })
      .orWhere('LOWER(u.email) = LOWER(:identificador)', { identificador })
      .getOne();
  }

  async crear(
    dto: RegistroDto & { rol?: 'usuario' | 'administrador' },
  ): Promise<Usuario> {
    const username = dto.username.trim();
    const email = dto.email.trim().toLowerCase();

    const existente = await this.usuarios
      .createQueryBuilder('u')
      .where('LOWER(u.username) = LOWER(:username)', { username })
      .orWhere('LOWER(u.email) = LOWER(:email)', { email })
      .getOne();

    if (existente) {
      const campo =
        existente.username.toLowerCase() === username.toLowerCase()
          ? 'El nombre de usuario'
          : 'El email';
      throw new ConflictException(`${campo} ya está en uso`);
    }

    const usuario = this.usuarios.create({
      username,
      email,
      nombre: dto.nombre.trim(),
      passwordHash: await bcrypt.hash(dto.password, RONDAS_BCRYPT),
      rol: dto.rol ?? 'usuario',
    });

    return this.usuarios.save(usuario);
  }

  async actualizarPerfil(
    id: string,
    dto: ActualizarPerfilDto,
  ): Promise<Usuario> {
    const usuario = await this.usuarios
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id })
      .getOne();
    if (!usuario) throw new NotFoundException('Usuario no encontrado');

    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      const ocupado = await this.usuarios
        .createQueryBuilder('u')
        .where('LOWER(u.email) = LOWER(:email)', { email })
        .andWhere('u.id <> :id', { id })
        .getOne();
      if (ocupado) throw new ConflictException('El email ya está en uso');
      usuario.email = email;
    }

    if (dto.nombre) usuario.nombre = dto.nombre.trim();

    if (dto.nuevaPassword) {
      if (!dto.passwordActual) {
        throw new UnauthorizedException(
          'Debés indicar tu contraseña actual para cambiarla',
        );
      }
      const valida = await bcrypt.compare(
        dto.passwordActual,
        usuario.passwordHash,
      );
      if (!valida) throw new UnauthorizedException('Contraseña actual incorrecta');
      usuario.passwordHash = await bcrypt.hash(
        dto.nuevaPassword,
        RONDAS_BCRYPT,
      );
    }

    const guardado = await this.usuarios.save(usuario);
    const { passwordHash: _passwordHash, ...resto } = guardado;
    return resto as Usuario;
  }

  async listar(): Promise<Omit<Usuario, 'passwordHash'>[]> {
    return this.usuarios.find({
      order: { creadoEn: 'DESC' },
      select: {
        id: true,
        username: true,
        email: true,
        nombre: true,
        rol: true,
        creadoEn: true,
      },
    });
  }

  async estadisticas(): Promise<{
    usuarios: number;
    prodes: number;
    pronosticos: number;
  }> {
    const [usuarios, prodes, pronosticos] = await Promise.all([
      this.usuarios.count(),
      this.prodes.count(),
      this.pronosticos.count(),
    ]);
    return { usuarios, prodes, pronosticos };
  }
}
