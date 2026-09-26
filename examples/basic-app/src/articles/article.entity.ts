export interface Article {
  id: string;
  title: string;
  body: string;
  authorId: string;
  published: boolean;
  /** Internal field that must never reach clients; `ArticleSerializer` drops it. */
  moderationNotes?: string;
}
