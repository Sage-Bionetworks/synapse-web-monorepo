import { useEffect } from 'react'
import { useInView } from 'react-intersection-observer'

export type FetchNextPageWhenInViewOptions = {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  fetchNextPage: () => unknown
}

/**
 * Loads an infinite query's next page whenever the element given the returned `ref` (a sentinel after the list) is in
 * view.
 */
export function useFetchNextPageWhenInView({
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: FetchNextPageWhenInViewOptions) {
  const { ref, inView } = useInView()

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage()
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage])

  return ref
}
