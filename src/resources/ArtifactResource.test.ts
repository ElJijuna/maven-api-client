import { MavenApiError, MavenClient } from '../index';

const mockFetch = jest.fn();
global.fetch = mockFetch;

function mockResponse<T>(data: T, status = 200): void {
  mockFetch.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Not Found',
    json: () => Promise.resolve(data),
  });
}

const versionsFixture = {
  response: {
    numFound: 3,
    docs: [
      {
        id: 'com.example:my-artifact:1.0.0',
        g: 'com.example',
        a: 'my-artifact',
        v: '1.0.0',
        p: 'jar',
        timestamp: 1600000000000,
        ec: ['.jar', '.pom'],
      },
      {
        id: 'com.example:my-artifact:1.1.0',
        g: 'com.example',
        a: 'my-artifact',
        v: '1.1.0',
        p: 'jar',
        timestamp: 1610000000000,
        ec: ['.jar', '.pom'],
      },
      {
        id: 'com.example:my-artifact:2.0.0',
        g: 'com.example',
        a: 'my-artifact',
        v: '2.0.0',
        p: 'jar',
        timestamp: 1620000000000,
        ec: ['-sources.jar', '.jar', '.pom'],
      },
    ],
  },
};

describe('ArtifactResource', () => {
  let maven: MavenClient;

  beforeEach(() => {
    mockFetch.mockClear();
    maven = new MavenClient();
  });

  describe('versions()', () => {
    it('fetches versions using core=gav with groupId and artifactId', async () => {
      mockResponse(versionsFixture);
      await maven.artifact('com.example', 'my-artifact').versions();
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('core=gav');
      expect(url).toContain('com.example');
      expect(url).toContain('my-artifact');
      expect(url).toContain('AND');
    });

    it('returns array of version strings', async () => {
      mockResponse(versionsFixture);
      const versions = await maven.artifact('com.example', 'my-artifact').versions();
      expect(versions).toEqual(['1.0.0', '1.1.0', '2.0.0']);
    });

    it('URL includes rows=200', async () => {
      mockResponse(versionsFixture);
      await maven.artifact('com.example', 'my-artifact').versions();
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain('rows=200');
    });

    it('throws MavenApiError on 404', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: jest.fn(),
      });
      await expect(maven.artifact('com.example', 'missing').versions()).rejects.toThrow(
        MavenApiError,
      );
    });

    it('passes AbortSignal to fetch', async () => {
      mockResponse(versionsFixture);
      const controller = new AbortController();
      await maven.artifact('com.example', 'my-artifact').versions(controller.signal);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ signal: controller.signal }),
      );
    });
  });

  describe('version(v)', () => {
    it('returns the doc matching the requested version', async () => {
      mockResponse(versionsFixture);
      const doc = await maven.artifact('com.example', 'my-artifact').version('1.1.0');
      expect(doc.v).toBe('1.1.0');
      expect(doc.g).toBe('com.example');
      expect(doc.a).toBe('my-artifact');
    });

    it('throws when version is not found in docs', async () => {
      mockResponse(versionsFixture);
      await expect(maven.artifact('com.example', 'my-artifact').version('99.0.0')).rejects.toThrow(
        'Version 99.0.0 not found',
      );
    });

    it('throws MavenApiError on 404', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        statusText: 'Not Found',
        json: jest.fn(),
      });
      await expect(maven.artifact('com.example', 'missing').version('1.0.0')).rejects.toThrow(
        MavenApiError,
      );
    });

    it('passes AbortSignal to fetch', async () => {
      mockResponse(versionsFixture);
      const controller = new AbortController();
      await maven.artifact('com.example', 'my-artifact').version('1.0.0', controller.signal);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ signal: controller.signal }),
      );
    });
  });

  describe('latest()', () => {
    it('returns the doc with the highest timestamp', async () => {
      mockResponse(versionsFixture);
      const doc = await maven.artifact('com.example', 'my-artifact').latest();
      expect(doc.v).toBe('2.0.0');
    });

    it('throws when docs array is empty', async () => {
      mockResponse({ response: { numFound: 0, docs: [] } });
      await expect(maven.artifact('com.example', 'my-artifact').latest()).rejects.toThrow(
        'No versions found',
      );
    });

    it('passes AbortSignal to fetch', async () => {
      mockResponse(versionsFixture);
      const controller = new AbortController();
      await maven.artifact('com.example', 'my-artifact').latest(controller.signal);
      expect(mockFetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ signal: controller.signal }),
      );
    });
  });
});
