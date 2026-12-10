import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildListQuery,
  correctListQuery,
  matchFilterOption,
  parsePageParam,
  parseRatingParam,
  parseSortParam,
  readListQuery,
} from '../../src/utils/listQuery.ts';

describe('parsePageParam', () => {
  it('accepts strict positive integers', () => {
    assert.equal(parsePageParam('1'), 1);
    assert.equal(parsePageParam('2'), 2);
    assert.equal(parsePageParam('10'), 10);
  });

  it('rejects anything that is not a strict positive integer', () => {
    for (const raw of ['0', '-1', '1.5', 'abc', '01', '', '99999999999999999999', null]) {
      assert.equal(parsePageParam(raw), null, `expected ${String(raw)} to be invalid`);
    }
  });
});

describe('parseRatingParam', () => {
  it('accepts whole ratings from 1 to 5', () => {
    for (const rating of [1, 2, 3, 4, 5]) {
      assert.equal(parseRatingParam(String(rating)), rating);
    }
  });

  it('rejects ratings outside 1 to 5 or not whole', () => {
    for (const raw of ['0', '6', '9', '-1', '1.5', 'abc', '05', '', null]) {
      assert.equal(parseRatingParam(raw), null, `expected ${String(raw)} to be invalid`);
    }
  });
});

describe('parseSortParam', () => {
  it('accepts only latest and oldest', () => {
    assert.equal(parseSortParam('latest'), 'latest');
    assert.equal(parseSortParam('oldest'), 'oldest');

    for (const raw of ['acak', 'Latest', 'newest', '', null]) {
      assert.equal(parseSortParam(raw), null, `expected ${String(raw)} to be invalid`);
    }
  });
});

describe('matchFilterOption', () => {
  const categories = ['Air Terjun', 'Pantai', 'pantai-temajuk'];

  it('returns the canonical option for a case-insensitive, trimmed match', () => {
    assert.equal(matchFilterOption('pantai', categories), 'Pantai');
    assert.equal(matchFilterOption('  AIR terjun ', categories), 'Air Terjun');
    assert.equal(matchFilterOption('Pantai-Temajuk', categories), 'pantai-temajuk');
  });

  it('returns null when nothing matches', () => {
    assert.equal(matchFilterOption('TidakAda', categories), null);
    assert.equal(matchFilterOption('', categories), null);
    assert.equal(matchFilterOption('pantai', []), null);
  });
});

describe('buildListQuery', () => {
  const query = (value: string) => new URLSearchParams(value);

  it('drops page when a filter changes', () => {
    const next = buildListQuery(query('search=tugu&page=3'), { filters: { category: 'Pantai' } });

    assert.equal(next.toString(), 'search=tugu&category=Pantai');
  });

  it('drops page and trims when the search changes', () => {
    const next = buildListQuery(query('category=Pantai&page=2'), { search: '  tugu  ' });

    assert.equal(next.toString(), 'category=Pantai&search=tugu');
  });

  it('removes empty search and filter values', () => {
    const next = buildListQuery(query('search=tugu&rating=5&page=2'), {
      search: ' ',
      filters: { rating: '' },
    });

    assert.equal(next.toString(), '');
  });

  it('writes pages above 1 and never writes page=1', () => {
    assert.equal(buildListQuery(query('category=Pantai'), { page: 2 }).toString(), 'category=Pantai&page=2');
    assert.equal(buildListQuery(query('category=Pantai&page=2'), { page: 1 }).toString(), 'category=Pantai');
  });

  it('keeps unrelated keys and does not mutate the current query', () => {
    const current = query('utm=x&page=2');
    const next = buildListQuery(current, { filters: { sort: 'oldest' } });

    assert.equal(next.toString(), 'utm=x&sort=oldest');
    assert.equal(current.toString(), 'utm=x&page=2');
  });
});

describe('readListQuery', () => {
  const config = { rating: 'rating', destination: 'option', sort: 'sort' } as const;

  it('reads validated values for the data request', () => {
    const values = readListQuery(
      new URLSearchParams('search=%20tugu%20&rating=5&destination=pantai&sort=oldest&page=3'),
      config,
    );

    assert.deepEqual(values, {
      search: 'tugu',
      page: 3,
      filters: { rating: '5', destination: 'pantai', sort: 'oldest' },
    });
  });

  it('falls back to page 1 and empty filters for invalid values', () => {
    const values = readListQuery(
      new URLSearchParams('rating=9&sort=acak&page=-1'),
      config,
    );

    assert.deepEqual(values, {
      search: '',
      page: 1,
      filters: { rating: '', destination: '', sort: '' },
    });
  });
});

describe('correctListQuery', () => {
  const config = { category: 'option', rating: 'rating', sort: 'sort' } as const;
  const correct = (value: string, context: Parameters<typeof correctListQuery>[2] = {}) =>
    correctListQuery(new URLSearchParams(value), config, context).toString();

  it('leaves a valid query unchanged', () => {
    assert.equal(correct('search=tugu&rating=5&page=2'), 'search=tugu&rating=5&page=2');
  });

  it('drops invalid pages and page=1', () => {
    for (const page of ['-1', '0', '1.5', 'abc', '01', '1']) {
      assert.equal(correct(`search=tugu&page=${page}`), 'search=tugu');
    }
  });

  it('drops invalid rating and sort values and empty or padded searches', () => {
    assert.equal(correct('rating=9&sort=acak&search=%20'), '');
    assert.equal(correct('rating=1.5&sort=oldest&search=%20tugu%20'), 'sort=oldest&search=tugu');
  });

  it('keeps option filters as written until their options are known', () => {
    assert.equal(correct('category=TidakAda&page=2', { options: { category: null } }), 'category=TidakAda&page=2');
  });

  it('rewrites option filters to their canonical spelling', () => {
    assert.equal(correct('category=pantai&page=2', { options: { category: ['Pantai'] } }), 'category=Pantai&page=2');
  });

  it('drops unknown option filters together with the page', () => {
    assert.equal(correct('category=TidakAda&page=2', { options: { category: ['Pantai'] } }), '');
  });

  it('clamps a page past the last page', () => {
    assert.equal(correct('rating=5&page=999', { lastPage: 4 }), 'rating=5&page=4');
    assert.equal(correct('page=999', { lastPage: 1 }), '');
    assert.equal(correct('page=3', { lastPage: 4 }), 'page=3');
  });

  it('is idempotent', () => {
    const context = { options: { category: ['Pantai'] }, lastPage: 4 };
    const once = correct('category=pantai&rating=9&page=999', context);

    assert.equal(once, 'category=Pantai&page=4');
    assert.equal(correct(once, context), once);
  });
});
