import { ConfigurableModuleBuilder } from '@nestjs/common';

import type { NestCoreModuleExtras, NestCoreModuleOptions } from './nest-core.options';

export const NEST_CORE_FEATURES = Symbol('NEST_CORE_FEATURES');

export const {
  ConfigurableModuleClass,
  MODULE_OPTIONS_TOKEN: NEST_CORE_OPTIONS,
  OPTIONS_TYPE,
  ASYNC_OPTIONS_TYPE,
} = new ConfigurableModuleBuilder<NestCoreModuleOptions>({ moduleName: 'NestCore' })
  .setClassMethodName('forRoot')
  .setExtras<NestCoreModuleExtras>({ isGlobal: true }, (definition, extras) => ({
    ...definition,
    global: extras.isGlobal ?? true,
  }))
  .build();
