import { JwtStrategy } from '@my-org/nest-core';
import { Injectable } from '@nestjs/common';

import { AppConfig } from '../app.config';

/** The kit's `JwtStrategy`, configured from typed config through DI. */
@Injectable()
export class AppJwtStrategy extends JwtStrategy {
  constructor(config: AppConfig) {
    super({ secretOrPublicKey: config.JWT_SECRET, issuer: config.JWT_ISSUER, clockTolerance: 5 });
  }
}
