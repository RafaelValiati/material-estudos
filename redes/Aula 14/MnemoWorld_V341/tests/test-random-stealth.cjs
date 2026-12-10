const assert=require('node:assert/strict');
const load=require('./load-arena.cjs');
const E=load('duelEngine'),D=load('arenaDraft');
for(const mode of ['random','chosen']){
 const spell={kind:'spell',cost:1,unitOnly:true,name:'Faísca',effect:'bolt',effectTarget:mode,spellPower:2,art:'⚡'};
 const card={id:'spell',arenaCard:spell};
 const s=E.newDuel([card]);
 const hidden={id:'fox',name:'Raposa',hp:4,maxHp:4,attack:1,hidden:true,side:'enemy',slot:5};
 s.foes=[hidden];s.hand=['spell'];
 const random=mode==='random';
 assert.equal(E.canChallenge(s,'spell').ok,random);
 const after=E.resolveChallenge(s,'spell',true,{kind:'unit',id:'fox'});
 assert.equal(after.foes[0].hp,random?2:4);
 assert.equal(after.foes[0].hidden,true);
 s.allies=[{...hidden,side:'ally'}];s.enemyHand=[spell];s.enemyMana=1;D.playOpponent(s);
 assert.equal(s.allies[0].hp,random?2:4);assert.equal(s.allies[0].hidden,true);
}
console.log('OK · magia aleatória e direcionada contra sigilo, nos dois lados');
