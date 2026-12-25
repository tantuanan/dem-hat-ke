'use strict';
const ROLES=[['cu','Mạc Cư'],['suong','Diệp Lệ Sương'],['phong','Tạ Minh Phong'],['que','Lê Trọng Quế'],['man','Bà Hai Mận'],['vy','Trần Kiều Vy']];
const roleName=id=>(ROLES.find(r=>r[0]===id)||[])[1]||'';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img=(svg,cls='',alt='')=>svg?`<img class="${cls}" alt="${esc(alt)}" src="data:image/svg+xml,${encodeURIComponent(svg)}">`:'';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const rnd=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const toast=t=>{const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)};

/* ---------- mạng ---------- */
const net={ok:false,db:null,seen:{},cb:null,keys:[],
  init(){const local=new URLSearchParams(location.search).has('local');
    if(!local&&window.supabase&&window.SUPABASE_URL)this.db=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY);
    else this.db=null},
  async set(key,state){
    if(!this.db){save('net:'+key,state);this.ok=true;return true}
    const {error}=await this.db.from('room_states').upsert({room_code:key,state,updated_at:new Date().toISOString()},{onConflict:'room_code'});
    this.mark(!error);return !error},
  async poll(){if(!this.keys.length)return;
    if(!this.db){this.keys.forEach(k=>this.got(k,load('net:'+k,null)));this.mark(true);return}
    const {data,error}=await this.db.from('room_states').select('room_code,state').in('room_code',this.keys);
    this.mark(!error);(data||[]).forEach(r=>this.got(r.room_code,r.state))},
  got(k,s){if(!s)return;const j=JSON.stringify(s);if(this.seen[k]===j)return;this.seen[k]=j;this.cb&&this.cb(k,s)},
  mark(v){if(this.ok!==v){this.ok=v;const e=$('#net');if(e){e.className='net '+(v?'ok':'off');e.textContent=v?'Đã nối':'Mất mạng'}}},
  watch(keys,cb){this.stop();this.keys=keys;this.cb=cb;this.seen={};
    const p=()=>this.poll().catch(()=>this.mark(false));p();this.timer=setInterval(p,this.db?4000:700);
    if(this.db)this.ch=this.db.channel('hk-'+keys[0]+'-'+rnd(1e6)).on('postgres_changes',{event:'*',schema:'public',table:'room_states',filter:`room_code=in.(${keys.join(',')})`},m=>m.new&&this.got(m.new.room_code,m.new.state)).subscribe()},
  stop(){clearInterval(this.timer);if(this.ch){this.db.removeChannel(this.ch);this.ch=null}}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)net.poll().catch(()=>{})});

/* ---------- trống ---------- */
let ac;const audio=()=>{try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{}};
function hit(t,v=1){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(48,t+.3);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.9);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+1);
  const n=ac.createBufferSource(),b=ac.createBuffer(1,2200,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<2200;i++)d[i]=(Math.random()*2-1)*(1-i/2200);n.buffer=b;const h=ac.createGain();h.gain.value=v*.3;n.connect(h).connect(ac.destination);n.start(t)}
function drum(){audio();if(!ac)return;let t=ac.currentTime+.05;for(const [d,v] of [[0,1],[.9,1],[1.8,1],[2.4,.8],[2.85,.8],[3.2,.8],[3.5,.8],[3.75,.9],[3.95,.9],[4.1,1]])hit(t+d,v)}
function blackout(text){const d=$('#dark'),x=$('#darkText');if($('#dlg').open)$('#dlg').close();x.textContent=text;x.classList.remove('on');d.classList.add('on');navigator.vibrate&&navigator.vibrate([200,700,200,700,200,400,120,300,120]);
  setTimeout(()=>x.classList.add('on'),3000);setTimeout(()=>{d.classList.remove('on');x.classList.remove('on')},7000)}

