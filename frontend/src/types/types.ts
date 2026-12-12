import { CITIES, Sorting, TYPES } from '../const';

export type CityName = typeof CITIES[number];
export type Type = typeof TYPES[number];
export type SortName = keyof typeof Sorting;

export type Location = {
  latitude: number;
  longitude: number;
};

export type City = {
  name: CityName;
  location: Location;
};

export type User = {
  id: string;
  name: string;
  avatarUrl: string;
  type: 'обычный' | 'pro';
  email: string;
};

export type UserAuth = Pick<User, 'email'> & { password: string };
export type LoginResponse = { token: string; user: User };
export type CommentAuth = Pick<Comment, 'text' | 'rating'> &
  Pick<Offer, 'id'>;
export type FavoriteAuth = Pick<Offer, 'id'> & { status: 1 | 0 };

export type Comment = {
  id: string;
  text: string;
  publishedAt: string;
  rating: number;
  author: User;
};

export type OfferPreview = {
  id: string;
  price: number;
  rating: number;
  title: string;
  isPremium: boolean;
  isFavorite: boolean;
  city: City;
  publishedAt: string;
  commentsCount: number;
  previewImage: string;
  type: Type;
};

export type Offer = OfferPreview & {
  location: Location;
  bedrooms: number;
  description: string;
  goods: string[];
  author: User;
  images: string[];
  maxAdults: number;
};

export type OfferFormData = Omit<Offer, 'id' | 'author' | 'commentsCount' | 'rating' | 'isFavorite' | 'publishedAt'>;
export type NewOffer = Omit<OfferFormData, 'city'> & { city: CityName; publishedAt: string };
