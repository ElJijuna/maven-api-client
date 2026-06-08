export class MavenApiError extends Error {
  readonly status: number;
  readonly statusText: string;

  constructor(status: number, statusText: string) {
    super(`Maven API error: ${status} ${statusText}`);
    this.name = 'MavenApiError';
    this.status = status;
    this.statusText = statusText;
    Object.setPrototypeOf(this, MavenApiError.prototype);
  }
}
