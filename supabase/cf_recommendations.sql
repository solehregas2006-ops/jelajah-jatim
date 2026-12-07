-- User based Collaborative Filtering over real public.user_ratings rows.
-- Run in the Supabase SQL Editor as the project owner.
-- The RPC never returns another user's ID or raw rating rows. RLS stays enabled.

create or replace function public.cf_user_recommendations(p_limit integer default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_user_count bigint := 0;
  v_rating_count bigint := 0;
  v_own_rating_count bigint := 0;
  v_own_mean numeric := 0;
  v_prediction_count bigint := 0;
  v_predictions jsonb := '[]'::jsonb;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'Login diperlukan untuk rekomendasi CF.';
  end if;

  select count(distinct r.user_id), count(*)
    into v_user_count, v_rating_count
    from public.user_ratings as r;

  select count(*), coalesce(avg(r.rating), 3)
    into v_own_rating_count, v_own_mean
    from public.user_ratings as r
   where r.user_id = v_user_id;

  if v_user_count < 5 or v_rating_count < 20 then
    return pg_catalog.jsonb_build_object(
      'active', false,
      'reason', 'Rating belum cukup untuk CF: dibutuhkan minimal 5 pengguna dan 20 rating tersimpan.',
      'user_count', v_user_count,
      'rating_count', v_rating_count,
      'predictions', '[]'::jsonb
    );
  end if;

  if v_own_rating_count < 3 then
    return pg_catalog.jsonb_build_object(
      'active', false,
      'reason', 'Beri rating minimal pada 3 destinasi agar CF dapat membandingkan pola ratingmu.',
      'user_count', v_user_count,
      'rating_count', v_rating_count,
      'predictions', '[]'::jsonb
    );
  end if;

  with own_ratings as (
    select r.destination_id, r.rating::numeric as rating
      from public.user_ratings as r
     where r.user_id = v_user_id
  ), co_ratings as (
    select other.user_id as neighbor_id,
           own.destination_id,
           own.rating as own_rating,
           other.rating::numeric as neighbor_rating
      from own_ratings as own
      join public.user_ratings as other
        on other.destination_id = own.destination_id
       and other.user_id <> v_user_id
  ), overlap_means as (
    select c.neighbor_id,
           count(*) as overlap_count,
           avg(c.own_rating) as own_overlap_mean,
           avg(c.neighbor_rating) as neighbor_overlap_mean
      from co_ratings as c
     group by c.neighbor_id
    having count(*) >= 3
  ), similarities as (
    select c.neighbor_id,
           (sum((c.own_rating - m.own_overlap_mean) * (c.neighbor_rating - m.neighbor_overlap_mean)) /
            nullif(sqrt(sum(pg_catalog.power(c.own_rating - m.own_overlap_mean, 2)) *
                         sum(pg_catalog.power(c.neighbor_rating - m.neighbor_overlap_mean, 2))), 0))::numeric as similarity
      from co_ratings as c
      join overlap_means as m on m.neighbor_id = c.neighbor_id
     group by c.neighbor_id
  ), user_means as (
    select r.user_id, avg(r.rating)::numeric as mean_rating
      from public.user_ratings as r
     group by r.user_id
  ), useful_neighbors as (
    select s.neighbor_id, s.similarity, um.mean_rating
      from similarities as s
      join user_means as um on um.user_id = s.neighbor_id
     where s.similarity >= 0.10
  ), candidate_votes as (
    select r.destination_id,
           count(distinct r.user_id) as neighbor_count,
           sum(n.similarity * (r.rating::numeric - n.mean_rating)) /
             nullif(sum(pg_catalog.abs(n.similarity)), 0) as deviation
      from useful_neighbors as n
      join public.user_ratings as r on r.user_id = n.neighbor_id
      left join own_ratings as own on own.destination_id = r.destination_id
     where own.destination_id is null
     group by r.destination_id
    having count(distinct r.user_id) >= 2
  ), ranked_predictions as (
    select c.destination_id,
           least(5::numeric, greatest(1::numeric, v_own_mean + c.deviation)) as predicted_rating,
           c.neighbor_count
      from candidate_votes as c
     where c.deviation is not null
  ), limited_predictions as (
    select p.destination_id, p.predicted_rating, p.neighbor_count
      from ranked_predictions as p
     order by p.predicted_rating desc, p.neighbor_count desc, p.destination_id
     limit v_limit
  )
  select count(*), coalesce(
           pg_catalog.jsonb_agg(
             pg_catalog.jsonb_build_object(
               'destination_id', p.destination_id,
               'predicted_rating', round(p.predicted_rating, 3),
               'neighbor_count', p.neighbor_count
             ) order by p.predicted_rating desc, p.neighbor_count desc, p.destination_id
           ), '[]'::jsonb
         )
    into v_prediction_count, v_predictions
    from limited_predictions as p;

  if v_prediction_count = 0 then
    return pg_catalog.jsonb_build_object(
      'active', false,
      'reason', 'Belum ada tetangga dengan pola rating yang cukup mirip untuk memprediksi destinasi lain.',
      'user_count', v_user_count,
      'rating_count', v_rating_count,
      'predictions', '[]'::jsonb
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'active', true,
    'reason', 'CF aktif memakai prediksi rating dari pola pengguna Supabase yang relevan.',
    'user_count', v_user_count,
    'rating_count', v_rating_count,
    'predictions', v_predictions
  );
end;
$function$;

revoke all on function public.cf_user_recommendations(integer) from public, anon, authenticated;
grant execute on function public.cf_user_recommendations(integer) to authenticated;

comment on function public.cf_user_recommendations(integer) is
  'Returns only current-user CF predictions computed server-side from user_ratings; no other user IDs or raw ratings are exposed.';
