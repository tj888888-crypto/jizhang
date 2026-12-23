{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dayOff=o=>{const d=new Date();d.setDate(d.getDate()+o);return ymd(d)};
const money=n=>(Math.round(n*100)/100).toLocaleString('zh-CN',{minimumFractionDigits:0,maximumFractionDigits:2});
const calc=v=>{const s=String(v??'').replace(/[，,\s¥￥]/g,'').replace(/＋/g,'+');if(!s||!/^[\d.+\-]+$/.test(s))return NaN;const m=s.match(/[+\-]?\d*\.?\d+/g);if(!m||m.join('')!==s)return NaN;return Math.round(m.reduce((a,b)=>a+parseFloat(b),0)*100)/100};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const SYM={EGP:'E£',CNY:'¥'};
const DEFC=['吃饭','购物','娱乐','红包','其他'];
const LS='secbook.v1';
const pg=$('#pgSec');

let E={},cfg={cats:DEFC.slice(),pin:null,cur:'EGP'},db=null,base='',ready=false,unlocked=false;
let typed='',first=null,mode='enter',editId=null,cat=null,cur='EGP',month=dayOff(0).slice(0,7),catEdit=false;

/* ---------- 存储：和记账、还债、欠我钱都分开 ---------- */
const CP=()=>base+'/lists/secret',FP=()=>base+'/lists/secfg/cfg';
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify({E,cfg}))}catch(e){}};
const putE=async e=>{E[e.id]=e;render();if(db){try{await db.doc(CP()+'/'+e.id).set(e)}catch(x){}}else saveLocal()};
const delE=async id=>{delete E[id];render();if(db){try{await db.doc(CP()+'/'+id).delete()}catch(x){}}else saveLocal()};
const putCfg=async()=>{if(db){try{await db.doc(FP()).set({...cfg})}catch(x){}}else saveLocal()};
const useLocal=()=>{try{const v=JSON.parse(localStorage.getItem(LS)||'{}');E=v.E||{};if(v.cfg)cfg={...cfg,...v.cfg}}catch(e){}ready=true;show()};
(async()=>{let done=false;const t=setTimeout(()=>{if(!done){done=true;useLocal()}},10000);
  try{if(!window.claude||!claude.use)throw 0;const d=await claude.use('db'),u=await claude.use('user');if(!d||!u)throw 0;const id=await u.id();if(!id||done)throw 0;
    db=d;base='data/users/'+id;let a=false,b=false;
    const ok=()=>{if(a&&b&&!done){done=true;clearTimeout(t);ready=true;show()}};
    db.collection(CP()).onSnapshot(s=>{const o={};s.docs.forEach(x=>{const v=x.data();o[v.id||x.id]={...v,id:v.id||x.id}});E=o;a=true;ok();if(unlocked)render()},()=>{if(!done){done=true;db=null;clearTimeout(t);useLocal()}});
    db.doc(FP()).onSnapshot(s=>{if(s.exists)cfg={...cfg,...s.data()};b=true;ok();if(unlocked)render()},()=>{if(!done){done=true;db=null;clearTimeout(t);useLocal()}});
  }catch(e){if(!done){done=true;clearTimeout(t);useLocal()}}})();

