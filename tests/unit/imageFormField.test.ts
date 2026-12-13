import assert from 'node:assert/strict';
import { it } from 'node:test';
import { appendImageFile } from '../../src/utils/imageFormField.ts';

it('appends a newly selected image file', () => {
  const formBody = new FormData();
  const file = new File(['image'], 'replacement.jpg', { type: 'image/jpeg' });

  appendImageFile(formBody, file);

  assert.equal(formBody.get('image'), file);
});

it('leaves out a stored image path or an empty value', () => {
  for (const image of ['culinaries/existing.jpg', '', null, undefined]) {
    const formBody = new FormData();

    appendImageFile(formBody, image);

    assert.equal(formBody.has('image'), false, String(image));
  }
});
