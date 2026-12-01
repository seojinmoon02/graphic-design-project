import { test, expect } from '@playwright/test';

test('exhibition respects the requested dimensions and renders each camera view', async ({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'첫 번째 공간.'})).toBeVisible();
 await expect(page.locator('.exh-layout-version')).toHaveText('REV.04 · A2 포스터 3장 · 아이콘 카드 9개');
 const canvas=page.locator('.exh-canvas canvas');await expect(canvas).toBeVisible();
 await expect(page.locator('.exh-error')).toHaveCount(0);
 await expect(page.locator('.exh-canvas')).toHaveAttribute('data-desk','1000,750,800');
 await expect(page.locator('.exh-canvas')).toHaveAttribute('data-room','2000,1200,2400');
 const measured=await page.evaluate(async()=>{
  const path='/src/exhibition/scene.ts';const {layout,ROOM}=await import(path);
  const plan=layout({width:1000,depth:750,height:800});
  return {room:ROOM,center:plan.center,gap:plan.gap,frames:plan.frames,cards:plan.cards,posterMargin:plan.posterMargin};
 });
 expect(measured.room).toEqual({width:2,depth:1.2,height:2.4});
 expect(measured.center).toBeCloseTo(1.6,6);expect(measured.gap).toBeCloseTo(.080,6);
 expect(measured.frames).toHaveLength(3);
 expect(measured.frames.map((f:{size:string})=>f.size)).toEqual(['A2','A2','A2']);
 expect(measured.frames.map((f:{width:number;height:number})=>[f.width,f.height])).toEqual([[.420,.594],[.420,.594],[.420,.594]]);
 expect(measured.frames.map((f:{x:number})=>f.x)).toEqual([-.5,0,.5]);
 expect(measured.posterMargin).toBeCloseTo(.29,6);
 for(const f of measured.frames){expect(f.y).toBeCloseTo(1.6,6);expect(f.y-f.height/2).toBeGreaterThan(.8);expect(f.y+f.height/2).toBeLessThan(2.4);}
 expect(measured.cards).toHaveLength(9);
 const onPoster=measured.cards.filter((c:{target:string})=>c.target==='poster');
 const onWall=measured.cards.filter((c:{target:string})=>c.target==='wall');
 expect(onPoster).toHaveLength(3);expect(onWall).toHaveLength(6);
 for(const c of measured.cards){expect([c.width,c.height,c.depth]).toEqual([.05,.05,.001]);expect(c.y).toBeCloseTo(1.6,6);expect(Math.abs(c.x)+c.width/2).toBeLessThan(1);}
 for(const c of onPoster){const poster=measured.frames[c.poster-1];expect(c.x).toBe(poster.x);expect(c.y).toBe(poster.y);expect(c.z-c.depth/2).toBeCloseTo(poster.z+poster.depth/2,7);}
 for(const c of onWall){expect(c.z-c.depth/2).toBeCloseTo(-.6,7);}
 expect(onWall[0].x-onWall[0].width/2+1).toBeCloseTo(.05,7);
 expect(onWall[1].x-onWall[0].x-.05).toBeCloseTo(.03,7);
 expect(measured.frames[0].x-.21-(onWall[2].x+.025)).toBeCloseTo(.03,7);
 await expect(page.locator('.exh-canvas')).toHaveAttribute('data-frame-count','3');
 await expect(page.locator('.exh-canvas')).toHaveAttribute('data-card-count','9');
 await expect(page.locator('canvas[data-cards="9"]')).toHaveCount(1);
 await expect(page.locator('.exh-frame-diagram>span')).toHaveCount(3);
 const perspective=await canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL());
 await page.getByRole('button',{name:'정면도',exact:true}).click();
 await expect.poll(()=>canvas.evaluate((c:HTMLCanvasElement)=>c.toDataURL())).not.toBe(perspective);
 await page.screenshot({path:'/tmp/exhibition-front.png',fullPage:true});
 await page.getByRole('button',{name:'평면도',exact:true}).click();
 await expect(page.getByRole('button',{name:'평면도',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'입체도',exact:true}).click();
 await page.getByLabel('책상 높이',{exact:true}).fill('900');
 await expect(page.locator('.exh-canvas')).toHaveAttribute('data-frame-center','1650');
 await page.getByLabel('책상 높이',{exact:true}).fill('800');
 const download=page.waitForEvent('download');await page.getByRole('button',{name:/현재 계획도 저장/}).click();
 expect((await download).suggestedFilename()).toBe('exhibition-plan-perspective.png');
 await page.screenshot({path:'/tmp/exhibition-perspective.png',fullPage:true});
 expect(errors).toEqual([]);
});

test('exhibition fits mobile and retains the previous motion work',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.locator('.exh-canvas canvas')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await page.screenshot({path:'/tmp/exhibition-mobile.png',fullPage:true});
 await page.getByRole('link',{name:'모션 그래픽'}).click();
 await expect(page.locator('.motion-app')).toBeVisible();
});

test('poster and icon images apply independently and persist after reload',async({page})=>{
 await page.goto('/');
 const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d')!;ctx.fillStyle='#fa3737';ctx.fillRect(0,0,64,64);return c.toDataURL().split(',')[1];});
 const file={name:'art.png',mimeType:'image/png',buffer:Buffer.from(image,'base64')};
 const beforeUpload=await page.locator('.exh-canvas canvas').evaluate((c:HTMLCanvasElement)=>c.toDataURL());
 await page.getByLabel('포스터 또는 아이콘 이미지 파일').setInputFiles(file);
 await expect(page.getByRole('status')).toContainText('저장했습니다');
 await expect.poll(()=>page.locator('.exh-canvas canvas').evaluate((c:HTMLCanvasElement)=>c.toDataURL())).not.toBe(beforeUpload);
 await expect(page.getByRole('button',{name:'선택한 이미지 지우기'})).toBeVisible();
 await page.getByLabel('이미지 적용 대상').selectOption('card-4');
 await expect(page.getByRole('button',{name:'선택한 이미지 지우기'})).toHaveCount(0);
 await page.getByLabel('포스터 또는 아이콘 이미지 파일').setInputFiles(file);
 await expect(page.locator('.exh-section-title').filter({hasText:'이미지 적용'})).toContainText('2/12');
 await page.reload();
 await expect(page.locator('.exh-section-title').filter({hasText:'이미지 적용'})).toContainText('2/12');
 await expect(page.locator('.exh-error')).toHaveCount(0);
});

test('the exhibition remains visible when browser storage is denied',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{Object.defineProperty(IDBFactory.prototype,'open',{value(){throw new DOMException('Storage denied','SecurityError');}});});
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'첫 번째 공간.'})).toBeVisible();
 await expect(page.locator('.exh-canvas canvas[data-cards="9"]')).toBeVisible();
 expect(errors).toEqual([]);
});
