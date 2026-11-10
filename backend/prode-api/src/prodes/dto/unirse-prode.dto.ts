import { IsString, Length, Matches } from 'class-validator';

export class UnirseProdeDto {
  @IsString()
  @Length(4, 8, { message: 'El código debe tener entre 4 y 8 caracteres' })
  @Matches(/^[a-zA-Z0-9]+$/, { message: 'Código inválido' })
  codigo: string;
}
