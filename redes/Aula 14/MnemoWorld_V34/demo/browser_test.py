from playwright.sync_api import sync_playwright
from pathlib import Path
url=(Path('/mnt/data/MnemoWorld_V17_Demo.html')).as_uri()
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':960},device_scale_factor=1)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content(Path('/mnt/data/MnemoWorld_V17_Demo.html').read_text(),wait_until='load',timeout=25000)
    page.wait_for_timeout(2800)
    print('TITLE',page.title())
    print('GUARDIANS',page.locator('#guardians').inner_text())
    print('SOIL',page.locator('#soil').inner_text())
    page.screenshot(path='/mnt/data/MnemoWorld_V17/preview_initial.png',full_page=True)
    print('ERRORS',errors[:6])
    browser.close()
