import { expect, test } from '@playwright/test';
import { blockExternalNetwork } from './helpers.mjs';

async function listen(page){
  await blockExternalNetwork(page);
  const sent=[];
  await page.route('**/api/analytics',route=>{sent.push(route.request().postDataJSON());return route.fulfill({status:204})});
  return sent;
}

test('a visit reports the page, time, areas and clicks, but nothing that is typed',async({page})=>{
  const sent=await listen(page);
  await page.goto('/bueroreinigung-frankfurt/?utm_source=flyer');
  await expect.poll(()=>sent.length).toBe(1);
  expect(sent[0]).toMatchObject({event:'$pageview',pathname:'/bueroreinigung-frankfurt/',campaign:'flyer'});
  await page.locator('#quoteForm [name=customer_name]').click();
  await page.keyboard.type('Erika Beispiel');
  await page.waitForTimeout(2500);
  await page.evaluate(()=>document.querySelector('a[href="/impressum/"]').click());
  await expect.poll(()=>sent.map(x=>x.event)).toEqual(['$pageview','$engagement','$pageview']);
  const visit=sent[1];
  expect(visit.pathname).toBe('/bueroreinigung-frankfurt/');
  expect(visit.seconds).toBeGreaterThan(0);
  expect(visit.areas.kontakt).toBeGreaterThan(0);
  expect(visit.clicks.map(x=>x[0])).toEqual(['kontakt']);
  expect(JSON.stringify(sent)).not.toContain('Erika');
});

test('own visits and visitors who do not want tracking are not counted',async({page})=>{
  const sent=await listen(page);
  await page.addInitScript(()=>localStorage.setItem('frankiflow-no-statistics','1'));
  await page.goto('/');await page.waitForTimeout(1200);
  expect(sent).toEqual([]);
});