/* ---------- mặt nạ ---------- */
function maskSvg(m){const n=m.moc?m.den?m.do?3:2:1:0;const [face,brow,mark]=[['#d9d6cb','#3a3a36','#8b8f7c'],['#1d1a1b','#f0e8da','#b3302a'],['#a8281f','#17100e','#f0e0c4'],['#fbf9f4','none','none']][n];
  return `<svg viewBox="0 0 200 250" role="img" aria-label="Mặt nạ, đã gỡ ${n} lớp"><path d="M100 8c56 0 82 38 80 98-2 66-38 132-80 134-42-2-78-68-80-134C18 46 44 8 100 8z" fill="${face}" stroke="#e0ab52" stroke-width="3"/>${n<3?`<path d="M42 92c14-24 36-24 48-6M158 92c-14-24-36-24-48-6" fill="none" stroke="${brow}" stroke-width="11" stroke-linecap="round"/><path d="M48 112c12-10 28-10 38 0-10 9-28 9-38 0zM152 112c-12-10-28-10-38 0 10 9 28 9 38 0z" fill="#fff" stroke="${brow}" stroke-width="3"/><circle cx="68" cy="112" r="5"/><circle cx="132" cy="112" r="5"/><path d="M100 40v34M84 48c6 8 26 8 32 0M34 140c14 6 24 20 26 38M166 140c-14 6-24 20-26 38" stroke="${mark}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M76 192c14-10 34-10 48 0-14 8-34 8-48 0z" fill="#7c1512"/>`:''}</svg>`}

/* ---------- hộp thoại ---------- */
function dialog(html){const d=$('#dlg');d.innerHTML=`<div class="closebar"><button data-act="close" aria-label="Đóng">×</button></div><div class="sheet">${html}</div>`;if(!d.open)d.showModal();d.scrollTop=0}
$('#dlg').addEventListener('click',e=>{if(e.target===$('#dlg'))$('#dlg').close()});
function combo(c){if(!c)return'';const im=c.svgs.map((s,i)=>img(s,'',c.ids[i])).join('');
  if(c.mode==='row')return `<h3>${esc(c.label)}</h3><div class="comboRow">${im}</div>`;
  if(c.mode==='stack')return `<h3>${esc(c.label)}</h3><div class="comboStack" id="cs">${im}</div><label>Kéo để chồng lên<input type="range" id="csr" min="0" max="100" value="100" aria-label="Khoảng cách giữa ba tờ"></label>`;
  return `<h3>${esc(c.label)}</h3><div class="comboJoin" id="cj">${im}</div><button class="btn" data-act="mirror">Soi gương</button>`}
function stackMove(){const v=+$('#csr').value;[...$('#cs').children].forEach((e,i)=>e.style.transform=`translate(${(i-1)*v*.32}%,${(i-1)*v*.08}%)`)}
function cardView(c,extra=''){dialog(`<div class="kick">${esc(c.id)}</div><h2 id="dlgTitle">${esc(c.title)}</h2>${img(c.svg,'art',c.title)}<p>${esc(c.body)}</p>${combo(c.combo)}${extra}`);if($('#csr')){$('#csr').oninput=stackMove;stackMove()}}
const cardBtn=(c,isNew)=>`<button class="card ${isNew?'new':''} ${/^(A14|B14|L04|A03|B03|L02)$/.test(c.id)?'tall':''}" data-act="card" data-id="${esc(c.id)}">${img(c.svg)}<span class="b"><small>${esc(c.id)}</small><strong>${esc(c.title)}</strong>${c.svg?'':`<em>${esc(c.body)}</em>`}</span></button>`;

