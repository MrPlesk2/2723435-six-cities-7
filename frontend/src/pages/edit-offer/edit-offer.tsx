import { Navigate, useParams } from 'react-router-dom';
import { useEffect } from 'react';

import Spinner from '../../components/spinner/spinner';
import OfferForm from '../../components/offer-form/offer-form';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { editOffer, fetchOffer } from '../../store/action';
import { getIsOfferLoading, getOffer } from '../../store/site-data/selectors';
import type { OfferFormData } from '../../types/types';
import { getUser } from '../../store/user-process/selectors';
import { AppRoute } from '../../const';

const EditOffer = (): JSX.Element | null => {
  const { id } = useParams();
  const dispatch = useAppDispatch();
  const isOfferLoading = useAppSelector(getIsOfferLoading);
  const offer = useAppSelector(getOffer);
  const user = useAppSelector(getUser);

  useEffect(() => {
    if (id) {
      const request = dispatch(fetchOffer(id));
      return () => request.abort();
    }
  }, [id, dispatch]);

  if (isOfferLoading) {
    return <Spinner />;
  }

  if (!offer || offer.id !== id) {
    return null;
  }

  if (offer.author.id !== user?.id) {
    return <Navigate to={`${AppRoute.Property}/${id}`} replace />;
  }

  const handleFormSubmit = async (offerData: OfferFormData) => {
    await dispatch(editOffer({ id: offer.id, changes: { ...offerData, city: offerData.city.name } }));
  };

  return (
    <main className="page__main">
      <div className="container">
        <section>
          <h1>Edit offer</h1>
          <OfferForm offer={offer} onSubmit={handleFormSubmit} />
        </section>
      </div>
    </main>
  );
};

export default EditOffer;
