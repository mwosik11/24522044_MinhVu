// [LAB5][Ex 0.1] Split Context: State and Dispatch are separated so dispatch-only consumers never re-render
import { useEffect, useReducer } from 'react';
import { appReducer, initialState } from './appReducer.js';
import { AppDispatchContext, AppStateContext } from './appContext.js';

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  // DOM side effect lives here, NOT inside the reducer
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
}

