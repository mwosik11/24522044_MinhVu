import { useEffect, useReducer } from 'react'
import { appReducer, initialState } from './appReducer.js'
import { AppDispatchContext, AppStateContext } from './contexts.js'

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState)

  // Sync the theme to <html data-theme> — the only legitimate side effect of the provider.
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme
  }, [state.theme])

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppStateContext.Provider>
  )
}