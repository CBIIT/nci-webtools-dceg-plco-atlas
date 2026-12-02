import React from 'react';
import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { applyMiddleware, createStore } from 'redux';
import { thunk } from 'redux-thunk';
import { rootReducer } from '../../../services/reducers';
import { getInitialState } from '../../../services/store';
import { VariantLookupSearchCriteria } from '../../pages/gwas/lookup/lookup-search-criteria';

const initialUrl = vi.hoisted(() => {
  const url = window.location.href;
  // The API root is determined when the client first loads.
  window.history.replaceState(null, '', '/exploregwas/#/gwas/lookup');
  return url;
});

describe('ShareLink Module', function() {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', initialUrl);
  });

  test('opens the popover and displays the generated share URL for a lookup', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue({ json: async () => ({ share_id: 'lookup-42' }) });
    vi.stubGlobal('fetch', fetch);
    const state = await getInitialState(true);
    state.variantLookup.submitted = true;
    state.variantLookup.selectedVariant = 'rs123';
    render(
      <Provider store={createStore(rootReducer, state, applyMiddleware(thunk))}>
        <VariantLookupSearchCriteria />
      </Provider>
    );

    const button = screen.getByRole('button', { name: 'Share Link' });
    expect(button).toBeVisible();
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Share link' })).toHaveValue(
        `${window.location.origin}/exploregwas/#/link/lookup-42`
      )
    );
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('/exploregwas/web/share-link');
    expect(JSON.parse(options.body)).toMatchObject({
      route: '/gwas/lookup',
      parameters: { params: { selectedVariant: 'rs123' } }
    });
  });
});
