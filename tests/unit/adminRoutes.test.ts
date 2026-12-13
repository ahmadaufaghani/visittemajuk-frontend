import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  adminHeaderTitle,
  isAdminRouteActive,
  openedSubMenuAfterNavigation,
  type AdminRoute,
} from '../../src/utils/adminRoutes.ts';

const routes: AdminRoute[] = [
  { title: 'Beranda & Footer', path: '/admin/settings' },
  { title: 'Destinasi', headerTitle: 'Manajemen Destinasi', path: '/admin/destinations', isIndex: true },
  { title: 'Akomodasi', headerTitle: 'Manajemen Akomodasi', path: '/admin/accommodations' },
  {
    title: 'Transportasi',
    path: '/admin/transportations',
    subMenu: [{ title: 'Informasi Tambahan', path: '/admin/transportations/information' }],
  },
  {
    title: 'Kuliner',
    path: '/admin/culinary',
    subMenu: [{ title: 'Kuliner Khas', path: '/admin/culinary/additional' }],
  },
  {
    title: 'Spot Foto',
    path: '/admin/photo-spots',
    subMenu: [{ title: 'Tips Fotografi', path: '/admin/photo-spots/photography-tips' }],
  },
  { title: 'Ulasan', headerTitle: 'Banner Ulasan', path: '/admin/reviews' },
  { title: 'Artikel', path: '/admin/articles' },
];

describe('adminHeaderTitle', () => {
  it('maps the /admin index route to the destinations title', () => {
    assert.equal(adminHeaderTitle(routes, '/admin'), 'Manajemen Destinasi');
    assert.equal(adminHeaderTitle(routes, '/admin/'), 'Manajemen Destinasi');
  });

  it('ignores a trailing slash', () => {
    assert.equal(adminHeaderTitle(routes, '/admin/settings/'), 'Beranda & Footer');
  });

  it('matches routes case-insensitively and ignores multiple trailing slashes', () => {
    assert.equal(adminHeaderTitle(routes, '/admin/Culinary'), 'Kuliner');
    assert.equal(adminHeaderTitle(routes, '/ADMIN/Settings/'), 'Beranda & Footer');
    assert.equal(adminHeaderTitle(routes, '/ADMIN/Settings///'), 'Beranda & Footer');
    assert.equal(adminHeaderTitle(routes, '/Admin///'), 'Manajemen Destinasi');
    assert.equal(
      adminHeaderTitle(routes, '/ADMIN/Photo-Spots/Photography-Tips/Edit/4//'),
      'Tips Fotografi',
    );
  });

  it('gives one title per module route, including add and edit', () => {
    const cases: Array<[string, string]> = [
      ['/admin/settings', 'Beranda & Footer'],
      ['/admin/destinations', 'Manajemen Destinasi'],
      ['/admin/destinations/add', 'Manajemen Destinasi'],
      ['/admin/accommodations', 'Manajemen Akomodasi'],
      ['/admin/accommodations/edit/3', 'Manajemen Akomodasi'],
      ['/admin/transportations', 'Transportasi'],
      ['/admin/transportations/add', 'Transportasi'],
      ['/admin/culinary', 'Kuliner'],
      ['/admin/culinary/edit/7', 'Kuliner'],
      ['/admin/photo-spots', 'Spot Foto'],
      ['/admin/photo-spots/add', 'Spot Foto'],
      ['/admin/reviews', 'Banner Ulasan'],
      ['/admin/articles', 'Artikel'],
      ['/admin/articles/edit/2', 'Artikel'],
    ];
    for (const [pathname, title] of cases) {
      assert.equal(adminHeaderTitle(routes, pathname), title, pathname);
    }
  });

  it('keeps the destinations title when a slug equals another module name', () => {
    for (const slug of ['culinary', 'photo-spots', 'accommodations', 'transportations', 'reviews', 'articles', 'settings']) {
      assert.equal(
        adminHeaderTitle(routes, `/admin/destinations/edit/${slug}`),
        'Manajemen Destinasi',
        slug,
      );
    }
  });

  it('prefers the submenu entry over its parent, including add and edit below it', () => {
    const cases: Array<[string, string]> = [
      ['/admin/culinary/additional', 'Kuliner Khas'],
      ['/admin/transportations/information', 'Informasi Tambahan'],
      ['/admin/photo-spots/photography-tips', 'Tips Fotografi'],
      ['/admin/photo-spots/photography-tips/add', 'Tips Fotografi'],
      ['/admin/photo-spots/photography-tips/edit/4', 'Tips Fotografi'],
    ];
    for (const [pathname, title] of cases) {
      assert.equal(adminHeaderTitle(routes, pathname), title, pathname);
    }
  });

  it('does not match a path that only shares a prefix with a module', () => {
    assert.equal(adminHeaderTitle(routes, '/admin/culinary-old'), 'Admin Panel');
  });

  it('falls back to Admin Panel for an unknown admin path', () => {
    assert.equal(adminHeaderTitle(routes, '/admin/unknown'), 'Admin Panel');
  });
});

