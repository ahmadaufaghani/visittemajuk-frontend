import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fetchAllPages, type PageResult } from '../../src/utils/fetchAllPages.ts';

interface TestMeta {
  pagination: { current_page: number; per_page: number; last_page: number };
}

type Request = { page: number; perPage: number };

/** A page fetcher that records every request and answers from `pages` (index 0 is page 1). */
function fakeFetcher(pages: Array<PageResult<string, TestMeta> | Error>) {
  const requests: Request[] = [];
  const fetchPage = async (page: number, perPage: number) => {
    requests.push({ page, perPage });
    const answer = pages[page - 1];
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { requests, fetchPage };
}

const meta = (current_page: number, last_page: number, per_page = 2): TestMeta => ({
  pagination: { current_page, per_page, last_page },
});

describe('fetchAllPages', () => {
  it('makes one request when last_page is 1', async () => {
    const { requests, fetchPage } = fakeFetcher([{ items: ['a', 'b'], meta: meta(1, 1) }]);

    const result = await fetchAllPages(fetchPage, 2, () => true);

    assert.deepEqual(requests, [{ page: 1, perPage: 2 }]);
    assert.deepEqual(result, { status: 'done', items: ['a', 'b'], meta: meta(1, 1) });
  });

  it('requests pages 1 to 3 with the requested perPage even when page 2 reports per_page 0', async () => {
    const { requests, fetchPage } = fakeFetcher([
      { items: ['a', 'b'], meta: meta(1, 3) },
      { items: ['c', 'd'], meta: meta(2, 3, 0) },
      { items: ['e'], meta: meta(3, 3) },
    ]);

    const result = await fetchAllPages(fetchPage, 2, () => true);

    assert.deepEqual(requests, [
      { page: 1, perPage: 2 },
      { page: 2, perPage: 2 },
      { page: 3, perPage: 2 },
    ]);
    assert.deepEqual(result, { status: 'done', items: ['a', 'b', 'c', 'd', 'e'], meta: meta(3, 3) });
  });

  it('ends with the last response meta when page 2 came with the fallback meta', async () => {
    // A service fills a response without meta with a fallback that has per_page 0 and last_page 1.
    const { requests, fetchPage } = fakeFetcher([
      { items: ['a'], meta: meta(1, 3, 1) },
      { items: ['b'], meta: meta(1, 1, 0) },
      { items: ['c'], meta: meta(3, 3, 1) },
    ]);

    const result = await fetchAllPages(fetchPage, 1, () => true);

    assert.deepEqual(requests.map((request) => request.perPage), [1, 1, 1]);
    assert.deepEqual(result, { status: 'done', items: ['a', 'b', 'c'], meta: meta(3, 3, 1) });
  });

  it('stops before page 2 and reports stale when the request goes stale after page 1', async () => {
    const { requests, fetchPage } = fakeFetcher([
      { items: ['a'], meta: meta(1, 3) },
      { items: ['b'], meta: meta(2, 3) },
      { items: ['c'], meta: meta(3, 3) },
    ]);
    let current = true;
    const fetchThenGoStale = async (page: number, perPage: number) => {
      const answer = await fetchPage(page, perPage);
      current = false;
      return answer;
    };

    const result = await fetchAllPages(fetchThenGoStale, 2, () => current);

    assert.deepEqual(requests, [{ page: 1, perPage: 2 }]);
    assert.deepEqual(result, { status: 'stale' });
  });

  it('reports stale when the request goes stale during the last page', async () => {
    let current = true;
    const result = await fetchAllPages(
      async () => {
        current = false;
        return { items: ['a'], meta: meta(1, 1) };
      },
      2,
      () => current,
    );

    assert.deepEqual(result, { status: 'stale' });
  });

  it('rejects with the page 2 error and returns no partial list', async () => {
    const failure = new Error('page 2 failed');
    const { requests, fetchPage } = fakeFetcher([
      { items: ['a'], meta: meta(1, 3) },
      failure,
      { items: ['c'], meta: meta(3, 3) },
    ]);

    await assert.rejects(fetchAllPages(fetchPage, 2, () => true), failure);
    assert.deepEqual(requests, [
      { page: 1, perPage: 2 },
      { page: 2, perPage: 2 },
    ]);
  });
});