/* ---------- vào phòng ---------- */
let me=load('hk-me',null),view='login',tab='ban';
const hash=new URLSearchParams(location.hash.slice(1));
function login(mode=hash.get('p')?'p':'p'){
  const saved=me||{};
  $('#app').innerHTML=`<div class="curtain"></div><form class="login" id="lf"><div class="stack"><h1>Đêm Hát Ké</h1><p class="dim">Đình An Trạch, tháng Mười Một, năm Quý Dậu 1993.</p></div>
  <div class="seg"><button type="button" data-act="mode" data-m="p" aria-pressed="${mode==='p'}">Người chơi</button><button type="button" data-act="mode" data-m="g" aria-pressed="${mode==='g'}">Người dẫn</button></div>
  ${mode==='p'?`<label>Mã phòng<input name="room" required autocapitalize="characters" autocomplete="off" placeholder="HK-0000" value="${esc(hash.get('p')||saved.room||'')}"></label>
  <label>Vai của bạn<select name="role" required><option value="">Chọn vai</option>${ROLES.map(r=>`<option value="${r[0]}" ${(hash.get('v')||saved.role)===r[0]?'selected':''}>${r[1]}</option>`).join('')}</select></label>
  <label>Mã riêng, 4 số<input name="pin" required inputmode="numeric" autocomplete="off" maxlength="4" value="${esc(hash.get('k')||'')}"></label>`
  :`<label>Mật khẩu người dẫn<input name="pw" type="password" required autocomplete="current-password"></label>`}
  <button class="btn main">Vào</button><p class="dim" id="lerr" role="alert"></p></form>`;
  $('#lf').onsubmit=async e=>{e.preventDefault();audio();const f=new FormData(e.target);const err=$('#lerr');
    if(mode==='p'){let room=f.get('room').trim().toUpperCase().replace(/\s/g,'');if(/^\d{4}$/.test(room))room='HK-'+room;me={room,role:f.get('role'),pin:f.get('pin').trim()};err.textContent='Đang tìm phòng…';
      try{const ok=await checkPlayer(me);if(!ok){err.textContent='Không khớp. Kiểm tra mã phòng, vai và mã riêng.';return}}catch{err.textContent='Chưa nối được mạng. Thử lại.';return}
      save('hk-me',me);history.replaceState(null,'',location.pathname+location.search);startPlayer()}
    else{err.textContent='Đang mở…';const d=await decrypt(f.get('pw').trim());if(!d){err.textContent='Sai mật khẩu.';return}sessionStorage.setItem('hk-pw',f.get('pw').trim());D=d;startGM()}}}
async function checkPlayer(m){const k=`${m.room}:${m.role}:${m.pin}`;if(!net.db)return !!load('net:'+k,null);const {data,error}=await net.db.from('room_states').select('room_code').eq('room_code',k).maybeSingle();if(error)throw error;return !!data}

/* ---------- người chơi ---------- */
let P={pub:null,mine:null,out:{}},fxSeen=0;
const pubKey=r=>`${r}:ban`;
function startPlayer(){view='player';tab='ban';P={pub:null,mine:null,out:load(`hk-out-${me.room}-${me.role}`,{})};fxSeen=load(`hk-fx-${me.room}-${me.role}`,0);render();
  const mk=`${me.room}:${me.role}:${me.pin}`;
  net.watch([pubKey(me.room),mk],(k,s)=>{
    if(k===mk){P.mine=s}else{const first=!P.pub;if(P.pub&&P.pub.game!==s.game){P.out={};localStorage.removeItem(`hk-seen-${me.room}-${me.role}`)}
      P.pub=s;if(s.fx&&s.fx.n!==fxSeen){fxSeen=s.fx.n;save(`hk-fx-${me.room}-${me.role}`,fxSeen);if(!first||Date.now()-s.fx.t<9000){blackout(s.fx.text);tab='ban';setTimeout(render,400);return}}}
    render()});
  sendOut({})}
