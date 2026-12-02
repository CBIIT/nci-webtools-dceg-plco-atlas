import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import clonedeep from 'lodash.clonedeep';
import { RootContext } from './root-context';
import { getStore } from './services/store';
import App from './components/app';
import './index.scss';
import 'font-awesome/css/font-awesome.min.css';

getStore().then(store => {
  // disconnect initialState from store state
  const initialState = clonedeep(store.getState());

  createRoot(document.getElementById('root')).render(
    <RootContext.Provider value={{
      // always return new references
      getInitialState: _ => clonedeep(initialState)
    }}>
      <Provider store={store}>
        <App />
      </Provider>
    </RootContext.Provider>
  );
})

