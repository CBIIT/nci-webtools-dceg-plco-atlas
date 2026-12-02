// Exercise the actual browser bundle without live PLCO data or external requests.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { gzipSync, gunzipSync } from 'node:zlib';
import puppeteer from 'puppeteer-core';

const base = new URL(process.env.BASE || 'http://localhost:3000/');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local build');
assert.ok(base.pathname.endsWith('/'), 'Include the trailing slash on the application path');
const trait = { id: 17, name: 'height', display_name: 'Height', type: 'continuous', import_date: '2021-08-01' };
const variant = {
  id: 42, variant_id: 42, phenotype_id: 17, snp: 'rs123', chromosome: 1, position: 100,
  p_value: 0.000001, p_value_nlog: 6, allele_effect: 'G', allele_non_effect: 'A',
  allele_effect_frequency: 0.25, beta: 1.25, beta_ci_95_low: 1, beta_ci_95_high: 1.5, n: 300
};
const fixtures = {
  phenotypes: [trait],
  metadata: [{ phenotype_id: 17, chromosome: 'all', sex: 'all', ancestry: 'european', count: 1, lambda_gc: 1.02 }],
  variants: { count: 1, data: [variant] },
  ranges: [{ id: 1, chromosome: '1', position_abs_min: 0, position_abs_max: 1000 }],
  summary: { columns: ['chromosome', 'position_abs', 'p_value_nlog'], data: [[1, 100, 6], [1, 200, 3]] },
  points: { columns: ['id', 'p_value_nlog_expected', 'p_value_nlog'], data: [[42, 3, 6], [43, 1, 2]] }
};
const tsv = 'snp\tp_value\nrs123\t0.000001\n';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
});
const downloads = await mkdtemp(join(tmpdir(), 'gwas-smoke-'));
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  const cdp = await browser.target().createCDPSession();
  const downloadIds = new Map();
  const completed = new Set();
  cdp.on('Browser.downloadWillBegin', ({ suggestedFilename, guid }) => downloadIds.set(suggestedFilename, guid));
  cdp.on('Browser.downloadProgress', ({ guid, state }) => {
    if (state === 'completed') completed.add(guid);
  });
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allowAndName', downloadPath: downloads, eventsEnabled: true });
  await page.evaluateOnNewDocument(() => { window._satellite = { pageBottom() {} }; });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    if (['blob:', 'data:'].includes(url.protocol)) return request.continue();
    if (url.origin !== base.origin) return request.abort();
    if (url.pathname === base.pathname + 'downloads/height.tsv.gz') {
      return request.respond({ contentType: 'application/gzip', body: gzipSync(tsv) });
    }
    if (!url.pathname.startsWith(base.pathname + 'web/')) return request.continue();
    const resource = url.pathname.split('/').pop();
    const data = resource === 'config'
      ? { downloadRoot: base.pathname + 'downloads/', exportRowLimit: 1000 }
      : fixtures[resource];
    if (!data) errors.push(`Unexpected fixture request: ${url.pathname}`);
    return request.respond({ status: data ? 200 : 404, contentType: 'application/json', body: JSON.stringify(data ?? {}) });
  });
  async function clickText(text) {
    const button = await page.waitForFunction(text => [...document.querySelectorAll('button,a')].find(
      el => el.textContent.trim() === text && el.getBoundingClientRect().width
    ), {}, text);
    await button.asElement().click();
  }
  async function downloaded(name) {
    for (let i = 0; i < 50; i++) {
      const guid = downloadIds.get(name);
      if (completed.has(guid)) return readFile(join(downloads, guid));
      await delay(100);
    }
    throw new Error(`Missing download: ${name}`);
  }
  await page.goto(`${base}#/gwas/lookup`);
  await page.waitForSelector('#lookup-form-variant');
  await page.click('#checkbox-select-all');
  await page.type('#lookup-form-variant', 'rs123');
  await clickText('Submit');
  await page.waitForFunction(() => document.querySelector('tbody')?.innerText.includes('rs123'));
  await clickText('Export CSV');
  assert.match((await downloaded('variant_lookup.csv')).toString(), /rs123/);
  console.log('PASS lookup: result row and CSV containing rs123');

  await page.goto(`${base}#/gwas/summary`);
  await page.waitForSelector('#summary-results-stratification-0');
  await page.click('#checkbox-select-all');
  await page.select('#summary-results-stratification-0', 'european__all');
  await clickText('Submit');
  await page.waitForFunction(() => document.querySelector('.tab-pane.active canvas') &&
    document.querySelector('.tab-pane.active tbody')?.innerText.includes('rs123'));
  await clickText('Q-Q Plot');
  await page.waitForFunction(() => [...document.querySelectorAll('.tab-pane.active .js-plotly-plot')]
    .some(plot => plot.data?.some(trace => trace.mode === 'markers' && trace.y[0] === 6)));
  console.log('PASS summary: result row, Manhattan canvas, Plotly Q-Q association trace');

  await page.goto(`${base}#/downloads`);
  await page.waitForFunction(() => document.body.innerText.includes('Please select phenotypes to download'));
  await page.click('#checkbox-select-all');
  await clickText('Submit');
  await page.waitForSelector('a[download][href$="height.tsv.gz"]');
  assert.equal(gunzipSync(await downloaded('height.tsv.gz')).toString(), tsv);
  console.log('PASS download: fallback link and decompressed fixture TSV');
  await page.goto(`${base}#/api-access`);
  await page.waitForSelector('.swagger-ui .opblock');
  assert.deepEqual(errors, []);
  console.log('PASS Swagger operations; no uncaught application errors');
} finally {
  await browser.close();
  await rm(downloads, { recursive: true, force: true });
}
