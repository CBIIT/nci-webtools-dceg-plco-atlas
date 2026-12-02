import React from 'react';
import { createStore } from 'redux';
import { Provider } from 'react-redux';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { rootReducer } from '../../../services/reducers';
import { ErrorModal } from './error-modal';

describe('ErrorModal Module', function() {
  test('displays the error message and dismisses it on Close', async () => {
    const errorState = { visible: true, message: 'Sample Message' };
    const store = createStore(rootReducer, { error: errorState });

    // render error modal using provided store
    render(
      <Provider store={store}>
        <ErrorModal />
      </Provider>
    );

    // expect error modal to be visible
    expect(screen.getByTestId('ErrorModal')).toBeVisible();

    // expect error modal to contain supplied message
    expect(screen.getByTestId('ErrorModalMessage')).toHaveTextContent(
      errorState.message
    );
    fireEvent.click(screen.getByText('Close', { selector: 'button' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    );
  });
});
