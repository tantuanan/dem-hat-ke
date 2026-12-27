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

/* ---------- mạng ----------
   Mỗi dòng dữ liệu mang số "rev" chỉ tăng. Gửi: luôn gửi bản mới nhất; lần gửi trễ lỡ đè lên bản mới thì gửi lại.
   Nhận: bản nào có rev không lớn hơn bản đang có thì bỏ, nên gói tới trễ không kéo màn hình về phần cũ. */
const nextRev=p=>Math.max((p||0)+1,Date.now());
const net={ok:false,bad:0,db:null,ver:{},cb:null,keys:[],own:{},cur:{},saved:{},wait:null,busy:0,t0:0,
  init(){const local=new URLSearchParams(location.search).has('local');
    if(!local&&window.supabase&&window.SUPABASE_URL)this.db=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY);
    else this.db=null},
  sig:()=>{const c=new AbortController();setTimeout(()=>c.abort(),8000);return c.signal},
  /* rows: {khóa: dữ liệu}. Trả true khi đã lưu; false khi lần đầu hỏng, nhưng vẫn tự gửi lại tới khi được. */
  put(rows){for(const [k,v] of Object.entries(rows)){this.own[k]=v.rev;this.cur[k]=v}
    if(!this.db){for(const [k,v] of Object.entries(rows))save('net:'+k,v);this.mark(true);return Promise.resolve(true)}
    const p=new Promise(ok=>{this.wait=this.wait||{keys:new Set(),done:[]};this.wait.done.push(ok)});this.queue(Object.keys(rows));return p},
  queue(keys){this.wait=this.wait||{keys:new Set(),done:[]};keys.forEach(k=>this.wait.keys.add(k));this.pump()},
  async pump(){clearTimeout(this.again);if(!this.wait)return;const stuck=Date.now()-this.t0;
    if(this.busy>=3||(this.busy&&stuck<600)||(this.bad&&stuck<Math.min(400*2**this.bad,4000))){this.again=setTimeout(()=>this.pump(),150);return}
    const w=this.wait;this.wait=null;this.t0=Date.now();this.busy++;const sent={};let ok=false;for(const k of w.keys)if(this.cur[k])sent[k]=this.cur[k];
    try{const now=new Date().toISOString();const {error}=await this.db.from('room_states').upsert(Object.entries(sent).map(([room_code,state])=>({room_code,state,updated_at:now})),{onConflict:'room_code'}).abortSignal(this.sig());ok=!error}catch{}
    this.busy--;this.mark(ok);w.done.forEach(f=>f(ok));
    const redo=Object.entries(sent).filter(([k,v])=>ok?(this.saved[k]||0)>v.rev:this.cur[k]===v).map(([k])=>k);
    if(ok)for(const [k,v] of Object.entries(sent))this.saved[k]=Math.max(this.saved[k]||0,v.rev);
    if(redo.length)this.queue(redo);else this.pump()},
  async get(key){if(!this.db)return load('net:'+key,null);const {data,error}=await this.db.from('room_states').select('state').eq('room_code',key).abortSignal(this.sig()).maybeSingle();if(error)throw error;return data?.state??null},
  /* Hỏi số rev trước (rất nhẹ), chỉ tải dòng nào thật sự mới. */
  async poll(){if(!this.keys.length&&!Object.keys(this.own).length)return;
    if(!this.db){this.keys.forEach(k=>this.got(k,load('net:'+k,null)));this.mark(true);return}
    if(this.polling)return;this.polling=true;const cb=this.cb;
    try{const mine=Object.keys(this.own),asked={...this.own},idle=!this.busy&&!this.wait;
      const {data,error}=await this.db.from('room_states').select('room_code,rev:state->rev').in('room_code',[...new Set([...this.keys,...mine])]).abortSignal(this.sig());
      if(error)throw error;if(cb!==this.cb)return;const has=Object.fromEntries((data||[]).map(r=>[r.room_code,r.rev||0]));
      if(idle){const l=mine.filter(k=>asked[k]===this.own[k]&&(has[k]??-1)<asked[k]);if(l.length)this.queue(l)}
      const need=this.keys.filter(k=>k in has&&has[k]>(this.ver[k]??-1));
      if(need.length){const q=await this.db.from('room_states').select('room_code,state').in('room_code',need).abortSignal(this.sig());if(q.error)throw q.error;if(cb!==this.cb)return;(q.data||[]).forEach(r=>this.got(r.room_code,r.state))}
      this.mark(true)}catch{this.mark(false)}finally{this.polling=false}},
  got(k,s){if(!s||!this.keys.includes(k))return;const v=s.rev||0;if(v<=(this.ver[k]??-1))return;this.ver[k]=v;this.cb&&this.cb(k,s)},
  mark(v){this.bad=v?0:this.bad+1;v=v||(this.bad<2&&this.ok);if(this.ok!==v){this.ok=v;const e=$('#net');if(e){e.className='net '+(v?'ok':'off');e.textContent=v?'Đã nối':'Mất mạng'}}},
  watch(keys,cb){this.stop();this.keys=keys;this.cb=cb;this.ver={};
    const p=()=>this.poll();p();this.timer=setInterval(p,this.db?2500:700);
    if(this.db)this.ch=this.db.channel('hk-'+keys[0]+'-'+rnd(1e6)).on('postgres_changes',{event:'*',schema:'public',table:'room_states',filter:`room_code=in.(${keys.join(',')})`},m=>m.new&&this.got(m.new.room_code,m.new.state)).subscribe(st=>{if(st==='SUBSCRIBED')p()})},
  stop(){clearInterval(this.timer);this.keys=[];this.cb=null;this.own={};if(this.ch){this.db.removeChannel(this.ch);this.ch=null}}};
addEventListener('online',()=>net.poll());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)net.poll()});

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

