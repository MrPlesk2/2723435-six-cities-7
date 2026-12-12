import { createSlice } from '@reduxjs/toolkit';

import type { SiteData } from '../../types/state';
import { MAX_COMMENTS, StoreSlice, SubmitStatus } from '../../const';
import {
  deleteOffer, editOffer, fetchOffers, fetchOffer, fetchOfferLocation, fetchPremiumOffers, fetchComments,
  postComment, postFavorite, fetchFavoriteOffers, logoutUser, sessionExpired,
} from '../action';

const initialState: SiteData = {
  offers: [],
  locations: {},
  isOffersLoading: false,
  offer: null,
  isOfferLoading: false,
  favoriteOffers: [],
  isFavoriteOffersLoading: false,
  premiumOffers: [],
  comments: [],
  commentStatus: SubmitStatus.Still,
};

export const siteData = createSlice({
  name: StoreSlice.SiteData,
  initialState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(fetchOffers.pending, (state) => {
        state.isOffersLoading = true;
      })
      .addCase(fetchOffers.fulfilled, (state, action) => {
        state.offers = action.payload;
        state.isOffersLoading = false;
      })
      .addCase(fetchOffers.rejected, (state) => {
        state.isOffersLoading = false;
      })
      .addCase(fetchFavoriteOffers.pending, (state) => {
        state.isFavoriteOffersLoading = true;
      })
      .addCase(fetchFavoriteOffers.fulfilled, (state, action) => {
        state.favoriteOffers = action.payload;
        state.isFavoriteOffersLoading = false;
      })
      .addCase(fetchFavoriteOffers.rejected, (state) => {
        state.isFavoriteOffersLoading = false;
      })
      .addCase(fetchOffer.pending, (state, action) => {
        if (state.offer?.id !== action.meta.arg) {
          state.offer = null;
          state.premiumOffers = [];
          state.comments = [];
          state.commentStatus = SubmitStatus.Still;
        }
        state.isOfferLoading = true;
      })
      .addCase(fetchOfferLocation.fulfilled, (state, action) => {
        state.locations[action.meta.arg] = action.payload;
      })
      .addCase(fetchOffer.fulfilled, (state, action) => {
        state.offer = action.payload;
        state.locations[action.payload.id] = action.payload.location;
        state.favoriteOffers = state.favoriteOffers.map((item) => item.id === action.payload.id ? action.payload : item);
        state.isOfferLoading = false;
      })
      .addCase(fetchOffer.rejected, (state) => {
        state.isOfferLoading = false;
      })
      .addCase(fetchPremiumOffers.fulfilled, (state, action) => {
        state.premiumOffers = action.payload;
      })
      .addCase(fetchComments.fulfilled, (state, action) => {
        state.comments = action.payload;
      })
      .addCase(postComment.pending, (state) => {
        state.commentStatus = SubmitStatus.Pending;
      })
      .addCase(postComment.fulfilled, (state, action) => {
        if (state.offer?.id !== action.meta.arg.id) {
          return;
        }
        state.comments = [action.payload, ...state.comments.filter(({id}) => id !== action.payload.id)].slice(0, MAX_COMMENTS);
        state.commentStatus = SubmitStatus.Fullfilled;
      })
      .addCase(postComment.rejected, (state) => {
        state.commentStatus = SubmitStatus.Rejected;
      })
      .addCase(deleteOffer.fulfilled, (state, action) => {
        state.offer = null;
        delete state.locations[action.meta.arg];
        state.favoriteOffers = state.favoriteOffers.filter(({id}) => id !== action.meta.arg);
      })
      .addCase(editOffer.fulfilled, (state, action) => {
        state.offer = action.payload;
      })
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(sessionExpired, (state) => {
        state.favoriteOffers = [];
        state.offers.forEach((offer) => { offer.isFavorite = false; });
        state.premiumOffers.forEach((offer) => { offer.isFavorite = false; });
        if (state.offer) {
          state.offer.isFavorite = false;
        }
      })
      .addCase(postFavorite.fulfilled, (state, action) => {
        const updatedOffer = action.payload;
        state.offers = state.offers.map((offer) => offer.id === updatedOffer.id ? updatedOffer : offer);

        if (state.offer && state.offer.id === updatedOffer.id) {
          state.offer = updatedOffer;
        }

        state.premiumOffers = state.premiumOffers.map((item) => item.id === updatedOffer.id ? updatedOffer : item);
        state.favoriteOffers = state.favoriteOffers.filter((item) => item.id !== updatedOffer.id);
        if (updatedOffer.isFavorite) {
          state.favoriteOffers.push(updatedOffer);
        }
      });
  }
});
