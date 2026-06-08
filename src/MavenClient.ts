import type { MavenSearchParams, MavenSearchResult, MavenSuggestParams } from './domain/Search';
import { MavenApiError } from './errors/MavenApiError';
import { ArtifactResource } from './resources/ArtifactResource';

const DEFAULT_BASE_URL = 'https://search.maven.org';

export interface RequestEvent {
  url: string;
  method: 'GET';
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  statusCode?: number;
  error?: Error;
}

export interface MavenClientEvents {
  request: (event: RequestEvent) => void;
}

export interface MavenClientOptions {
  baseUrl?: string;
}

export class MavenClient {
  private readonly baseUrl: string;
  private readonly listeners: Map<
    keyof MavenClientEvents,
    MavenClientEvents[keyof MavenClientEvents][]
  > = new Map();

  constructor(options: MavenClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
  }

  on<K extends keyof MavenClientEvents>(event: K, callback: MavenClientEvents[K]): this {
    const cbs = this.listeners.get(event) ?? [];
    cbs.push(callback);
    this.listeners.set(event, cbs);
    return this;
  }

  private emit<K extends keyof MavenClientEvents>(
    event: K,
    payload: Parameters<MavenClientEvents[K]>[0],
  ): void {
    const cbs = this.listeners.get(event) ?? [];
    for (const cb of cbs) {
      (cb as (p: typeof payload) => void)(payload);
    }
  }

  /** @internal */
  private async request<T>(
    path: string,
    params?: Record<string, string | number | boolean>,
    _baseUrl?: string,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = buildUrl(`${this.baseUrl}${path}`, params);
    const startedAt = new Date();
    let statusCode: number | undefined;
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal,
      });
      statusCode = response.status;
      if (!response.ok) {
        throw new MavenApiError(response.status, response.statusText);
      }
      const data = (await response.json()) as T;
      this.emit('request', {
        url,
        method: 'GET',
        startedAt,
        finishedAt: new Date(),
        durationMs: Date.now() - startedAt.getTime(),
        statusCode,
      });
      return data;
    } catch (err) {
      const finishedAt = new Date();
      this.emit('request', {
        url,
        method: 'GET',
        startedAt,
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        statusCode,
        error: err instanceof Error ? err : new Error(String(err)),
      });
      throw err;
    }
  }

  artifact(groupId: string, artifactId: string): ArtifactResource {
    return new ArtifactResource(
      <T>(
        path: string,
        params?: Record<string, string | number | boolean>,
        baseUrl?: string,
        signal?: AbortSignal,
      ) => this.request<T>(path, params, baseUrl, signal),
      groupId,
      artifactId,
    );
  }

  async search(params: MavenSearchParams, signal?: AbortSignal): Promise<MavenSearchResult> {
    return this.request<MavenSearchResult>(
      '/solrsearch/select',
      {
        q: params.query ?? '',
        rows: params.rows ?? 20,
        start: params.start ?? 0,
        wt: 'json',
      },
      undefined,
      signal,
    );
  }

  async suggest(params: MavenSuggestParams, signal?: AbortSignal): Promise<MavenSearchResult> {
    return this.request<MavenSearchResult>(
      '/solrsearch/select',
      {
        q: params.query,
        ...(params.rows !== undefined && { rows: params.rows }),
        wt: 'json',
      },
      undefined,
      signal,
    );
  }
}

function buildUrl(base: string, params?: Record<string, string | number | boolean>): string {
  if (!params) {
    return base;
  }
  const entries = Object.entries(params).filter(([, v]) => v !== undefined);
  if (entries.length === 0) {
    return base;
  }
  const search = new URLSearchParams(entries.map(([k, v]) => [k, String(v)]));
  return `${base}?${search.toString()}`;
}
