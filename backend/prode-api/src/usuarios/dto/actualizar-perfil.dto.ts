import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class ActualizarPerfilDto {
  @IsOptional()
  @IsString()
  @Length(2, 80)
  nombre?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Email inválido' })
  email?: string;

  @IsOptional()
  @IsString()
  @Length(8, 72, { message: 'La contraseña debe tener al menos 8 caracteres' })
  nuevaPassword?: string;

  @IsOptional()
  @IsString()
  passwordActual?: string;
}