/* ---------- Lá Mặt: mỗi lần trống vang thêm một nét ---------- */
const okPath=s=>typeof s==='string'&&s.length<2500&&/^M[\d ML]+$/.test(s);
const strokes=a=>(Array.isArray(a)?a:[]).filter(okPath);
const NET=['#1d1a1b','#a8281f','#5d6352','#8a5a1e','#33415c'];
const faceSvg=(a,id='',name='')=>`<svg ${id?`id="${id}"`:''} class="lamat" viewBox="0 0 200 250" role="img" aria-label="Lá Mặt ${esc(name)}, ${strokes(a).length} nét"><path d="M100 8c56 0 82 38 80 98-2 66-38 132-80 134-42-2-78-68-80-134C18 46 44 8 100 8z" fill="#fbf9f4" stroke="#8a7a68" stroke-width="2"/><path d="M50 112c11-8 25-8 35 0M115 112c10-8 24-8 35 0M82 192c12 5 24 5 36 0" fill="none" stroke="#d3c7b6" stroke-width="2.5" stroke-linecap="round"/>${strokes(a).map((s,i)=>`<path d="${s}" fill="none" stroke="${NET[i%NET.length]}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;
let net1='';
function drawFace(){const a=strokes(P.out.mat),left=(P.pub.loops||0)-a.length;net1='';
  dialog(`<h2 id="dlgTitle">Lá Mặt của bạn</h2><p>${left>0?`Vẽ một nét, không nhấc tay. Còn ${left} nét. Nét đã giữ thì không xóa được.`:'Mỗi lần trống vang, mặt này thêm một nét.'}</p><div class="maskbox">${faceSvg(a,'lm')}</div>${left>0?'<div class="row"><button class="btn main" data-act="keepnet" id="kn" disabled>Giữ nét này</button><button class="btn" data-act="mat">Vẽ lại</button></div>':''}`);
  if(left<=0)return;const s=$('#lm'),NS='http://www.w3.org/2000/svg';let pts=null,el;s.classList.add('ve');
  const at=e=>{const r=s.getBoundingClientRect(),c=(v,m)=>Math.max(0,Math.min(m,Math.round(v)));return [c((e.clientX-r.left)/r.width*200,200),c((e.clientY-r.top)/r.height*250,250)]};
  const draw=()=>el.setAttribute('d',net1='M'+pts.map(p=>p.join(' ')).join('L'));
  s.onpointerdown=e=>{if(net1)return;e.preventDefault();s.setPointerCapture(e.pointerId);pts=[at(e)];el=document.createElementNS(NS,'path');for(const [k,v] of Object.entries({fill:'none',stroke:NET[a.length%NET.length],'stroke-width':7,'stroke-linecap':'round','stroke-linejoin':'round'}))el.setAttribute(k,v);s.append(el)};
  s.onpointermove=e=>{if(!pts||pts.length>220)return;const p=at(e),l=pts[pts.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])<2)return;pts.push(p);draw()};
  s.onpointerup=s.onpointercancel=()=>{if(!pts)return;if(pts.length<2)pts.push([...pts[0]]);draw();pts=null;$('#kn').disabled=false}}

/* ---------- giấy tờ kèm thư ---------- */
const soRows=(a,n=10)=>Array.from({length:n},(_,i)=>{const r=Array.isArray(a)?a[i]:null;return [String(r?.[0]??'').slice(0,60),String(r?.[1]??'').slice(0,60)]});
const table=(h,rows)=>`<table><thead><tr>${h.map(x=>`<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const soTable=a=>table(['','Họ tên','Việc trong nghề'],soRows(a).map((r,i)=>[i+1,...r]));
function paper(g,edit){const h=`<h3>${esc(g.title)}</h3>`;
  if(g.kind==='hinh')return `<section class="giay hinh">${h}${img(g.svg,'art',g.title)}</section>`;
  if(g.kind==='bang')return `<section class="giay">${h}${table(g.head,g.rows)}</section>`;
  if(g.kind==='so')return `<section class="giay">${h}${edit?`<div class="so">${soRows(P.out.so,g.rows).map((r,i)=>`<b>${i+1}</b><input data-so="${i}" data-c="0" maxlength="60" aria-label="Dòng ${i+1}, họ tên" placeholder="Họ tên" value="${esc(r[0])}"><input data-so="${i}" data-c="1" maxlength="60" aria-label="Dòng ${i+1}, việc trong nghề" placeholder="Việc" value="${esc(r[1])}">`).join('')}</div>`:soTable([])}</section>`;
  return `<section class="giay ${g.gach?'gach':''}">${h}${g.body.map(b=>`<p>${esc(b)}</p>`).join('')}${g.ky?`<p class="ky">${esc(g.ky)}</p>`:''}${g.cuoi?`<p class="cuoi">${esc(g.cuoi)}</p>`:''}</section>`}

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
let P={pub:null,mine:null,out:{}},fxSeen=0,ackT,ackRev=0;
const pubKey=r=>`${r}:ban`;
/* Báo "đã nhận" nằm ở dòng riêng, không đụng tới phiếu và chữ của người chơi. */
const sendAck=()=>{clearTimeout(ackT);ackT=setTimeout(()=>{if(view!=='player'||!me)return;ackRev=nextRev(ackRev);net.put({[`${me.room}:${me.role}:${me.pin}:ack`]:{a:[P.pub?.rev||0,P.mine?.rev||0],rev:ackRev}})},250)};
function startPlayer(){view='player';tab='ban';const id=`${me.room}-${me.role}`,mk=`${me.room}:${me.role}:${me.pin}`;P={pub:null,mine:null,out:load('hk-out-'+id,{})};fxSeen=load('hk-fx-'+id,0);render();
  net.watch([pubKey(me.room),mk,mk+':out'],(k,s)=>{
    if(k===mk+':out'){if(baseOk)adopt(s);render();return}
    sendAck();
    if(k===mk){P.mine=s}else{const first=!P.pub;if(P.pub&&P.pub.game!==s.game){P.out={rev:P.out.rev};localStorage.removeItem('hk-seen-'+id)}
      P.pub=s;if(s.fx&&s.fx.n!==fxSeen){fxSeen=s.fx.n;save('hk-fx-'+id,fxSeen);if(!first||Date.now()-s.fx.t<9000){blackout(s.fx.text);tab='ban';setTimeout(render,400);return}}}
    render()});
  loadBase(mk+':out');sendAck()}
