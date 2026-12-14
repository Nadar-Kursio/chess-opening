-- Recall's daily round: how many moves the learner means to recall a day (null: everything due),
-- and which answers were given in Recall, so what is left of today's round can be counted. Answers
-- graded by other sessions (a drill, a sparring game) keep the default and don't use up the round.
alter table user_settings add column recall_round smallint default 20 check (recall_round in (10, 20, 40));
alter table review_log add column from_recall boolean not null default false;
