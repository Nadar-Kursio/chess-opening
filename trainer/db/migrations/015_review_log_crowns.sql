-- Crowns read a learner's answers move by move (moveHistories in src/lib/cards.ts): every row for the
-- learner, or for one course, in position order. This index hands them over in that order without a
-- sort, and with the rating included the query is answered mostly from the index.
create index if not exists review_log_crowns_idx on review_log (user_id, opening_id, position_key, reviewed_at) include (rating);
