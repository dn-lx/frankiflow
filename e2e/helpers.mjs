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
async function openingFinished(page) {
  await page.waitForFunction(() => {
    const site = document.querySelector('#site');
    return !site.inert && !document.documentElement.classList.contains('will-intro');
  }, null, { timeout: 20_000 });
}

export { blockExternalNetwork, openingFinished };
