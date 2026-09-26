import { mongoDuplicateKeyMapper, NestCoreModule, TypedConfigModule } from '@my-org/nest-core';
import { Module } from '@nestjs/common';

import { AppConfig } from './app.config';
import { AppController } from './app.controller';
import { ArticlesModule } from './articles/articles.module';
import { AppJwtStrategy } from './auth/app-jwt.strategy';
import { ROLES } from './auth/roles';

@Module({
  imports: [
    // Validates process.env into AppConfig at startup; fails fast with every problem listed.
    TypedConfigModule.forRoot({ schema: AppConfig }),

    NestCoreModule.forRootAsync({
      // Structural options (static): which strategies and interceptors exist.
      auth: { strategies: [AppJwtStrategy] },
      interceptors: { response: true },
      // Runtime options (from config).
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        permissions: { roles: ROLES, superRoles: ['admin'] },
        exceptions: {
          exposeInternalErrors: config.EXPOSE_INTERNAL_ERRORS && config.NODE_ENV !== 'production',
          mappers: [mongoDuplicateKeyMapper],
        },
      }),
    }),

    ArticlesModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
