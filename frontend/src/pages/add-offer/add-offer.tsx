import type { OfferFormData } from '../../types/types';
import OfferForm from '../../components/offer-form/offer-form';
import { useAppDispatch, useAppSelector } from '../../hooks';
import { getCity } from '../../store/site-process/selectors';
import { postOffer } from '../../store/action';

const emptyOffer = {
  title: '',
  description: '',
  previewImage: '',
  images: [],
  isPremium: false,
  type: 'apartment' as const,
  bedrooms: 1,
  maxAdults: 1,
  price: 100,
  goods: [],
};

const AddOffer = (): JSX.Element | null => {
  const dispatch = useAppDispatch();

  const city = useAppSelector(getCity);
  const handleFormSubmit = async (offerData: OfferFormData) => {
    await dispatch(postOffer({ ...offerData, city: offerData.city.name, publishedAt: new Date().toISOString() }));
  };

  return (
    <main className="page__main">
      <div className="container">
        <section>
          <h1>Add new offer</h1>
          <OfferForm offer={{...emptyOffer, city, location: city.location}} onSubmit={handleFormSubmit} />
        </section>
      </div>
    </main>
  );
};

export default AddOffer;
