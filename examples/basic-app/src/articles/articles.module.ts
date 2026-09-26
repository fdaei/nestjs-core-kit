import { Module } from '@nestjs/common';

import { ArticleAuthorPolicy } from './article-author.policy';
import { ArticlesController } from './articles.controller';
import { ArticlesService } from './articles.service';

@Module({
  controllers: [ArticlesController],
  providers: [ArticlesService, ArticleAuthorPolicy],
})
export class ArticlesModule {}