function sendOut(patch){P.out={...P.out,...patch,at:Date.now()};save(`hk-out-${me.room}-${me.role}`,P.out);return net.set(`${me.room}:${me.role}:${me.pin}:out`,P.out)}
const seenIds=()=>new Set(load(`hk-seen-${me.room}-${me.role}`,[]));
const seeCard=id=>{const s=seenIds();s.add(id);save(`hk-seen-${me.room}-${me.role}`,[...s])};
function playerHtml(){const p=P.pub,mine=P.mine||{cards:[],letters:[]};if(!p)return `<main><div class="empty">Đang vào phòng…</div></main>`;
  const seen=seenIds(),open=p.open||[],own=(mine.cards||[]).filter(c=>!open.some(o=>o.id===c.id));
  const nOwn=own.filter(c=>!seen.has(c.id)).length+(mine.letters||[]).filter(l=>!seen.has(l.id)).length;
  const b=p.ballot,voted=b&&P.out.ballot&&P.out.ballot.n===b.n;let body='';
  if(tab==='ban')body=`${p.mask?`<div class="maskbox">${maskSvg(p.masks||{})}${p.loops?`<p class="dim">Trống đã vang ${p.loops} lần</p>`:''}</div>`:''}
    ${p.vong?`<section class="panel"><div class="dim">Vọng</div><h2>${esc(p.vong.body)}</h2></section>`:''}
    ${p.slips?`<section class="panel"><h2>Sáu phiếu, đã xáo</h2><div class="slips">${p.slips.map(s=>`<div class="slip ${s==='ve'?'ve':''}">${s==='ve'?'vẽ':'trắng'}</div>`).join('')}</div></section>`:''}
    ${open.length?`<h2>Thẻ trên bàn</h2><div class="grid">${[...open].reverse().map(c=>cardBtn(c,!seen.has(c.id))).join('')}</div>`:`<div class="empty">${p.phase?'Trên bàn chưa có thẻ nào.':'Chờ người dẫn mở màn.'}</div>`}`;
  if(tab==='toi')body=`${own.length?`<h2>Thẻ bạn đang cầm</h2><p class="dim">Chỉ bạn thấy. Bạn được kể thiếu, không được bịa.</p><div class="grid">${own.map(c=>cardBtn(c,!seen.has(c.id))).join('')}</div>`:`<div class="empty">Bạn chưa cầm thẻ nào.</div>`}
    ${(mine.letters||[]).length?`<h2>Giấy gửi riêng bạn</h2><div class="grid">${mine.letters.map(l=>`<button class="card ${seen.has(l.id)?'':'new'}" data-act="letter" data-id="${esc(l.id)}"><span class="b"><small>Kín</small><strong>${esc(l.title)}</strong></span></button>`).join('')}</div>`:''}`;
  if(tab==='phieu')body=!b?`<div class="empty">Chưa có phiếu nào. Khi người dẫn mở phiếu, nó hiện ở đây.</div>`:voted?`<div class="panel"><h2>Đã nộp phiếu</h2><p class="dim">Chờ đủ sáu người. Bạn còn đổi được tới khi phiếu được lật.</p><button class="btn" data-act="revote">Đổi phiếu</button></div>`
    :b.type==='ten'?`<div class="panel"><h2>Ai đã ra tay?</h2><p class="dim">Chỉ người dẫn thấy phiếu này.</p>${ROLES.map(r=>`<button class="btn" data-act="vote" data-v="${r[0]}">${r[1]}</button>`).join('')}<button class="btn" data-act="vote" data-v="khac">Người khác</button></div>`
    :`<div class="panel"><h2>Bạn đã nói hết chưa?</h2><p class="dim">Sáu phiếu được xáo rồi mới lật. Không ai biết phiếu nào của ai.</p><button class="btn" data-act="vote" data-v="trang">Mặt trắng: tôi đã nói</button><button class="btn" data-act="vote" data-v="ve">Mặt vẽ: tôi còn giấu</button></div>`;
  if(tab==='ghi')body=`<label>Ghi chú của bạn<textarea id="notes" style="min-height:46dvh" placeholder="Ai nói gì, lúc mấy giờ…">${esc(load(`hk-note-${me.room}-${me.role}`,''))}</textarea></label><p class="dim">Lưu trên máy này. Không ai thu được.</p><button class="btn" data-act="leave">Rời phòng</button>`;
  const t=(id,n,c)=>`<button data-act="tab" data-t="${id}" ${tab===id?'aria-current="page"':''}>${n}${c?`<b>${c}</b>`:''}</button>`;
  return `<main>${body}</main><nav class="tabs" aria-label="Mục">${t('ban','Bàn',open.filter(c=>!seen.has(c.id)).length)}${t('toi','Của bạn',nOwn)}${t('phieu','Phiếu',b&&!voted?'!':0)}${t('ghi','Ghi chú')}</nav>`}

/* ---------- người dẫn ---------- */
let D=null,G=null,outs={};
async function decrypt(pw){if(!crypto.subtle){toast('Cần mở bằng https hoặc localhost.');return null}
  const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),x=window.HK_DATA;
  try{const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b(x.s),iterations:300000,hash:'SHA-256'},await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b(x.i)},k,b(x.c))))}catch{return null}}
