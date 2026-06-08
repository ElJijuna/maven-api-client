export interface MavenSearchParams {
  query?: string;
  rows?: number;
  start?: number;
}

export interface MavenSuggestParams {
  query: string;
  rows?: number;
}

export interface MavenSearchDoc {
  id: string;
  g: string;
  a: string;
  latestVersion: string;
  repositoryId: string;
  p: string;
  timestamp: number;
  versionCount: number;
  ec: string[];
}

export interface MavenSearchResult {
  responseHeader: { status: number; QTime: number };
  response: {
    numFound: number;
    start: number;
    docs: MavenSearchDoc[];
  };
}
