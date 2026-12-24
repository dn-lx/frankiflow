import { test, expect } from '@playwright/test';
import { blockExternalNetwork } from './helpers.mjs';

const widths=[375,390,430,768,1024,1440];

async function pageGeometry(page){
  return page.evaluate(()=>{
    const root=document.documentElement;
    const viewportWidth=root.clientWidth;
    const visible=[...document.querySelectorAll('body *')].filter(el=>{
      const s=getComputedStyle(el);
      const r=el.getBoundingClientRect();
      return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0;
    });
    const offenders=visible.map(el=>{
      const r=el.getBoundingClientRect();
      return {tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className:'',left:r.left,right:r.right,width:r.width};
    }).filter(x=>x.left < -2 || x.right > viewportWidth + 2);
    return {clientWidth:viewportWidth,scrollWidth:root.scrollWidth,offenders:offenders.slice(0,25)};
  });
}

for(const width of widths){
  test(`homepage has no responsive overflow or collision at ${width}px`,async({page})=>{
    await blockExternalNetwork(page);
    await page.setViewportSize({width,height:width<=430?844:900});
    await page.goto('/',{waitUntil:'domcontentloaded'});

    const geometry=await pageGeometry(page);
    expect(geometry.scrollWidth,JSON.stringify(geometry.offenders,null,2)).toBeLessThanOrEqual(geometry.clientWidth+1);

    const heading=await page.locator('.opening h1').boundingBox();
    expect(heading.x).toBeGreaterThanOrEqual(0);
    expect(heading.x+heading.width).toBeLessThanOrEqual(width+1);

    const menu=page.locator('header.mast:not(.bar) [data-action="menu"]');
    if(await menu.isVisible()){
      const menuBox=await menu.boundingBox();
      expect(menuBox.width).toBeGreaterThanOrEqual(44);
      expect(menuBox.height).toBeGreaterThanOrEqual(44);
    }else{
      await expect(page.locator('header.mast:not(.bar) nav')).toBeVisible();
    }
    await expect(page.locator('header.mast:not(.bar) .langs')).toBeVisible();
  });

  test(`calculator has no responsive overflow at ${width}px and always shows a price`,async({page})=>{
    await blockExternalNetwork(page);
    await page.setViewportSize({width,height:width<=430?844:900});
    await page.goto('/calculator/',{waitUntil:'load'});
    await page.locator('#areaSqm').fill('180');

    const geometry=await pageGeometry(page);
    expect(geometry.scrollWidth,JSON.stringify(geometry.offenders,null,2)).toBeLessThanOrEqual(geometry.clientWidth+1);

    const bar=page.locator('#mobilePriceBar');
    if(width<=900){
      await expect(bar).toBeVisible();
      const box=await bar.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x+box.width).toBeLessThanOrEqual(width+1);
      await expect(page.locator('#mobileMonthPrice')).toHaveText(/\d/);
    }else{
      await expect(page.locator('#result')).toBeInViewport();
    }
  });
}