/* Đọc xong dữ liệu cũ của vai này trên máy chủ rồi mới được ghi, để đổi máy hay mở hai máy không đè mất phiếu. */
let base,baseOk=false,patch={};
const saveOut=()=>save(`hk-out-${me.room}-${me.role}`,P.out);
const adopt=s=>{if((s.rev||0)<=(P.out.rev||0))return;const k=`${me.room}:${me.role}:${me.pin}:out`;P.out=s;saveOut();if(net.own[k]){net.own[k]=s.rev;net.cur[k]=s}};
function loadBase(k){baseOk=false;patch={};const mine=me;base=(async()=>{for(;;){if(me!==mine||view!=='player')return false;try{const s=await net.get(k);if(me!==mine)return false;if(s&&(s.rev||0)>(P.out.rev||0))P.out={...s,...patch};baseOk=true;saveOut();render();return true}catch{await new Promise(f=>setTimeout(f,1000))}}})()}
async function sendOut(p){P.out={...P.out,...p};if(!baseOk)Object.assign(patch,p);saveOut();if(!await base)return false;
  P.out={...P.out,rev:nextRev(P.out.rev)};saveOut();return net.put({[`${me.room}:${me.role}:${me.pin}:out`]:P.out})}
const seenIds=()=>new Set(load(`hk-seen-${me.room}-${me.role}`,[]));
const seeCard=id=>{const s=seenIds();s.add(id);save(`hk-seen-${me.room}-${me.role}`,[...s])};
function playerHtml(){const p=P.pub,mine=P.mine||{cards:[],letters:[]};if(!p)return `<main><div class="empty">Đang vào phòng…</div></main>`;
  const seen=seenIds(),open=p.open||[],own=(mine.cards||[]).filter(c=>!open.some(o=>o.id===c.id));
  const nOwn=own.filter(c=>!seen.has(c.id)).length+(mine.letters||[]).filter(l=>!seen.has(l.id)).length;
  const matLeft=(p.loops||0)-strokes(P.out.mat).length;
  const b=p.ballot,voted=b&&P.out.ballot&&P.out.ballot.n===b.n;let body='';
  if(tab==='ban')body=`${p.mask?`<div class="maskbox">${maskSvg(p.masks||{})}${p.loops?`<p class="dim">Trống đã vang ${p.loops} lần</p>`:''}</div>`:''}
    ${p.ghe?`<figure class="ghe">${img(p.ghe,'','Cái ghế sau rèm trái')}<figcaption>Sau rèm trái</figcaption></figure>`:''}
    ${p.loops?`<button class="btn ${matLeft>0?'main':''}" data-act="mat">${matLeft>0?'Vẽ thêm một nét lên Lá Mặt':'Xem Lá Mặt của bạn'}</button>`:''}
    ${tableHtml(p)}
    ${p.vong?`<section class="panel"><div class="dim">Vọng</div><h2>${esc(p.vong.body)}</h2></section>`:''}
    ${p.slips?`<section class="panel"><h2>Sáu phiếu, đã xáo</h2><div class="slips">${p.slips.map(s=>`<div class="slip ${s==='ve'?'ve':''}">${s==='ve'?'vẽ':'trắng'}</div>`).join('')}</div></section>`:''}
    ${open.length?`<h2>Thẻ trên bàn</h2><div class="grid">${[...open].reverse().map(c=>cardBtn(c,!seen.has(c.id))).join('')}</div>`:`<div class="empty">${p.phase?'Trên bàn chưa có thẻ nào.':'Chờ người dẫn mở màn.'}</div>`}`;
  if(tab==='toi')body=`${own.length?`<h2>Thẻ bạn đang cầm</h2><p class="dim">Chỉ bạn thấy. Bạn được kể thiếu, không được bịa.</p><div class="grid">${own.map(c=>cardBtn(c,!seen.has(c.id))).join('')}</div>`:`<div class="empty">Bạn chưa cầm thẻ nào.</div>`}
    ${(mine.letters||[]).length?`<h2>Giấy gửi riêng bạn</h2><div class="grid">${mine.letters.map(l=>`<button class="card ${seen.has(l.id)?'':'new'}" data-act="letter" data-id="${esc(l.id)}"><span class="b"><small>Kín</small><strong>${esc(l.title)}</strong></span></button>`).join('')}</div>`:''}`;
  if(tab==='phieu')body=!b?`<div class="empty">Chưa có phiếu nào. Khi người dẫn mở phiếu, nó hiện ở đây.</div>`:voted?`<div class="panel"><h2>Đã nộp phiếu</h2><p class="dim">Chờ đủ sáu người. Bạn còn đổi được tới khi phiếu được lật.</p><button class="btn" data-act="revote">Đổi phiếu</button></div>`
    :b.type==='ten'?`<div class="panel"><h2>Ai đã ra tay?</h2><p class="dim">Chỉ người dẫn thấy phiếu này.</p>${ROLES.map(r=>`<button class="btn" data-act="vote" data-v="${r[0]}">${r[1]}</button>`).join('')}<button class="btn" data-act="vote" data-v="khac">Người khác</button></div>`
    :`<div class="panel"><h2>Bạn đã nói hết chưa?</h2><p class="dim">Sáu phiếu được xáo rồi mới lật. Không ai biết phiếu nào của ai.</p><button class="btn" data-act="vote" data-v="trang">Mặt trắng: tôi đã nói</button><button class="btn" data-act="vote" data-v="ve">Mặt vẽ: tôi còn giấu</button></div>`;
  if(tab==='phieu'&&p.loops>=2)body+=`<div class="panel"><h2>Nói kín với người dẫn</h2><p class="dim">Có điều khó nói trước bàn thì viết ở đây. Chỉ người dẫn đọc được.</p><textarea id="kin" maxlength="600" aria-label="Lời nhắn kín">${esc(P.out.kin||'')}</textarea><button class="btn" data-act="sendkin">Gửi kín</button></div>`;
  if(tab==='ghi')body=`<label>Ghi chú của bạn<textarea id="notes" style="min-height:46dvh" placeholder="Ai nói gì, lúc mấy giờ…">${esc(load(`hk-note-${me.room}-${me.role}`,''))}</textarea></label><p class="dim">Lưu trên máy này. Không ai thu được.</p><button class="btn" data-act="leave">Rời phòng</button>`;
  const t=(id,n,c)=>`<button data-act="tab" data-t="${id}" ${tab===id?'aria-current="page"':''}>${n}${c?`<b>${c}</b>`:''}</button>`;
  return `<main data-k="${tab}">${body}</main><nav class="tabs" aria-label="Mục">${t('ban','Bàn',open.filter(c=>!seen.has(c.id)).length||(matLeft>0?'!':0))}${t('toi','Của bạn',nOwn)}${t('phieu','Phiếu',b&&!voted?'!':0)}${t('ghi','Ghi chú')}</nav>`}

