from pathlib import Path
from playwright.sync_api import sync_playwright
path=Path('/mnt/data/MnemoWorld_V18/MnemoWorld_V18_MnemoDuel_Demo.html')
with sync_playwright() as p:
 b=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']); page=b.new_page(viewport={'width':1440,'height':950});errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
 page.set_content(path.read_text(),wait_until='load');page.locator('[data-action="start"]').click()
 for card_id, typ in [('security-4','cloze'),('security-5','choice'),('security-image','image')]:
  # Force example into hand with sufficient resources; tests the actual click + answer flow of each quiz type.
  page.evaluate('''(id)=>{ game.hand=[id];game.drawPile=game.drawPile.filter(x=>x!==id);game.mana=8;game.maxMana=8;game.allies=[];draw(); }''',card_id)
  page.locator(f'[data-action="challenge"][data-id="{card_id}"]').click()
  if typ=='cloze':
   page.locator('[data-gap="0"]').fill('AES');page.locator('[data-gap="1"]').fill('128')
  elif typ=='choice':
   page.locator('[data-choice="1"]').click()
  elif typ=='image':
   element=page.locator('[data-action="spot"]'); rect=element.bounding_box();page.mouse.click(rect['x']+rect['width']*.5,rect['y']+rect['height']*.48)
  page.locator('[data-action="check"]').click()
  assert page.locator('[data-action="success"]').count()==1,(typ,page.locator('.duel-answer').inner_text())
  page.locator('[data-action="success"]').click()
  state=page.evaluate('window.__mnemoDuelDemo.getState()')
  assert state['correct']>=1 and len(state['allies'])==1
  print('FORMAT_OK',typ,card_id,state['correct'])
 print('ERRORS',errs[:5]);assert not errs;b.close()
