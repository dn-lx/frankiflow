async function blockExternalNetwork(page) {
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
      await route.continue();
    } else {
      await route.abort();
    }
  });
}

// The home page is inert while its opening animation plays; a visitor can only use it afterwards.
// Where the browser blocks sound, the opening first waits for a click on "Eintreten".
async function openingFinished(page) {
  await page.waitForFunction(() => {
    if (document.documentElement.classList.contains('will-intro')) return false;
    const enter = document.querySelector('#arrival:not([hidden]) .enter:not([hidden])');
    if (enter) enter.click();
    return enter || !document.querySelector('#site').inert || !document.querySelector('#arrival .enter');
  }, null, { timeout: 20_000 });
  await page.waitForFunction(() => {
    const site = document.querySelector('#site');
    return !site.inert && !document.documentElement.classList.contains('will-intro');
  }, null, { timeout: 20_000 });
}

export { blockExternalNetwork, openingFinished };
