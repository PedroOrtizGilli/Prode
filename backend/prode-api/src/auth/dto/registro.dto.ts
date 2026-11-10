import { IsEmail, IsString, Length, Matches } from 'class-validator';

export class RegistroDto {
  @IsString()
  @Length(3, 30, {
    message: 'El nombre de usuario debe tener entre 3 y 30 caracteres',
  })
  @Matches(/^[a-zA-Z0-9_.-]+$/, {
    message:
      'El nombre de usuario solo puede tener letras, números, puntos, guiones y guiones bajos',
  })
  username: string;

  @IsEmail({}, { message: 'Email inválido' })
  email: string;

  @IsString()
  @Length(8, 72, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;

  @IsString()
  @Length(2, 80, { message: 'El nombre debe tener entre 2 y 80 caracteres' })
  nombre: string;
}