/* những thứ đang nằm giữa bàn, ngoài thẻ */
const tableHtml=p=>`${p.ruong?`<section class="giay nap"><div class="kick">Mặt trong nắp rương</div><p>${esc(p.ruong)}</p></section>`:''}
  ${p.niem?`<section class="giay niem ${p.niem.st}"><div class="kick">Tờ niêm phong</div><p>${esc(p.niem.ngoai)}</p>${p.niem.st==='kin'?'<span class="dau">Chưa bóc</span>':`<p class="cuoi">${p.niem.st==='xe'?'Đã xé bỏ. Không ai đọc được nữa.':'Đã trao cho '+roleName(p.niem.to)+'.'}</p>`}</section>`:''}
  ${p.so?`<section class="giay"><h3>Trang sổ Lưu chiếu</h3>${soTable(p.so)}</section>`:''}
  ${p.mat?`<section class="stack"><h2>Sáu Lá Mặt</h2><div class="faces">${ROLES.map(r=>`<figure>${faceSvg(p.mat[r[0]],'',r[1])}<figcaption>${r[1]}</figcaption></figure>`).join('')}</div></section>`:''}
  ${(p.bi||[]).length?`<section class="stack"><h2>Phong bì đã mở</h2>${[...p.bi].reverse().map(b=>`<div class="giay"><div class="kick">Ngoài bì: ${roleName(b.r)}</div><p>${esc(b.body)}</p></div>`).join('')}</section>`:''}`;

/* ---------- người dẫn ---------- */
let D=null,G=null,outs={},acks={};
async function decrypt(pw){if(!crypto.subtle){toast('Cần mở bằng https hoặc localhost.');return null}
  const b=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),x=window.HK_DATA;
  try{const k=await crypto.subtle.deriveKey({name:'PBKDF2',salt:b(x.s),iterations:300000,hash:'SHA-256'},await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b(x.i)},k,b(x.c))))}catch{return null}}
const onTable=()=>({bi:[],ruong:false,niem:null,so:false,mat:null});
const freshGame=(room,pins)=>({room:room||'HK-'+(1000+rnd(9000)),pins:pins||Object.fromEntries(ROLES.map(r=>[r[0],String(1000+rnd(9000))])),game:Date.now(),phase:'',open:[],held:{},letters:{},back:[],masks:{},mask:false,loops:0,vong:null,ballot:null,slips:null,fx:null,ghe:0,...onTable()});
const upgrade=g=>({ghe:0,...onTable(),...g});
function startGM(){view='gm';tab='dan';const old=load('hk-gm',null);G=old?upgrade(old):freshGame();last={};watchGM();push();render()}
function watchGM(){outs={};acks={};net.watch(ROLES.flatMap(r=>['out','ack'].map(x=>`${G.room}:${r[0]}:${G.pins[r[0]]}:${x}`)),(k,s)=>{const [,r,,x]=k.split(':');if(x==='ack'){acks[r]=s.a;render();return}outs[r]=s;if(G.so&&r==='vy')push();render()})}
/* Mở trang người dẫn ở hai tab: tab kia đổi ván thì tab này theo, không gửi đè. */
addEventListener('storage',e=>{if(e.key!=='hk-gm'||view!=='gm'||!e.newValue)return;const g=upgrade(JSON.parse(e.newValue)),moved=g.room!==G.room;G=g;if(moved){last={};watchGM()}for(const [k,v] of Object.entries(gmRows())){const j=JSON.stringify(v);if(last[k]!==j){last[k]=j;net.own[k]=G.rev||0;net.cur[k]={...v,rev:G.rev||0}}}render()});
const cardOf=id=>D.cards.find(c=>c.id===id);
const slim=c=>({id:c.id,title:c.title,body:c.body,svg:c.svg,combo:c.combo});
let last={};
function gmRows(){const st=D.steps.find(s=>s.id===G.phase);
  const rows={[pubKey(G.room)]:{game:G.game,phase:G.phase,night:st?st.night:'',sub:st?st.sub:'',open:G.open.map(i=>slim(cardOf(i))),masks:G.masks,mask:G.mask,loops:G.loops,vong:G.vong,ballot:G.ballot&&{n:G.ballot.n,type:G.ballot.type},slips:G.slips,fx:G.fx,ghe:D.ghe[G.ghe].svg,bi:G.bi,ruong:G.ruong?D.ruong:null,niem:G.niem&&{...G.niem,ngoai:D.niemphong.ngoai},so:G.so?soRows(outs.vy?.so||G.soCu):null,mat:G.mat}};
  for(const [r] of ROLES)rows[`${G.room}:${r}:${G.pins[r]}`]={cards:Object.entries(G.held).filter(([i,w])=>w===r&&!G.open.includes(i)).map(([i])=>slim(cardOf(i))),letters:G.letters[r]||[]};
  return rows}
function push(){if(G.so&&outs.vy?.so)G.soCu=soRows(outs.vy.so);
  const ch=Object.entries(gmRows()).filter(([k,v])=>last[k]!==JSON.stringify(v));
  if(ch.length){G.rev=nextRev(G.rev);net.put(Object.fromEntries(ch.map(([k,v])=>[k,{...v,rev:G.rev}])));ch.forEach(([k,v])=>last[k]=JSON.stringify(v))}
  save('hk-gm',G)}
