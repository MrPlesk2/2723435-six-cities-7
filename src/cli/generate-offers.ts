import axios from 'axios';
import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { CITY_LOCATIONS } from './city-locations.js';
import { OFFER_IMAGES_COUNT, OfferDescriptionLength, OfferTitleLength } from '../shared/modules/offer/offer.constant.js';
import { AMENITIES, CITY_NAMES, HOUSING_TYPES, USER_TYPES } from '../types.js';
import type { Offer, OfferTemplate } from '../types.js';

const TSV_HEADER = [
  'title', 'description', 'publishedAt', 'city', 'previewImage', 'images', 'isPremium', 'isFavorite',
  'rating', 'type', 'bedrooms', 'maxAdults', 'price', 'goods', 'authorName', 'authorEmail',
  'authorAvatarUrl', 'authorType', 'latitude', 'longitude',
].join('\t');

const randomInteger = (min: number, max: number): number =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const pick = <T>(items: readonly T[]): T => items[randomInteger(0, items.length - 1)];

const sanitizeTsvValue = (value: string | number | boolean): string =>
  String(value).replace(/[\t\r\n]+/g, ' ').trim();

const normalizeTemplates = (payload: unknown): { templates: OfferTemplate[]; images: string[] } => {
  if (payload && typeof payload === 'object') {
    const source = 'api' in payload && payload.api && typeof payload.api === 'object'
      ? payload.api as Record<string, unknown>
      : payload as Record<string, unknown>;

    const titles = Array.isArray(source.titles) ? source.titles : [];
    const descriptions = Array.isArray(source.descriptions) ? source.descriptions : [];
    if (titles.length > 0 && descriptions.length > 0) {
      const maxLength = Math.min(titles.length, descriptions.length);
      const templates = Array.from({ length: maxLength }, (_, index) => ({
        title: sanitizeTsvValue(titles[index]),
        description: sanitizeTsvValue(descriptions[index]),
      })).filter(({ title, description }) => title.length >= OfferTitleLength.Min && title.length <= OfferTitleLength.Max
        && description.length >= OfferDescriptionLength.Min && description.length <= OfferDescriptionLength.Max);

      if (templates.length === 0) {
        throw new Error('В объекте с titles/descriptions нет валидных шаблонов');
      }

      const images = Array.isArray(source.offerImages)
        ? source.offerImages.filter((image): image is string => typeof image === 'string' && /^https?:\/\/[^\s,]+$/.test(image))
        : [];
      return { templates, images };
    }
  }

  throw new Error('JSON-сервис должен вернуть объект с полями titles и descriptions внутри api');
};

const fetchTemplates = async (url: string) => {
  const response = await axios.get<unknown>(url);
  return normalizeTemplates(response.data);
};

const createOffer = (template: OfferTemplate, imagePool: string[], url: string): Offer => {
  const cityName = pick(CITY_NAMES);
  const cityLocation = CITY_LOCATIONS[cityName];
  const selectedAmenities = [...AMENITIES]
    .sort(() => Math.random() - 0.5)
    .slice(0, randomInteger(1, AMENITIES.length));
  const start = randomInteger(0, Math.max(0, imagePool.length - 1));
  const images = Array.from({ length: OFFER_IMAGES_COUNT }, (_, index) =>
    index < imagePool.length ? imagePool[(start + index) % imagePool.length]
      : new URL(`/img/photo-${randomInteger(1, 10000)}-${index + 1}.jpg`, url).href);

  return {
    title: template.title,
    description: template.description,
    publishedAt: new Date(Date.now() - randomInteger(0, 365) * 24 * 60 * 60 * 1000),
    city: { name: cityName, location: cityLocation },
    previewImage: images[0],
    images,
    isPremium: Math.random() < 0.25,
    isFavorite: false,
    rating: 1,
    type: pick(HOUSING_TYPES),
    bedrooms: randomInteger(1, 8),
    maxAdults: randomInteger(1, 10),
    price: randomInteger(100, 100000),
    goods: selectedAmenities,
    author: {
      name: 'Alex Morgan',
      email: `author${randomInteger(1, 1000000)}@example.com`,
      type: pick(USER_TYPES),
    },
    commentsCount: 0,
    location: {
      latitude: Number((cityLocation.latitude + (Math.random() - 0.5) * 0.1).toFixed(6)),
      longitude: Number((cityLocation.longitude + (Math.random() - 0.5) * 0.1).toFixed(6)),
    },
  };
};

const serializeOffer = (offer: Offer): string => [
  offer.title,
  offer.description,
  offer.publishedAt.toISOString(),
  offer.city.name,
  offer.previewImage,
  offer.images.join(','),
  offer.isPremium,
  offer.isFavorite,
  offer.rating,
  offer.type,
  offer.bedrooms,
  offer.maxAdults,
  offer.price,
  offer.goods.join(','),
  offer.author.name,
  offer.author.email,
  offer.author.avatarUrl ?? '',
  offer.author.type,
  offer.location.latitude,
  offer.location.longitude,
].map(sanitizeTsvValue).join('\t');

export const generateOffers = async (countValue: string, filepath: string, url: string): Promise<number> => {
  const count = Number(countValue);
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new Error('Количество предложений должно быть положительным целым числом');
  }

  const { templates, images } = await fetchTemplates(url);
  async function* createTsvRows(): AsyncGenerator<string> {
    yield `${TSV_HEADER}\n`;
    for (let index = 0; index < count; index += 1) {
      yield `${serializeOffer(createOffer(pick(templates), images, url))}\n`;
    }
  }

  await pipeline(Readable.from(createTsvRows()), createWriteStream(filepath, { encoding: 'utf-8' }));
  return count;
};
