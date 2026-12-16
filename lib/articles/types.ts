export type ArticleStatus = "draft" | "scheduled" | "published" | "archived";

export interface ArticleFaq {
  q: string;
  a: string;
}

export interface ArticleSource {
  label: string;
  url: string;
}

export interface ArticleRelatedTool {
  label: string;
  href: string;
}

export interface ArticleCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
}

export interface EditorialAuthorPublic {
  id: string;
  display_name: string;
  role_title: string;
  bio: string;
  avatar_url: string | null;
}

export interface EditorialAuthorRecord extends EditorialAuthorPublic {
  email: string;
  user_id: string | null;
  role: "admin" | "redaktur";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PortalArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  cover_image_url: string | null;
  cover_image_caption: string | null;
  category_slug: string | null;
  category_name: string;
  tags: string[];
  author_id: string | null;
  author: EditorialAuthorPublic;
  status: ArticleStatus;
  is_featured: boolean;
  published_at: string | null;
  meta_title: string | null;
  meta_description: string | null;
  faqs: ArticleFaq[];
  sources: ArticleSource[];
  related_tool: ArticleRelatedTool | null;
  reading_minutes: number;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}
