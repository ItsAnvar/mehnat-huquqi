const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const symbol='<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#scale"/></svg>';
const suits={green:['Mehnat','#007854'],red:['Konstitutsiyaviy va ma’muriy','#b83232'],blue:['Fuqarolik va notariat','#1658ad'],purple:['Jinoyat va protsess','#6436af']};
const short={green:'Mehnat',blue:'Fuq. / Not.',red:'Kon. / Ma’m.',purple:'JK / JPK'};
const tag=(s,compact=false)=>'<span class="label" style="--s:'+suits[s][1]+'">'+symbol+esc(compact?short[s]:suits[s][0])+'</span>';
const back='<div class="back">'+symbol+'</div>';
const crest='<div class="art">'+[-26,26,0].map(n=>'<div class="back" style="--a:'+n+'deg">'+symbol+'</div>').join('')+'</div>';
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3000)}
function show(text){$('#inside').innerHTML=text;if(!modal.open)modal.showModal()}
$('#close').onclick=()=>modal.close();
function rules(){show(`<h2>Qanday o‘ynaladi?</h2><p>Qizil — konstitutsiyaviy va ma’muriy huquq. Ko‘k — fuqarolik va notariat. Yashil — mehnat. Binafsha — jinoyat va jinoyat protsessi.</p><p>2–4 kishi 6 tadan karta oladi. Hujumda kartani bir marta bosing, o‘qib bo‘lgach yana bosing.</p><p>Himoyada har bir kartaga bittadan, ko‘pi bilan 6 ta variant chiqadi. Ortiqcha kartalar qo‘lingizda qoladi. Faqat bitta javob to‘g‘ri. Har yangi savolda variantlar yangilanadi. Xato qilsangiz yoki 45 soniya tugasa, ochiq savolni olasiz.</p><p>Qo‘shimcha savolni avval hujumchi, keyin qolgan hujumchilar tashlashi mumkin. Stoldagi soha yoki kozir mos keladi. Bir raundda ko‘pi bilan 6 ta savol.</p><p>«Pas» uchun 20 soniya bor. 50/50 bir partiyada bir marta ikki variant qoldiradi. To‘g‘ri javob uchun 10 XP beriladi. XP faqat shu partiyada hisoblanadi.</p><p>Zaxira tugagach, kartasini birinchi tugatgan g‘olib. Oxirgi karta egasi — Durak.</p>`)}

