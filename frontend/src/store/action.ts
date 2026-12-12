import type { History } from 'history';
import type { AxiosInstance, AxiosError } from 'axios';
import { createAction, createAsyncThunk } from '@reduxjs/toolkit';

import type { UserAuth, LoginResponse, User, Offer, OfferPreview, Comment, CommentAuth, FavoriteAuth, NewOffer, CityName } from '../types/types';
import { ApiRoute, AppRoute, HttpCode } from '../const';
import { Token } from '../utils';
import { setCity } from './site-process/site-process';

type Extra = {
  api: AxiosInstance;
  history: History;
}

export const Action = {
  FETCH_OFFERS: 'offers/fetch',
  FETCH_OFFER: 'offer/fetch',
  POST_OFFER: 'offer/post-offer',
  EDIT_OFFER: 'offer/edit-offer',
  DELETE_OFFER: 'offer/delete-offer',
  FETCH_FAVORITE_OFFERS: 'offers/fetch-favorite',
  FETCH_PREMIUM_OFFERS: 'offers/fetch-premium',
  FETCH_COMMENTS: 'offer/fetch-comments',
  POST_COMMENT: 'offer/post-comment',
  POST_FAVORITE: 'offer/post-favorite',
  LOGIN_USER: 'user/login',
  LOGOUT_USER: 'user/logout',
  FETCH_USER_STATUS: 'user/fetch-status',
  REGISTER_USER: 'user/register'
};

export const sessionExpired = createAction('user/session-expired');

export const fetchOffers = createAsyncThunk<OfferPreview[], undefined, { extra: Extra }>(
  Action.FETCH_OFFERS,
  async (_, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<OfferPreview[]>(ApiRoute.Offers);

    return data;
  });

export const fetchFavoriteOffers = createAsyncThunk<OfferPreview[], undefined, { extra: Extra }>(
  Action.FETCH_FAVORITE_OFFERS,
  async (_, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<OfferPreview[]>(ApiRoute.Favorite);

    return data;
  });

// List responses contain the city center. Load the property's coordinates on demand.
export const fetchOfferLocation = createAsyncThunk<Offer['location'], string, { extra: Extra }>(
  'offer/fetch-location',
  async (id, { extra }) => {
    const { data } = await extra.api.get<Offer>(`${ApiRoute.Offers}/${id}`);
    return data.location;
  });

export const fetchOffer = createAsyncThunk<Offer, Offer['id'], { extra: Extra }>(
  Action.FETCH_OFFER,
  async (id, { extra }) => {
    const { api, history } = extra;

    try {
      const { data } = await api.get<Offer>(`${ApiRoute.Offers}/${id}`);

      return data;
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === HttpCode.NotFound || axiosError.response?.status === 400) {
        history.replace(AppRoute.NotFound);
      }

      return Promise.reject(error);
    }
  });

export const postOffer = createAsyncThunk<void, NewOffer, { extra: Extra }>(
  Action.POST_OFFER,
  async (newOffer, { extra, dispatch }) => {
    const { api, history } = extra;
    const { data } = await api.post<Offer>(ApiRoute.Offers, newOffer);
    dispatch(setCity(data.city.name));
    history.push(`${AppRoute.Property}/${data.id}`);
  });

export const editOffer = createAsyncThunk<Offer, {id: string; changes: Omit<NewOffer, 'publishedAt'>}, { extra: Extra }>(
  Action.EDIT_OFFER,
  async ({ id, changes }, { extra, dispatch }) => {
    const { api, history } = extra;
    const { data } = await api.patch<Offer>(`${ApiRoute.Offers}/${id}`, changes);
    dispatch(setCity(data.city.name));
    history.push(`${AppRoute.Property}/${data.id}`);
    return data;
  });

export const deleteOffer = createAsyncThunk<void, string, { extra: Extra }>(
  Action.DELETE_OFFER,
  async (id, { extra }) => {
    const { api, history } = extra;
    await api.delete(`${ApiRoute.Offers}/${id}`);
    history.push(AppRoute.Root);
  });

export const fetchPremiumOffers = createAsyncThunk<OfferPreview[], CityName, { extra: Extra }>(
  Action.FETCH_PREMIUM_OFFERS,
  async (cityName, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<OfferPreview[]>(ApiRoute.Premium, { params: { city: cityName } });

    return data;
  });

export const fetchComments = createAsyncThunk<Comment[], Offer['id'], { extra: Extra }>(
  Action.FETCH_COMMENTS,
  async (id, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<Comment[]>(`${ApiRoute.Offers}/${id}${ApiRoute.Comments}`);

    return data;
  });

export const fetchUserStatus = createAsyncThunk<User | null, undefined, { extra: Extra }>(
  Action.FETCH_USER_STATUS,
  async (_, { extra }) => {
    if (!Token.get()) {
      return null;
    }
    const { data } = await extra.api.get<User>(ApiRoute.Login);
    return data;
  });

export const loginUser = createAsyncThunk<User, UserAuth, { extra: Extra }>(
  Action.LOGIN_USER,
  async ({ email, password }, { extra }) => {
    const { api, history } = extra;
    const { data } = await api.post<LoginResponse>(ApiRoute.Login, { email, password });

    Token.save(data.token);
    history.push(AppRoute.Root);

    return data.user;
  });

export const logoutUser = createAsyncThunk<void, undefined, { extra: Extra }>(
  Action.LOGOUT_USER,
  async (_, { extra }) => {
    const { api } = extra;
    await api.delete(ApiRoute.Logout);

    Token.drop();
  });

export const registerUser = createAsyncThunk<void, FormData, { extra: Extra }>(
  Action.REGISTER_USER,
  async (form, { extra }) => {
    const { api, history } = extra;
    await api.post<User>(ApiRoute.Register, form);
    history.push(AppRoute.Login);
  });


export const postComment = createAsyncThunk<Comment, CommentAuth, { extra: Extra }>(
  Action.POST_COMMENT,
  async ({ id, text, rating }, { extra }) => {
    const { api } = extra;
    const { data } = await api.post<Comment>(`${ApiRoute.Offers}/${id}${ApiRoute.Comments}`, { text, rating });

    return data;
  });

export const postFavorite = createAsyncThunk<Offer, FavoriteAuth, { extra: Extra }>(
  Action.POST_FAVORITE,
  async ({ id, status }, { extra }) => {
    const { api, history } = extra;

    try {
      const url = `${ApiRoute.Favorite}/${id}`;
      const { data } = status ? await api.put<Offer>(url) : await api.delete<Offer>(url);

      return data;
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === HttpCode.NoAuth) {
        history.push(AppRoute.Login);
      }

      return Promise.reject(error);
    }
  });