const [settings, destinations, , , culinary, photoSpots] = routes;
const additionalCulinary = culinary.subMenu![0];
const photographyTips = photoSpots.subMenu![0];

describe('isAdminRouteActive', () => {
  it('highlights Destinasi on the /admin index route', () => {
    assert.equal(isAdminRouteActive(routes, destinations, '/admin'), true);
    assert.equal(isAdminRouteActive(routes, settings, '/admin'), false);
  });

  it('highlights Beranda & Footer with a trailing slash', () => {
    assert.equal(isAdminRouteActive(routes, settings, '/admin/settings/'), true);
  });

  it('matches active routes case-insensitively and with multiple trailing slashes', () => {
    assert.equal(isAdminRouteActive(routes, culinary, '/admin/Culinary'), true);
    assert.equal(isAdminRouteActive(routes, settings, '/ADMIN/Settings///'), true);
    assert.equal(isAdminRouteActive(routes, destinations, '/ADMIN//'), true);
    assert.equal(
      isAdminRouteActive(routes, photographyTips, '/ADMIN/Photo-Spots/Photography-Tips//'),
      true,
    );
    assert.equal(
      isAdminRouteActive(routes, photoSpots, '/ADMIN/Photo-Spots/Photography-Tips//'),
      true,
    );
  });

  it('highlights only Destinasi when a destination slug equals a module name', () => {
    const pathname = '/admin/destinations/edit/culinary';
    assert.equal(isAdminRouteActive(routes, destinations, pathname), true);
    assert.equal(isAdminRouteActive(routes, culinary, pathname), false);
    assert.equal(isAdminRouteActive(routes, additionalCulinary, pathname), false);
  });

  it('highlights both the parent and the submenu entry on a submenu route', () => {
    assert.equal(isAdminRouteActive(routes, culinary, '/admin/culinary/additional'), true);
    assert.equal(isAdminRouteActive(routes, additionalCulinary, '/admin/culinary/additional'), true);
    assert.equal(
      isAdminRouteActive(routes, photographyTips, '/admin/photo-spots/photography-tips/edit/4'),
      true,
    );
  });

  it('leaves the submenu entry unhighlighted on its parent module routes', () => {
    assert.equal(isAdminRouteActive(routes, photoSpots, '/admin/photo-spots/add'), true);
    assert.equal(isAdminRouteActive(routes, photographyTips, '/admin/photo-spots/add'), false);
  });
});

// Menu indexes in the fixture; 0 (Beranda & Footer, no submenu) means closed.
const CLOSED = 0;
const TRANSPORTATIONS = 3;
const CULINARY = 4;
const PHOTO_SPOTS = 5;

describe('openedSubMenuAfterNavigation', () => {
  it('opens the submenu that owns a submenu route', () => {
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/photo-spots/photography-tips', CLOSED), PHOTO_SPOTS);
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/culinary/additional', TRANSPORTATIONS), CULINARY);
  });

  it('keeps the submenu open on add and edit routes below the submenu route', () => {
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/photo-spots/photography-tips/add', CLOSED), PHOTO_SPOTS);
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/photo-spots/photography-tips/edit/4', PHOTO_SPOTS), PHOTO_SPOTS);
  });

  it('closes the submenu after Back to a route outside its entry', () => {
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/destinations', PHOTO_SPOTS), CLOSED);
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin', PHOTO_SPOTS), CLOSED);
  });

  it('keeps a manually opened submenu while the pathname stays under its entry', () => {
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/photo-spots/add', PHOTO_SPOTS), PHOTO_SPOTS);
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/culinary/edit/7', CULINARY), CULINARY);
  });

  it('does not open a submenu for a destination slug that equals a module name', () => {
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/destinations/edit/culinary', CULINARY), CLOSED);
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/destinations/edit/photo-spots', CLOSED), CLOSED);
  });

  it('leaves the submenu closed on a module route without a submenu route', () => {
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/photo-spots', CLOSED), CLOSED);
    assert.equal(openedSubMenuAfterNavigation(routes, '/admin/photo-spots/add', CLOSED), CLOSED);
  });

  it('opens and keeps the right submenu for uppercase paths and multiple trailing slashes', () => {
    assert.equal(
      openedSubMenuAfterNavigation(routes, '/ADMIN/Photo-Spots/Photography-Tips///', CLOSED),
      PHOTO_SPOTS,
    );
    assert.equal(
      openedSubMenuAfterNavigation(routes, '/admin/Culinary/Additional//', TRANSPORTATIONS),
      CULINARY,
    );
    assert.equal(
      openedSubMenuAfterNavigation(routes, '/admin/Culinary/Edit/7/', CULINARY),
      CULINARY,
    );
  });
});
