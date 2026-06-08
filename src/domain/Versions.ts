export interface MavenVersionDoc {
  id: string;
  g: string;
  a: string;
  v: string;
  p: string;
  timestamp: number;
  ec: string[];
}

export interface MavenVersionsResult {
  response: {
    numFound: number;
    docs: MavenVersionDoc[];
  };
}