const freshGame=(room,pins)=>({room:room||'HK-'+(1000+rnd(9000)),pins:pins||Object.fromEntries(ROLES.map(r=>[r[0],String(1000+rnd(9000))])),game:Date.now(),phase:'',open:[],held:{},letters:{},back:[],masks:{},mask:false,loops:0,vong:null,ballot:null,slips:null,fx:null});
function startGM(){view='gm';tab='dan';G=load('hk-gm',null)||freshGame();watchGM();push();render()}
function watchGM(){outs={};net.watch(ROLES.map(r=>`${G.room}:${r[0]}:${G.pins[r[0]]}:out`),(k,s)=>{outs[k.split(':')[1]]=s;if($('#dlg').open){softRefresh=true;return}render()})}
let softRefresh=false;$('#dlg').addEventListener('close',()=>{if(softRefresh){softRefresh=false;render()}});
const cardOf=id=>D.cards.find(c=>c.id===id);
const slim=c=>({id:c.id,title:c.title,body:c.body,svg:c.svg,combo:c.combo});
let last={};
async function push(){save('hk-gm',G);const st=D.steps.find(s=>s.id===G.phase);
  const rows={[pubKey(G.room)]:{game:G.game,phase:G.phase,night:st?st.night:'',sub:st?st.sub:'',open:G.open.map(i=>slim(cardOf(i))),masks:G.masks,mask:G.mask,loops:G.loops,vong:G.vong,ballot:G.ballot&&{n:G.ballot.n,type:G.ballot.type},slips:G.slips,fx:G.fx}};
  for(const [r] of ROLES)rows[`${G.room}:${r}:${G.pins[r]}`]={cards:Object.entries(G.held).filter(([i,w])=>w===r&&!G.open.includes(i)).map(([i])=>slim(cardOf(i))),letters:G.letters[r]||[]};
  const ch=Object.entries(rows).filter(([k,v])=>last[k]!==JSON.stringify(v));
  const res=await Promise.all(ch.map(async([k,v])=>{const ok=await net.set(k,v).catch(()=>false);if(ok)last[k]=JSON.stringify(v);return ok}));
  if(res.includes(false)){net.mark(false);clearTimeout(push.t);push.t=setTimeout(push,3000)}}
const upd=fn=>{fn();push();render()};
const letter=(r,l)=>{G.letters[r]=[...(G.letters[r]||[]).filter(x=>x.id!==l.id),l]};
const fire=text=>{G.fx={n:(G.fx?.n||0)+1,t:Date.now(),text};drum();blackout(text)};
function deal(p){const cs=D.cards.filter(c=>c.id[0]===p);cs.filter(c=>c.open).forEach(c=>G.open.includes(c.id)||G.open.push(c.id));
  const rest=cs.filter(c=>!c.open).map(c=>c.id),per=Math.ceil(rest.length/6);let best;
  for(let t=0;t<200;t++){const seats=shuffle(ROLES.flatMap(r=>Array(per).fill(r[0]))),o=shuffle(rest);best=o.map((id,i)=>[id,seats[i]]);if(best.every(([i,r])=>D.avoid[i]!==r))break}
  best.forEach(([i,r])=>G.held[i]=r)}
function step(id){const s=D.steps.find(x=>x.id===id);upd(()=>{
  if(s.wipe){G.back=[...new Set([...G.open,...Object.keys(G.held)])];G.open=[];G.held={};G.letters={};G.ballot=null;G.slips=null}
  G.phase=id;if(s.deal)deal(s.deal);if(s.open)s.open.forEach(i=>{if(!G.open.includes(i))G.open.push(i)});
  if(s.diem){const ds=shuffle(D.diem.filter(d=>d.hoi===s.diem));ROLES.forEach((r,i)=>letter(r[0],{id:ds[i].id,title:'Điềm',body:[ds[i].body],note:'Làm kín trong Hồi này. Đừng nhận là mình. Không thích thì bỏ qua.'}))}
  if(s.mau)ROLES.forEach(r=>letter(r[0],{id:'M-'+r[0],title:'Mẩu nhớ',body:[D.mau[r[0]]],note:'Chỉ mình bạn biết.'}));
  if(s.back)G.open=[...new Set([...G.open,...G.back])];if(s.mask)G.mask=true;if(s.fx)fire(s.night+'\n'+s.sub)});
  toast('Đã chuyển sang '+s.name)}
