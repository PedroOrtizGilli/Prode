import { IsString, Length } from 'class-validator';

export class LoginDto {
  @IsString()
  @Length(1, 120)
  identificador: string;

  @IsString()
  @Length(1, 72)
  password: string;
}
