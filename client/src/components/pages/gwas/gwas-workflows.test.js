import React from 'react';
import {
  fireEvent,
  render,
  screen,
  within,
  waitFor
} from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import { thunk } from 'redux-thunk';
import saveAs from 'file-saver';
import { getInitialState } from '../../../services/store';
import { rootReducer } from '../../../services/reducers';
import { drawManhattanPlot, drawQQPlot } from '../../../services/actions';
import { VariantLookup } from './lookup/lookup';
import { Downloads } from '../downloads/downloads';
import { RootContext } from '../../../root-context';

vi.mock('file-saver', () => ({ default: vi.fn() }));

const phenotype = {
  id: 17,
  name: 'height',
  display_name: 'Height',
  type: 'continuous',
  import_date: '2021-08-01'
};
const stratum = { ancestry: 'european', sex: 'all' };

async function setup(element, editState) {
  const state = await getInitialState(true);
  state.phenotypes.tree = [phenotype];
  if (editState) editState(state);
  const store = createStore(rootReducer, state, applyMiddleware(thunk));
  if (element)
    render(
      <RootContext.Provider value={{ getInitialState: () => state }}>
        <Provider store={store}>{element}</Provider>
      </RootContext.Provider>
    );
  return store;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('submits a variant lookup, renders the matching association and exports its raw CSV fields', async () => {
  const fetch = vi.fn().mockResolvedValue({
    json: async () => ({
      data: [
        {
          id: 42,
          variant_id: 42,
          phenotype_id: 17,
          chromosome: 6,
          position: 100,
          snp: 'rs123',
          allele_effect: 'G',
          allele_non_effect: 'A',
          allele_effect_frequency: 0.25,
          p_value: 0.000001,
          beta: 1.25,
          beta_ci_95_low: 1,
          beta_ci_95_high: 1.5,
          n: 300
        }
      ]
    })
  });
  vi.stubGlobal('fetch', fetch);
  await setup(<VariantLookup />, state => {
    state.variantLookup.selectedPhenotypes = [phenotype];
  });
  fireEvent.change(screen.getByLabelText('Variants'), {
    target: { value: 'rs123, chr6:100' }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  const cell = await screen.findByRole('cell', { name: 'rs123' });
  const row = within(cell.closest('tr'));
  expect(row.getByRole('link')).toHaveAttribute(
    'href',
    'https://www.ncbi.nlm.nih.gov/snp/rs123'
  );
  for (const value of [
    'Height',
    'G [0.2500]',
    '1.250 [1.000, 1.5]',
    '1e-6',
    '300'
  ]) {
    expect(row.getByRole('cell', { name: value })).toBeVisible();
  }
  const request = new URL(fetch.mock.calls[0][0], window.location.href);
  expect(request.pathname).toBe('/web/variants');
  expect(Object.fromEntries(request.searchParams)).toEqual({
    phenotype_id: '17',
    sex: 'all',
    ancestry: 'european',
    snp: 'rs123,6:100'
  });
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
  expect(saveAs).toHaveBeenCalledWith(expect.any(Blob), 'variant_lookup.csv');
  const reader = new FileReader();
  const csv = new Promise((resolve, reject) => {
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
  });
  reader.readAsText(saveAs.mock.calls[0][0]);
  const [header, record] = (await csv).split('\n');
  expect(header).toContain('"Phenotype","Variant","Sex","Ancestry"');
  expect(header).toContain('"Assoc. P-Value"');
  expect(record).toContain('"Height","rs123, chr6:100","all","european"');
  expect(record).toContain('"0.000001"');
});

it('builds the QQ reference line and selectable association points from raw columns', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce({
        json: async () => [
          { phenotype_id: 17, ...stratum, lambda_gc: 1.02, count: 300 }
        ]
      })
      .mockResolvedValueOnce({
        json: async () => ({
          columns: ['id', 'p_value_nlog', 'p_value_nlog_expected'],
          data: [
            [42, 6, 3],
            [43, 2, 1]
          ]
        })
      })
  );
  const store = await setup();
  await store.dispatch(
    drawQQPlot({ phenotypes: [phenotype], stratifications: [stratum] })
  );
  const { qqplotData, qqplotLayout, loadingQQPlot } = store.getState().qqPlot;
  expect(loadingQQPlot).toBe(false);
  expect(qqplotLayout.title.text).toContain('1.02');
  expect(qqplotData).toHaveLength(2);
  expect(qqplotData[0]).toMatchObject({ mode: 'lines', x: [0, 3], y: [0, 3] });
  expect(qqplotData[1]).toMatchObject({
    mode: 'markers',
    x: [3, 1],
    y: [6, 2]
  });
  expect(qqplotData[1].customdata[0]).toMatchObject({
    ...stratum,
    phenotypeId: 17,
    variantId: 42,
    p: 0.000001,
    showData: true
  });
});

it('keeps the two strata distinct in a mirrored Manhattan plot', async () => {
  const raw = value => ({
    json: async () => ({
      columns: ['chromosome', 'position', 'p_value_nlog'],
      data: [[6, 100, value]]
    })
  });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(raw(6))
    .mockResolvedValueOnce(raw(4));
  vi.stubGlobal('fetch', fetch);
  const store = await setup();
  await store.dispatch(
    drawManhattanPlot('summary', {
      phenotypes: [phenotype],
      isPairwise: true,
      stratifications: [
        { ...stratum, sex: 'female' },
        { ...stratum, sex: 'male' }
      ]
    })
  );
  const urls = fetch.mock.calls.map(
    ([url]) => new URL(url, window.location.href)
  );
  expect(urls.map(url => url.searchParams.get('sex'))).toEqual([
    'female',
    'male'
  ]);
  const {
    manhattanPlotData,
    manhattanPlotMirroredData
  } = store.getState().manhattanPlot;
  expect(manhattanPlotData.columns).toEqual([
    'chromosome',
    'position',
    'p_value_nlog',
    'index'
  ]);
  expect(manhattanPlotData.data).toEqual([[6, 100, 6, 0]]);
  expect(manhattanPlotMirroredData.data).toEqual([[6, 100, 4, 1]]);
});

it('starts the selected phenotype download and provides the same fallback link', async () => {
  const clicks = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function() {
    clicks.push({ path: this.pathname, filename: this.download });
  });
  await setup(<Downloads />, state => {
    state.downloads = {
      selectedPhenotypes: [phenotype],
      downloadRoot: '/files/'
    };
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
  const link = screen.getByRole('link', { name: 'Height' });
  expect(link).toHaveAttribute('href', '/files/height.tsv.gz');
  expect(link).toHaveAttribute('download');
  await waitFor(() =>
    expect(clicks).toEqual([
      { path: '/files/height.tsv.gz', filename: 'height.tsv.gz' }
    ])
  );
});
