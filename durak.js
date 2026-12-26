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
function rules(){show(`<h2>Qanday o‘ynaladi?</h2><p>Qizil — konstitutsiyaviy va ma’muriy huquq. Ko‘k — fuqarolik va notariat. Yashil — mehnat. Binafsha — jinoyat va jinoyat protsessi.</p><p>2–4 kishi 6 tadan karta oladi. Har kartaning oldida savol, orqasida juft kartaning javobi bor. «Ag‘darish» bilan ikkala tomonni ko‘ring. Hujumda kartani bir marta bosing, o‘qib bo‘lgach yana bosing.</p><p>Himoyada kartalar javob tomoni bilan ochiladi. Juftlik topilsa, ikkala karta chiqadi. Qo‘lingizda juft karta bo‘lmasa, savolni avtomatik olasiz. Xato qilsangiz yoki 45 soniya tugasa, ochiq savolni olasiz.</p><p>Qo‘shimcha savolni avval hujumchi, keyin qolgan hujumchilar tashlashi mumkin. Stoldagi soha yoki kozir mos keladi. Bir raundda ko‘pi bilan 6 ta savol.</p><p>«Pas» uchun 20 soniya bor. 50/50 bir partiyada bir marta ikki variant qoldiradi. To‘g‘ri javob uchun 10 XP beriladi. XP faqat shu partiyada hisoblanadi.</p><p>Zaxira tugagach, kartasini birinchi tugatgan g‘olib. Oxirgi karta egasi — Durak.</p>`)}

