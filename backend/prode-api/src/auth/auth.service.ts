import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import type { Usuario } from '../entities/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { LoginDto } from './dto/login.dto';
import { RegistroDto } from './dto/registro.dto';

export interface SesionRespuesta {
  token: string;
  usuario: Omit<Usuario, 'passwordHash'>;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosService,
    private readonly jwt: JwtService,
  ) {}

  async registro(dto: RegistroDto): Promise<SesionRespuesta> {
    const usuario = await this.usuarios.crear(dto);
    return this.armarSesion(usuario);
  }

  async login(dto: LoginDto): Promise<SesionRespuesta> {
    const usuario = await this.usuarios.buscarPorIdentificador(
      dto.identificador.trim(),
    );

    if (!usuario) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    const valida = await bcrypt.compare(dto.password, usuario.passwordHash);
    if (!valida) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    return this.armarSesion(usuario);
  }

  private armarSesion(usuario: Usuario): SesionRespuesta {
    const { passwordHash: _passwordHash, ...publico } = usuario;
    return {
      token: this.jwt.sign({
        sub: usuario.id,
        username: usuario.username,
        rol: usuario.rol,
      }),
      usuario: publico,
    };
  }
}
