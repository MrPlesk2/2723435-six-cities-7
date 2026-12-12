import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayNotEmpty, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsISO8601,
  IsNumber, IsObject, IsString, IsUrl, Length, Max, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import type { Amenity, CityName, HousingType } from '../../../../types.js';
import { AMENITIES, CITY_NAMES, HOUSING_TYPES } from '../../../../types.js';
import {
  OFFER_IMAGES_COUNT, OfferBedrooms, OfferDescriptionLength,
  OfferMaxAdults, OfferPrice, OfferTitleLength,
} from '../offer.constant.js';
import { LocationDto } from './create-offer.dto.js';

// PATCH may omit a field, but cannot clear a required value with null.
const IfProvided = () => ValidateIf((_object, value) => value !== undefined);

export class UpdateOfferDto {
  @IfProvided()
  @IsString()
  @Length(OfferTitleLength.Min, OfferTitleLength.Max)
  public title?: string;

  @IfProvided()
  @IsString()
  @Length(OfferDescriptionLength.Min, OfferDescriptionLength.Max)
  public description?: string;

  @IfProvided()
  @IsISO8601({ strict: true })
  public publishedAt?: Date;

  @IfProvided()
  @IsIn(CITY_NAMES)
  public city?: CityName;

  @IfProvided()
  @IsUrl({ 'require_protocol': true })
  public previewImage?: string;

  @IfProvided()
  @IsArray()
  @ArrayMinSize(OFFER_IMAGES_COUNT)
  @ArrayMaxSize(OFFER_IMAGES_COUNT)
  @IsUrl({ 'require_protocol': true }, { each: true })
  public images?: string[];

  @IfProvided()
  @IsBoolean()
  public isPremium?: boolean;

  @IfProvided()
  @IsIn(HOUSING_TYPES)
  public type?: HousingType;

  @IfProvided()
  @IsInt()
  @Min(OfferBedrooms.Min)
  @Max(OfferBedrooms.Max)
  public bedrooms?: number;

  @IfProvided()
  @IsInt()
  @Min(OfferMaxAdults.Min)
  @Max(OfferMaxAdults.Max)
  public maxAdults?: number;

  @IfProvided()
  @IsNumber()
  @Min(OfferPrice.Min)
  @Max(OfferPrice.Max)
  public price?: number;

  @IfProvided()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(AMENITIES, { each: true })
  public goods?: Amenity[];

  @IfProvided()
  @IsObject()
  @ValidateNested()
  @Type(() => LocationDto)
  public location?: LocationDto;
}
