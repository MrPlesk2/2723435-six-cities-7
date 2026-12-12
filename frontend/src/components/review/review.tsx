import type { Comment } from '../../types/types';

import { avatarUrl, formatDate, getStarsWidth, onAvatarError } from '../../utils';

const Review = ({ text, publishedAt, rating, author }: Comment) => {

  return (
    <li className="reviews__item">
      <div className="reviews__user user">
        <div className="reviews__avatar-wrapper user__avatar-wrapper">
          <img className="reviews__avatar user__avatar" src={avatarUrl(author.avatarUrl)} onError={onAvatarError} width={54} height={54} alt={author.name} />
        </div>
        <span className="reviews__user-name">
          {author.name}
        </span>
      </div>
      <div className="reviews__info">
        <div className="reviews__rating rating">
          <div className="reviews__stars rating__stars">
            <span
              style={{
                width: getStarsWidth(rating)
              }}
            />
            <span className="visually-hidden">Rating</span>
          </div>
        </div>
        <p className="reviews__text">
          {text}
        </p>
        <time className="reviews__time" dateTime={publishedAt}>{formatDate(publishedAt)}</time>
      </div>
    </li>
  );
};

export default Review;
