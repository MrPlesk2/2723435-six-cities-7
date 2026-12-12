import { Link, useParams } from 'react-router-dom';
import { useEffect } from 'react';

import ReviewList from '../../components/review-list/review-list';
import Map from '../../components/map/map';
import Card from '../../components/card/card';
import { useAppDispatch, useAppSelector } from '../../hooks';
import {
  fetchOffer,
  fetchPremiumOffers,
  fetchComments,
  postComment,
  deleteOffer,
} from '../../store/action';
import Spinner from '../../components/spinner/spinner';
import { avatarUrl, capitalize, getStarsWidth, onAvatarError, onImageError, pluralize } from '../../utils';
import { CommentAuth } from '../../types/types';
import { getIsAuthorized } from '../../store/user-process/selectors';
import {
  getIsOfferLoading,
  getPremiumOffers,
  getOffer,
  getComments,
  getCommentStatus,
} from '../../store/site-data/selectors';
import { getUser } from '../../store/user-process/selectors';
import Bookmark from '../../components/bookmark/bookmark';
import { AppRoute, SubmitStatus } from '../../const';

const Property = (): JSX.Element | null => {
  const { id: offerId } = useParams();
  const dispatch = useAppDispatch();
  const isAuthorized = useAppSelector(getIsAuthorized);
  const isOfferLoading = useAppSelector(getIsOfferLoading);
  const user = useAppSelector(getUser);
  const offer = useAppSelector(getOffer);
  const premiumOffers = useAppSelector(getPremiumOffers);
  const comments = useAppSelector(getComments);
  const commentStatus = useAppSelector(getCommentStatus);

  useEffect(() => {
    if (offerId) {
      const details = dispatch(fetchOffer(offerId));
      const reviews = dispatch(fetchComments(offerId));
      return () => {
        details.abort();
        reviews.abort();
      };
    }
  }, [offerId, dispatch]);

  const cityName = offer && offer.id === offerId ? offer.city.name : undefined;
  useEffect(() => {
    if (cityName) {
      const request = dispatch(fetchPremiumOffers(cityName));
      return () => request.abort();
    }
  }, [dispatch, cityName]);

  useEffect(() => {
    if (offerId && offerId === offer?.id && commentStatus === SubmitStatus.Fullfilled) {
      const request = dispatch(fetchOffer(offerId));
      return () => request.abort();
    }
  }, [dispatch, offerId, offer?.id, commentStatus]);

  if (isOfferLoading && !offer) {
    return <Spinner />;
  }

  if (!offer || offer.id !== offerId) {
    return <p className="container">Offer unavailable. <Link to={AppRoute.Root}>Back to offers</Link></p>;
  }

  const {
    id,
    images,
    isPremium,
    isFavorite,
    title,
    rating,
    type,
    bedrooms,
    maxAdults,
    price,
    goods,
    author: host,
    description,
    city,
    location,
  } = offer;
  const isAuthor = host.id === user?.id;
  const locations = [{id, ...location}];
  const relatedOffers = premiumOffers.filter((item) => item.id !== id && item.city.name === city.name);

  const handleDeleteClick = () => {
    dispatch(deleteOffer(id));
  };

  const handleFormSubmit = (formData: Omit<CommentAuth, 'id'>) => {
    dispatch(postComment({ id, ...formData }));
  };

  return (
    <div className="page">
      <main className="page__main page__main--property">
        <section className="property">
          <div className="property__gallery-container container">
            <div className="property__gallery">
              {images.map((image, index) => (
                <div key={`${image}-${index}`} className="property__image-wrapper">
                  <img className="property__image" src={image} onError={onImageError} alt={`${title} — ${index + 1}`} />
                </div>
              ))}
            </div>
          </div>
          <div className="property__container container">
            <div className="property__wrapper">
              {isPremium && (
                <div className="property__mark">
                  <span>Premium</span>
                </div>
              )}
              <div className="property__name-wrapper">
                <h1 className="property__name">{title}</h1>
                <Bookmark id={id} isActive={isFavorite} place="property" />
              </div>
              {isAuthor && (
                <div className="property__controls">
                  <Link
                    to={`${AppRoute.Property}/${id}${AppRoute.Edit}`}
                    className="property__edit-link"
                  >
                    Edit
                  </Link>
                  <button
                    className="property__delete-button"
                    type="button"
                    onClick={handleDeleteClick}
                  >
                    Delete
                  </button>
                </div>
              )}
              <div className="property__rating rating">
                <div className="property__stars rating__stars">
                  <span style={{ width: getStarsWidth(rating) }} />
                  <span className="visually-hidden">Rating</span>
                </div>
                <span className="property__rating-value rating__value">
                  {rating}
                </span>
              </div>
              <ul className="property__features">
                <li className="property__feature property__feature--entire">
                  {capitalize(type)}
                </li>
                <li className="property__feature property__feature--bedrooms">
                  {bedrooms} {pluralize('Bedroom', bedrooms)}
                </li>
                <li className="property__feature property__feature--adults">
                  Max {maxAdults} {pluralize('adult', maxAdults)}
                </li>
              </ul>
              <div className="property__price">
                <b className="property__price-value">€{price}</b>
                <span className="property__price-text">&nbsp;night</span>
              </div>
              <div className="property__inside">
                <h2 className="property__inside-title">What&apos;s inside</h2>
                {goods.length > 0 && (
                  <ul className="property__inside-list">
                    {goods.map((good) => (
                      <li key={good} className="property__inside-item">
                        {good}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="property__host">
                <h2 className="property__host-title">Meet the host</h2>
                <div className="property__host-user user">
                  <div
                    className={`property__avatar-wrapper${
                      host.type === 'pro' ? ' property__avatar-wrapper--pro' : ''
                    } user__avatar-wrapper`}
                  >
                    <img
                      className="property__avatar user__avatar"
                      src={avatarUrl(host.avatarUrl)}
                      onError={onAvatarError}
                      width={74}
                      height={74}
                      alt={host.name}
                    />
                  </div>
                  <span className="property__user-name">{host.name}</span>
                  {host.type === 'pro' && (
                    <span className="property__user-status">Pro</span>
                  )}
                </div>
                <div className="property__description">
                  <p className="property__text">{description}</p>
                </div>
              </div>
              <ReviewList
                key={id}
                count={offer.commentsCount}
                reviews={comments}
                isAuthorized={isAuthorized}
                onSubmit={handleFormSubmit}
                submitStatus={commentStatus}
              />
            </div>
          </div>
          <Map
            city={city}
            locations={locations}
            activeOffer={id}
            place="property"
          />
        </section>
        {relatedOffers.length > 0 && <div className="container">
          <section className="near-places places">
            <h2 className="near-places__title">
              Premium offers
            </h2>
            <div className="near-places__list places__list">
              {relatedOffers.map((premiumOffer) => (
                <Card
                  key={premiumOffer.id}
                  {...premiumOffer}
                  classPrefix="near-places"
                />
              ))}
            </div>
          </section>
        </div>}
      </main>
    </div>
  );
};

export default Property;
