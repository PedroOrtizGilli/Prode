import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
} from 'class-validator';

export class GuardarPronosticoDto {
  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  pilotoIds: string[];

  @IsOptional()
  @IsString()
  polePilotoId?: string | null;

  @IsOptional()
  @IsString()
  vueltaRapidaPilotoId?: string | null;
}
