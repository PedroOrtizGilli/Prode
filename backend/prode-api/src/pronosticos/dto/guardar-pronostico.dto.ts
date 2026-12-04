import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';
import type { ValorRespuesta } from '../../common/types';

export class RespuestaReglaDto {
  @IsString()
  @Length(1, 60)
  reglaId: string;

  @IsDefined()
  valor: ValorRespuesta;
}

export class GuardarPronosticoDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Respondé al menos una regla' })
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => RespuestaReglaDto)
  respuestas: RespuestaReglaDto[];
}
