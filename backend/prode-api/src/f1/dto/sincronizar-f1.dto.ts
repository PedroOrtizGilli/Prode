import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class SincronizarF1Dto {
  @IsOptional()
  @IsInt()
  @Min(1950)
  @Max(2100)
  temporada?: number;

  @IsOptional()
  @IsIn(['todo', 'calendario', 'pilotos', 'resultados'])
  que?: 'todo' | 'calendario' | 'pilotos' | 'resultados';
}
