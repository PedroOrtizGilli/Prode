import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class GuardarResultadoDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  polePilotoId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  vueltaRapidaPilotoId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  equipoGanadorId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  abandonos?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  clasificacion?: string[];
}
