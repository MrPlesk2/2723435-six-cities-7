import type { SortName } from '../../types/types';

import { useEffect, useState } from 'react';
import { fetchOffers, fetchOfferLocation } from '../../store/action';
import { getIsAuthorized } from '../../store/user-process/selectors';

import { useAppDispatch, useAppSelector } from '../../hooks';
import { setSorting } from '../../store/site-process/site-process';
import Card from '../card/card';
import Map from '../map/map';
import SortingList from '../sorting-list/sorting-list';
import Spinner from '../spinner/spinner';
import { getCity, getSorting } from '../../store/site-process/selectors';
import { getIsOffersLoading, getLocations, selectOffers } from '../../store/site-data/selectors';
import CardListEmpty from '../card-list-empty/card-list-empty';

const CardList = (): JSX.Element => {
  const dispatch = useAppDispatch();
  const activeSorting = useAppSelector(getSorting);
  const activeCity = useAppSelector(getCity);
  const isOffersLoading = useAppSelector(getIsOffersLoading);
  const offers = useAppSelector(selectOffers);
  const isAuthorized = useAppSelector(getIsAuthorized);
  const [activeOffer, setActiveOffer] = useState<string | null>(null);
  const locations = useAppSelector(getLocations);
  const selectedId = activeOffer || offers[0]?.id;

  useEffect(() => {
    if (!isOffersLoading && selectedId && !locations[selectedId]) {
      const timer = window.setTimeout(() => dispatch(fetchOfferLocation(selectedId)), 150);
      return () => window.clearTimeout(timer);
    }
  }, [dispatch, selectedId, locations, isOffersLoading]);

  useEffect(() => {
    const request = dispatch(fetchOffers());
    return () => request.abort();
  }, [dispatch, isAuthorized]);

  const isEmpty = offers.length === 0;

  const handleCardMouseEnter = (id: string) => {
    setActiveOffer(id);
  };

  const handleCardMouseLeave = () => {
    setActiveOffer(null);
  };

  const onSortingChange = (name: SortName) => {
    dispatch(setSorting(name));
  };

  if (isOffersLoading) {
    return <Spinner />;
  }

  return (
    <div className={`cities__places-container container${isEmpty ? ' cities__places-container page__main--index-empty' : ''}`}>
      {isEmpty ? <CardListEmpty city={activeCity.name} /> : (
        <section className="cities__places places">
          <h2 className="visually-hidden">Places</h2>
          <b className="places__found">{offers.length} {offers.length === 1 ? 'place' : 'places'} to stay in {activeCity.name}</b>
          <SortingList onChange={onSortingChange} activeSorting={activeSorting} />
          <div className="cities__places-list places__list tabs__content">
            {offers.map((offer) => (
              <Card
                key={offer.id}
                {...offer}
                onMouseEnter={handleCardMouseEnter}
                onMouseLeave={handleCardMouseLeave}
              />
            ))}
          </div>
        </section>)}
      <div className="cities__right-section">
        {!isEmpty && <Map
          locations={offers.filter(({id}) => locations[id]).map(({id}) => ({ id, ...locations[id] }))}
          city={activeCity}
          activeOffer={activeOffer}
        />}
      </div>
    </div>
  );
};

export default CardList;
