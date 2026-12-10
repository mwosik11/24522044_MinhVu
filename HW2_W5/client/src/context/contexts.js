import { createContext } from 'react'

// Two separate contexts: components that only need dispatch do NOT re-render when state changes.
export const AppStateContext = createContext(null)
export const AppDispatchContext = createContext(null)