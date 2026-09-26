import { BaseSerializer } from '@my-org/nest-core';
import { Expose } from 'class-transformer';

export class ArticleSerializer extends BaseSerializer {
  @Expose() title!: string;
  @Expose() body!: string;
  @Expose() authorId!: string;
  @Expose() published!: boolean;
}
