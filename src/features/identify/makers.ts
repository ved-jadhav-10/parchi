/** Drug makers as their names are typed or printed on a bill. A maker's name alone is no medicine. */
export const MAKERS: ReadonlySet<string> = new Set(
  ('abbott ajanta alem alembic alkem aristo bayer cadila cipla emcure eris fdc glen glenmark gsk hetero indoco intas ipca ' +
    'leeford lupin macleods mankind medley merck micro mylan natco novartis pfizer sanofi sun systopic torrent unichem usv ' +
    'wockhardt zydus').split(' '),
)