function gmHtml(){const cur=D.steps.findIndex(s=>s.id===G.phase),b=G.ballot;
  const votes=b?ROLES.map(r=>[r[0],outs[r[0]]?.ballot?.n===b.n?outs[r[0]].ballot.v:null]):[];const got=votes.filter(v=>v[1]).length;let body='';
  if(tab==='dan')body=`<div class="cols"><section class="stack"><h2>Tiến trình</h2><div class="steps">${D.steps.map((s,i)=>`<button class="btn ${i===cur?'on':''}" data-act="step" data-id="${s.id}"><span>${esc(s.name)}</span><span class="dim">${i===cur?'đang ở đây':i<cur?'đã qua':''}</span></button>`).join('')}</div></section>
   <section class="stack"><div class="panel"><h2>Phiếu kín</h2>${b?`<p>${b.type==='ten'?'Ai đã ra tay?':'Đã nói hết chưa?'} <strong>${got}/6</strong> đã nộp.</p>${b.type==='ten'?`<div class="list">${votes.map(([r,v])=>`<div class="li"><div>${roleName(r)}</div><div class="dim">${v?(roleName(v)||'Người khác'):'chưa nộp'}</div></div>`).join('')}</div>`:`<button class="btn main" data-act="flip" ${got<6?'disabled':''}>Xáo và lật cả sáu phiếu</button>`}<button class="btn" data-act="endballot">Đóng phiếu</button>`:`<div class="row"><button class="btn" data-act="ballot" data-v="ten">Bầu hung thủ</button><button class="btn" data-act="ballot" data-v="mat">Phiếu mặt trắng, mặt vẽ</button></div>`}
     ${G.slips?`<div class="slips">${G.slips.map(s=>`<div class="slip ${s==='ve'?'ve':''}">${s==='ve'?'vẽ':'trắng'}</div>`).join('')}</div>`:''}</div>
   <div class="panel"><h2>Ba chốt</h2><div class="row"><div style="width:96px">${maskSvg(G.masks)}</div><div class="stack" style="flex:1;min-width:150px">${[['moc','Gỡ lớp mốc'],['den','Gỡ lớp đen'],['do','Gỡ lớp đỏ']].map(([k,n],i)=>`<button class="btn small" data-act="mask" data-v="${k}" ${G.masks[k]||(i&&!G.masks[['moc','den'][i-1]])?'disabled':''}>${G.masks[k]?'Đã gỡ':n}</button>`).join('')}</div></div>
     <button class="btn main" data-act="trong">Trống vang</button><p class="dim">Số lần trống vang: <strong style="color:var(--text)">${G.loops}</strong></p>
     <label>Phong bì chốt mốc<select data-chg="phongbi"><option value="">Mở phong bì của…</option>${ROLES.map(r=>`<option value="${r[0]}">${r[1]}</option>`).join('')}</select></label></div>
   <button class="btn" data-act="drum">Chỉ phát tiếng trống</button></section></div>`;
  if(tab==='the')body=['A','B','C','L'].map((p,i)=>`<section class="stack"><h2>${['Hồi 1','Hồi 2','Hồi 3','Phần cuối'][i]}</h2><div class="list panel">${D.cards.filter(c=>c.id[0]===p).map(c=>`<div class="li"><div><button class="name" data-act="gcard" data-id="${c.id}">${c.id}. ${esc(c.title)}</button><div class="dim">${esc(c.use)}</div></div><select data-chg="place" data-id="${c.id}" aria-label="Nơi đặt thẻ ${c.id}"><option value="">Úp</option><option value="ban" ${G.open.includes(c.id)?'selected':''}>Cả bàn</option>${ROLES.map(r=>`<option value="${r[0]}" ${!G.open.includes(c.id)&&G.held[c.id]===r[0]?'selected':''}>${r[1]}</option>`).join('')}</select></div>`).join('')}</div></section>`).join('');
  if(tab==='thu')body=`<section class="stack"><h2>Sáu lá thư</h2><p class="dim">Đọc bằng giấy thì hay hơn. Nút Gửi đưa thư vào máy người nhận.</p><div class="panel list">${D.thu.map(t=>`<div class="li"><button class="name" data-act="gthu" data-id="${t.so}">${t.so}. ${esc(t.ten)}</button><button class="btn small" data-act="sendthu" data-id="${t.so}">${(G.letters[t.to]||[]).some(x=>x.id==='T'+t.so)?'Đã gửi':'Gửi'}</button></div>`).join('')}<div class="li"><button class="name" data-act="gniem">Tờ niêm phong</button><button class="btn small" data-act="sendniem">${(G.letters.cu||[]).some(x=>x.id==='NP')?'Đã gửi':'Gửi Mạc Cư'}</button></div></div></section>
   <section class="stack"><h2>Mẩu nhớ và điều phải nói</h2><div class="panel list">${ROLES.map(r=>`<div class="li"><div><strong>${r[1]}</strong><div class="dim">${esc(D.phaiNoi[r[0]])}</div></div></div>`).join('')}</div></section>`;
  if(tab==='phong')body=`<section class="panel"><div class="dim">Mã phòng</div><div class="count">${esc(G.room)}</div><p class="dim">Gửi mỗi người đúng đường dẫn của họ. Mở ra là vào thẳng vai.</p></section>
   <section class="panel list">${ROLES.map(r=>{const o=outs[r[0]];return `<div class="li"><div><strong>${r[1]}</strong><div class="dim">Mã riêng ${G.pins[r[0]]}. ${o?'Đã vào phòng':'Chưa vào'}</div></div><button class="btn small" data-act="link" data-v="${r[0]}">Chép link</button></div>`}).join('')}</section>
   <div class="row"><button class="btn" data-act="newgame">Ván mới</button><button class="btn" data-act="leave">Thoát</button></div>`;
  const t=(id,n)=>`<button data-act="tab" data-t="${id}" ${tab===id?'aria-current="page"':''}>${n}</button>`;
  return `<main>${body}</main><nav class="tabs" aria-label="Mục">${t('dan','Dẫn')}${t('the','Thẻ')}${t('thu','Thư')}${t('phong','Phòng')}</nav>`}

