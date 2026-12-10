from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'MnemoDuel_Arena_Demo.html').read_text()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 p=b.new_page(viewport={'width':1540,'height':960},device_scale_factor=1)
 errors=[]
 p.on('pageerror', lambda e: errors.append(str(e)))
 p.set_default_timeout(5000)
 p.set_content(html,wait_until='domcontentloaded')
 print('INIT',flush=True)
 assert p.locator('[data-arena="classic"]').count()==0
 assert 'Uma pergunta' in p.locator('.mda-intro h1').inner_text()
 p.locator('[data-arena="open"]').click()
 assert p.locator('[data-arena="pick"]').count()==3
 total=p.evaluate("window.__mnemoArena.state.drafts.all.cardIds.length")
 assert total>=100,total
 pending_bonus_count=0
 for i in range(13):
  print('PICK',i,flush=True)
  if p.locator('[data-arena="bonus-pick"]').count():
   assert p.locator('[data-arena="pick"]').count()==0
   assert p.locator('[data-arena="bonus-pick"]').count()==3
   p.locator('[data-arena="bonus-target"]').first.click()
   p.locator('[data-arena="bonus-pick"]').first.click()
   pending_bonus_count+=1
  assert p.locator('[data-arena="pick"]').count()==3,(i,p.locator('.mda-scroll').inner_text()[-400:])
  p.locator('[data-arena="pick"]').nth(i%3).click()
  assert p.locator('.mda-collection-item').count()==i+1
 if p.locator('[data-arena="bonus-pick"]').count():p.locator('[data-arena="bonus-pick"]').first.click();pending_bonus_count+=1
 assert pending_bonus_count>=1
 assert p.evaluate('window.__mnemoArena.state.drafts.all.version')==3
 assert p.evaluate('Object.keys(window.__mnemoArena.state.drafts.all.picks).length')==13
 assert p.locator('[data-arena="play"]').is_enabled()
 p.locator('[data-flip-collection]').first.click()
 assert p.locator('.md27-show-question').count()==1
 assert p.locator('.md27-collection-question').first.inner_text()
 p.locator('[data-flip-collection]').first.click()
 print('COLLECTION SCREENSHOT',flush=True)
 p.screenshot(path=str(root/'preview_v28_collection.png'))
 print('PLAY',flush=True)
 p.locator('[data-arena="play"]').click()
 assert p.locator('[data-card]').count()==4
 assert p.evaluate('Object.keys(window.__mnemoArena.state.game.allCards).length')==13
 print('BATTLE',flush=True)
 p.wait_for_timeout(190)
 assert p.locator('.md27-draw-ghost').count()>0,'draw animation missing'
 p.wait_for_timeout(1100)
 assert p.locator('.md27-draw-ghost').count()==0
 p.screenshot(path=str(root/'preview_v28_battle.png'))
 first=p.locator('[data-card]').first
 cid=first.get_attribute('data-card')
 print('FLIP',flush=True)
 first.hover(force=True)
 first.locator('[data-flip-id]').click(force=True)
 assert p.locator(f'[data-card="{cid}"].md27-flipped').count()==1
 p.screenshot(path=str(root/'preview_v28_flip.png'))
 first.locator('[data-flip-id]').click(force=True)
 # Force an inexpensive minion into the hand only for the positioning interaction test.
 card_id=p.evaluate('''()=>{const g=window.__mnemoArena.state.game;return g.hand.find(id=>deriveCard(g.allCards[id]).kind==='minion')||Object.keys(g.allCards).find(id=>deriveCard(g.allCards[id]).kind==='minion')}''')
 assert card_id
 p.evaluate('''id=>{const g=window.__mnemoArena.state.game;g.allCards[id].arenaCard.cost=1;const old=g.hand[0];if(!g.hand.includes(id)){g.hand[0]=id;const k=g.drawPile.indexOf(id);if(k>=0)g.drawPile.splice(k,1);g.drawPile.push(old);}render()}''',card_id)
 p.wait_for_timeout(260)
 print('DRAG',flush=True)
 src=p.locator('.hand [data-card="'+card_id+'"]');src.hover(force=True)
 sb=src.bounding_box();target=p.locator('[data-slot-index="4"]');tb=target.bounding_box()
 p.mouse.move(sb['x']+sb['width']*.49,sb['y']+sb['height']*.43);p.mouse.down()
 p.mouse.move(tb['x']+tb['width']/2,tb['y']+tb['height']/2,steps=18);p.mouse.up();p.wait_for_timeout(500)
 assert p.locator('.modal-backdrop').count()==1
 assert p.evaluate('window.__mnemoArena.state.selectedSlot')==4
 print('QUIZ',flush=True)
 p.locator('#checkQuiz').click()
 assert p.locator('#okQuiz').count()==1
 p.locator('#okQuiz').click()
 assert p.evaluate('window.__mnemoArena.state.game.allies[0].slot')==4
 assert p.evaluate('window.__mnemoArena.state.game.maxMana')==1
 p.screenshot(path=str(root/'preview_v28_slot.png'))
 # Leaving the battle and opening the workshop must preserve exact card associations.
 chosen=p.evaluate('JSON.stringify(window.__mnemoArena.state.drafts.all.picks)')
 print('EXIT',flush=True)
 p.locator('#exitBtn').click()
 p.locator('[data-arena="open"]').click()
 assert p.evaluate('JSON.stringify(window.__mnemoArena.state.drafts.all.picks)')==chosen
 assert p.locator('.mda-collection-item').count()==13
 assert not errors,errors
 print('V28_BROWSER_OK',{'totalQuestions':total,'minted':13,'bonusEvents':pending_bonus_count,'animation':True,'flip':True,'slot':4,'errors':errors})
 b.close()
