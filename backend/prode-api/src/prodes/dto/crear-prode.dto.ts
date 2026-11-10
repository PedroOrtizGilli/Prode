import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ReglasProdeDto {
  @IsInt()
  @Min(3, { message: 'Hay que pronosticar al menos 3 posiciones' })
  @Max(10, { message: 'Se pueden pronosticar como máximo 10 posiciones' })
  posiciones: number;

  @IsArray()
  @ArrayMinSize(3)
  @ArrayMaxSize(10)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(100, { each: true })
  puntosPorPosicion: number[];

  @IsInt()
  @Min(0)
  @Max(100)
  puntosPole: number;

  @IsInt()
  @Min(0)
  @Max(100)
  puntosVueltaRapida: number;
}

export class CrearProdeDto {
  @IsString()
  @Length(3, 60, { message: 'El nombre debe tener entre 3 y 60 caracteres' })
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  descripcion?: string;

  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(2100)
  temporada?: number;

  @ValidateNested()
  @Type(() => ReglasProdeDto)
  reglas: ReglasProdeDto;
}
