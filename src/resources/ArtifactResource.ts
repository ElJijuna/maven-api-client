import type { MavenVersionDoc, MavenVersionsResult } from '../domain/Versions';
import type { RequestFn } from './types';

export class ArtifactResource {
  private readonly groupId: string;
  private readonly artifactId: string;
  private readonly request: RequestFn;

  /** @internal */
  constructor(request: RequestFn, groupId: string, artifactId: string) {
    this.request = request;
    this.groupId = groupId;
    this.artifactId = artifactId;
  }

  async versions(signal?: AbortSignal): Promise<string[]> {
    const data = await this.request<MavenVersionsResult>(
      '/solrsearch/select',
      {
        q: `g:${this.groupId}+AND+a:${this.artifactId}`,
        core: 'gav',
        rows: 200,
        wt: 'json',
      },
      undefined,
      signal,
    );
    return data.response.docs.map((d) => d.v);
  }

  async version(v: string, signal?: AbortSignal): Promise<MavenVersionDoc> {
    const data = await this.request<MavenVersionsResult>(
      '/solrsearch/select',
      {
        q: `g:${this.groupId}+AND+a:${this.artifactId}`,
        core: 'gav',
        rows: 200,
        wt: 'json',
      },
      undefined,
      signal,
    );
    const doc = data.response.docs.find((d) => d.v === v);
    if (!doc) {
      throw new Error(`Version ${v} not found for ${this.groupId}:${this.artifactId}`);
    }
    return doc;
  }

  async latest(signal?: AbortSignal): Promise<MavenVersionDoc> {
    const data = await this.request<MavenVersionsResult>(
      '/solrsearch/select',
      {
        q: `g:${this.groupId}+AND+a:${this.artifactId}`,
        core: 'gav',
        rows: 200,
        wt: 'json',
      },
      undefined,
      signal,
    );
    const docs = data.response.docs;
    if (docs.length === 0) {
      throw new Error(`No versions found for ${this.groupId}:${this.artifactId}`);
    }
    return docs.slice().sort((a, b) => b.timestamp - a.timestamp)[0];
  }
}