const setup=new URLSearchParams(location.hash.slice(1)),mode=setup.get('mode');
const solo=mode==='solo',slot='hd.'+setup.get('slot');
const difficulty={easy:'Oson',normal:'O‘rtacha',hard:'Qiyin',expert:'Professor'};
const human={id:'local',name:'Siz'};
let engine,localGame,waitUntil=0;
async function practice(id,body){
 try{
   if(!engine)engine=await import('/durak-solo.js');
   const now=Date.now();
   if(body.op==='start'){
     let saved;
     try{saved=JSON.parse(sessionStorage.getItem(slot))}catch{}
     localGame=saved||engine.deal([human],body.size,setup.get('level'),now);
   }else if(body.op==='leave'||body.op==='finish'){
     try{sessionStorage.removeItem(slot)}catch{}
     return closeGame();
   }else engine.act(localGame,human,body,now);
   const value=engine.view(localGame,human,now);
   try{sessionStorage.setItem(slot,JSON.stringify(localGame))}catch{}
   receive({id,value});
 }catch{
   try{sessionStorage.removeItem(slot)}catch{}
   g=null;
   receive({id,error:503});
 }
}
const start=()=>move('start',{size:Number(setup.get('size'))||2,private:mode==='private',code:setup.get('code')||''});
let g=null,selected=-1,timer,until=0,seq=0,pending;
function send(type,data={}){parent.postMessage({type,...data},location.origin)}
function closeGame(){send('hd-close')}
function move(op,extra={}){
 if(pending&&op==='poll')return;
 if(pending&&pending.op!=='poll')return;
 const id=++seq;
 pending={id,op};
 const body={op,rev:g?.rev,match:g?.match,...extra};
 if(solo)return practice(id,body);
 send('hd-request',{id,body});
}
function exit(){
 if(modal.open)return modal.close();
 if(selected!==-1){selected=-1;return draw()}
 if(!g)return closeGame();
 if(g.phase==='wait')return move('cancel');
 if(g.phase==='end')return move('finish');
 if(confirm(solo?'Bot bilan o‘yinni tugatasizmi?':'Chiqsangiz partiya hamma uchun tugaydi. Chiqasizmi?'))move('leave')
}
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent)return;
 const {type}=e.data||{};
 if(type==='hd-identity'){
   human.photo=e.data.photo;
   human.name=e.data.name;
   if(g&&solo){
     const current=$('.me .avatar');
     if(current)current.outerHTML=portrait(g.players[g.me],g.me);
   }
   return;
 }
 if(type==='hd-back')return exit();
 if(type==='hd-result'&&!solo)receive(e.data);
});
function receive({id,value,error}){
 if(!pending||pending.id!==id)return;
 const op=pending.op;pending=null;
 if(error===409){
   if(op==='approveBots'||op==='declineBots')toast('Stol tarkibi o‘zgardi. Navbat yangilanmoqda.');
   return move('poll');
 }
 if(!value){
   if(!g||error===401){
    g=null;
    app.innerHTML='<div class="enter">'+crest+'<p>'+(error===404?'Taklif eskirgan yoki stol band.':error===401?'Telegram orqali qayta kiring.':'Aloqa uzildi. Internetni tekshiring.')+'</p><button data-a="retry">Qayta urinish</button> <button data-a="close">Orqaga</button></div>';
   }else toast('Aloqa uzildi. Qayta ulanmoqda…');
   return
 }
 if(value.phase==='idle')return closeGame();
 until=Date.now()+(value.ms||0);
 if(value.phase==='wait')waitUntil=Date.now()+value.waitMs;
 if(g&&g.phase===value.phase&&g.match===value.match&&g.rev===value.rev&&g.count===value.count&&
    (value.phase!=='wait'||(g.me===value.me&&JSON.stringify(g.players)===JSON.stringify(value.players)))&&
    g.ballot===value.ballot&&g.approved===value.approved&&g.consented===value.consented)return;
 if(g?.log&&value.log?.[0]!==g.log[0]&&value.log?.length)toast(value.log[0]);
 if(modal.open&&(value.phase==='end'||g?.phase==='wait'))modal.close();
 updateTable(value,op)
}
const photoFailures=new Set();
app.addEventListener('error',event=>{
 const img=event.target;
 if(img.matches?.('.avatar img')){
   photoFailures.add(img.src);
   img.remove();
 }
},true);
function portrait(player,index){
 const tone=['#a46738','#78469e','#187d81','#137555'][index];
 const icon=player.bot?'<svg aria-hidden="true"><use href="#robot"/></svg>':esc(Array.from(player.name||'?')[0]);
 const url=player.photo||(index===g.me?human.photo:'');
 const image=!player.bot&&url&&!photoFailures.has(url)
   ?'<img alt="" referrerpolicy="no-referrer" src="'+esc(url)+'">':'';
 return '<div class="avatar" data-player="'+index+'"><b style="--tone:'+tone+'">'+icon+image+'</b></div>';
}
function waitingPlaces(){
 return Array.from({length:g.size},(_,i)=>{
   const player=g.players?.[i]||(i===g.me?human:null);
   const name=i===g.me?'Siz':player?.name;
   const face=player?portrait(player,i):'<div class="vacant" aria-hidden="true"><i></i><i></i><i></i></div>';
   return '<div class="place '+(i===g.me?'mine':'')+'">'+face+'<small>'+esc(name||'Kutilmoqda')+'</small></div>';
 }).join('');
}
function moveToTable(origins){
 if(reduced())return;
 for(const node of app.querySelectorAll('.board .avatar')){
   const to=rect(node),from=origins[node.dataset.player];
   const x=(from?from.left+from.width/2:innerWidth/2)-(to.left+to.width/2);
   const y=(from?from.top+from.height/2:innerHeight/2)-(to.top+to.height/2);
   // A fixed copy travels above the cards without shifting the turn timer.
   const copy=node.cloneNode(true);
   copy.classList.add('arriving');
   copy.setAttribute('aria-hidden','true');
   Object.assign(copy.style,{left:to.left+'px',top:to.top+'px',width:to.width+'px',height:to.height+'px'});
   document.body.append(copy);
   node.style.visibility='hidden';
   const motion=copy.animate([
    {transform:'translate('+x+'px,'+y+'px) scale('+(from?from.width/to.width:0.6)+')',opacity:from?1:0},
    {transform:'none',opacity:1}
   ],{duration:460,easing:'cubic-bezier(.2,.72,.23,1)'});
   motion.oncancel=motion.onfinish=()=>{copy.remove();node.style.visibility=''};
 }
}
function seat(i){
 const p=g.players[i];if(!p)return '<div class="seat">+ &nbsp; Ishtirokchi kutilmoqda…</div>';
 const turn=i===g.turn;
 return `<div class="seat ${turn?'active':''}">${portrait(p,i)}
 <div><strong>${esc(p.name)}${i===g.me&&!solo?' · Siz':''}</strong><small>${p.bot?'Bot · ':''}${turn?'<span id="clock"></span> · ':''}${g.phase==='wait'?'Tayyor':g.order.includes(i)?(g.order.indexOf(i)+1)+'-o‘rin':i===g.defend?'Himoya':g.attack===i?'Hujum':'Yordamchi'}</small></div></div>`;
}
function foe(i){
 const n=g.players[i].count,m=Math.min(n,7);
 return '<div class="foe">'+seat(i)+'<div class="mini">'+Array.from({length:m},(_,k)=>'<div class="back" style="--dx:'+(k-(m-1)/2)*10+'px;--r:'+(k-(m-1)/2)*8+'deg">'+symbol+'</div>').join('')+'<em>'+n+'</em></div></div>';
}
function clock(){
 if(g?.phase==='wait'){
   const label=$('#waitSeconds');
   if(label)label.textContent=Math.max(0,Math.ceil((waitUntil-Date.now())/1000));
   return;
 }
 if(!g||!$('#clock'))return;
 const ms=Math.max(0,until-Date.now());$('#clock').textContent=Math.ceil(ms/1000)+' s';
 app.style.setProperty('--time',Math.min(100,100*ms/(g.duration||(g.phase==='extra'?20000:45000)))+'%')
}
function botOffer(){
 const label='Bo‘sh joylarni botlar bilan to‘ldirish';
 if(!g.ballot)return `<div class="botOffer"><small>Bot taklif qilish uchun <b id="waitSeconds">${Math.ceil(g.waitMs/1000)}</b> soniya qoldi.</small></div>`;
 if(!g.approved)return `<div class="botOffer"><button data-a="fill">${label}</button><small>Faqat barcha o‘yinchilarning roziligi bilan.</small></div>`;
 return `<div class="botOffer"><strong>${g.size-g.count} ta bot qo‘shish taklifi</strong>
   <small>O‘rtacha daraja · ${g.approved} / ${g.count} kishi rozi</small>
   ${g.consented?'<p>Qolgan o‘yinchilarning roziligi kutilmoqda.</p>':'<button data-a="approveBots" class="cta">Roziman</button>'}
   <button data-a="declineBots">${g.consented?'Rozilikni bekor qilish':'O‘yinchi kutaman'}</button>
   <small>Rozilik 60 soniya amal qiladi.</small></div>`;
}
function draw(){
 if(!g)return;
 const p=g.players?.[g.me];

 if(g.phase==='wait'){
 const places=waitingPlaces();
 const last=$('#waiting');
 if(last){
   const row=last.querySelector('.places');
   if(row.dataset.seats!==places){
     row.innerHTML=places;
     row.dataset.seats=places;
   }
   last.querySelector('[role=status]').textContent=g.count+' / '+g.size+' o‘yinchi';
   last.querySelector('.remaining').textContent='Yana '+(g.size-g.count)+' kishi qo‘shilsa, o‘yin boshlanadi.';
   last.querySelector('.botOffer').outerHTML=botOffer();
   return;
 }
 app.innerHTML=`<div class="enter" id="waiting">
 <div class="brand">HUQUQIY DURAK</div>
 <h1>Raqiblar kutilmoqda</h1>
 <div class="places">${places}</div>
 <strong role="status">${g.count} / ${g.size} o‘yinchi</strong><p class="remaining">Yana ${g.size-g.count} kishi qo‘shilsa, o‘yin boshlanadi.</p>
 ${g.code?'<button class="cta" data-a="share">Do‘stni taklif qilish</button><p>Taklif kodi <button data-a="copy" class="gold">'+esc(g.code)+'</button></p><p><small>Kodni nusxalash uchun bosing. O‘yin boshlanguncha shu oynani ochiq qoldiring.</small></p>':''}
 ${botOffer()}
 <button data-a="rules">Qoidalar</button> <button data-a="cancelWait">Navbatdan chiqish</button></div>`;
 $('.places').dataset.seats=places;return
 }
 if(g.phase==='end'){
  app.innerHTML=`<div class="enter">${crest}<h1>${g.left!=null?'O‘yin to‘xtadi':'Partiya tugadi'}</h1>
  ${g.left!=null?'<p>'+esc(g.players[g.left].name)+' stolni tark etdi.</p>':g.order.map((i,k)=>'<p>'+(k===0?'G‘olib':(k+1)+'-o‘rin')+' · <b>'+esc(g.players[i].name)+'</b> · '+g.players[i].xp+' XP</p>').join('')+'<p>'+(g.loser<0?'Durak yo‘q':'Durak · '+esc(g.players[g.loser].name))+'</p>'}
  <button data-a="home" class="cta">O‘yinlarga qaytish</button></div>`;return;
 }
 const mine=g.turn===g.me,def=g.phase==='defend',extra=g.phase==='extra',last=g.table.at(-1);
 const bot=g.players[g.turn].bot;
 const message=mine?(def?(p.count>6?'6 ta variant · '+(p.count-6)+' ta karta saqlanadi':'To‘g‘ri javobni tanlang'):extra?'Savol qo‘shing yoki pas bering':'Hujum uchun savol tanlang'):esc(g.players[g.turn].name)+(bot?' o‘ylamoqda…':def?' javob tanlayapti':extra?' savol qo‘shishi mumkin':' hujum qiladi');
 const open=def?`<button data-a="focus" class="paper">${tag(last.suit)}${esc(last.question)}</button>`:
 extra?'<h2>Urildi!</h2><small>Yana savol tashlash mumkin</small>':'<h2>'+g.round+'-raund</h2><small>Hujum → '+esc(g.players[g.defend].name)+'</small>';
 const hand=g.hand,n=hand.length,w=Math.min(innerWidth,880),spread=Math.max(0,w*.84-115),step=n<2?0:Math.min(124,Math.max(Math.min(95,Math.max(64,w*.18)),spread/(n-1)));
 const position=$('.hand')?.scrollLeft||0;
 app.innerHTML=`<div class="board">
 <header><button data-a="leave" aria-label="Chiqish">←</button><strong>Huquqiy Durak${solo?'<small>Bot · '+difficulty[g.players[1].bot]+'</small>':''}</strong><span class="xp">✦ ${p.xp} XP</span><button data-a="rules">?</button></header>
 <div class="foes n${g.players.length}">${Array.from({length:g.players.length-1},(_,i)=>foe((g.me+i+1)%g.players.length)).join("")}</div>
 <div class="felt"><div class="water">${symbol}</div>
 <div class="stock">${back}<em>${g.stock}</em><span class="trump" style="--s:${suits[g.trump][1]}">${symbol}${short[g.trump]}</span>Kozir</div>
 <div class="center"><div class="played">${g.table.map((x,k)=>x.answer?'<button aria-label="'+(k+1)+'-javobni ko‘rish" style="--s:'+suits[x.suit][1]+'" data-a="past" data-k="'+k+'">'+symbol+'<i>✓</i></button>':'').join('')}</div>${open}
 ${g.table.length?'<small>'+g.table.length+' / 6 savol</small>':''}</div>
 ${mine&&(def||extra)?'<button class="side" data-a="pass">'+(def?'Olaman':'Pas')+'</button>':''}</div>
 <div class="band"><strong>${message}</strong><small>${mine?'Kartani ko‘rish uchun bosing · Yana bossangiz yuriladi':'Raund '+g.round+' · '+esc(g.log[0].slice(0,65))}</small></div>
 <div class="hand"><div class="fan" style="min-width:${Math.max(0,n-1)*step+Math.min(190,Math.max(143,w*.34))}px">
 ${hand.map((x,k)=>{
 const d=k-(n-1)/2,t=n<2?0:2*d/(n-1);
 return `<button data-a="choose" data-k="${k}" class="paper ${mine&&!x.enabled?'locked':''}" style="--x:${d*step}px;--r:${t*9}deg;--y:${t*t*12}px">${tag(x.suit,true)}<span>${esc(x.text)}</span></button>`
 }).join('')}</div></div>
 <div class="me">${seat(g.me)}<strong>${p.count} ta</strong><button data-a="log" aria-label="Raund tarixi">☰</button><button data-a="help" ${g.help?'':'disabled'}>50/50</button></div>
 </div>`;
 $('.hand').scrollLeft=position;clock();
}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const rect=node=>node?.getBoundingClientRect();
function select(k){
 const c=g.hand[k];if(!c||pending?.op==='play')return;
 if(selected===k&&c.enabled)return move('play',{index:k});
 const b=$('.fan [data-k="'+k+'"]');
 const from=rect(b);
 selected=k;$('.lift')?.remove();
 document.querySelectorAll('.fan button').forEach((btn,i)=>btn.classList.toggle('selected',i===k));
 const label=c.enabled?(g.phase==='defend'?'Javob berish':'Stolga tashlash'):g.turn===g.me?'Mos kelmaydi':'Navbatingizni kuting';
 $('.board').insertAdjacentHTML('beforeend',`<div class="lift">
 <button class="paper raised" data-a="${c.enabled?'play':'cancel'}">${tag(c.suit)}<span id="face">${esc(c.text)}</span><small>${label}</small></button>
 <button data-a="cancel" aria-label="Kartani qaytarish" class="dismiss">×</button>
 </div>`);
 const box=$('.lift'),board=rect($('.board'));
 box.style.left=Math.max(10,Math.min(board.width-box.offsetWidth-10,from.left+from.width/2-board.left-box.offsetWidth/2))+'px';
 const to=rect(box);
 if(!reduced())box.animate([{transform:'translate('+(from.left+from.width/2-to.left-to.width/2)+'px,'+(from.bottom-to.bottom)+'px) scale(.58) rotate('+b.style.getPropertyValue('--r')+')'},{transform:'none'}],{duration:210,easing:'cubic-bezier(.18,.85,.32,1)'});
 $('.raised').focus({preventScroll:true});
}
function seatRect(i){
 const offset=(i-g.me+g.players.length)%g.players.length;
 return rect(offset?document.querySelectorAll('.foe .mini')[offset-1]:$('.hand'));
}
function fly(node,from,to,delay=0){
 if(!node||!from||!to||reduced())return;
 const copy=node.cloneNode(true);
 copy.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
 copy.setAttribute('aria-hidden','true');copy.inert=true;
 copy.removeAttribute('data-a');copy.classList.remove('raised');copy.classList.add('flight');
 document.body.appendChild(copy);
 const x=r=>r.left+r.width/2,y=r=>r.top+r.height/2;
 const transform=(r,angle)=>'translate('+x(r)+'px,'+y(r)+'px) translate(-50%,-50%) rotate('+angle+'deg) scale('+Math.max(.22,Math.min(1,r.width/copy.offsetWidth,r.height/copy.offsetHeight))+')';
 const motion=copy.animate([{transform:transform(from,-8)},{transform:transform(to,4)}],{duration:390,delay,fill:'both',easing:'cubic-bezier(.28,.7,.28,1)'});
 motion.onfinish=motion.oncancel=()=>copy.remove();
}
function updateTable(next,op){
 const prev=g,open=$('.center .paper'),raised=$('.raised'),stock=$('.stock .back');
 const play=op==='play'&&raised&&prev?.turn===prev?.me;
 const from=rect(raised),center=rect(open||$('.center')),deck=rect(stock);
 const origin=prev?.hand?seatRect(prev.turn):null;
 const arriving=(!prev||prev.phase==='wait')&&next.hand&&next.phase!=='end';
 const origins=arriving?Array.from(app.querySelectorAll('.place'),slot=>rect(slot.firstElementChild)):[];
 g=next;selected=-1;draw();
 if(arriving)moveToTable(origins);
 if(!prev?.hand||!g.hand||reduced()||g.rev!==prev.rev+1||g.phase==='end')return;
 const defending=prev.phase==='defend',won=defending&&g.players[prev.defend].xp>prev.players[prev.defend].xp;
 const take=defending&&g.phase!=='defend'&&!won;
 const attack=!defending&&g.phase==='defend';
 if(play&&(attack||won||take))fly(raised,from,rect($('.center .paper'))||center);
 else if(attack)fly($('.center .paper'),origin,rect($('.center .paper')));
 if(attack){const target=$('.center .paper');target?.animate([{opacity:0},{opacity:1}],{duration:110,delay:300,fill:'backwards'})}
 if(take){
   const dest=prev.defend===g.me?$('.fan [data-k="'+prev.players[g.me].count+'"]'):null;
   dest?.scrollIntoView({block:'nearest',inline:'nearest'});
   fly(open,center,rect(dest)||seatRect(prev.defend),play?290:0);
 }
 if(prev.stock>g.stock){
   const used=won&&prev.defend===g.me?1:0;
   const count=g.players[g.me].count-prev.players[g.me].count+used-(take&&prev.defend===g.me?1:0);
   for(let i=0;i<count;i++)fly(stock,deck,rect($('.fan [data-k="'+(g.hand.length-count+i)+'"]'))||seatRect(g.me),300+75*i);
 }
}
app.onclick=async e=>{
 const b=e.target.closest('[data-a]');if(!b)return;
 const a=b.dataset.a,k=Number(b.dataset.k);
 if(pending?.op==='play')return;
 if(a==='rules'){
   rules();
   const info=solo?'Bot darajasi uning javob aniqligi va o‘ylash vaqtiga ta’sir qiladi. Yakka partiya ochiq oynada saqlanadi.':
     '15 soniyadan keyin bot taklif qilish mumkin. Bo‘sh joylarga o‘rtacha darajadagi botlar faqat hamma rozi bo‘lgach qo‘shiladi. Tarkib o‘zgarsa, qayta rozilik kerak.';
   $('#inside h2').insertAdjacentHTML('afterend','<p>'+info+'</p>');
   return;
 }
 if(a==='fill'){
   show(`<h2>Bot qo‘shilsinmi?</h2><p>Stolga o‘rtacha darajadagi ${g.size-g.count} ta bot qo‘shiladi. ${g.count===1?'Rozilik bersangiz, o‘yin boshlanadi.':'O‘yin barcha ishtirokchilar rozi bo‘lgach boshlanadi. Rozilik 60 soniya amal qiladi.'}</p><button class="cta" id="approveFill">Roziman</button>`);
   const ballot=g.ballot;
   $('#approveFill').onclick=()=>{modal.close();move('approveBots',{ballot})};
   return;
 }
 if(a==='approveBots'||a==='declineBots')return move(a,{ballot:g.ballot});

 if(a==='share')return send('hd-share',{body:{code:g.code}});
 if(a==='copy'){try{await navigator.clipboard.writeText(g.code);toast('Kod nusxalandi')}catch{show('<p>Taklif kodi</p><input readonly value="'+esc(g.code)+'">')}return}
 if(a==='retry')return start();
 if(a==='close')return closeGame();
 if(['home','cancelWait','leave'].includes(a)){selected=-1;return exit()}
 if(a==='choose')return select(k);
 if(a==='cancel'){selected=-1;draw();return}
 if(a==='play')return select(selected);
 if(a==='pass'||a==='help')return move(a);
 if(a==='log')return show('<h2>Raund tarixi</h2>'+g.log.map(x=>'<p>'+esc(x)+'</p>').join(''));
 if(a==='focus'||a==='past'){
   const item=a==='focus'?g.table.at(-1):g.table[k];show('<p>'+esc(item.question)+'</p>'+(item.answer?'<strong>'+esc(item.answer)+'</strong><p>'+esc(item.source)+'</p>':''));
 }
};

app.innerHTML='<div class="enter">'+crest+'<h1>Ulanmoqda…</h1></div>';
if(parent===window)app.innerHTML='<div class="enter"><a class="gold" href="/">Ilovaga qaytish</a></div>';
else{
 send('hd-identity');
 if(mode==='resume')move('poll');else start();
 const poll=()=>{if(g&&!document.hidden&&g.phase!=='end'&&(!solo||Date.now()>=until))move('poll')};
 setInterval(poll,solo?150:1600);setInterval(clock,250);document.addEventListener('visibilitychange',poll)
}
