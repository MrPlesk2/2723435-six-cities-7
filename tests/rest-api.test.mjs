import 'reflect-metadata';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { RestApplication } from '../dist/rest/rest.application.js';
import { ExceptionFilter } from '../dist/shared/libs/rest/exception-filter.js';
import { AuthService } from '../dist/shared/modules/user/auth.service.js';
import { UserController } from '../dist/shared/modules/user/user.controller.js';
import { OfferController } from '../dist/shared/modules/offer/offer.controller.js';
import { FavoriteController } from '../dist/shared/modules/favorite/favorite.controller.js';
import { CommentController } from '../dist/shared/modules/comment/comment.controller.js';
import { createSHA256 } from '../dist/shared/helpers/hash.js';

async function withApi(run) {
  const errors = [];
  const logger = { info() {}, debug() {}, warn() {}, error(...args) { errors.push(args); } };
  const uploadDirectory = await mkdtemp(join(tmpdir(), 'six-cities-upload-'));
  const config = { get: (key) => ({ PORT: 0, SALT: 'test-salt', UPLOAD_DIRECTORY: uploadDirectory })[key] };
  let disconnected = false;
  const database = { connect: async () => {}, disconnect: async () => { disconnected = true; } };
  const user = {
    id: '507f1f77bcf86cd799439011', _id: '507f1f77bcf86cd799439011', name: 'Alice', email: 'alice@example.com',
    type: 'pro', favorites: [], password: createSHA256('123456', 'test-salt'),
    getPassword() { return this.password; },
  };
  const offer = {
    id: '507f1f77bcf86cd799439012', title: 'Beautiful apartment', description: 'A beautiful apartment in Paris',
    publishedAt: new Date('2026-01-01'), city: 'Paris', price: 150, type: 'apartment',
    previewImage: 'https://example.com/preview.jpg', images: Array(6).fill('https://example.com/image.jpg'),
    isPremium: true, rating: 1, commentsCount: 0, bedrooms: 2, maxAdults: 3, goods: ['Fridge'],
    location: { latitude: 48.8, longitude: 2.3 }, author: user, ratingSum: 0,
    toObject() { const { toObject, ...data } = this; return data; },
  };
  const users = {
    findByEmail: async (email) => email === user.email ? user : null,
    findById: async () => user,
    create: async (dto) => ({ ...user, ...dto }),
    updateById: async (_id, dto) => Object.assign(user, dto),
    addFavorite: async (_id, dto) => { user.favorites = [...new Set([...user.favorites, dto.offerId])]; return user; },
    removeFavorite: async (_id, dto) => { user.favorites = user.favorites.filter((id) => id !== dto.offerId); return user; },
  };
  const offers = {
    find: async () => [offer], findPremium: async () => [offer],
    findById: async (id) => id === offer.id ? offer : null,
    create: async (dto) => { assert.equal(dto.authorId, user.id); return offer; },
    updateById: async (_id, _author, dto) => { Object.assign(offer, dto); return offer; },
    deleteById: async () => offer,
    findFavorites: async () => user.favorites.includes(offer.id) ? [offer] : [],
  };
  const comment = {
    id: '507f1f77bcf86cd799439013', text: 'Wonderful place', rating: 5,
    publishedAt: new Date('2026-01-02'), author: user, offer: offer.id,
    toObject() { const { toObject, ...data } = this; return data; },
  };
  const comments = {
    findByOfferId: async (offerId) => offerId === offer.id ? [comment] : [],
    create: async (dto) => {
      assert.equal(dto.offerId, offer.id);
      assert.equal(dto.authorId, user.id);
      return { ...comment, text: dto.text, rating: dto.rating };
    },
  };
  const auth = new AuthService(users, config);
  const app = new RestApplication(logger, config, database, new OfferController(offers, auth),
    new UserController(users, auth, config), new FavoriteController(offers, users, auth), new ExceptionFilter(logger),
    new CommentController(comments, offers, auth));
  // Bind to an ephemeral port while exercising the same init path used in production.
  await app.init();
  const server = app.server;
  const url = `http://127.0.0.1:${server.address().port}`;
  const json = (method, body, token) => ({
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const login = async () => {
    const response = await fetch(`${url}/users/login`, json('POST', { email: user.email, password: '123456' }));
    assert.equal(response.status, 200);
    return response.json();
  };
  try {
    await run({ url, json, login, user, offer, offers, errors, uploadDirectory });
  } finally {
    server.closeAllConnections();
    await app.close();
    await rm(uploadDirectory, { recursive: true, force: true });
    assert.equal(disconnected, true);
  }
}

test('CORS covers preflight requests, public routes and authorization errors', () => withApi(async ({ url, offer }) => {
  const headers = { Origin: 'http://localhost:5173' };
  const preflight = await fetch(`${url}/offers/${offer.id}`, {
    method: 'OPTIONS',
    headers: { ...headers, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'Authorization, Content-Type' },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  assert.match(preflight.headers.get('access-control-allow-methods'), /PATCH/);
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
  for (const path of ['/offers', '/favorites', '/missing']) {
    const response = await fetch(url + path, { headers });
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
  }
}));

test('all private routes check the session before ID and DTO validation', () => withApi(async ({ url, json, login, offers }) => {
  offers.findById = () => assert.fail('Unexpected lookup');
  const routes = [
    ['POST', '/offers'], ['PATCH', '/offers/bad'], ['DELETE', '/offers/bad'],
    ['POST', '/offers/bad/comments'], ['GET', '/favorites'], ['PUT', '/favorites/bad'],
    ['DELETE', '/favorites/bad'], ['POST', '/users/avatar'], ['GET', '/users/login'], ['DELETE', '/users/logout'],
  ];
  for (const [method, path] of routes) {
    for (const token of [undefined, 'invalid']) {
      const response = await fetch(url + path, json(method, undefined, token));
      assert.equal(response.status, 401, method + ' ' + path);
      assert.ok((await response.json()).message);
    }
  }
  const { token } = await login();
  assert.equal((await fetch(url + '/users/register', json('POST', {}, token))).status, 403);
}));

test('query parameters and ObjectIds are checked before querying offers', () => withApi(async ({ url, offers }) => {
  const limits = [];
  const cities = [];
  offers.find = async (limit) => { limits.push(limit); return []; };
  offers.findPremium = async (city) => { cities.push(city); return []; };
  for (const query of ['?limit=', '?limit=0', '?limit=-1', '?limit=1.5', '?limit=abc', '?limit=1&limit=2',
    '?limit=9007199254740992', '/premium', '/premium?city=London', '/premium?city=Paris&city=Cologne',
    '/premium?city[$ne]=Paris', '/abcdefghijkl']) {
    const response = await fetch(url + '/offers' + query);
    assert.equal(response.status, 400, query);
    assert.ok((await response.json()).message);
  }
  for (const query of ['', '?limit=72', '/premium?city=Dusseldorf']) {
    assert.equal((await fetch(url + '/offers' + query)).status, 200);
  }
  assert.deepEqual(limits, [undefined, 72]);
  assert.deepEqual(cities, ['Dusseldorf']);
}));

test('offer validation prevents invalid writes and empty patches', () => withApi(async ({ url, json, login, offer, offers }) => {
  const { token } = await login();
  offers.create = offers.updateById = () => assert.fail('Unexpected write');
  for (const data of [
    { location: [] }, { location: null }, { location: { latitude: 10 } }, { location: { latitude: 91, longitude: 0 } },
    { images: offer.images.slice(1) }, { isPremium: null }, { type: 'flat' }, { price: 99 }, { price: null },
    { goods: [] }, { goods: ['Fridge', 'Fridge'] }, { bedrooms: 9 }, { maxAdults: 11 },
    { publishedAt: '2026-02-30T12:00:00Z' },
  ]) {
    assert.equal((await fetch(url + '/offers', json('POST', { ...offer, ...data }, token))).status, 400, JSON.stringify(data));
    assert.equal((await fetch(url + '/offers/' + offer.id, json('PATCH', data, token))).status, 400, JSON.stringify(data));
  }
  assert.equal((await fetch(url + '/offers', json('POST', { ...offer, location: undefined }, token))).status, 400);
  for (const data of [{}, { authorId: 'forged', rating: 5 }, []]) {
    assert.equal((await fetch(url + '/offers/' + offer.id, json('PATCH', data, token))).status, 400);
  }
}));

test('public offer responses follow preview and detail contracts without confidential fields', () => withApi(async ({ url, offer }) => {
  for (const path of ['/offers', '/offers/premium?city=Paris']) {
    const response = await fetch(`${url}${path}`);
    assert.equal(response.status, 200);
    const [item] = await response.json();
    assert.equal(item.isFavorite, false);
    assert.equal(item.city.name, 'Paris');
    assert.equal(item.city.location.latitude, 48.85661);
    assert.equal(item.author, undefined);
    assert.equal(item.description, undefined);
    assert.equal(item.ratingSum, undefined);
    assert.equal(item._id, undefined);
  }
  const response = await fetch(`${url}/offers/${offer.id}`);
  const item = await response.json();
  assert.equal(item.author.email, 'alice@example.com');
  assert.equal(item.author.password, undefined);
  assert.equal(item.author.favorites, undefined);
  assert.equal(typeof item.author.avatarUrl, 'string');
}));

test('sessions support login, check, logout and reject invalid credentials and tokens', () => withApi(async ({ url, json, login }) => {
  const { token, user } = await login();
  assert.equal(user.password, undefined);
  assert.equal((await fetch(`${url}/users/login`, json('GET', undefined, token))).status, 200);
  assert.equal((await fetch(`${url}/users/logout`, json('DELETE', undefined, token))).status, 204);
  assert.equal((await fetch(`${url}/users/login`, json('GET', undefined, token))).status, 401);
  assert.equal((await fetch(`${url}/offers`, json('GET', undefined, 'invalid'))).status, 401);
  assert.equal((await fetch(`${url}/users/login`, json('POST', { email: 'alice@example.com', password: 'wrong' }))).status, 401);
  assert.equal((await fetch(`${url}/favorites`)).status, 401);
}));

test('invalid registrations do not leave files and a missing avatar gets a default', () => withApi(async ({ url, json, uploadDirectory }) => {
  const data = { name: 'Bob', email: 'bob@example.com', password: '123456', type: 'pro' };
  const form = new FormData();
  for (const [key, value] of Object.entries(data)) {
    form.set(key, value);
  }
  form.set('avatar', new Blob(['not an image'], { type: 'image/png' }), 'avatar.png');
  assert.equal((await fetch(url + '/users/register', { method: 'POST', body: form })).status, 415);
  form.set('avatar', new Blob([Buffer.from('ffd8ffe0', 'hex')], { type: 'image/jpeg' }), 'avatar.jpg');
  form.set('password', 'short');
  assert.equal((await fetch(url + '/users/register', { method: 'POST', body: form })).status, 400);
  assert.deepEqual(await readdir(uploadDirectory), []);
  const response = await fetch(url + '/users/register', json('POST', data));
  assert.equal(response.status, 201);
  const user = await response.json();
  assert.ok(user.avatarUrl);
  assert.equal(user.password, undefined);
}));

test('registration handles multipart avatar, duplicate email and authenticated clients', () => withApi(async ({ url, json, login }) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ name: 'Bob', email: 'bob@example.com', password: '123456', type: 'pro' })) {
    form.set(key, value);
  }
  form.set('avatar', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'avatar.png');
  const response = await fetch(`${url}/users/register`, { method: 'POST', body: form });
  assert.equal(response.status, 201);
  const user = await response.json();
  assert.match(user.avatarUrl, /^\/upload\/[A-Za-z0-9_-]+\.png$/);
  assert.equal((await fetch(`${url}${user.avatarUrl}`)).status, 200);
  assert.equal(user.password, undefined);
  const duplicate = { name: 'Alice', email: 'alice@example.com', password: '123456', type: 'pro' };
  assert.equal((await fetch(`${url}/users/register`, json('POST', duplicate))).status, 409);

  const unauthorizedAvatar = new FormData();
  unauthorizedAvatar.set('avatar', new Blob([Buffer.from('ffd8ffe0', 'hex')], { type: 'image/jpeg' }), 'avatar.jpg');
  assert.equal((await fetch(`${url}/users/avatar`, { method: 'POST', body: unauthorizedAvatar })).status, 401);

  const { token } = await login();
  assert.equal((await fetch(`${url}/users/register`, json('POST', duplicate, token))).status, 403);

  const avatar = new FormData();
  avatar.set('avatar', new Blob([Buffer.from('ffd8ffe0', 'hex')], { type: 'image/jpeg' }), 'avatar.jpg');
  const uploaded = await fetch(`${url}/users/avatar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: avatar,
  });
  assert.equal(uploaded.status, 201);
  assert.match((await uploaded.json()).avatarUrl, /^\/upload\/[A-Za-z0-9_-]+\.jpg$/);
  assert.equal((await fetch(`${url}/users/507f1f77bcf86cd799439011/avatar`, { method: 'POST' })).status, 404);
}));

test('offer writes use the session author and ignore fields outside the DTO', () => withApi(async ({ url, json, login, offer }) => {
  assert.equal((await fetch(`${url}/offers`, json('POST', offer))).status, 401);
  const { token } = await login();
  assert.equal((await fetch(`${url}/offers`, json('POST', { ...offer, authorId: 'forged' }, token))).status, 201);
  const response = await fetch(`${url}/offers/${offer.id}`, json('PATCH', { title: 'Updated apartment', author: 'forged', rating: 5 }, token));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.title, 'Updated apartment');
  assert.equal(result.rating, 1);
  offer.author = { _id: 'another-user' };
  assert.equal((await fetch(`${url}/offers/${offer.id}`, json('PATCH', {}, token))).status, 403);
  assert.equal((await fetch(`${url}/offers/${offer.id}`, json('DELETE', undefined, token))).status, 403);
}));

test('favorites are personal and repeatable; successful deletions have no body', () => withApi(async ({ url, json, login, offer }) => {
  const { token } = await login();
  for (const method of ['PUT', 'PUT', 'DELETE', 'DELETE']) {
    const response = await fetch(`${url}/favorites/${offer.id}`, json(method, undefined, token));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).isFavorite, method === 'PUT');
    const [authorizedOffer] = await (await fetch(`${url}/offers`, json('GET', undefined, token))).json();
    const [anonymousOffer] = await (await fetch(`${url}/offers`)).json();
    assert.equal(authorizedOffer.isFavorite, method === 'PUT');
    assert.equal(anonymousOffer.isFavorite, false);
  }
  const response = await fetch(`${url}/offers/${offer.id}`, json('DELETE', undefined, token));
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
}));

test('comments are listed and created through validated routes', () => withApi(async ({ url, json, login, offer }) => {
  const list = await fetch(`${url}/offers/${offer.id}/comments`);
  assert.equal(list.status, 200);
  assert.equal((await fetch(`${url}/offers/${offer.id}/comments`, json('GET', undefined, 'invalid'))).status, 401);
  const [comment] = await list.json();
  assert.equal(comment.text, 'Wonderful place');
  assert.equal(comment.author.password, undefined);

  assert.equal((await fetch(`${url}/offers/${offer.id}/comments`, json('POST', { text: 'Excellent apartment', rating: 4 }))).status, 401);
  const { token } = await login();
  const created = await fetch(`${url}/offers/${offer.id}/comments`, json('POST', { text: 'Excellent apartment', rating: 4 }, token));
  assert.equal(created.status, 201);
  assert.equal((await created.json()).rating, 4);
  assert.equal((await fetch(`${url}/offers/${offer.id}/comments`, json('POST', { text: 'bad', rating: 9 }, token))).status, 400);
  assert.equal((await fetch(`${url}/offers/507f1f77bcf86cd799439099/comments`, json('POST', { text: 'bad', rating: 9 }, token))).status, 400);
}));

test('exception filter catches async failures, logs errors and returns JSON for malformed requests', () => withApi(async ({ url, offers, errors }) => {
  assert.equal((await fetch(`${url}/offers/missing`)).status, 400);
  assert.equal((await fetch(`${url}/offers/507f1f77bcf86cd799439099`)).status, 404);
  assert.equal((await fetch(`${url}/unknown`)).status, 404);
  const malformed = await fetch(`${url}/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(malformed.status, 400);
  offers.find = async () => { throw new Error('Secret database connection string'); };
  const response = await fetch(`${url}/offers`);
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { message: 'Internal server error' });
  assert(errors.some(([message]) => message.includes('Secret database connection string')));
}));
