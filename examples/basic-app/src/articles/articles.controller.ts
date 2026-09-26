import { CheckPolicies, CurrentUser, PaginationQueryDto, type Principal, Roles, Serialize } from '@my-org/nest-core';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

import { ArticleAuthorPolicy } from './article-author.policy';
import { ArticlePermission } from './article.permissions';
import { ArticleSerializer } from './article.serializer';
import { ArticlesService } from './articles.service';
import { CreateArticleDto, UpdateArticleDto } from './dto/article.dto';

// AuthGuard, RolesGuard, PermissionsGuard and PoliciesGuard are global (NestCoreModule), so routes only declare intent.
@Serialize(ArticleSerializer)
@Controller('articles')
export class ArticlesController {
  constructor(private readonly articles: ArticlesService) {}

  @ArticlePermission('read')
  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.articles.list(query);
  }

  @ArticlePermission('read')
  @Get(':id')
  get(@Param('id') id: string) {
    return this.articles.get(id);
  }

  @ArticlePermission('create')
  @Post()
  create(@Body() dto: CreateArticleDto, @CurrentUser() user: Principal) {
    return this.articles.create(dto, user.id);
  }

  @ArticlePermission('update')
  @CheckPolicies(ArticleAuthorPolicy)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateArticleDto) {
    return this.articles.update(id, dto);
  }

  @Roles('editor', 'admin')
  @ArticlePermission('publish')
  @HttpCode(200)
  @Post(':id/publish')
  publish(@Param('id') id: string) {
    return this.articles.publish(id);
  }

  @Roles('admin')
  @HttpCode(204)
  @Delete(':id')
  remove(@Param('id') id: string): void {
    this.articles.remove(id);
  }
}
