import { useReducer } from 'react'
import { appReducer, initialState } from './appReducer.js'
import { AppDispatchContext, AppStateContext } from './contexts.js'

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState)

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppStateContext.Provider>
  )
}