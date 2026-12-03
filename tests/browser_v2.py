"""Run on a local Chrome/Chromium installation that allows localhost. Uses a disposable demo server."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,time
base=os.environ.get('BASE_URL','http://127.0.0.1:3199')
out=Path(os.environ.get('SCREENSHOT_DIR','screenshots-v2'));out.mkdir(exist_ok=True)
with sync_playwright() as p:
    args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or ('/usr/bin/chromium' if os.path.exists('/usr/bin/chromium') else None),headless=True,args=args)
    page=b.new_page(viewport={'width':1280,'height':800});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base);page.wait_for_function('window.marketwalkWorld && document.querySelectorAll(".product-card").length===64',timeout=20000)
    page.locator('#enter').click();page.wait_for_timeout(400)
    assert page.evaluate('marketwalkWorld.pos.z')>21
    page.screenshot(path=str(out/'01-exterior.png'))
    # Walk in using real inputs; then inspect scene at preselected review coordinates.
    page.keyboard.down('w');page.wait_for_timeout(3300);page.keyboard.up('w');assert page.evaluate('marketwalkWorld.pos.z')<21
    page.locator('#take-trolley').click();page.screenshot(path=str(out/'02-trolley.png'))
    for name,x,z,yaw in [('entrance',0,23,0),('interior',0,16,0),('biscuits',12,-9,0),('beverages',-12,-1,0),('produce',-12,-9,0),('refrigerators',12,7,0)]:
        page.evaluate('([x,z,yaw])=>Object.assign(marketwalkWorld.pos,{x,z,yaw,pitch:-.05})',[x,z,yaw]);page.wait_for_timeout(300);page.screenshot(path=str(out/(name+'.png')))
    page.keyboard.press('c');page.screenshot(path=str(out/'third-person.png'));page.keyboard.press('c')
    for q in ['performance','balanced','high','ultra','extreme','cinematic']:
        page.evaluate('(q)=>marketwalkWorld.quality=q',q);page.wait_for_timeout(1000);page.screenshot(path=str(out/(q+'.png')));print(q, page.evaluate('marketwalkWorld.fps'))
    second=b.new_page();second.goto(base);second.wait_for_function('window.marketwalkWorld');second.locator('#enter').click();page.wait_for_function('marketwalkWorld.peers.length>0',timeout=10000);page.screenshot(path=str(out/'connected-shopper.png'));second.close()
    page.locator('#search').fill('Whole Milk');page.locator('.result').first.click();page.locator('[data-action=pick]').click();assert page.locator('#cart-count').inner_text()=='1'
    page.evaluate('Object.assign(marketwalkWorld.pos,{x:6,z:15,yaw:0,pitch:0})');page.locator('#checkout-short').click();page.wait_for_selector('#finish-billing');page.locator('.unload').first.click();page.wait_for_timeout(500);page.screenshot(path=str(out/'manual-scan.png'));page.wait_for_function('!document.querySelector("#finish-billing").disabled');page.locator('#finish-billing').click()
    page.locator('#register-toggle').click();page.locator('[name=name]').fill('Demo Shopper');page.locator('[name=email]').fill(f'shopper{int(time.time())}@example.test');page.locator('[name=password]').fill('testpass123');page.locator('#login-submit').click();page.wait_for_selector('#checkout-form');page.locator('[value=pickup]').check();page.locator('#place-order').click();page.wait_for_selector('text=Order placed!');assert page.locator('#cart-count').inner_text()=='0'
    page.screenshot(path=str(out/'order-confirmation.png'));assert not errors,errors
    b.close()
