import type { IPolicyHandler, PolicyContext } from '@my-org/nest-core';
import { Injectable } from '@nestjs/common';

import { ArticlesService } from './articles.service';

/**
 * Resource-level policy: only the author may change an article, unless the caller can moderate.
 * Policies are resolved from DI, so they can load the resource they protect.
 */
@Injectable()
export class ArticleAuthorPolicy implements IPolicyHandler {
  constructor(private readonly articles: ArticlesService) {}

  handle({ principal, ability, request }: PolicyContext): boolean {
    if (ability.can('moderate', 'articles')) return true;

    const id = request.params?.id;
    return !!id && this.articles.get(id).authorId === principal.id;
  }
}
