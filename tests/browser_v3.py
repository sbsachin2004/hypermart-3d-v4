"""Run locally with Playwright and Chrome/Chromium; not executed successfully in managed runtime.
Start the app with a DISPOSABLE DATA_FILE first. BASE_URL defaults to http://127.0.0.1:3199.
"""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,time
base=os.getenv('BASE_URL','http://127.0.0.1:3199');out=Path(os.getenv('SCREENSHOT_DIR','screenshots-v3'));out.mkdir(exist_ok=True)
with sync_playwright() as p:
    exe=os.getenv('CHROMIUM_PATH');b=p.chromium.launch(headless=True,**({'executable_path':exe} if exe else {}))
    page=b.new_page(viewport={'width':1280,'height':800});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base);page.wait_for_function('window.marketwalkWorld && document.querySelectorAll(".product-card").length===64',timeout=30000);page.locator('#enter').click();page.screenshot(path=str(out/'01-spawn.png'))
    page.evaluate('Object.assign(marketwalkWorld.pos,{x:-5.7,z:17,yaw:0,pitch:0})');page.locator('#take-trolley').click();page.wait_for_function('marketwalkWorld.trolley');page.screenshot(path=str(out/'02-trolley.png'))
    for yaw,key in [(0,'s'),(3.141592653589793,'w'),(1.5707963267948966,'a')]:
        page.evaluate('(yaw)=>Object.assign(marketwalkWorld.pos,{x:0,z:18.85,yaw,pitch:0})',yaw);page.keyboard.down(key);page.wait_for_timeout(1200);page.keyboard.up(key);assert page.evaluate('marketwalkWorld.pos.z<=19.05')
    page.evaluate('Object.assign(marketwalkWorld.pos,{x:-5.7,z:17,yaw:0,pitch:0})');page.locator('#take-trolley').click();page.wait_for_function('!marketwalkWorld.trolley');assert page.evaluate('marketwalkWorld.canMove(0,22)');page.evaluate('Object.assign(marketwalkWorld.pos,{x:0,z:22,yaw:0,pitch:0})');page.screenshot(path=str(out/'03-exit-without-trolley.png'))
    page.evaluate('Object.assign(marketwalkWorld.pos,{x:-5.7,z:17,yaw:0,pitch:0})');page.locator('#take-trolley').click();page.wait_for_function('marketwalkWorld.trolley');page.locator('#search').fill('Whole Milk');page.locator('.result').first.click();page.locator('[data-action=pick]').click();assert page.locator('#cart-count').inner_text()=='1'
    page.locator('#take-trolley').click();page.wait_for_selector('text=Abandon items and return trolley');page.locator('[data-action=close]').last.click();assert page.locator('#cart-count').inner_text()=='1'
    page.evaluate('Object.assign(marketwalkWorld.pos,{x:6,z:15,yaw:0,pitch:0})');page.locator('#checkout-short').click();page.wait_for_selector('#finish-billing');assert page.evaluate('document.querySelector("#overlay").hidden && getComputedStyle(document.querySelector("#overlay")).backdropFilter==="none"');page.screenshot(path=str(out/'04-sharp-billing.png'))
    page.locator('.unload').first.click();page.wait_for_timeout(650);page.screenshot(path=str(out/'05-scanning.png'));page.wait_for_function('!document.querySelector("#finish-billing").disabled');page.locator('#finish-billing').click();page.locator('#register-toggle').click();page.locator('[name=name]').fill('Demo Shopper');page.locator('[name=email]').fill(f'v3-{int(time.time())}@example.test');page.locator('[name=password]').fill('testpass123');page.locator('#login-submit').click();page.wait_for_selector('#checkout-form');page.locator('[value=pickup]').check();page.locator('#place-order').click();page.wait_for_selector('text=Order placed!');assert page.locator('#cart-count').inner_text()=='0'
    page.locator('[data-action=close]').last.click();page.evaluate('Object.assign(marketwalkWorld.pos,{x:-5.7,z:17,yaw:0,pitch:0})');page.locator('#take-trolley').click();page.wait_for_function('!marketwalkWorld.trolley');page.screenshot(path=str(out/'06-return-after-order.png'))
    for q in ['performance','balanced','high','ultra','extreme','cinematic']:
        page.evaluate('(q)=>marketwalkWorld.quality=q',q);page.wait_for_timeout(1200);print(q,page.evaluate('marketwalkWorld.fps'));page.screenshot(path=str(out/(q+'.png')))
    peer=b.new_page();peer.goto(base);peer.wait_for_function('window.marketwalkWorld');peer.locator('#enter').click();page.wait_for_function('marketwalkWorld.peers.length>0');peer.close()
    page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(out/'mobile.png'));assert not errors,errors;b.close()
