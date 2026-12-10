from pathlib import Path
from playwright.sync_api import sync_playwright
path=Path('/mnt/data/MnemoWorld_V18/MnemoWorld_V18_MnemoDuel_Demo.html')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
    page=browser.new_page(viewport={'width':1440,'height':1050},device_scale_factor=1)
    errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
    page.set_content(path.read_text(),wait_until='load',timeout=30000)
    assert page.get_by_text('MnemoDuel').count()>=1
    page.screenshot(path='/mnt/data/MnemoWorld_V18/preview_lobby.png',full_page=True)
    page.locator('[data-action="start"]').click()
    state=page.evaluate('window.__mnemoDuelDemo.getState()')
    print('INITIAL', {'hand':state['hand'],'mana':state['mana'],'drawPile':len(state['drawPile'])})
    assert len(state['hand'])==4
    # Basic miss by choosing basic card from hand. Choice and cloze if basic unavailable, use objective.
    basic_id=next((id for id in state['hand'] if next(c for c in page.evaluate('window.__mnemoDuelDemo.cardList') if c['id']==id).get('format','basic')=='basic' and page.evaluate('(id)=>DuelEngine.canChallenge(window.__mnemoDuelDemo.getState(),id).ok',id)),None)
    if basic_id:
        page.locator(f'[data-action="challenge"][data-id="{basic_id}"]').click()
        page.locator('[data-action="check"]').click()
        assert page.locator('[data-action="fail"]').count()>=1
        page.locator('[data-action="fail"]').click()
        missed=page.evaluate('window.__mnemoDuelDemo.getState()')
        print('WRONG', {'returned':missed['returned'],'drawPileLast':missed['drawPile'][-1]})
        assert missed['returned']==1 and missed['drawPile'][-1]==basic_id
    else:
        print('No basic card initial, skipping wrong via basic')
    # Start a fresh game and force pass via basic format
    page.locator('[data-action="exit"]').click()
    page.locator('[data-action="start"]').click()
    state=page.evaluate('window.__mnemoDuelDemo.getState()')
    available=next((id for id in state['hand'] if next(c for c in page.evaluate('window.__mnemoDuelDemo.cardList') if c['id']==id).get('format','basic')=='basic' and page.evaluate('(id)=>DuelEngine.canChallenge(window.__mnemoDuelDemo.getState(),id).ok',id)),None)
    if available:
        page.locator(f'[data-action="challenge"][data-id="{available}"]').click()
        page.locator('[data-action="check"]').click()
        page.locator('[data-action="success"]').click()
        result=page.evaluate('window.__mnemoDuelDemo.getState()')
        print('CORRECT',{'summons':len(result['allies']),'correct':result['correct']})
        assert result['correct']==1 and len(result['allies'])==1
    page.screenshot(path='/mnt/data/MnemoWorld_V18/preview_battle.png',full_page=True)
    page.locator('[data-action="turn"]').click()
    result=page.evaluate('window.__mnemoDuelDemo.getState()')
    assert result['turn']==2
    print('END_TURN',{'turn':result['turn'],'enemyHp':result['enemyHp'],'playerHp':result['playerHp']})
    print('ERRORS',errs[:5]); assert not errs
    browser.close()
