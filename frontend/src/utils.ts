import type { SyntheticEvent } from 'react';
import { API_URL, MAX_PERCENT_STARS_WIDTH, STARS_COUNT } from './const';

export const avatarUrl = (url: string) => url.startsWith('/upload/') ? new URL(url, API_URL).href : url;

export const onAvatarError = ({currentTarget}: SyntheticEvent<HTMLImageElement>) => {
  if (!currentTarget.src.endsWith('/img/avatar.svg')) {
    currentTarget.src = '/img/avatar.svg';
  }
};

export const onImageError = ({currentTarget}: SyntheticEvent<HTMLImageElement>) => {
  if (!currentTarget.src.endsWith('/img/apartment-01.jpg')) {
    currentTarget.src = '/img/apartment-01.jpg';
  }
};

export const formatDate = (date: string) => new Intl.DateTimeFormat(
  'en-US',
  {'month':'long','year':'numeric'}
).format( new Date(date) );

export const getStarsWidth = (rating: number) =>
  `${(MAX_PERCENT_STARS_WIDTH * Math.round(rating)) / STARS_COUNT}%`;

export const getRandomElement = <T>(array: readonly T[]): T => array[Math.floor(Math.random() * array.length)];
export const pluralize = (str: string, count: number) => count === 1 ? str : `${str}s`;
export const capitalize = (str: string) => str.charAt(0).toUpperCase() + str.slice(1);

export class Token {
  private static _name = 'six-cities-auth-token';

  static get() {
    const token = localStorage.getItem(this._name);

    return token ?? '';
  }

  static save(token: string) {
    localStorage.setItem(this._name, token);
  }

  static drop() {
    localStorage.removeItem(this._name);
  }
}
