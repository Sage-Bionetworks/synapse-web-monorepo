/**
 * The `getNextPageParam` of an offset-paged infinite query whose pages hold up to `pageSize` results: the next page's
 * offset, or none after a short page, which is the last one.
 */
export function getNextOffsetPageParam(pageSize: number) {
  return (
    lastPage: { results?: readonly unknown[] },
    _allPages: unknown,
    lastPageParam: number,
  ): number | undefined =>
    (lastPage.results?.length ?? 0) < pageSize
      ? undefined
      : lastPageParam + pageSize
}