const setup=new URLSearchParams(location.hash.slice(1)),mode=setup.get('mode');
const start=()=>move('start',{size:Number(setup.get('size'))||2,private:mode==='private',code:setup.get('code')||''});
let g=null,selected=-1,timer,until=0,seq=0,pending;
function send(type,data={}){parent.postMessage({type,...data},location.origin)}
function closeGame(){send('hd-close')}
function move(op,extra={}){
 if(pending&&op==='poll')return;
 if(pending&&pending.op!=='poll')return;
 const id=++seq;
 pending={id,op};
 send('hd-request',{id,body:{op,rev:g?.rev,match:g?.match,...extra}});
}
function exit(){
 if(modal.open)return modal.close();
 if(selected!==-1){selected=-1;return draw()}
 if(!g)return closeGame();
 if(g.phase==='wait')return move('cancel');
 if(g.phase==='end')return move('finish');
 if(confirm('Chiqsangiz partiya hamma uchun tugaydi. Chiqasizmi?'))move('leave')
}
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==parent)return;
 const {type,id,value,error}=e.data||{};
 if(type==='hd-back')return exit();
 if(type!=='hd-result'||!pending||pending.id!==id)return;
 const op=pending.op;pending=null;
 if(error===409)return move('poll');
 if(!value){
   if(!g||error===401){
    g=null;
    app.innerHTML='<div class="enter">'+crest+'<p>'+(error===404?'Taklif eskirgan yoki stol band.':error===401?'Telegram orqali qayta kiring.':'Aloqa uzildi. Internetni tekshiring.')+'</p><button data-a="retry">Qayta urinish</button> <button data-a="close">Orqaga</button></div>';
   }else toast('Aloqa uzildi. Qayta ulanmoqda…');
   return
 }
 if(value.phase==='idle')return closeGame();
 until=Date.now()+(value.ms||0);
 if(g&&g.phase===value.phase&&g.match===value.match&&g.rev===value.rev&&g.count===value.count)return;
 if(g?.log&&value.log?.[0]!==g.log[0]&&value.log?.length)toast(value.log[0]);
 if(modal.open&&(value.phase==='end'||g?.phase==='wait'))modal.close();
 g=value;selected=-1;draw()
});
function seat(i){
 const p=g.players[i];if(!p)return '<div class="seat">+ &nbsp; Ishtirokchi kutilmoqda…</div>';
 const turn=i===g.turn;
 return `<div class="seat ${turn?'active':''}"><div class="avatar"><b style="--tone:${['#a46738','#78469e','#187d81'][i]}">${esc(Array.from(p.name)[0]||'?')}</b></div>
 <div><strong>${esc(p.name)}${i===g.me?' · Siz':''}</strong><small>${turn?'<span id="clock"></span> · ':''}${g.phase==='wait'?'Tayyor':g.order.includes(i)?(g.order.indexOf(i)+1)+'-o‘rin':i===g.defend?'Himoya':g.attack===i?'Hujum':'Yordamchi'}</small></div></div>`;
}
function foe(i){
 const n=g.players[i].count,m=Math.min(n,7);
 return '<div class="foe">'+seat(i)+'<div class="mini">'+Array.from({length:m},(_,k)=>'<div class="back" style="--dx:'+(k-(m-1)/2)*10+'px;--r:'+(k-(m-1)/2)*8+'deg">'+symbol+'</div>').join('')+'<em>'+n+'</em></div></div>';
}
function clock(){
 if(!g||!$('#clock'))return;
 const ms=Math.max(0,until-Date.now());$('#clock').textContent=Math.ceil(ms/1000)+' s';
 app.style.setProperty('--time',Math.min(100,100*ms/(g.phase==='extra'?20000:45000))+'%')
}
function draw(){
 if(!g)return;
 const p=g.players?.[g.me];

 if(g.phase==='wait'){
 app.innerHTML=`<div class="enter" id="waiting"><div class="brand">LEXORA · HUQUQIY DURAK</div>${crest}
 <h1>Raqiblar kutilmoqda</h1><div class="slots">${Array.from({length:g.size},(_,i)=>i).map(i=>'<b class="'+(i<g.count?'ready':'')+'">'+(i===0?'Siz':i<g.count?'✓':'…')+'</b>').join('')}</div>
 <strong role="status">${g.count} / ${g.size} o‘yinchi</strong><p>Yana ${g.size-g.count} kishi qo‘shilsa, o‘yin boshlanadi.</p>
 ${g.code?'<button class="cta" data-a="share">Do‘stni taklif qilish</button><p>Taklif kodi <button data-a="copy" class="gold">'+esc(g.code)+'</button></p><p><small>Kodni nusxalash uchun bosing. O‘yin boshlanguncha shu oynani ochiq qoldiring.</small></p>':''}
 <button data-a="rules">Qoidalar</button> <button data-a="cancelWait">Navbatdan chiqish</button></div>`;return
 }
 if(g.phase==='end'){
  app.innerHTML=`<div class="enter">${crest}<h1>${g.left!=null?'O‘yin to‘xtadi':'Partiya tugadi'}</h1>
  ${g.left!=null?'<p>'+esc(g.players[g.left].name)+' stolni tark etdi.</p>':g.order.map((i,k)=>'<p>'+(k===0?'G‘olib':(k+1)+'-o‘rin')+' · <b>'+esc(g.players[i].name)+'</b> · '+g.players[i].xp+' XP</p>').join('')+'<p>'+(g.loser<0?'Durak yo‘q':'Durak · '+esc(g.players[g.loser].name))+'</p>'}
  <button data-a="home" class="cta">O‘yinlarga qaytish</button></div>`;return;
 }
 const mine=g.turn===g.me,def=g.phase==='defend',extra=g.phase==='extra',last=g.table.at(-1);
 const message=mine?(def?'To‘g‘ri javobni tanlang':extra?'Savol qo‘shing yoki pas bering':'Hujum uchun savol tanlang'):esc(g.players[g.turn].name)+(def?' javob tanlayapti':extra?' savol qo‘shishi mumkin':' hujum qiladi');
 const open=def?`<button data-a="focus" class="paper">${tag(last.suit)}${esc(last.question)}</button>`:
 extra?'<h2>Urildi!</h2><small>Yana savol tashlash mumkin</small>':'<h2>'+g.round+'-raund</h2><small>Hujum → '+esc(g.players[g.defend].name)+'</small>';
 const hand=g.hand,n=hand.length,w=Math.min(innerWidth,880),spread=Math.max(0,w*.84-115),step=n<2?0:Math.min(80,Math.max(34,spread/(n-1)));
 const position=$('.hand')?.scrollLeft||0;
 app.innerHTML=`<div class="board">
 <header><button data-a="leave" aria-label="Chiqish">←</button><strong>Huquqiy Durak</strong><span class="xp">✦ ${p.xp} XP</span><button data-a="rules">?</button></header>
 <div class="foes n${g.players.length}">${Array.from({length:g.players.length-1},(_,i)=>foe((g.me+i+1)%g.players.length)).join("")}</div>
 <div class="felt"><div class="water">${symbol}</div>
 <div class="stock">${back}<em>${g.stock}</em><span class="trump" style="--s:${suits[g.trump][1]}">${symbol}${short[g.trump]}</span>Kozir</div>
 <div class="center"><div class="played">${g.table.map((x,k)=>x.answer?'<button aria-label="'+(k+1)+'-javobni ko‘rish" style="--s:'+suits[x.suit][1]+'" data-a="past" data-k="'+k+'">'+symbol+'<i>✓</i></button>':'').join('')}</div>${open}
 ${g.table.length?'<small>'+g.table.length+' / 6 savol</small>':''}</div>
 ${mine&&(def||extra)?'<button class="side" data-a="pass">'+(def?'Olaman':'Pas')+'</button>':''}</div>
 <div class="band"><strong>${message}</strong><small>${mine?'Kartani ko‘rish uchun bosing · Yana bossangiz yuriladi':'Raund '+g.round+' · '+esc(g.log[0].slice(0,65))}</small></div>
 <div class="hand"><div class="fan" style="min-width:${Math.max(0,n-1)*step+143}px">
 ${hand.map((x,k)=>{
 const d=k-(n-1)/2,t=n<2?0:2*d/(n-1);
 return `<button data-a="choose" data-k="${k}" class="paper ${mine&&!x.enabled?'locked':''}" style="--x:${d*step}px;--r:${t*9}deg;--y:${t*t*12}px">${tag(x.suit,true)}<span>${esc(x.text)}</span></button>`
 }).join('')}</div></div>
 <div class="me">${seat(g.me)}<strong>${n} ta</strong><button data-a="log" aria-label="Raund tarixi">☰</button><button data-a="help" ${g.help?'':'disabled'}>50/50</button></div>
 </div>`;
 $('.hand').scrollLeft=position;clock();
}
function select(k){
 const c=g.hand[k];if(!c)return;
 if(selected===k&&c.enabled&&$('.flip')?.dataset.show!=='1')return move('play',{index:k});
 selected=k;$('.zoom')?.remove();
 document.querySelectorAll('.fan button').forEach((b,n)=>b.classList.toggle('selected',k===n));
 $('.board').insertAdjacentHTML('beforeend',`<div class="zoom"><div class="row"><strong style="color:${suits[c.suit][1]}">${suits[c.suit][0]} · ${k+1}</strong><button data-a="cancel">×</button></div>
 <button class="flip" data-a="flip">Ag‘darish</button><p id="face">${esc(c.text)}</p><div class="row"><button data-a="prev" aria-label="Oldingi karta">‹</button>${c.enabled?'<button class="cta" data-a="play">'+(g.phase==='defend'?'Javob berish':'Stolga tashlash')+'</button>':g.turn===g.me?'Mos kelmaydi':'Navbatingizni kuting.'}<button data-a="next" aria-label="Keyingi karta">›</button></div></div>`);
}
app.onclick=async e=>{
 const b=e.target.closest('[data-a]');if(!b)return;
 const a=b.dataset.a,k=Number(b.dataset.k);
 if(a==='rules')return rules();

 if(a==='share')return send('hd-share',{body:{code:g.code}});
 if(a==='copy'){try{await navigator.clipboard.writeText(g.code);toast('Kod nusxalandi')}catch{show('<p>Taklif kodi</p><input readonly value="'+esc(g.code)+'">')}return}
 if(a==='flip'){
   const flipped=b.dataset.show!=='1';
   b.dataset.show=flipped?'1':'0';
   b.textContent=flipped?'Qaytarish':'Ag‘darish';
   $('#face').textContent=flipped?g.hand[selected].back:g.hand[selected].text;
   $('.zoom .cta')?.toggleAttribute('disabled',flipped);return
 }
 if(a==='retry')return start();
 if(a==='close')return closeGame();
 if(['home','cancelWait','leave'].includes(a)){selected=-1;return exit()}
 if(a==='choose')return select(k);
 if(a==='prev'||a==='next'){
   if(g.hand.length>1){select((selected+(a==='prev'?-1:1)+g.hand.length)%g.hand.length);$('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'})}
   return;
 }
 if(a==='cancel'){selected=-1;draw();return}
 if(a==='play')return move(a,{index:selected});
 if(a==='pass'||a==='help')return move(a);
 if(a==='log')return show('<h2>Raund tarixi</h2>'+g.log.map(x=>'<p>'+esc(x)+'</p>').join(''));
 if(a==='focus'||a==='past'){
   const item=a==='focus'?g.table.at(-1):g.table[k];show('<p>'+esc(item.question)+'</p>'+(item.answer?'<strong>'+esc(item.answer)+'</strong><p>'+esc(item.source)+'</p>':''));
 }
};

app.innerHTML='<div class="enter">'+crest+'<h1>Ulanmoqda…</h1></div>';
if(parent===window)app.innerHTML='<div class="enter"><a class="gold" href="/">Ilovaga qaytish</a></div>';
else{
 if(mode==='resume')move('poll');else start();
 const poll=()=>{if(g&&!document.hidden&&g.phase!=='end')move('poll')};
 setInterval(poll,1600);setInterval(clock,250);document.addEventListener('visibilitychange',poll)
}
