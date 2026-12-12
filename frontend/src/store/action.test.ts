import { configureStore } from '@reduxjs/toolkit';
import MockAdapter from 'axios-mock-adapter';
import { createMemoryHistory } from 'history';
import { createAPI } from '../api';
import { StoreSlice } from '../const';
import { Token } from '../utils';
import {
  fetchComments, fetchOffer, fetchOffers, fetchUserStatus, loginUser, postComment,
  postOffer, registerUser, sessionExpired,
} from './action';
import { rootReducer } from './root-reducer';

function setup() {
  const history = createMemoryHistory();
  const api = createAPI(() => { store.dispatch(sessionExpired()); });
  const mock = new MockAdapter(api, { onNoMatch: 'throwException' });
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({
      thunk: { extraArgument: { api, history } },
    }),
  });
  return { mock, store, history };
}

const user = { id: 'alice', name: 'Alice', email: 'alice@example.com', type: 'pro', avatarUrl: '/upload/avatar.jpg' };
const location = { latitude: 48.85661, longitude: 2.351499 };
const input = {
  title: 'Quiet apartment', description: 'Sunny flat in the city centre', city: 'Paris',
  publishedAt: '2026-01-02T00:00:00.000Z', previewImage: 'https://example.com/preview.jpg',
  images: Array.from({length: 6}, (_, i) => `https://example.com/${i}.jpg`),
  type: 'apartment', bedrooms: 2, maxAdults: 4, price: 180, isPremium: true, goods: ['Towels'], location,
} as const;
const preview = {
  id: 'property', city: { name: 'Paris', location }, title: input.title, price: input.price, type: input.type,
  isFavorite: false, isPremium: true, rating: 1, commentsCount: 0, publishedAt: input.publishedAt, previewImage: input.previewImage,
};
const offer = { ...input, ...preview, author: user };

afterEach(() => Token.drop());

test('registration uploads the avatar in the same request and opens sign in', async () => {
  const { store, mock, history } = setup();
  const form = new FormData();
  form.set('name', user.name);
  form.set('email', user.email);
  form.set('type', user.type);
  form.set('password', 'secret');
  form.set('avatar', new File(['image'], 'avatar.jpg', { type: 'image/jpeg' }));
  mock.onPost('/users/register').reply(201, user);
  await store.dispatch(registerUser(form)).unwrap();
  expect(mock.history.post).toHaveLength(1);
  expect(mock.history.post[0].data).toBe(form);
  expect(history.location.pathname).toBe('/login');
});

test('only saved tokens are checked and a rejected session is cleared', async () => {
  const { store, mock } = setup();
  await store.dispatch(fetchUserStatus()).unwrap();
  expect(mock.history.get).toHaveLength(0);
  mock.onPost('/users/login').reply(200, { token: 'session', user });
  await store.dispatch(loginUser({ email: user.email, password: 'secret' })).unwrap();
  expect(store.getState()[StoreSlice.UserProcess].user).toEqual(user);
  mock.onGet('/users/login').replyOnce(200, user).onGet('/users/login').reply(401, { message: 'Expired' });
  await store.dispatch(fetchUserStatus()).unwrap();
  expect(mock.history.get[0].headers.Authorization).toBe('Bearer session');
  await store.dispatch(fetchUserStatus());
  expect(Token.get()).toBe('');
  expect(store.getState()[StoreSlice.UserProcess].user).toBeNull();
});

test('creating a listing selects its city and opens the full offer separately from previews', async () => {
  const { store, mock, history } = setup();
  mock.onPost('/offers').reply(201, offer);
  mock.onGet('/offers').reply(200, [preview]);
  mock.onGet('/offers/property').reply(200, offer);
  await store.dispatch(postOffer({ ...input, goods: [...input.goods] })).unwrap();
  expect(JSON.parse(mock.history.post[0].data)).toEqual(input);
  expect(history.location.pathname).toBe('/offer/property');
  await store.dispatch(fetchOffers()).unwrap();
  await store.dispatch(fetchOffer(offer.id)).unwrap();
  expect(store.getState()[StoreSlice.SiteData].offers).toEqual([preview]);
  expect(store.getState()[StoreSlice.SiteData].offer).toEqual(offer);
});

test('a single new comment is prepended to the existing reviews', async () => {
  const { store, mock } = setup();
  const review = { id: 'c2', author: user, text: 'Great!', rating: 5, publishedAt: input.publishedAt };
  const previous = { ...review, id: 'c1', text: 'Perfect' };
  mock.onGet('/offers/property').reply(200, offer);
  mock.onGet('/offers/property/comments').reply(200, [previous]);
  mock.onPost('/offers/property/comments').reply(201, review);
  await store.dispatch(fetchOffer(offer.id)).unwrap();
  await store.dispatch(fetchComments(offer.id)).unwrap();
  await store.dispatch(postComment({ id: offer.id, text: review.text, rating: 5 })).unwrap();
  expect(JSON.parse(mock.history.post[0].data)).toEqual({ text: review.text, rating: 5 });
  expect(store.getState()[StoreSlice.SiteData].comments).toEqual([review, previous]);
});
