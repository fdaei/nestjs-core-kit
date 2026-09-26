import { EnvBoolean } from '@my-org/nest-core';
import { IsBoolean, IsIn, IsInt, IsString, Max, Min, MinLength } from 'class-validator';

/** Every setting the app reads, validated once at startup. Inject it anywhere by its class. */
export class AppConfig {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  @MinLength(32)
  JWT_SECRET!: string;

  @IsString()
  JWT_ISSUER: string = 'basic-app';

  @EnvBoolean()
  @IsBoolean()
  EXPOSE_INTERNAL_ERRORS: boolean = false;
}