/* ---------- 密码 ---------- */
const hash=async(pin,salt)=>{try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+pin));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){let h=0;for(const c of salt+':'+pin)h=(h*31+c.charCodeAt(0))|0;return'x'+h}};
const PINLEN=4;
function drawLock(msg,bad){
  const title=mode==='set'?'设一个 4 位密码':mode==='confirm'?'再输一次确认':mode==='old'?'先输入旧密码':'输入密码';
  pg.querySelector('.sbody').innerHTML=`<div class="lock"><h2>${title}</h2><p class="${bad?'bad':''}">${esc(msg||(mode==='set'?'以后打开这一页都要输这个密码':''))}</p>
    <div class="dots">${Array.from({length:PINLEN},(_,i)=>`<i class="${i<typed.length?'f':''}"></i>`).join('')}</div>
    <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button type="button" data-k="${n}">${n}</button>`).join('')}<button type="button" class="t" data-k="x">关闭</button><button type="button" data-k="0">0</button><button type="button" class="t" data-k="b">删除</button></div></div>`;
}
async function key(k){
  if(k==='x'){close();return}
  if(k==='b'){typed=typed.slice(0,-1);drawLock();return}
  if(typed.length>=PINLEN)return;
  typed+=k;drawLock();if(typed.length<PINLEN)return;
  const p=typed;typed='';
  if(mode==='set'){first=p;mode='confirm';drawLock();return}
  if(mode==='confirm'){if(p!==first){mode='set';first=null;drawLock('两次不一样，请重新设置',true);return}
    const salt=uid();cfg.pin={salt,h:await hash(p,salt)};await putCfg();unlocked=true;render();toast2('密码已设好');return}
  const okp=cfg.pin&&await hash(p,cfg.pin.salt)===cfg.pin.h;
  if(!okp){drawLock('密码不对',true);return}
  if(mode==='old'){mode='set';drawLock();return}
  unlocked=true;cur=SYM[cfg.cur]?cfg.cur:cur;render();
}

/* ---------- 打开 / 关闭 ---------- */
const others=['#pgJz','#pgDebt','#pgOwe','#pgHq'];
let prevHidden=[];
function open(){
  if(!pg.hidden)return;
  prevHidden=others.map(s=>{const el=$(s);return el?el.hidden:true});
  others.forEach(s=>{const el=$(s);if(el)el.hidden=true});
  const fab=$('#fab');if(fab)fab.hidden=true;
  document.querySelectorAll('.tabs [data-pg]').forEach(b=>b.classList.remove('on'));
  pg.hidden=false;unlocked=false;typed='';window.scrollTo(0,0);show();
}
function close(){
  if(pg.hidden)return;
  pg.hidden=true;unlocked=false;typed='';pg.querySelector('.sbody').innerHTML='';
  others.forEach((s,i)=>{const el=$(s);if(el)el.hidden=prevHidden[i]});
  const v=$('#pgJz');const p=v&&!v.hidden?(v.dataset.v||'ledger'):(!$('#pgDebt').hidden?'debt':$('#pgHq')&&!$('#pgHq').hidden?'swap':'owe');
  document.querySelectorAll('.tabs [data-pg]').forEach(b=>b.classList.toggle('on',b.dataset.pg===p));
  const fab=$('#fab');if(fab)fab.hidden=!(v&&!v.hidden);
}
function show(){
  if(pg.hidden)return;
  if(!ready){pg.querySelector('.sbody').innerHTML='<div class="lock"><p>正在加载…</p></div>';return}
  if(unlocked){render();return}
  mode=cfg.pin?'enter':'set';first=null;drawLock();
}
/* 长按「记账」或标题 0.8 秒打开 */
let lpT=0,lpFired=false;
const tabs=document.querySelector('.tabs');
const startLP=e=>{const t=e.target.closest('[data-pg="ledger"],h1');if(!t)return;lpFired=false;clearTimeout(lpT);lpT=setTimeout(()=>{lpFired=true;try{navigator.vibrate&&navigator.vibrate(30)}catch(x){}open()},800)};
const endLP=()=>clearTimeout(lpT);
tabs.addEventListener('pointerdown',startLP);
['pointerup','pointerleave','pointercancel'].forEach(ev=>tabs.addEventListener(ev,endLP));
tabs.addEventListener('contextmenu',e=>{if(e.target.closest('[data-pg="ledger"],h1'))e.preventDefault()});
window.addEventListener('click',e=>{
  if(!e.target.closest||!e.target.closest('.tabs'))return;
  if(lpFired){lpFired=false;e.stopPropagation();e.preventDefault();return}
  if(e.target.closest('[data-pg]')&&!pg.hidden){pg.hidden=true;unlocked=false;pg.querySelector('.sbody').innerHTML='';others.forEach(s=>{const el=$(s);if(el)el.hidden=false})}
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!pg.hidden){unlocked=false;typed='';show()}});

/* ---------- 表单与列表 ---------- */
let tT=0;const toast2=m=>{const t=$('#toast');if(!t)return;$('#tMsg').textContent=m;$('#tUndo').hidden=true;t.classList.add('show');clearTimeout(tT);tT=setTimeout(()=>t.classList.remove('show'),3000)};
function render(){
  if(pg.hidden||!unlocked)return;
  const cats=cfg.cats&&cfg.cats.length?cfg.cats:DEFC;
  if(!cats.includes(cat)&&!editId)cat=cats[0];
  const old=document.activeElement&&pg.contains(document.activeElement)?document.activeElement.id:null;
  const body=pg.querySelector('.sbody');
  const keep={amt:$('#sAmt')?.value??'',date:$('#sDate')?.value||dayOff(0),note:$('#sNote')?.value??''};
  const[y,m]=month.split('-');
  const rows=Object.values(E).filter(e=>e.date&&e.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date)||b.ts-a.ts);
  const tot={EGP:0,CNY:0};rows.forEach(e=>tot[SYM[e.cur]?e.cur:'EGP']+=+e.amt||0);
  const totTxt=[tot.EGP||!tot.CNY?'E£'+money(tot.EGP):'',tot.CNY?'¥'+money(tot.CNY):''].filter(Boolean).join(' + ');
  body.innerHTML=`<div class="shead"><h2>独立支出</h2><div class="row"><button type="button" class="sbtn" data-a="pin">改密码</button><button type="button" class="sbtn" data-a="lock">锁上</button></div></div>
  <form class="scard" id="sForm" autocomplete="off" novalidate>
    <div class="slab"><span>金额</span><span>点 ＋ 可以几笔相加</span></div>
    <div class="samt"><span id="sSym">${SYM[cur]}</span><input id="sAmt" inputmode="decimal" placeholder="0.00"><button type="button" class="plus" data-a="plus" aria-label="加号，再加一笔">＋</button></div>
    <div class="scur">${['EGP','CNY'].map(c=>`<button type="button" data-cur="${c}" class="${c===cur?'on':''}">${c==='EGP'?'埃镑':'人民币'}</button>`).join('')}</div>
    <div class="slab"><span>分类</span><button type="button" class="lnk" data-a="cats">${catEdit?'完成':'编辑分类'}</button></div>
    <div class="scats${catEdit?' ed':''}">${cats.map(c=>`<button type="button" data-cat="${esc(c)}" class="${c===cat&&!catEdit?'on':''}">${esc(c)}${catEdit?'<b aria-label="删除">×</b>':''}</button>`).join('')}${editId&&cat&&!cats.includes(cat)?`<button type="button" class="on">${esc(cat)}</button>`:''}</div>
    ${catEdit?`<div class="row" style="margin-top:10px"><input class="f" id="sNewCat" placeholder="新分类名称"><button type="button" class="sbtn" data-a="addcat">添加</button></div>`:''}
    <div class="slab"><span>日期</span></div>
    <div class="row sday"><button type="button" data-d="0">今天</button><button type="button" data-d="-1">昨天</button><input class="f" type="date" id="sDate"></div>
    <div class="slab"><span>备注</span></div>
    <textarea class="f" id="sNote" placeholder="选填"></textarea>
    <div class="serr" id="sErr"></div>
    <div class="sgo"><button type="submit">${editId?'保存修改':'记一笔'}</button>${editId?'<button type="button" class="g" data-a="cancel">取消</button>':''}</div>
  </form>
  <div class="smon"><button type="button" class="ib" data-a="prev" aria-label="上个月">‹</button><b>${y} 年 ${+m} 月</b><button type="button" class="ib" data-a="next" aria-label="下个月">›</button></div>
  <div class="stot">本月独立支出 <b class="num">${totTxt}</b> · ${rows.length} 笔</div>
  <div class="scard slist" style="padding:0">${rows.length?rows.map(e=>`<div class="it" data-id="${esc(e.id)}"><span class="c">${esc(e.cat)}</span><span class="a num">${SYM[e.cur]||'E£'}${money(e.amt)}<button type="button" data-del="${esc(e.id)}">删除</button></span><span class="m">${esc(e.date)}${e.note?' · '+esc(e.note):''}</span></div>`).join(''):'<p class="snote" style="padding:16px;margin:0">这个月还没有记。</p>'}</div>
  <p class="snote">这一页不出现在导航里，也不算进记账、统计和明细。长按顶部的「记账」约 1 秒打开。离开这一页或切到别的应用后会自动锁上。</p>`;
  $('#sAmt').value=keep.amt;$('#sNote').value=keep.note;setDate(keep.date);
  if(old&&$('#'+old))$('#'+old).focus();
}
const setDate=v=>{$('#sDate').value=v;pg.querySelectorAll('[data-d]').forEach(b=>b.classList.toggle('on',dayOff(+b.dataset.d)===v))};

pg.addEventListener('click',e=>{
  const k=e.target.closest('[data-k]');if(k){key(k.dataset.k);return}
  if(!unlocked)return;
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.cur){cur=d.cur;if(!editId){cfg.cur=cur;putCfg()}render()}
  else if(d.cat){if(catEdit){if(e.target.closest('b')){cfg.cats=(cfg.cats||DEFC).filter(c=>c!==d.cat);putCfg();render()}}else{cat=d.cat;render()}}
  else if(d.d){setDate(dayOff(+d.d))}
  else if(d.del){e.stopPropagation();const old=E[d.del];if(!old)return;if(b.textContent!=='确认?'){b.textContent='确认?';setTimeout(()=>{if(b.isConnected)b.textContent='删除'},3000);return}delE(d.del);if(editId===d.del)editId=null;toast2('已删除')}
  else if(d.a==='plus'){const i=$('#sAmt');if(i.value.trim()&&!/[+\-＋]\s*$/.test(i.value))i.value=i.value.trim()+'+';i.focus()}
  else if(d.a==='lock'){unlocked=false;show()}
  else if(d.a==='pin'){unlocked=false;mode='old';typed='';drawLock()}
  else if(d.a==='cats'){catEdit=!catEdit;render()}
  else if(d.a==='addcat'){const v=$('#sNewCat').value.trim();if(v){cfg.cats=[...(cfg.cats||DEFC)];if(!cfg.cats.includes(v))cfg.cats.push(v);putCfg();render()}}
  else if(d.a==='cancel'){editId=null;$('#sAmt').value='';$('#sNote').value='';render()}
  else if(d.a==='prev'||d.a==='next'){let[y,m]=month.split('-').map(Number);m+=d.a==='prev'?-1:1;if(m<1){m=12;y--}if(m>12){m=1;y++}month=y+'-'+pad(m);render()}
});
pg.addEventListener('click',e=>{if(!unlocked||e.target.closest('button'))return;const it=e.target.closest('.it[data-id]');if(!it)return;const x=E[it.dataset.id];if(!x)return;
  editId=x.id;cat=x.cat;cur=SYM[x.cur]?x.cur:'EGP';render();$('#sAmt').value=x.amt;$('#sNote').value=x.note||'';setDate(x.date);window.scrollTo(0,0);$('#sAmt').focus({preventScroll:true})});
pg.addEventListener('mousedown',e=>{if(e.target.closest('[data-a="plus"]'))e.preventDefault()});
pg.addEventListener('change',e=>{if(e.target.id==='sDate')setDate(e.target.value)});
pg.addEventListener('submit',e=>{e.preventDefault();if(!unlocked)return;
  const n=calc($('#sAmt').value);if(!(n>0)){$('#sErr').textContent='请填一个大于 0 的金额';return}
  if(!cat){$('#sErr').textContent='请选一个分类';return}
  const old=editId&&E[editId];
  putE({...(old||{}),id:editId||uid(),amt:n,cur,cat,date:$('#sDate').value||dayOff(0),note:$('#sNote').value.trim(),ts:old?old.ts:Date.now()});
  toast2(old?'已修改':`已记：${cat} ${SYM[cur]}${money(n)}`);editId=null;$('#sAmt').value='';$('#sNote').value='';month=($('#sDate').value||dayOff(0)).slice(0,7);render();
});
document.addEventListener('keydown',e=>{if(pg.hidden||unlocked)return;if(/^\d$/.test(e.key))key(e.key);else if(e.key==='Backspace')key('b');else if(e.key==='Escape')key('x')});
cur=cfg.cur||'EGP';
}
