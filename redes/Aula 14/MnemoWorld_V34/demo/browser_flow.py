from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':960},device_scale_factor=1)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(Path('/mnt/data/MnemoWorld_V17_Demo.html').read_text(),wait_until='load',timeout=30000)
    page.wait_for_timeout(800)
    for xy in [(22,22),(27,27),(22,27),(27,22)]:
        point=page.evaluate('''([x,y])=>{let c=canvas.getBoundingClientRect(),pos=toWorld(x,y);return {x:c.left+c.width/2+(pos.x-g.camera.x)*g.camera.zoom,y:c.top+c.height/2+(pos.y-g.camera.y)*g.camera.zoom}}''',list(xy))
        page.mouse.click(point['x'],point['y']);page.wait_for_timeout(160)
        print('PLANT',xy,'leaves',page.locator('#leaves').inner_text(),'message',page.locator('#message').inner_text())
    page.wait_for_timeout(5600)
    print('GUARDIANS_AFTER',page.locator('#guardians').inner_text(),'SOIL',page.locator('#soil').inner_text())
    page.screenshot(path='/mnt/data/MnemoWorld_V17/preview_community.png',full_page=True)
    page.locator('#start').click()
    page.wait_for_timeout(2200)
    print('INVADERS',page.locator('#enemies').inner_text(),'GUARDIANS',page.locator('#guardians').inner_text())
    page.screenshot(path='/mnt/data/MnemoWorld_V17/preview_battle.png',full_page=True)
    print('ERRORS',errors[:5]);browser.close()
