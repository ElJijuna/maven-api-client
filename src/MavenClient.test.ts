import { MavenApiError, MavenClient } from './index';

const mockFetch = jest.fn();
global.fetch = mockFetch;

function mockResponse<T>(data: T, status = 200): void {
  mockFetch.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: () => Promise.resolve(data),
  });
}

const searchFixture = {
  responseHeader: { status: 0, QTime: 5 },
  response: {
    numFound: 1,
    start: 0,
    docs: [
      {
        id: 'com.fasterxml.jackson.core:jackson-databind',
        g: 'com.fasterxml.jackson.core',
        a: 'jackson-databind',
        latestVersion: '2.17.0',
        repositoryId: 'central',
        p: 'jar',
        timestamp: 1712000000000,
        versionCount: 120,
        ec: ['-sources.jar', '.jar', '.pom'],
      },
    ],
  },
};

describe('MavenClient', () => {
  let maven: MavenClient;

  beforeEach(() => {
    mockFetch.mockClear();
    maven = new MavenClient();
  });

  describe('constructor', () => {
    it('constructs with defaults', () => {
      expect(new MavenClient()).toBeInstanceOf(MavenClient);
    });

    it('accepts custom baseUrl', () => {
      expect(new MavenClient({ baseUrl: 'https://my-maven.example.com' })).toBeInstanceOf(
        MavenClient,
      );
    });

    it('strips trailing slash from baseUrl', async () => {
      const client = new MavenClient({ baseUrl: 'https://search.maven.org/' });
      mockResponse(searchFixture);
      await client.search({ query: 'jackson' });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toMatch(/^https:\/\/search\.maven\.org\/solrsearch\/select/);
    });
  });

  describe('artifact()', () => {
    it('returns an object with versions, version, and latest methods', () => {
      const artifact = maven.artifact('com.example', 'my-artifact');
      expect(artifact).toBeDefined();
      expect(typeof artifact.versions).toBe('function');
      expect(typeof artifact.version).toBe('function');
      expect(typeof artifact.latest).toBe('function');
    });
  });

  describe('search()', () => {
    it('calls /solrsearch/select with wt=json', async () => {
      mockResponse(searchFixture);
      await maven.search({ query: 'jackson' });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('/solrsearch/select');
      expect(url).toContain('wt=json');
    });

    it('includes q param', async () => {
      mockResponse(searchFixture);
      await maven.search({ query: 'jackson' });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('q=jackson');
    });

    it('includes rows param when provided', async () => {
      mockResponse(searchFixture);
      await maven.search({ query: 'jackson', rows: 50 });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('rows=50');
    });

    it('includes start param when provided', async () => {
      mockResponse(searchFixture);
      await maven.search({ query: 'jackson', start: 20 });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('start=20');
    });

    it('defaults rows to 20 and start to 0 when omitted', async () => {
      mockResponse(searchFixture);
      await maven.search({});
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('rows=20');
      expect(url).toContain('start=0');
    });

    it('defaults query to empty string when omitted', async () => {
      mockResponse(searchFixture);
      await maven.search({});
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('q=');
    });

    it('returns the full search result', async () => {
      mockResponse(searchFixture);
      const result = await maven.search({ query: 'jackson' });
      expect(result.response.numFound).toBe(1);
      expect(result.response.docs[0].a).toBe('jackson-databind');
    });

    it('throws MavenApiError on non-2xx', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: jest.fn(),
      });
      await expect(maven.search({ query: 'jackson' })).rejects.toThrow(MavenApiError);
    });

    it('passes signal to fetch', async () => {
      mockResponse(searchFixture);
      const controller = new AbortController();
      await maven.search({ query: 'jackson' }, controller.signal);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ signal: controller.signal }),
      );
    });
  });

  describe('suggest()', () => {
    it('calls /solrsearch/select with wt=json', async () => {
      mockResponse(searchFixture);
      await maven.suggest({ query: 'jackson' });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('/solrsearch/select');
      expect(url).toContain('wt=json');
    });

    it('includes q param', async () => {
      mockResponse(searchFixture);
      await maven.suggest({ query: 'jackson' });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('q=jackson');
    });

    it('includes rows when provided', async () => {
      mockResponse(searchFixture);
      await maven.suggest({ query: 'jackson', rows: 5 });
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('rows=5');
    });

    it('throws MavenApiError on non-2xx', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 503,
        statusText: 'Service Unavailable',
        json: jest.fn(),
      });
      await expect(maven.suggest({ query: 'jackson' })).rejects.toThrow(MavenApiError);
    });

    it('passes signal to fetch', async () => {
      mockResponse(searchFixture);
      const controller = new AbortController();
      await maven.suggest({ query: 'jackson' }, controller.signal);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ signal: controller.signal }),
      );
    });
  });

  describe('on() event emitter', () => {
    it('emits request event on success', async () => {
      mockResponse(searchFixture);
      const events: unknown[] = [];
      maven.on('request', (e) => events.push(e));
      await maven.search({ query: 'jackson' });
      expect(events).toHaveLength(1);
      const event = events[0] as { url: string; method: string; statusCode: number };
      expect(event.method).toBe('GET');
      expect(event.statusCode).toBe(200);
    });

    it('emits request event with error on failure', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: jest.fn(),
      });
      const events: unknown[] = [];
      maven.on('request', (e) => events.push(e));
      await expect(maven.search({ query: 'nonexistent' })).rejects.toThrow(MavenApiError);
      const event = events[0] as { error: Error };
      expect(event.error).toBeInstanceOf(MavenApiError);
    });

    it('supports method chaining', () => {
      expect(maven.on('request', () => undefined)).toBe(maven);
    });

    it('calls multiple listeners in registration order', async () => {
      mockResponse(searchFixture);
      const calls: number[] = [];
      maven
        .on('request', () => calls.push(1))
        .on('request', () => calls.push(2))
        .on('request', () => calls.push(3));
      await maven.search({ query: 'jackson' });
      expect(calls).toEqual([1, 2, 3]);
    });

    it('event includes url, startedAt, finishedAt, durationMs', async () => {
      mockResponse(searchFixture);
      const events: unknown[] = [];
      maven.on('request', (e) => events.push(e));
      await maven.search({ query: 'jackson' });
      const e = events[0] as {
        url: string;
        startedAt: Date;
        finishedAt: Date;
        durationMs: number;
      };
      expect(typeof e.url).toBe('string');
      expect(e.startedAt).toBeInstanceOf(Date);
      expect(e.finishedAt).toBeInstanceOf(Date);
      expect(typeof e.durationMs).toBe('number');
    });

    it('propagates AbortError and emits request event', async () => {
      const abortError = new DOMException('The operation was aborted.', 'AbortError');
      mockFetch.mockRejectedValueOnce(abortError);
      const events: unknown[] = [];
      maven.on('request', (e) => events.push(e));
      const controller = new AbortController();
      await expect(maven.search({ query: 'jackson' }, controller.signal)).rejects.toThrow(
        'The operation was aborted.',
      );
      expect(events).toHaveLength(1);
      const event = events[0] as { error: Error };
      expect(event.error.message).toContain('The operation was aborted.');
    });
  });

  describe('Accept header', () => {
    it('sends Accept: application/json header', async () => {
      mockResponse(searchFixture);
      await maven.search({ query: 'jackson' });
      const headers = mockFetch.mock.calls[0][1].headers as Record<string, string>;
      expect(headers.Accept).toBe('application/json');
    });
  });
});
