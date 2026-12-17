// Smoke tests for the actual portfolio markup at real viewport widths.
// Run: npm install --no-save playwright && npx playwright install chromium
// Then: python3 -m http.server 4173 & node tests/responsive-smoke.mjs
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const widths=[320,375,390,430,700,768,820,980,1024,1100,1280];
const origin=process.env.TEST_URL||"http://127.0.0.1:4173/";
const errors=[];
await mkdir("responsive-test-shots",{recursive:true});
const browser=await chromium.launch({headless:true});
try{
for(const width of widths){
  const height=width<=430?812:width<=820?1024:820;
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:width<=430,hasTouch:width<=430});
  const page=await context.newPage();
  const pageErrors=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto(origin,{waitUntil:"domcontentloaded",timeout:30000});
  await page.waitForSelector(".project-card");
  const info=await page.evaluate(()=>{
    const sel=s=>document.querySelector(s);
    const w=window.innerWidth, doc=document.documentElement;
    const rect=s=>{const el=sel(s);if(!el)return null;const b=el.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}};
    const nav=sel(".nav"), menu=sel(".menu-toggle"), grid=sel(".project-grid"), hero=sel(".hero-grid");
    return {
      viewport:w, scrollWidth:doc.scrollWidth, bodyWidth:document.body.scrollWidth,
      header:rect(".site-header"), brand:rect(".brand"), menu:rect(".menu-toggle"),
      hero:rect(".hero-grid"), portrait:rect(".portrait-frame"),
      project:rect(".project-grid"), contact:rect(".contact-form"),
      menuVisible:!!menu && getComputedStyle(menu).display!=="none",
      navVisible:!!nav && getComputedStyle(nav).display!=="none",
      projectColumns:getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean).length,
      heroColumns:getComputedStyle(hero).gridTemplateColumns.split(/\s+/).filter(Boolean).length
    };
  });
  const fail=message=>errors.push(width+"px: "+message);
  if(info.scrollWidth>width+2||info.bodyWidth>width+2)fail("Horizontal overflow: document="+info.scrollWidth+", body="+info.bodyWidth);
  if(!info.header||!info.hero||!info.project||!info.contact)fail("Required section not rendered");
  if(info.hero?.right>width+2||info.hero?.left< -2)fail("Hero outside viewport");
  if(info.contact?.right>width+2)fail("Contact form outside viewport");
  if(width<=1100){
    if(!info.menuVisible)fail("Compact menu is hidden");
    await page.locator(".menu-toggle").click();
    const expanded=await page.locator(".menu-toggle").getAttribute("aria-expanded");
    const visible=await page.locator(".nav").isVisible();
    if(expanded!=="true"||!visible)fail("Hamburger menu does not open");
    await page.keyboard.press("Escape");
    if((await page.locator(".menu-toggle").getAttribute("aria-expanded"))!=="false")fail("Escape does not close menu");
  } else {
    if(info.menuVisible||!info.navVisible)fail("Desktop navigation incorrect");
  }
  if(width<=980 && info.heroColumns!==1)fail("Hero is not single-column on tablet/mobile");
  if(width<=700 && info.projectColumns!==1)fail("Project cards not single-column on mobile");
  if(width>700 && width<=980 && info.projectColumns!==2)fail("Project cards not two columns on tablet");
  const filter=page.locator('.filter[data-filter="com"]');
  await filter.click();
  const shown=await page.locator('.project-card:not([hidden])').count();
  if(shown!==5)fail("Communication filter shows "+shown+" projects, expected 5");
  await page.locator('.filter[data-filter="all"]').click();
  await page.locator(".project-proof").first().click();
  const dialogOpen=await page.locator(".proof-dialog").evaluate(el=>el.open);
  if(!dialogOpen)fail("Image preview dialog did not open");
  await page.locator(".proof-dialog-close").click();
  if(await page.locator(".proof-dialog").evaluate(el=>el.open))fail("Image preview dialog did not close");

  // A page can have no layout overflow yet still move sideways with an
  // elastic touch gesture on iOS Safari. Check the actual page boundary
  // controls in addition to the dimensions and interactions above.
  const horizontal=await page.evaluate(()=>{
    const htmlStyle=getComputedStyle(document.documentElement);
    const bodyStyle=getComputedStyle(document.body);
    return {
      htmlX:htmlStyle.overflowX,
      bodyX:bodyStyle.overflowX,
      htmlOverscrollX:htmlStyle.overscrollBehaviorX,
      bodyOverscrollX:bodyStyle.overscrollBehaviorX,
      touchAction:bodyStyle.touchAction,
      supportsClip:CSS.supports("overflow-x","clip")
    };
  });
  const expectedOverflow=horizontal.supportsClip?"clip":"hidden";
  if(horizontal.htmlX!==expectedOverflow||horizontal.bodyX!==expectedOverflow){
    fail("Horizontal root clipping missing: "+JSON.stringify(horizontal));
  }
  if(!horizontal.touchAction.includes("pan-y")||!horizontal.touchAction.includes("pinch-zoom")){
    fail("Vertical-only touch gesture not configured: "+horizontal.touchAction);
  }
  if(horizontal.htmlOverscrollX!=="none"||horizontal.bodyOverscrollX!=="none"){
    fail("Horizontal rubber-band overscroll not disabled");
  }
  // Verify a horizontal wheel gesture cannot offset the document.
  await page.mouse.move(Math.min(width-15,60),Math.min(height-15,150));
  await page.mouse.wheel(350,0);
  await page.waitForTimeout(100);
  if(Math.abs(await page.evaluate(()=>window.scrollX))>1){
    fail("Horizontal wheel gesture moved the document");
  }
  // No regression: the user must still be able to scroll vertically.
  await page.evaluate(()=>window.scrollTo({top:300,behavior:"instant"}));
  if(await page.evaluate(()=>window.scrollY)<150){
    fail("Vertical scrolling no longer works");
  }
  await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));

  if(pageErrors.length)fail("JavaScript errors: "+pageErrors.join("; "));
  if([390,768,820,1024].includes(width))await page.screenshot({path:"responsive-test-shots/portfolio-"+width+".png",fullPage:true});
  console.log(JSON.stringify({width,overflow:info.scrollWidth>width+2,navCompact:info.menuVisible,projectColumns:info.projectColumns,heroColumns:info.heroColumns,contactWithinViewport:info.contact?.right<=width+2}));
  await context.close();
}
}finally{await browser.close()}
if(errors.length){
  console.error("\nResponsive test failures:\n"+errors.join("\n"));
  process.exitCode=1;
}else console.log("PASS: all viewport and interaction smoke checks");
