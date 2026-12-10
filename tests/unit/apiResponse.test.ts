import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiError, parseApiResponse } from '../../src/lib/apiResponse.ts';

const html = (status: number, headers: Record<string, string> = {}) =>
  new Response('<html><body><h1>Error</h1></body></html>', {
    status,
    headers: { 'Content-Type': 'text/html', ...headers },
  });

async function rejection(response: Response): Promise<ApiError> {
  try {
    await parseApiResponse(response);
  } catch (error) {
    assert.ok(error instanceof ApiError, `expected ApiError, got ${String(error)}`);
    return error;
  }

  assert.fail('expected parseApiResponse to reject');
}

describe('parseApiResponse', () => {
  it('maps an HTML 413 from a proxy to an ApiError with the original status and headers', async () => {
    const response = html(413, { 'X-Proxy': 'nginx' });
    const error = await rejection(response);

    assert.equal(error.name, 'ApiError');
    assert.equal(error.status, 413);
    assert.equal(error.message, 'Ukuran data yang dikirim terlalu besar.');
    assert.equal(error.headers, response.headers);
    assert.equal(error.headers.get('X-Proxy'), 'nginx');
  });

  for (const [label, response] of [
    ['an HTML 502', html(502)],
    ['an empty 502', new Response('', { status: 502 })],
    ['an HTML 504', html(504)],
  ] as const) {
    it(`maps ${label} to the unreachable-server message`, async () => {
      const error = await rejection(response);

      assert.equal(error.status, response.status);
      assert.equal(error.message, 'Server tidak dapat dijangkau. Silakan coba lagi nanti.');
    });
  }

  it('keeps Retry-After on an empty 503', async () => {
    const error = await rejection(new Response(null, { status: 503, headers: { 'Retry-After': '30' } }));

    assert.equal(error.status, 503);
    assert.equal(error.message, 'Layanan sedang tidak tersedia. Silakan coba lagi nanti.');
    assert.equal(error.headers.get('Retry-After'), '30');
  });

  it('keeps Retry-After on an HTML 429', async () => {
    const response = html(429, { 'Retry-After': '60' });
    const error = await rejection(response);

    assert.equal(error.status, 429);
    assert.equal(error.message, 'Terlalu banyak percobaan. Silakan coba lagi nanti.');
    assert.equal(error.headers, response.headers);
    assert.equal(error.headers.get('Retry-After'), '60');
  });

  it('uses a generic message carrying the status for other non-JSON errors', async () => {
    const error = await rejection(html(418));

    assert.equal(error.status, 418);
    assert.equal(error.message, 'Terjadi kesalahan (HTTP 418). Silakan coba lagi.');
  });

  for (const [label, response] of [
    ['a 204', new Response(null, { status: 204 })],
    ['a 205', new Response(null, { status: 205 })],
    ['an empty 200', new Response('', { status: 200 })],
  ] as const) {
    it(`treats ${label} as a successful envelope with null data`, async () => {
      assert.deepEqual(await parseApiResponse(response), { success: true, message: '', data: null });
    });
  }

  it('returns a successful 2xx envelope as is', async () => {
    const envelope = { success: true, message: 'OK', data: { id: 1 }, meta: { total: 1 } };
    const response = Response.json(envelope, { status: 201 });

    assert.deepEqual(await parseApiResponse(response), envelope);
  });

  for (const [label, response] of [
    ['an HTML 200', html(200)],
    ['a JSON 200 without a boolean success', Response.json({ message: 'OK', data: [] })],
    ['a JSON 200 with a string success', Response.json({ success: 'true', message: 'OK', data: [] })],
    ['a JSON 200 array', Response.json([{ success: true }])],
    ['a JSON 200 null', new Response('null', { status: 200 })],
  ] as const) {
    it(`rejects ${label} as an invalid server response`, async () => {
      const error = await rejection(response);

      assert.equal(error.status, 200);
      assert.equal(error.message, 'Respons server tidak valid.');
      assert.equal(error.headers, response.headers);
    });
  }

  it('rejects a JSON 401 without an envelope with its status kept', async () => {
    const error = await rejection(Response.json({ error: 'Unauthorized' }, { status: 401 }));

    assert.equal(error.status, 401);
    assert.equal(error.message, 'Terjadi kesalahan (HTTP 401). Silakan coba lagi.');
  });

  it('keeps the backend message and field errors from a 422 envelope', async () => {
    const errors = { title: ['Judul wajib diisi.'] };
    const response = Response.json(
      { success: false, message: 'Data yang dikirim tidak valid.', data: null, errors },
      { status: 422 },
    );
    const error = await rejection(response);

    assert.equal(error.status, 422);
    assert.equal(error.message, 'Data yang dikirim tidak valid.');
    assert.deepEqual(error.errors, errors);
    assert.equal(error.headers, response.headers);
  });

  it('uses the 422 fallback for an envelope without a message or field errors', async () => {
    const error = await rejection(Response.json({ success: false, message: '', data: null }, { status: 422 }));

    assert.equal(error.status, 422);
    assert.equal(error.message, 'Data yang dikirim tidak valid. Periksa kembali isian Anda.');
    assert.equal(error.errors, undefined);
  });

  it('uses the 422 fallback for a body that is not an envelope', async () => {
    const error = await rejection(html(422));

    assert.equal(error.status, 422);
    assert.equal(error.message, 'Data yang dikirim tidak valid. Periksa kembali isian Anda.');
  });

  for (const message of ['', null, 42]) {
    it(`uses the 500 fallback when the envelope message is ${JSON.stringify(message)}`, async () => {
      const error = await rejection(
        Response.json({ success: false, message, data: null }, { status: 500 }),
      );

      assert.equal(error.status, 500);
      assert.equal(error.message, 'Terjadi kesalahan pada server. Silakan coba lagi nanti.');
    });
  }

  it('rejects a 200 envelope with success false using its message', async () => {
    const error = await rejection(Response.json({ success: false, message: 'Gagal.', data: null }));

    assert.equal(error.status, 200);
    assert.equal(error.message, 'Gagal.');
  });
});
