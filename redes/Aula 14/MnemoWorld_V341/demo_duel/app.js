const sample = [
 {id:'security-1',front:'Qual é a principal função do TLS?',back:'Confidencialidade, integridade e autenticação da comunicação.',subject:'Segurança'},
 {id:'security-2',front:'Qual protocolo usa UDP 500 para negociação?',back:'IKE (Internet Key Exchange).',subject:'Segurança'},
 {id:'security-3',front:'Qual algoritmo de hash produz 256 bits?',back:'SHA-256.',subject:'Segurança'},
 {id:'security-4',front:'O {{AES}} usa blocos de {{128}} bits.',back:'AES suporta chaves de 128, 192 e 256 bits.',format:'cloze',subject:'Segurança'},
 {id:'security-5',front:'Qual destes é usado para autorização delegada?',back:'OAuth 2.0 autoriza acesso delegado a recursos.',format:'choice',choices:['SAML','OAuth 2.0','RTP','ARP'],correctIndex:1,subject:'Segurança'},
 {id:'security-6',front:'Qual mecanismo verifica revogação de certificado em tempo real?',back:'OCSP.',subject:'Segurança'},
 {id:'security-7',front:'Qual é a função do salt em hashes de senha?',back:'Tornar hashes únicos, dificultando ataques pré-computados como rainbow tables.',subject:'Segurança'},
 {id:'security-8',front:'Uma assinatura digital é feita com a chave {{privada}} do emissor.',back:'A verificação é feita com a chave pública correspondente.',format:'cloze',subject:'Segurança'},
 {id:'voip-1',front:'Qual protocolo transporta áudio e vídeo no VoIP?',back:'RTP, normalmente sobre UDP.',subject:'VoIP'},
 {id:'voip-2',front:'Qual protocolo envia relatórios de perda e jitter?',back:'RTCP.',subject:'VoIP'},
 {id:'voip-3',front:'Qual é a porta padrão do SIP com TLS?',back:'5061.',subject:'VoIP'},
 {id:'voip-4',front:'O SIP estabelece, modifica e {{encerra}} sessões multimídia.',back:'SIP é sinalização, não transporta a mídia.',format:'cloze',subject:'VoIP'},
 {id:'voip-5',front:'Qual método SIP inicia uma sessão?',back:'INVITE.',format:'choice',choices:['BYE','REGISTER','INVITE','CANCEL'],correctIndex:2,subject:'VoIP'},
 {id:'voip-6',front:'Qual tecnologia de QoS reserva recursos por fluxo?',back:'IntServ (com RSVP).',subject:'VoIP'},
 {id:'voip-7',front:'Qual mecanismo permite rajadas por acumular fichas?',back:'Token Bucket.',format:'choice',choices:['Leaky Bucket','FIFO','Token Bucket','Tail Drop'],correctIndex:2,subject:'VoIP'},
 {id:'security-image',front:'Aponte a região azul que representa o firewall na rede.',back:'O firewall filtra o tráfego entre zonas.',format:'image',image:{dataUrl:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="290" viewBox="0 0 600 290"><rect width="600" height="290" fill="#171d2d"/><rect x="20" y="60" width="170" height="150" rx="18" fill="#324b58" stroke="#7aa6b1" stroke-width="3"/><text x="105" y="145" fill="#d3edf5" font-size="22" text-anchor="middle" font-family="Arial">INTERNET</text><path d="M190 135H242M358 135H410" fill="none" stroke="#c5a778" stroke-width="7"/><rect x="240" y="45" width="120" height="182" rx="13" fill="#3d78a3" stroke="#aadfff" stroke-width="5"/><text x="300" y="125" fill="white" font-size="17" text-anchor="middle" font-family="Arial">FIREWALL</text><text x="300" y="156" fill="white" font-size="25" text-anchor="middle" font-family="Arial">🛡</text><rect x="410" y="60" width="170" height="150" rx="18" fill="#345447" stroke="#9ac1a7" stroke-width="3"/><text x="495" y="145" fill="#daf5e3" font-size="23" text-anchor="middle" font-family="Arial">LAN</text></svg>')},hotspots:[{x:50,y:48,radius:11,label:'Firewall (bloco azul central)'}],subject:'Segurança'},
];
let game=null;let active=null;let quizStage='ask';let quizResult=null;let selectedChoice=null;let selectedSpot=null;let selection='all';let dueOnly=true;let message='';
const $ = q => document.querySelector(q);
const escapeHtml = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const deckCards=()=>sample.filter(c=>selection==='all'||c.subject===selection);
const htmlCard=id=>{
 const c=sample.find(x=>x.id===id);const p=DuelEngine.cardPower(id);const disabled=!DuelEngine.canChallenge(game,id).ok;
 return `<button data-action="challenge" data-id="${escapeHtml(id)}" class="duel-hand-card ${disabled?'disabled':''}" ${disabled?'disabled':''} title="${escapeHtml(disabled?DuelEngine.canChallenge(game,id).reason:'Responder e invocar')}"><span class="duel-card-cost">${p.cost}</span><div class="duel-card-art type-${c.format||'basic'}"><span>${p.art}</span><div class="duel-card-spark"></div></div><div class="duel-card-inscription"><b>${escapeHtml(c.front.replace(/\{\{(.*?)\}\}/g,'$1'))}</b><small>${c.format==='cloze'?'LACUNAS':c.format==='image'?'IMAGEM':c.format==='choice'?'ESCOLHA':'MEMÓRIA'}</small></div><div class="duel-card-bottom"><b>⚔ ${p.attack}</b><span>RESPONDER</span><b>♥ ${p.hp}</b></div></button>`;
};
const fighter=u=>`<div class="duel-fighter ${u.side==='enemy'?'enemy':''}" title="${escapeHtml(u.name)}. Ataque ${u.attack}, vida ${u.hp}"><span class="duel-fighter-art">${u.art}</span><span class="duel-fighter-name">${escapeHtml(u.name)}</span><div class="duel-fighter-stats"><b>⚔ ${u.attack}</b><b>♥ ${u.hp}</b></div></div>`;
const heroMarkup = `<header class="duel-header"><div><div class="duel-label">UM NOVO JOGO DO MNEMOWORLD</div><h1>Mnemo<span>Duel</span> <em>✦</em></h1><p>Cada flashcard é uma carta. Responda corretamente para invocar criaturas e conquistar a arena.</p></div><div class="duel-header-sigil">♜<span>✧</span></div></header>`;
function draw(){
 if(!game){$('#app').innerHTML=heroMarkup+`<div class="duel-lobby"><div class="duel-lobby-left"><span class="duel-lobby-kicker">⚔ BATALHA DE CONHECIMENTO</span><h2>Estude para<br><span>dominar a arena.</span></h2><p>Escolha o conjunto de flashcards da demonstração. Uma resposta correta convoca uma unidade; um erro devolve sua carta ao baralho.</p><div class="duel-lobby-settings"><label>Escolha o baralho<select id="demo-deck"><option value="all" ${selection==='all'?'selected':''}>Toda a biblioteca</option><option value="Segurança" ${selection==='Segurança'?'selected':''}>Segurança da Informação</option><option value="VoIP" ${selection==='VoIP'?'selected':''}>VoIP e Redes</option></select></label><label class="duel-toggle"><input id="due-filter" type="checkbox" ${dueOnly?'checked':''}/><span><b>Cartões vencidos</b><small>Na demo, todos os cartões estão disponíveis</small></span></label></div><div class="duel-start-summary"><strong>${deckCards().length}</strong> cartas de exemplo <span>•</span> 4 na mão inicial</div><button data-action="start" class="duel-main-button duel-start">⚔ Iniciar duelo ↗</button><p class="duel-fsrs-note">Esta demo utiliza flashcards de exemplo e não altera o seu progresso. O aplicativo completo usa seus próprios baralhos e registra revisões FSRS vencidas.</p></div><div class="duel-lobby-preview"><div class="duel-preview-light"></div><div class="duel-lobby-rune">✦</div><div class="duel-preview-card back"><span>3</span><div>🌙</div><strong>GUARDIÃO</strong></div><div class="duel-preview-card front"><span>2</span><div>🐉</div><strong>RECORDAR É PODER</strong><small>⚔ 3 &nbsp; ♥ 6</small></div><div class="duel-preview-flare">✧</div><p>MEMORIZE. INVOQUE. VENÇA.</p></div></div>`;return;
 }
 $('#app').innerHTML=heroMarkup+`<div class="duel-battle-top"><div><span class="duel-label">PARTIDA EM ANDAMENTO</span><b>Turno ${game.turn}</b></div><div class="duel-battle-tips">✅ Acertou: invoca &nbsp; ↩ Errou: volta ao baralho</div><button data-action="exit" class="duel-exit">← Novo duelo</button></div><div class="duel-board"><div class="duel-board-texture"></div><div class="duel-opponent"><div class="duel-avatar enemy"><span>👁️</span><b>${game.enemyHp} ♥</b></div><div><strong>Comandante das Sombras</strong><small>${game.foes.length} unidades em campo</small></div><div class="duel-deck-info">⬟ ${game.foes.length} inimigos</div></div><div class="duel-units-row opponent">${game.foes.length?game.foes.map(fighter).join(''):'<span class="duel-empty-slot">Campo inimigo vazio</span>'}</div><div class="duel-divider"><span>✧</span><i></i><span>MEMÓRIA CONTRA SOMBRAS</span><i></i><span>✧</span></div><div class="duel-units-row allied">${game.allies.length?game.allies.map(fighter).join(''):'<span class="duel-empty-slot">As unidades aparecem aqui quando você acerta os flashcards.</span>'}</div><div class="duel-player"><div class="duel-avatar ally"><span>🧙</span><b>${game.playerHp} ♥</b></div><div><strong>Guardião do Conhecimento</strong><small>${game.allies.length}/5 unidades no campo</small></div><div class="duel-mana"><strong>✦ ${game.mana}/${game.maxMana}</strong><span>MANA</span></div></div></div><div class="duel-actions-strip"><div class="duel-pile">⬟ <strong>${game.drawPile.length}</strong><span>Baralho</span></div><div class="duel-score-line"><span>✧ ${game.correct} acertos</span><span>↩ ${game.returned} retornos</span><span>🃏 ${game.hand.length} na mão</span></div><button data-action="turn" class="duel-end-turn" ${game.victory?'disabled':''}>Encerrar turno ➜</button></div><div class="duel-hand-zone"><div class="duel-hand-heading"><div><b>SUA MÃO</b><span>Responda para invocar.</span></div><span>${game.mana} mana disponível</span></div><div class="duel-hand">${game.hand.length?game.hand.map(htmlCard).join(''):'<div class="duel-no-cards">Sem cartas na mão. Encerre o turno para comprar.</div>'}</div></div><div class="duel-battle-log"><span>DIÁRIO DE BATALHA</span>${game.events.slice(0,3).map(x=>`<p>${escapeHtml(x)}</p>`).join('')}</div>`+
 (game.victory?`<div class="duel-result-backdrop"><div class="duel-result"><span>${game.victory==='win'?'🏆':'🛡️'}</span><h2>${game.victory==='win'?'Vitória do conhecimento!':'A arena foi perdida'}</h2><p>Você acertou ${game.correct} de ${game.answered} desafio(s). ${game.returned} carta(s) voltaram ao baralho.</p><button class="duel-main-button" data-action="again">Jogar novamente</button><button class="duel-muted" data-action="exit">Voltar ao menu</button></div></div>`:'')+
 (active&&!game.victory?renderQuiz():'');
}
function renderQuiz(){
 const c=sample.find(v=>v.id===active);const format=c.format||'basic';let body='';
 if(format==='cloze'){
  let ix=0;const question=escapeHtml(c.front).replace(/\{\{([^{}]+)\}\}/g,(_,s)=>`<span class="duel-gap">${quizStage==='reveal'?escapeHtml(s):'___'}</span>`);
  body=`<div class="duel-quiz-question">${question}</div><div class="duel-inputs">${DuelEngine.gaps(c.front).map((_,i)=>`<label>Lacuna ${i+1}<input data-gap="${i}" type="text" placeholder="Digite a palavra" ${quizStage==='reveal'?'disabled':''}/></label>`).join('')}</div>`;
 }else if(format==='choice'){
  body=`<div class="duel-quiz-question">${escapeHtml(c.front)}</div><div class="duel-choices">${c.choices.map((op,i)=>`<button data-action="choice" data-choice="${i}" ${quizStage==='reveal'?'disabled':''} class="${selectedChoice===i?'picked':''} ${quizStage==='reveal'&&c.correctIndex===i?'correct':''} ${quizStage==='reveal'&&selectedChoice===i&&selectedChoice!==c.correctIndex?'wrong':''}"><b>${String.fromCharCode(65+i)}</b>${escapeHtml(op)}</button>`).join('')}</div>`;
 }else if(format==='image'){
  body=`<div class="duel-quiz-question">${escapeHtml(c.front)}</div><div class="duel-quiz-picture"><img src="${c.image.dataUrl}" alt="Diagrama para apontar"><button data-action="spot" aria-label="Apontar a região correta" ${quizStage==='reveal'?'disabled':''}>${selectedSpot?`<span class="duel-spot selected" style="left:${selectedSpot.x}%;top:${selectedSpot.y}%"></span>`:''}${quizStage==='reveal'?`<span class="duel-spot right" style="left:${c.hotspots[0].x}%;top:${c.hotspots[0].y}%"></span>`:''}</button></div><p class="duel-quiz-hint">Clique no local correto antes de conferir.</p>`;
 }else{body=`<div class="duel-quiz-question">${escapeHtml(c.front)}</div><p class="duel-quiz-hint">Tente responder de memória e depois revele a resposta. A avaliação desse tipo é honesta e manual.</p>`;}
 let answer='';if(quizStage==='reveal'){
  let answerText=format==='choice'?c.choices[c.correctIndex]:format==='cloze'?DuelEngine.gaps(c.front).join(' · '):format==='image'?c.hotspots[0].label:c.back;
  answer=`<div class="duel-answer"><b>RESPOSTA</b><p>${escapeHtml(answerText)}</p>${format!=='basic'?`<small>${escapeHtml(c.back)}</small><strong class="${quizResult?'pass':'fail'}">${quizResult?'✓ Resposta correta!':'✕ Resposta incorreta.'}</strong>`:''}</div>`;
 }
 const actions=quizStage==='ask'?`<button data-action="cancel" class="duel-muted">Voltar ao campo</button><button data-action="check" class="duel-main-button">${format==='basic'?'Revelar resposta':'Conferir resposta'}</button>`:format==='basic'?`<button data-action="fail" class="duel-fail-button">↩ Errei</button><button data-action="success" class="duel-main-button">✓ Acertei, invocar!</button>`:`<button data-action="${quizResult?'success':'fail'}" class="${quizResult?'duel-main-button':'duel-fail-button'}">${quizResult?'✨ Invocar carta':'↩ Devolver ao baralho'}</button>`;
 return `<div class="duel-modal-backdrop"><div class="duel-modal" role="dialog" aria-modal="true" aria-label="Desafio de flashcard"><div class="duel-modal-head"><div><span class="duel-label">PORTAL DE INVOCAÇÃO</span><h2>Prove que você sabe.</h2></div><button data-action="cancel" aria-label="Fechar">✕</button></div><div class="duel-modal-rule">✅ Acertou: invoca. &nbsp; ↩ Errou: volta ao baralho e perde 1 mana.</div><div class="duel-quiz-content">${body}${answer}</div><div class="duel-modal-actions">${actions}</div></div></div>`;
}
function begin(){game=DuelEngine.newDuel(deckCards());active=null;draw();}
function assess(success){game=DuelEngine.resolveChallenge(game,active,success);active=null;quizResult=null;selectedChoice=null;selectedSpot=null;draw();}
document.addEventListener('change',e=>{if(e.target.id==='demo-deck'){selection=e.target.value;draw();}if(e.target.id==='due-filter'){dueOnly=e.target.checked;draw();}});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 const action=b.dataset.action;
 if(action==='start'||action==='again'){begin();return;}
 if(action==='exit'){game=null;active=null;draw();return;}
 if(action==='turn'){game=DuelEngine.endDuelTurn(game);draw();return;}
 if(action==='challenge'){if(!DuelEngine.canChallenge(game,b.dataset.id).ok)return;active=b.dataset.id;quizStage='ask';quizResult=null;selectedSpot=null;selectedChoice=null;draw();return;}
 if(action==='cancel'){active=null;draw();return;}
 if(action==='choice'){selectedChoice=Number(b.dataset.choice);draw();return;}
 if(action==='spot'){
  const r=b.getBoundingClientRect();selectedSpot={x:(e.clientX-r.left)/r.width*100,y:(e.clientY-r.top)/r.height*100};
  const span=document.createElement('span');span.className='duel-spot selected';span.style.left=`${selectedSpot.x}%`;span.style.top=`${selectedSpot.y}%`;b.replaceChildren(span);return;
 }
 if(action==='check'){
  const c=sample.find(x=>x.id===active);const type=c.format||'basic';
  if(type==='cloze'){const ins=[...document.querySelectorAll('[data-gap]')].map(x=>x.value);if(ins.some(x=>!x.trim())){b.textContent='Preencha todas as lacunas';return;}quizResult=DuelEngine.evaluateCloze(c.front,ins);}
  else if(type==='choice'){if(selectedChoice===null){b.textContent='Escolha uma opção';return;}quizResult=selectedChoice===c.correctIndex;}
  else if(type==='image'){if(!selectedSpot){b.textContent='Aponte na imagem';return;}quizResult=DuelEngine.evaluateSpot(c.hotspots[0],selectedSpot);}
  quizStage='reveal';draw();return;
 }
 if(action==='success'){assess(true);return;}
 if(action==='fail'){assess(false);return;}
});
draw();
window.__mnemoDuelDemo={getState:()=>game,cardList:sample};
