from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1]
h=(r/'MnemoDuel_Arena_Demo.html').read_text()
with sync_playwright() as w:
 b=w.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 p=b.new_page(viewport={'width':1500,'height':970},device_scale_factor=1)
 p.on('console', lambda m: print('CONSOLE',m.type,m.text[:150]) if m.type=='error' else None)
 errors=[]
 p.on('pageerror', lambda e: errors.append(str(e)))
 p.set_default_timeout(8000)
 p.set_content(h, wait_until='domcontentloaded')
 p.locator('[data-arena="open"]').click()
 for i in range(31):
  if p.locator('[data-arena="bonus-pick"]').count():
   p.locator('[data-arena="bonus-pick"]').first.click()
  p.locator('[data-arena="pick"]').nth(i%3).click()
 if p.locator('[data-arena="bonus-pick"]').count():p.locator('[data-arena="bonus-pick"]').first.click()
 print('CREATED',p.evaluate('Object.keys(__mnemoArena.state.drafts.all.picks).length'))
 assert p.locator('[data-collection-all]').count()==1
 p.locator('[data-collection-all]').click()
 assert p.locator('.md27-show-question').count()==31
 p.locator('[data-collection-all]').click()
 p.locator('[data-arena="prepare-battle"]').first.click()
 assert p.locator('[data-battle-card]').count()==31
 p.locator('[data-arena="select-30"]').click()
 assert p.locator('[data-battle-card]:checked').count()==30
 assert p.evaluate('__mnemoArena.state.battleChoices.size')==30
 p.screenshot(path=str(r/'preview_v29_selection.png'))
 # checkbox deselect and manually select the unselected one
 last_id=p.locator('[data-battle-card]:not(:checked)').last.get_attribute('data-battle-card')
 first_id=p.locator('[data-battle-card]:checked').first.get_attribute('data-battle-card')
 p.locator(f'[data-battle-card="{first_id}"]').uncheck()
 p.locator(f'[data-battle-card="{last_id}"]').check()
 assert p.evaluate('__mnemoArena.state.battleChoices.size')==30
 p.locator('[data-arena="start-battle"]').click()
 assert p.evaluate('Object.keys(__mnemoArena.state.game.allCards).length')==30
 p.wait_for_timeout(1000)
 p.screenshot(path=str(r/'preview_v29_battle.png'))
 first=p.locator('[data-card]').first
 id=first.get_attribute('data-card')
 # hover between two card centers multiple times and verify stable single hover
 mids=p.evaluate("""() => [...document.querySelectorAll('[data-card]')].slice(0,2).map(x=>{const r=x.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*.7}})""")
 # pointer movement (overlapping cards) should never produce 2 hovered
 for item in mids+mids[::-1]:
  p.mouse.move(item['x'],item['y']);p.wait_for_timeout(100)
  assert p.locator('.card.hovering').count()<=1
 # right-click and hold then release
 p.locator('[data-card]').first.hover(force=True)
 r0=p.locator('[data-card]').first.bounding_box()
 x=r0['x']+r0['width']/2;y=r0['y']+r0['height']/2
 p.mouse.move(x,y)
 p.mouse.down(button='right')
 assert p.evaluate('!!__mnemoArena.state.heldCard')
 assert p.locator('.md27-flipped').count()==1
 p.screenshot(path=str(r/'preview_v29_verso.png'))
 p.mouse.up(button='right')
 assert not p.evaluate('!!__mnemoArena.state.heldCard')
 assert p.locator('.md27-flipped').count()==0
 p.locator('[data-hand-all]').click()
 assert p.locator('[data-card].md27-flipped').count()==p.locator('[data-card]').count()
 p.locator('[data-hand-all]').click()
 assert p.locator('[data-card].md27-flipped').count()==0
 # force a cheap minion and run basic flashcard quiz
 p.evaluate("""()=>{const s=__mnemoArena.state;const g=s.game;const id=g.hand[0];const c=g.allCards[id];c.format='basic';Object.assign(c.arenaCard,{kind:'minion',cost:1,attack:2,hp:4,effect:'none',effectText:'Sem efeito extra.'});g.mana=8;g.maxMana=8;}""")
 p.evaluate('render()')
 p.wait_for_timeout(100)
 # choose position by clicking the hand first and clicking exact slot, use JS direct trusted click avoiding card overlap
 cid=p.evaluate('__mnemoArena.state.game.hand[0]')
 p.evaluate('(cid)=>challengeCard(cid)',cid)
 p.locator('[data-slot-index="4"]').click(force=True)
 assert p.locator('#checkQuiz').count()==1
 p.locator('#checkQuiz').click()
 assert p.locator('[data-grade]').count()==4
 p.screenshot(path=str(r/'preview_v29_rating.png'))
 mana=p.evaluate('__mnemoArena.state.game.mana')
 p.locator('[data-grade="hard"]').click()
 assert p.evaluate('__mnemoArena.state.game.allies.some(u=>u.slot===4)')
 assert p.evaluate('__mnemoArena.state.game.returned')==0
 assert p.evaluate('__mnemoArena.state.game.mana')==mana-1
 print('HARD_GOOD',cid,mana)
 p.screenshot(path=str(r/'preview_v29_rating_done.png'))
 # wrong on second cheap basic card, verifying the sting
 p.evaluate("""()=>{const s=__mnemoArena.state;const id=s.game.hand[0];const c=s.game.allCards[id];c.format='basic';Object.assign(c.arenaCard,{kind:'minion',cost:1,attack:2,hp:4,effect:'none',effectText:''});s.game.mana=8;}""")
 p.evaluate('render()')
 wrongid=p.evaluate('__mnemoArena.state.game.hand[0]')
 p.evaluate('(id)=>challengeCard(id)',wrongid)
 p.locator('[data-slot-index="3"]').click(force=True)
 p.locator('#checkQuiz').click()
 p.locator('[data-grade="again"]').click()
 assert p.evaluate('__mnemoArena.state.game.returned')==1
 assert p.evaluate('__mnemoArena.state.game.mana')==7
 assert not p.evaluate('__mnemoArena.state.game.allies.some(u=>u.slot===3)')
 assert p.evaluate('(id)=>__mnemoArena.state.game.drawPile.includes(id)',wrongid)
 print('ERROR_STING_OK')
 p.evaluate('()=>{__mnemoArena.state.game=null;__mnemoArena.state.battleSetup=false;render()}')
 p.locator('[data-arena="prepare-battle"]').first.click()
 assert p.locator('[data-battle-card]').count()==30
 print('DUE_FILTER_OK')
 print('DONE errors',errors)
 assert not errors,errors
 b.close()
