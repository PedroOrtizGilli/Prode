import { IsArray } from 'class-validator';
import type { RespuestaRegla } from '../../common/types';

export class GuardarCorreccionManualDto {
  @IsArray()
  respuestas: RespuestaRegla[];
}
