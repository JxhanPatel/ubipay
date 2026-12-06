import { vi } from 'vitest';

export type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
};

export const createDeferred = <T,>(): Deferred<T> => {
  let resolve!: Deferred<T>['resolve'];
  let reject!: Deferred<T>['reject'];
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

export type RecordedFetchCall = {
  url: string;
  init?: RequestInit;
  sequence: number;
};

/**
 * Installs a deterministic fetch mock and records request order/concurrency.
 * The handler must return a fresh Response for each call.
 */
export const installFetchMock = (
  handler: (url: string, init: RequestInit | undefined, call: RecordedFetchCall) => Promise<Response> | Response,
) => {
  const calls: RecordedFetchCall[] = [];
  let active = 0;
  let maxConcurrent = 0;

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
    const call: RecordedFetchCall = { url, init, sequence: calls.length + 1 };
    calls.push(call);
    active += 1;
    maxConcurrent = Math.max(maxConcurrent, active);
    try {
      return await handler(url, init, call);
    } finally {
      active -= 1;
    }
  });

  vi.stubGlobal('fetch', fetchMock);

  return {
    calls,
    fetchMock,
    get maxConcurrent() {
      return maxConcurrent;
    },
    urls: () => calls.map((call) => call.url),
    restore: () => vi.unstubAllGlobals(),
  };
};

export const jsonResponse = (body: unknown, init: ResponseInit = {}): Response =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });