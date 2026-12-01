import noop from 'lodash-es/noop'
import {
  createContext,
  PropsWithChildren,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react'

type GlobalIsEditingContextType = {
  /** If true, the user is editing a resource and should be presented with a warning before navigating away or performing
   * some other action that will destroy the unsaved changes */
  isEditing: boolean
  /** Function to set the editing state. This should be called when the user starts or stops editing a resource */
  setIsEditing: (value: boolean) => void
}

const GlobalIsEditingContext = createContext<GlobalIsEditingContextType>({
  isEditing: false,
  setIsEditing: noop,
})

type UnsubscribeFn = () => void
type SubscribeFn = (callback: () => void) => UnsubscribeFn
export type IsEditingStore = {
  subscribe: SubscribeFn
  getSnapshot: () => boolean
  setIsEditing: (value: boolean) => void
}
/** An editing state kept in memory, for hosts that don't track it themselves. */
export function createIsEditingStore(initialValue = false): IsEditingStore {
  let isEditing = initialValue
  const listeners = new Set<() => void>()
  return {
    subscribe: listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => isEditing,
    setIsEditing: value => {
      if (value !== isEditing) {
        isEditing = value
        listeners.forEach(listener => listener())
      }
    },
  }
}

type GlobalIsEditingContextProviderProps = PropsWithChildren<IsEditingStore>

const IsEditingStoreContext = createContext<IsEditingStore | null>(null)

/**
 * Provider for context that tracks whether the user is currently editing a resource, to be used to prevent the user from
 * navigating away before changes are saved.
 *
 * This context provider does not itself implement the logic to prevent navigation, but provides an interface for
 * synchronizing with the editing state tracked in the application.
 */
export function GlobalIsEditingContextProvider(
  props: GlobalIsEditingContextProviderProps,
) {
  const { subscribe, getSnapshot, setIsEditing, children } = props

  const isEditing = useSyncExternalStore(subscribe, getSnapshot, () => false)
  const contextValue = useMemo(
    () => ({ isEditing, setIsEditing }),
    [isEditing, setIsEditing],
  )
  const store = useMemo(
    () => ({ subscribe, getSnapshot, setIsEditing }),
    [subscribe, getSnapshot, setIsEditing],
  )

  return (
    <IsEditingStoreContext.Provider value={store}>
      <GlobalIsEditingContext.Provider value={contextValue}>
        {children}
      </GlobalIsEditingContext.Provider>
    </IsEditingStoreContext.Provider>
  )
}

/**
 * Hook to access the global editing context so the application can prevent navigation away from a page if a resource is being edited.
 */
export function useGlobalIsEditingContext(): GlobalIsEditingContextType {
  const context = useContext(GlobalIsEditingContext)
  if (context === undefined) {
    console.warn(
      'useGlobalIsEditingContext should be used within a GlobalIsEditingContextProvider. Editing state will not be tracked!',
    )
    return {
      isEditing: false,
      setIsEditing: () => {
        console.warn(
          'setIsEditing called outside of a GlobalIsEditingContextProvider. Editing state will not be tracked!',
        )
      },
    }
  }
  return context
}

/**
 * The store behind the global editing context, for code that must read the editing state at the moment something
 * happens (e.g. when a navigation starts) rather than as of the last render. Null outside a provider.
 */
export function useIsEditingStore(): IsEditingStore | null {
  return useContext(IsEditingStoreContext)
}
