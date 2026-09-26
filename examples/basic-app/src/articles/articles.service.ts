import { randomUUID } from 'node:crypto';

import { BusinessRuleError, NotFoundError, type Paginated, type PaginationQueryDto } from '@my-org/nest-core';
import { Injectable } from '@nestjs/common';

import type { Article } from './article.entity';
import type { CreateArticleDto, UpdateArticleDto } from './dto/article.dto';

/** In-memory store; swap for a repository in a real app. */
@Injectable()
export class ArticlesService {
  private readonly articles = new Map<string, Article>([
    [
      '1',
      { id: '1', title: 'Hello kit', body: 'First post', authorId: 'alice', published: true, moderationNotes: 'ok' },
    ],
  ]);

  list(query: PaginationQueryDto): Paginated<Article> {
    const all = [...this.articles.values()];
    return query.paginate(all.slice(query.skip, query.skip + query.limit), all.length);
  }

  get(id: string): Article {
    const article = this.articles.get(id);
    if (!article) throw new NotFoundError(`Article ${id} not found`, { code: 'ARTICLE_NOT_FOUND' });
    return article;
  }

  create(dto: CreateArticleDto, authorId: string): Article {
    const article: Article = { id: randomUUID(), ...dto, authorId, published: false };
    this.articles.set(article.id, article);
    return article;
  }

  update(id: string, dto: UpdateArticleDto): Article {
    const article = { ...this.get(id), ...dto };
    this.articles.set(id, article);
    return article;
  }

  publish(id: string): Article {
    const article = this.get(id);
    if (article.published) {
      throw new BusinessRuleError('Article is already published', { code: 'ARTICLE_ALREADY_PUBLISHED' });
    }
    const published = { ...article, published: true };
    this.articles.set(id, published);
    return published;
  }

  remove(id: string): void {
    this.get(id);
    this.articles.delete(id);
  }
}
