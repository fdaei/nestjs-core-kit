import { Injectable } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUrl, Max, Min, MinLength } from 'class-validator';

import { EnvBoolean, EnvList } from './env.decorators';
import { createEnv, EnvError, nodeEnv } from './env.util';
import { TypedConfigModule } from './typed-config.module';
import { ConfigValidationError, validateConfig } from './validate-config';

enum LogFormat {
  Json = 'json',
  Pretty = 'pretty',
}

class AppConfig {
  @IsInt() @Min(1) @Max(65535) PORT: number = 3000;
  @IsString() @MinLength(16) JWT_SECRET!: string;
  @IsUrl({ require_tld: false }) @IsOptional() PUBLIC_URL?: string;
  @EnvBoolean() @IsBoolean() SWAGGER_ENABLED: boolean = false;
  @EnvList() @IsString({ each: true }) CORS_ORIGINS: string[] = [];
  @IsEnum(LogFormat) LOG_FORMAT: LogFormat = LogFormat.Json;
}

const valid = { JWT_SECRET: 'a-very-long-secret-value', PATH: '/usr/bin' };

describe('validateConfig', () => {
  it('applies defaults and converts types', () => {
    const config = validateConfig(AppConfig, {
      ...valid,
      PORT: '8080',
      SWAGGER_ENABLED: 'false',
      CORS_ORIGINS: 'a, b',
    });
    expect(config).toBeInstanceOf(AppConfig);
    expect(config).toEqual(
      expect.objectContaining({ PORT: 8080, SWAGGER_ENABLED: false, CORS_ORIGINS: ['a', 'b'], LOG_FORMAT: 'json' }),
    );
    expect(validateConfig(AppConfig, { ...valid, SWAGGER_ENABLED: 'on' }).SWAGGER_ENABLED).toBe(true);
  });

  it('drops variables not declared on the schema and freezes the result', () => {
    const config = validateConfig(AppConfig, valid);
    expect(config).not.toHaveProperty('PATH');
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('reports every invalid property at once', () => {
    let error: unknown;
    try {
      validateConfig(AppConfig, { PORT: 'abc', SWAGGER_ENABLED: 'maybe', LOG_FORMAT: 'xml' });
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ConfigValidationError);
    const properties = (error as ConfigValidationError).issues.map((issue) => issue.property).sort();
    expect(properties).toEqual(['JWT_SECRET', 'LOG_FORMAT', 'PORT', 'SWAGGER_ENABLED']);
    expect((error as Error).message).toContain('Invalid configuration for AppConfig');
  });
});

describe('TypedConfigModule', () => {
  @Injectable()
  class Consumer {
    constructor(readonly config: AppConfig) {}
  }

  it('injects the validated config by its class', async () => {
    const module = await Test.createTestingModule({
      imports: [TypedConfigModule.forRoot({ schema: AppConfig, load: () => ({ ...valid, PORT: '4000' }) })],
      providers: [Consumer],
    }).compile();

    expect(module.get(Consumer).config.PORT).toBe(4000);
  });

  it('fails the bootstrap on invalid config', async () => {
    const builder = Test.createTestingModule({
      imports: [TypedConfigModule.forRoot({ schema: AppConfig, load: () => ({}) })],
    });
    await expect(builder.compile()).rejects.toBeInstanceOf(ConfigValidationError);
  });
});

describe('createEnv', () => {
  const env = createEnv(() => ({ PORT: '8080', DEBUG: 'yes', HOSTS: 'a,b ,', MODE: 'fast', EMPTY: ' ', BAD: 'x' }));

  it('reads typed values with defaults', () => {
    expect(env.int('PORT')).toBe(8080);
    expect(env.boolean('DEBUG')).toBe(true);
    expect(env.list('HOSTS')).toEqual(['a', 'b']);
    expect(env.enum('MODE', ['fast', 'slow'] as const)).toBe('fast');
    expect(env.string('EMPTY', 'fallback')).toBe('fallback');
    expect(env.optional('MISSING')).toBeUndefined();
  });

  it('throws EnvError for missing or malformed values', () => {
    expect(() => env.string('MISSING')).toThrow(EnvError);
    expect(() => env.int('BAD')).toThrow('must be an integer');
    expect(() => env.url('BAD')).toThrow('must be a URL');
    expect(() => env.enum('MODE', ['slow'] as const)).toThrow('one of [slow]');
  });
});

describe('nodeEnv', () => {
  it.each([
    ['production', 'isProduction'],
    ['prod', 'isProduction'],
    ['test', 'isTest'],
    ['', 'isDevelopment'],
    ['development', 'isDevelopment'],
  ] as const)('%s -> %s', (value, flag) => {
    expect(nodeEnv(value)[flag]).toBe(true);
  });
});