/* Máy nào đã nhận đúng bản mới nhất */
const synced=r=>{const a=acks[r];return !!a&&a[0]>=(net.own[pubKey(G.room)]||0)&&a[1]>=(net.own[`${G.room}:${r}:${G.pins[r]}`]||0)};
function syncHtml(){const n=ROLES.filter(r=>acks[r[0]]),late=n.filter(r=>!synced(r[0]));return `<p class="dim sync">${!n.length?'Chưa có máy nào vào phòng':late.length?`Đã nhận ${n.length-late.length}/${n.length} máy. Đang chờ: ${late.map(r=>r[1]).join(', ')}`:`Cả ${n.length} máy đã nhận đủ`}</p>`}
const upd=fn=>{fn();push();render()};
const letter=(r,l)=>{G.letters[r]=[...(G.letters[r]||[]).filter(x=>x.id!==l.id),l]};
const fire=text=>{G.fx={n:(G.fx?.n||0)+1,t:Date.now(),text};drum();blackout(text)};
function deal(p){const cs=D.cards.filter(c=>c.id[0]===p);cs.filter(c=>c.open).forEach(c=>G.open.includes(c.id)||G.open.push(c.id));
  const rest=cs.filter(c=>!c.open).map(c=>c.id),per=Math.ceil(rest.length/6);let best;
  for(let t=0;t<200;t++){const seats=shuffle(ROLES.flatMap(r=>Array(per).fill(r[0]))),o=shuffle(rest);best=o.map((id,i)=>[id,seats[i]]);if(best.every(([i,r])=>D.avoid[i]!==r))break}
  best.forEach(([i,r])=>G.held[i]=r)}
function step(id){const s=D.steps.find(x=>x.id===id);upd(()=>{
  if(s.wipe){G.back=[...new Set([...G.open,...Object.keys(G.held)])];G.open=[];G.held={};G.letters={};G.ballot=null;G.slips=null;Object.assign(G,onTable())}
  G.phase=id;if(s.ghe!==undefined)G.ghe=s.ghe;if(s.deal)deal(s.deal);if(s.open)s.open.forEach(i=>{if(!G.open.includes(i))G.open.push(i)});
  if(s.diem){const ds=shuffle(D.diem.filter(d=>d.hoi===s.diem));ROLES.forEach((r,i)=>letter(r[0],{id:ds[i].id,title:'Điềm',body:[ds[i].body],note:'Làm kín trong Hồi này. Đừng nhận là mình. Không thích thì bỏ qua.'}))}
  if(s.mau)ROLES.forEach(r=>letter(r[0],{id:'M-'+r[0],title:'Mẩu nhớ',body:[D.mau[r[0]]],note:'Chỉ mình bạn biết.'}));
  if(s.back)G.open=[...new Set([...G.open,...G.back])];if(s.mask)G.mask=true;if(s.fx)fire(s.night+'\n'+s.sub)});
  toast('Đã chuyển sang '+s.name)}