/* ---------- vẽ màn hình ---------- */
function render(){if(view==='login')return login();if(document.activeElement?.id==='notes')return;
  const p=view==='gm'?D.steps.find(s=>s.id===G.phase):P.pub;const y=scrollY;
  const title=p&&p.night?`<h1>${esc(p.night)}</h1><p class="dim">${esc(p.sub)}</p>`:`<h1>Đêm Hát Ké</h1><p class="dim">Chưa mở màn</p>`;
  $('#app').innerHTML=`<div class="curtain"></div><header class="top"><div>${title}${view==='player'?`<p>${roleName(me.role)}</p>`:''}</div><div id="net" class="net ${net.ok?'ok':'off'}">${net.ok?'Đã nối':'Đang nối'}</div></header>${view==='gm'?gmHtml():playerHtml()}`;scrollTo(0,y)}
const ask=(title,text,act,label,data='')=>dialog(`<h2 id="dlgTitle">${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn main" data-act="${act}" ${data}>${esc(label)}</button><button class="btn" data-act="close">Để sau</button></div>`);
const letterView=l=>dialog(`<div class="letter stack"><h2 id="dlgTitle">${esc(l.title)}</h2>${l.body.map(b=>`<p>${esc(b)}</p>`).join('')}${l.note?`<p class="note" style="font-size:15px">${esc(l.note)}</p>`:''}</div>`);
const thuOf=t=>({id:'T'+t.so,title:t.ten,body:t.body});
const acts={
 close(){$('#dlg').close()},mode(d){login(d.m)},tab(d){tab=d.t;scrollTo(0,0);render()},mirror(){$('#cj').classList.toggle('mirror')},
 card(d){const c=[...(P.pub?.open||[]),...(P.mine?.cards||[])].find(x=>x.id===d.id);if(!c)return;seeCard(c.id);const own=!P.pub.open.some(x=>x.id===c.id);cardView(c,own?'<p class="note">Chỉ bạn thấy thẻ này.</p>':'');render()},
 letter(d){const l=P.mine.letters.find(x=>x.id===d.id);seeCard(l.id);letterView(l);render()},
 vote(d){sendOut({ballot:{n:P.pub.ballot.n,v:d.v}}).then(ok=>toast(ok?'Đã nộp phiếu':'Chưa gửi được, thử lại'));render()},revote(){P.out.ballot=null;render()},
 leave(){ask('Rời phòng?',view==='gm'?'Ván đang chơi vẫn được lưu trên máy này.':'Ghi chú của bạn vẫn còn trên máy này. Muốn vào lại cần mã riêng.','leave2','Rời')},
 leave2(){$('#dlg').close();net.stop();sessionStorage.removeItem('hk-pw');localStorage.removeItem('hk-me');me=null;view='login';login()},
 step(d){const s=D.steps.find(x=>x.id===d.id),i=D.steps.indexOf(s),c=D.steps.findIndex(x=>x.id===G.phase);if(s.id===G.phase)return;
   if(i<=c)return ask('Quay lại '+s.name+'?','Phần này đã qua. Thẻ có thể bị chia lại.','step2','Quay lại',`data-id="${s.id}"`);
   ask(s.name,s.warn||(s.deal?'Mở thẻ chung và chia thẻ kín cho sáu người.':s.mau?'Mở thẻ và gửi kín Mẩu nhớ cho từng người.':'Mở thẻ của phần này cho cả bàn.'),'step2','Bắt đầu',`data-id="${s.id}"`)},
 step2(d){$('#dlg').close();step(d.id)},
 gcard(d){const c=cardOf(d.id);cardView(c,`<p class="note">Để làm gì: ${esc(c.use)}</p>`)},
 gthu(d){letterView(thuOf(D.thu.find(t=>t.so==d.id)))},gniem(){letterView({title:'Tờ niêm phong',body:['Ngoài bì: '+D.niemphong.ngoai,...D.niemphong.trong]})},
 sendthu(d){const t=D.thu.find(t=>t.so==d.id);upd(()=>letter(t.to,thuOf(t)));toast('Đã gửi cho '+roleName(t.to))},
 sendniem(){ask('Gửi tờ niêm phong?','Mạc Cư sẽ đọc được bên trong ngay. Chỉ gửi khi người chơi đã quyết.','sendniem2','Gửi')},
 sendniem2(){$('#dlg').close();upd(()=>letter('cu',{id:'NP',title:'Tờ niêm phong',body:D.niemphong.trong}))},
 ballot(d){upd(()=>{G.ballot={n:Date.now(),type:d.v};G.slips=null})},endballot(){upd(()=>{G.ballot=null})},
 flip(){upd(()=>{G.slips=shuffle(ROLES.map(r=>outs[r[0]].ballot.v));G.ballot=null})},
 mask(d){upd(()=>{G.masks[d.v]=true;G.vong=null;G.slips=null})},
 trong(){upd(()=>{G.loops++;const v=D.vong[Math.min(G.loops,5)-1];G.vong={id:v.id,body:v.body};G.slips=null;G.ballot=null;fire('Đêm mười sáu.\nBảy suất cơm.')});setTimeout(()=>{const v=D.vong[Math.min(G.loops,5)-1];dialog(`<div class="kick">${v.id}. Đọc to</div><h2 id="dlgTitle">${esc(v.body)}</h2><p class="note">Gợi ý thêm: ${esc(v.use)}</p>`)},8800)},
 drum(){drum()},
 link(d){const u=`${location.origin}${location.pathname}${location.search}#p=${G.room}&v=${d.v}&k=${G.pins[d.v]}`;navigator.clipboard?.writeText(u).then(()=>toast('Đã chép link của '+roleName(d.v)),()=>prompt('Chép link này:',u))??prompt('Chép link này:',u)},
 newgame(){ask('Bắt đầu ván mới?','Mọi thẻ úp lại, mã phòng và mã riêng đổi mới. Không hoàn tác được.','newgame2','Ván mới')},
 newgame2(){$('#dlg').close();G=freshGame();last={};watchGM();push();render()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)acts[b.dataset.act]?.(b.dataset)});
document.addEventListener('input',e=>{if(e.target.id==='notes')save(`hk-note-${me.room}-${me.role}`,e.target.value)});
document.addEventListener('change',e=>{const d=e.target.dataset,v=e.target.value;
  if(d.chg==='place')upd(()=>{G.open=G.open.filter(x=>x!==d.id);delete G.held[d.id];if(v==='ban')G.open.push(d.id);else if(v)G.held[d.id]=v});
  if(d.chg==='phongbi'&&v){dialog(`<div class="kick">Phong bì: ${roleName(v)}</div><h2 id="dlgTitle">${esc(D.phongbi[v])}</h2>`);e.target.value=''}});
document.addEventListener('pointerdown',()=>audio(),{once:true});

net.init();
(async()=>{if(hash.get('p'))return login('p');const pw=sessionStorage.getItem('hk-pw');if(pw&&(D=await decrypt(pw)))return startGM();if(me)return startPlayer();login()})();
