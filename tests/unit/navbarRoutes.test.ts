import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isNavbarRouteActive } from '../../src/utils/navbarRoutes.ts';

describe('isNavbarRouteActive', () => {
  it('matches the root path exactly after normalizing trailing slashes', () => {
    assert.equal(isNavbarRouteActive('/', '/'), true);
    assert.equal(isNavbarRouteActive('///', '/'), true);
    assert.equal(isNavbarRouteActive('/destinasi', '/'), false);
    assert.equal(isNavbarRouteActive('/foto/sunset-pantai-temajuk', '/'), false);
  });

  it('matches list routes with zero, one, or multiple trailing slashes', () => {
    const routes = [
      '/destinasi',
      '/akomodasi',
      '/transportasi',
      '/kuliner',
      '/foto',
      '/ulasan',
      '/artikel',
    ];

    for (const route of routes) {
      assert.equal(isNavbarRouteActive(route, route), true, route);
      assert.equal(isNavbarRouteActive(`${route}/`, route), true, `${route}/`);
      assert.equal(isNavbarRouteActive(`${route}//`, route), true, `${route}//`);
    }
  });

  it('matches detail sub-routes including /foto/:id while rejecting false prefixes', () => {
    assert.equal(isNavbarRouteActive('/foto/sunset-pantai-temajuk', '/foto'), true);
    assert.equal(isNavbarRouteActive('/foto/sunset-pantai-temajuk/', '/foto'), true);
    assert.equal(isNavbarRouteActive('/destinasi/pantai-temajuk', '/destinasi'), true);
    assert.equal(isNavbarRouteActive('/akomodasi/12', '/akomodasi'), true);
    assert.equal(isNavbarRouteActive('/kuliner/5', '/kuliner'), true);
    assert.equal(isNavbarRouteActive('/artikel/sejarah-temajuk', '/artikel'), true);

    assert.equal(isNavbarRouteActive('/fotografi', '/foto'), false);
    assert.equal(isNavbarRouteActive('/destinasi-baru', '/destinasi'), false);
    assert.equal(isNavbarRouteActive('/artikel-terbaru', '/artikel'), false);
    assert.equal(isNavbarRouteActive('/foto/sunset-pantai-temajuk', '/destinasi'), false);
  });

  it('matches routes case-insensitively like React Router v6', () => {
    assert.equal(isNavbarRouteActive('/DESTINASI/', '/destinasi'), true);
    assert.equal(isNavbarRouteActive('/Foto/sunset', '/foto'), true);
    assert.equal(isNavbarRouteActive('/Akomodasi/12/', '/akomodasi'), true);
    assert.equal(isNavbarRouteActive('/Destinasi', '/DESTINASI/'), true);
    assert.equal(isNavbarRouteActive('/FOTOGRAFI', '/foto'), false);
  });
});