function gmHtml(){const cur=D.steps.findIndex(s=>s.id===G.phase),b=G.ballot;
  const votes=b?ROLES.map(r=>[r[0],outs[r[0]]?.ballot?.n===b.n?outs[r[0]].ballot.v:null]):[];const got=votes.filter(v=>v[1]).length;let body='';
  if(tab==='dan')body=`<div class="cols"><section class="stack"><h2>Tiến trình</h2>${syncHtml()}<div class="steps">${D.steps.map((s,i)=>`<button class="btn ${i===cur?'on':''}" data-act="step" data-id="${s.id}"><span>${esc(s.name)}</span><span class="dim">${i===cur?'đang ở đây':i<cur?'đã qua':''}</span></button>`).join('')}</div></section>
   <section class="stack"><div class="panel"><h2>Phiếu kín</h2>${b?`<p>${b.type==='ten'?'Ai đã ra tay?':'Đã nói hết chưa?'} <strong>${got}/6</strong> đã nộp.</p>${b.type==='ten'?`<div class="list">${votes.map(([r,v])=>`<div class="li"><div>${roleName(r)}</div><div class="dim">${v?(roleName(v)||'Người khác'):'chưa nộp'}</div></div>`).join('')}</div>`:`<button class="btn main" data-act="flip" ${got<6?'disabled':''}>Xáo và lật cả sáu phiếu</button>`}<button class="btn" data-act="endballot">Đóng phiếu</button>`:`<div class="row"><button class="btn" data-act="ballot" data-v="ten">Bầu hung thủ</button><button class="btn" data-act="ballot" data-v="mat">Phiếu mặt trắng, mặt vẽ</button></div>`}
     ${ROLES.some(r=>outs[r[0]]?.kin)?`<h3>Lời nhắn kín</h3><div class="list">${ROLES.filter(r=>outs[r[0]]?.kin).map(r=>`<div class="li"><div><strong>${r[1]}</strong><div>${esc(outs[r[0]].kin)}</div></div></div>`).join('')}</div>`:''}
     ${G.slips?`<div class="slips">${G.slips.map(s=>`<div class="slip ${s==='ve'?'ve':''}">${s==='ve'?'vẽ':'trắng'}</div>`).join('')}</div>`:''}</div>
   <div class="panel"><h2>Ba chốt</h2><div class="row"><div style="width:96px">${maskSvg(G.masks)}</div><div class="stack" style="flex:1;min-width:150px">${[['moc','Gỡ lớp mốc'],['den','Gỡ lớp đen'],['do','Gỡ lớp đỏ']].map(([k,n],i)=>`<button class="btn small" data-act="mask" data-v="${k}" ${G.masks[k]||(i&&!G.masks[['moc','den'][i-1]])?'disabled':''}>${G.masks[k]?'Đã gỡ':n}</button>`).join('')}</div></div>
     <button class="btn main" data-act="trong">Trống vang</button><p class="dim">Số lần trống vang: <strong style="color:var(--text)">${G.loops}</strong></p>
     <label>Phong bì chốt mốc<select data-chg="phongbi"><option value="">Mở phong bì của…</option>${ROLES.map(r=>`<option value="${r[0]}">${r[1]}</option>`).join('')}</select></label></div>
   <div class="panel"><h2>Cái ghế</h2><div class="row">${img(D.ghe[G.ghe].svg,'ghenho','Cái ghế người chơi đang thấy')}<div class="stack" style="flex:1;min-width:150px"><button class="btn small" data-act="ghe" ${G.ghe>=5?'disabled':''}>Đổi một nấc</button><select data-chg="ghe" aria-label="Dáng cái ghế">${D.ghe.map((x,i)=>`<option value="${i}" ${i===G.ghe?'selected':''}>${esc(x.ten)}</option>`).join('')}</select></div></div><p class="dim">Đổi lặng lẽ trên máy người chơi, không báo.</p></div>
   <button class="btn" data-act="drum">Chỉ phát tiếng trống</button></section></div>`;
  if(tab==='the')body=['A','B','C','L'].map((p,i)=>`<section class="stack"><h2>${['Hồi 1','Hồi 2','Hồi 3','Phần cuối'][i]}</h2><div class="list panel">${D.cards.filter(c=>c.id[0]===p).map(c=>`<div class="li"><div><button class="name" data-act="gcard" data-id="${c.id}">${c.id}. ${esc(c.title)}</button><div class="dim">${esc(c.use)}</div></div><select data-chg="place" data-id="${c.id}" aria-label="Nơi đặt thẻ ${c.id}"><option value="">Úp</option><option value="ban" ${G.open.includes(c.id)?'selected':''}>Cả bàn</option>${ROLES.map(r=>`<option value="${r[0]}" ${!G.open.includes(c.id)&&G.held[c.id]===r[0]?'selected':''}>${r[1]}</option>`).join('')}</select></div>`).join('')}</div></section>`).join('');
  if(tab==='thu')body=`<section class="stack"><h2>Sáu lá thư</h2><p class="dim">Gửi từng lá theo số. Người nhận đọc to trên máy mình, giấy tờ kèm theo nằm dưới thư.</p><button class="btn ${G.ruong?'':'main'}" data-act="ruong" ${G.ruong?'disabled':''}>${G.ruong?'Rương đã mở':'Mở rương cho cả bàn'}</button><div class="panel list">${D.thu.map(t=>`<div class="li"><button class="name" data-act="gthu" data-id="${t.so}">${t.so}. ${esc(t.ten)}</button><button class="btn small" data-act="sendthu" data-id="${t.so}">${(G.letters[t.to]||[]).some(x=>x.id==='T'+t.so)?'Đã gửi':'Gửi'}</button></div>`).join('')}</div></section>
   <section class="panel"><h2>Tờ niêm phong</h2><p class="dim">${!G.niem?'Đặt lên bàn sau khi đọc xong thư số 6. Cả bàn chỉ thấy dòng ngoài bì.':G.niem.st==='kin'?'Đang nằm giữa bàn, chưa ai bóc. Chờ cả bàn quyết.':G.niem.st==='xe'?'Cả bàn đã bỏ tờ này.':'Đã trao cho '+roleName(G.niem.to)+'.'}</p>
     <div class="row"><button class="btn" data-act="gniem">Xem bên trong</button>${!G.niem?'<button class="btn main" data-act="datniem">Đặt lên bàn</button>':G.niem.st==='kin'?'<button class="btn" data-act="xeniem">Xé bỏ</button>':'<button class="btn" data-act="datniem">Để lại lên bàn</button>'}</div>
     ${G.niem?.st==='kin'?`<label>Trao cho<select data-chg="niem"><option value="">Chọn người mở</option>${ROLES.map(r=>`<option value="${r[0]}">${r[1]}</option>`).join('')}</select></label>`:''}</section>
   <section class="panel"><h2>Bày lên bàn</h2><p class="dim">Trang sổ của Kiều Vy: đã ghi ${soRows(outs.vy?.so||G.soCu).filter(r=>r[0].trim()).length} trong 10 dòng.</p>
     <div class="row"><button class="btn" data-act="bayso">${G.so?'Cất trang sổ':'Bày trang sổ'}</button><button class="btn" data-act="baymat">${G.mat?'Cất sáu Lá Mặt':'Bày sáu Lá Mặt'}</button></div></section>
   <section class="stack"><h2>Mẩu nhớ và điều phải nói</h2><div class="panel list">${ROLES.map(r=>`<div class="li"><div><strong>${r[1]}</strong><div class="dim">${esc(D.phaiNoi[r[0]])}</div></div></div>`).join('')}</div></section>`;
  if(tab==='phong')body=`<section class="panel"><div class="dim">Mã phòng</div><div class="count">${esc(G.room)}</div><p class="dim">Gửi mỗi người đúng đường dẫn của họ. Mở ra là vào thẳng vai.</p></section>
   <section class="panel list">${ROLES.map(r=>{const o=acks[r[0]];return `<div class="li"><div><strong>${r[1]}</strong><div class="dim">Mã riêng ${G.pins[r[0]]}. ${o?(synced(r[0])?'Đã vào phòng':'Đã vào, đang nhận'):'Chưa vào'}</div></div><button class="btn small" data-act="link" data-v="${r[0]}">Chép link</button></div>`}).join('')}</section>
   <div class="row"><button class="btn" data-act="resend">Gửi lại cho mọi máy</button><button class="btn" data-act="newgame">Ván mới</button><button class="btn" data-act="leave">Thoát</button></div>`;
  const t=(id,n)=>`<button data-act="tab" data-t="${id}" ${tab===id?'aria-current="page"':''}>${n}</button>`;
  return `<main data-k="${tab}">${body}</main><nav class="tabs" aria-label="Mục">${t('dan','Dẫn')}${t('the','Thẻ')}${t('thu','Thư')}${t('phong','Phòng')}</nav>`}

/* ---------- vẽ màn hình ----------
   Chỉ sửa đúng chỗ khác đi, không dựng lại cả trang: hình không chớp, ô đang mở không đóng, chữ đang gõ còn nguyên. */
