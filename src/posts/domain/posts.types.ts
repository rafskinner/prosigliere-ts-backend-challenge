// Domain data shapes shared across layers (the service, the repository port and its adapters,
// and the web DTOs that implement/consume them). We deliberately keep these decoupled from the
// HTTP DTOs and the ORM entities so the domain doesn't depend on the web/persistence layers.

export interface Pagination {
  page: number;
  limit: number;
}

export interface CreatePostData {
  title: string;
  content: string;
}

export interface CreateCommentData {
  content: string;
  author: string;
}

// A lightweight projection for the list endpoint (title + comment count, no body/comments).
export interface PostListItem {
  id: string;
  title: string;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginatedPosts {
  items: PostListItem[];
  total: number;
  page: number;
  limit: number;
}