const keyOf=n=>n.nodeType===1?(n.id?'#'+n.id:n.dataset.k?'k'+n.dataset.k:n.dataset.id?n.dataset.act+n.dataset.id:''):'';
function morph(a,b){
  if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return}
  for(const t of [...a.attributes])if(!b.hasAttribute(t.name))a.removeAttribute(t.name);
  for(const t of b.attributes)if(a.getAttribute(t.name)!==t.value)a.setAttribute(t.name,t.value);
  if(a.nodeName==='TEXTAREA'){const v=b.textContent;if((a._v??a.defaultValue)!==v&&a.value!==v&&document.activeElement!==a)a.value=v;a._v=v;return}
  morphKids(a,b);
  if(a.nodeName==='SELECT'){if(a._v!==b.value&&a.value!==b.value)a.value=b.value;a._v=b.value}}
function morphKids(a,b){const keyed=new Map(),used=new Set();for(const c of a.childNodes){const k=keyOf(c);if(k&&!keyed.has(k))keyed.set(k,c)}
  let at=a.firstChild;const next=()=>{while(at&&used.has(at))at=at.nextSibling};
  for(const n of [...b.childNodes]){next();const k=keyOf(n);let m=k?keyed.get(k):at;
    if(!k)while(m&&(used.has(m)||keyOf(m)||m.nodeName!==n.nodeName))m=m.nextSibling;
    if(m&&!used.has(m)&&m.nodeName===n.nodeName){used.add(m);if(m!==at)a.insertBefore(m,at);morph(m,n)}
    else{used.add(n);a.insertBefore(n,at)}}
  for(const c of [...a.childNodes])if(!used.has(c))c.remove()}
/* Đang đọc dở mà có thẻ mới chen lên trên: giữ thẻ đang đọc đứng yên, tới khi người xem tự cuộn. */
let hold=null,holdY=-1;addEventListener('scroll',()=>{if(Math.abs(scrollY-holdY)>2)hold=null},{passive:true});
function paint(html){const t=document.createElement('template');t.innerHTML=html;const app=$('#app');
  if(scrollY<=120||Math.abs(scrollY-holdY)>2||!hold?.el.isConnected)hold=null;
  if(!hold&&scrollY>120){const el=[...app.querySelectorAll('main [data-id]')].find(e=>e.getBoundingClientRect().top>=0);if(el)hold={el,y:el.getBoundingClientRect().top}}
  morphKids(app,t.content);if(hold?.el.isConnected){const d=hold.el.getBoundingClientRect().top-hold.y;if(Math.abs(d)>1)scrollBy(0,d)}holdY=scrollY}
function render(){if(view==='login')return login();
  const p=view==='gm'?D.steps.find(s=>s.id===G.phase):P.pub;
  const title=p&&p.night?`<h1>${esc(p.night)}</h1><p class="dim">${esc(p.sub)}</p>`:`<h1>Đêm Hát Ké</h1><p class="dim">Chưa mở màn</p>`;
  paint(`<div class="curtain"></div><header class="top"><div>${title}${view==='player'?`<p>${roleName(me.role)}</p>`:''}</div><div id="net" class="net ${net.ok?'ok':'off'}">${net.ok?'Đã nối':'Đang nối'}</div></header>${view==='gm'?gmHtml():playerHtml()}`)}
const ask=(title,text,act,label,data='')=>dialog(`<h2 id="dlgTitle">${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="btn main" data-act="${act}" ${data}>${esc(label)}</button><button class="btn" data-act="close">Để sau</button></div>`);
const letterView=l=>dialog(`<div class="letter stack"><h2 id="dlgTitle">${esc(l.title)}</h2>${l.body.map(b=>`<p>${esc(b)}</p>`).join('')}${l.note?`<p class="note" style="font-size:15px">${esc(l.note)}</p>`:''}</div>${(l.giay||[]).map(g=>paper(g,view==='player')).join('')}`);
const thuOf=t=>({id:'T'+t.so,title:t.ten,body:t.body,note:'Đọc to cho cả bàn, một lượt. Không đọc nổi thì nhờ người dẫn.',giay:t.giay});
const acts={
 close(){$('#dlg').close()},mode(d){login(d.m)},tab(d){tab=d.t;scrollTo(0,0);render()},mirror(){$('#cj').classList.toggle('mirror')},
 card(d){const c=[...(P.pub?.open||[]),...(P.mine?.cards||[])].find(x=>x.id===d.id);if(!c)return;seeCard(c.id);const own=!P.pub.open.some(x=>x.id===c.id);cardView(c,own?'<p class="note">Chỉ bạn thấy thẻ này.</p>':'');render()},
 letter(d){const l=P.mine.letters.find(x=>x.id===d.id);seeCard(l.id);letterView(l);render()},
 vote(d){sendOut({ballot:{n:P.pub.ballot.n,v:d.v}}).then(ok=>toast(ok?'Đã nộp phiếu':'Mạng yếu, máy đang tự gửi lại'));render()},revote(){P.out.ballot=null;render()},
 leave(){ask('Rời phòng?',view==='gm'?'Ván đang chơi vẫn được lưu trên máy này.':'Ghi chú của bạn vẫn còn trên máy này. Muốn vào lại cần mã riêng.','leave2','Rời')},
 leave2(){clearTimeout(ackT);$('#dlg').close();net.stop();sessionStorage.removeItem('hk-pw');localStorage.removeItem('hk-me');me=null;view='login';login()},
 step(d){const s=D.steps.find(x=>x.id===d.id),i=D.steps.indexOf(s),c=D.steps.findIndex(x=>x.id===G.phase);if(s.id===G.phase)return;
   if(i<=c)return ask('Quay lại '+s.name+'?','Phần này đã qua. Thẻ có thể bị chia lại.','step2','Quay lại',`data-id="${s.id}"`);
   ask(s.name,s.warn||(s.deal?'Mở thẻ chung và chia thẻ kín cho sáu người.':s.mau?'Mở thẻ và gửi kín Mẩu nhớ cho từng người.':'Mở thẻ của phần này cho cả bàn.'),'step2','Bắt đầu',`data-id="${s.id}"`)},
 step2(d){$('#dlg').close();step(d.id)},
 gcard(d){const c=cardOf(d.id);cardView(c,`<p class="note">Để làm gì: ${esc(c.use)}</p>`)},
 gthu(d){letterView(thuOf(D.thu.find(t=>t.so==d.id)))},gniem(){letterView({title:'Tờ niêm phong',body:['Ngoài bì: '+D.niemphong.ngoai,...D.niemphong.trong]})},
 sendthu(d){const t=D.thu.find(t=>t.so==d.id);upd(()=>letter(t.to,thuOf(t)));toast('Đã gửi cho '+roleName(t.to))},
 datniem(){upd(()=>{ROLES.forEach(([r])=>{if(G.letters[r])G.letters[r]=G.letters[r].filter(x=>x.id!=='NP')});G.niem={st:'kin'}})},
 xeniem(){ask('Xé tờ niêm phong?','Cả bàn sẽ thấy tờ giấy đã bị xé. Chỉ làm khi người chơi đã quyết.','xeniem2','Xé bỏ')},
 xeniem2(){$('#dlg').close();upd(()=>{G.niem={st:'xe'}})},
 traoniem(d){$('#dlg').close();upd(()=>{G.niem={st:'mo',to:d.v};letter(d.v,{id:'NP',title:'Tờ niêm phong',body:D.niemphong.trong,note:'Chỉ bạn đọc được. Nói ra hay không là tùy bạn.'})})},
 ruong(){ask('Mở rương?','Cả bàn sẽ thấy dòng chữ trong nắp rương.','ruong2','Mở rương')},ruong2(){$('#dlg').close();upd(()=>{G.ruong=true})},
 mobi(d){$('#dlg').close();upd(()=>{G.bi=[...G.bi.filter(b=>b.r!==d.v),{r:d.v,body:D.phongbi[d.v]}]});toast('Cả bàn đã thấy phong bì')},
 bayso(){upd(()=>{G.so=!G.so})},baymat(){upd(()=>{G.mat=G.mat?null:Object.fromEntries(ROLES.map(r=>[r[0],strokes(outs[r[0]]?.mat)]))})},
 mat(){drawFace()},keepnet(){if(!net1||strokes(P.out.mat).length>=P.pub.loops)return;const s=net1;net1='';$('#dlg').close();sendOut({mat:[...strokes(P.out.mat),s]}).then(ok=>toast(ok?'Đã giữ nét này':'Mất mạng, nét được lưu trên máy'));render()},
 sendkin(){const v=$('#kin').value.trim();document.activeElement?.blur();sendOut({kin:v}).then(ok=>toast(ok?'Đã gửi kín':'Mạng yếu, máy đang tự gửi lại'))},
 ballot(d){upd(()=>{G.ballot={n:Date.now(),type:d.v};G.slips=null})},endballot(){upd(()=>{G.ballot=null})},
 flip(){upd(()=>{G.slips=shuffle(ROLES.map(r=>outs[r[0]].ballot.v));G.ballot=null})},
 mask(d){upd(()=>{G.masks[d.v]=true;if(d.v==='do')G.ghe=6;G.vong=null;G.slips=null})},
 trong(){upd(()=>{G.loops++;G.ghe=[3,4,4,5][Math.min(G.loops,4)-1];const v=D.vong[Math.min(G.loops,5)-1];G.vong={id:v.id,body:v.body};G.slips=null;G.ballot=null;fire('Đêm mười sáu.\nBảy suất cơm.')});setTimeout(()=>{const v=D.vong[Math.min(G.loops,5)-1];dialog(`<div class="kick">${v.id}. Đọc to</div><h2 id="dlgTitle">${esc(v.body)}</h2><p class="note">Gợi ý thêm: ${esc(v.use)}</p>`)},8800)},
 drum(){drum()},ghe(){upd(()=>{G.ghe=Math.min(G.ghe+1,5)})},
 link(d){const u=`${location.origin}${location.pathname}${location.search}#p=${G.room}&v=${d.v}&k=${G.pins[d.v]}`;navigator.clipboard?.writeText(u).then(()=>toast('Đã chép link của '+roleName(d.v)),()=>prompt('Chép link này:',u))??prompt('Chép link này:',u)},
 resend(){last={};push();render();toast('Đã gửi lại')},
 newgame(){ask('Bắt đầu ván mới?','Mọi thẻ úp lại, mã phòng và mã riêng đổi mới. Không hoàn tác được.','newgame2','Ván mới')},
 newgame2(){$('#dlg').close();net.stop();G=freshGame();last={};watchGM();push();render()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b&&!b.disabled)acts[b.dataset.act]?.(b.dataset)});
document.addEventListener('input',e=>{if(e.target.id==='notes')save(`hk-note-${me.room}-${me.role}`,e.target.value)});
document.addEventListener('change',e=>{const d=e.target.dataset,v=e.target.value;
  if(d.chg==='place')upd(()=>{G.open=G.open.filter(x=>x!==d.id);delete G.held[d.id];if(v==='ban')G.open.push(d.id);else if(v)G.held[d.id]=v});
  if(d.chg==='phongbi'&&v){dialog(`<div class="kick">Phong bì: ${roleName(v)}. Chưa ai thấy</div><h2 id="dlgTitle">${esc(D.phongbi[v])}</h2><div class="row"><button class="btn main" data-act="mobi" data-v="${v}">Mở cho cả bàn</button><button class="btn" data-act="close">Để sau</button></div>`);e.target.value=''}
  if(d.chg==='ghe')upd(()=>{G.ghe=+v});
  if(d.chg==='niem'&&v){ask('Trao cho '+roleName(v)+'?','Người này đọc được bên trong ngay. Chỉ trao khi người chơi đã quyết.','traoniem','Trao',`data-v="${v}"`);e.target.value=''}
  if(d.so!==undefined){const a=soRows(P.out.so);a[+d.so][+d.c]=v;sendOut({so:a}).then(ok=>ok||toast('Mất mạng, chữ được lưu trên máy'))}});
document.addEventListener('pointerdown',()=>audio(),{once:true});

net.init();
(async()=>{if(hash.get('p'))return login('p');const pw=sessionStorage.getItem('hk-pw');if(pw&&(D=await decrypt(pw)))return startGM();if(me)return startPlayer();login()})();
