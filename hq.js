/* 换钱：每次拿了多少、什么价拿、出了多少。价格统一写成 1 单位较值钱的货币 = 多少另一种：美金 > 人民币 > 埃镑 */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r2=n=>Math.round((+n||0)*100)/100;
const fmt=n=>r2(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
const rtx=n=>(+n||0).toLocaleString('zh-CN',{maximumFractionDigits:4});
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{const s=String(v??'').replace(/[，,\s¥￥]/g,'');return /^(\d+\.?\d*|\.\d+)$/.test(s)?parseFloat(s):NaN};
const SYM={EGP:'🌽\u2060',CNY:'👴\u2060',USD:'🔪\u2060'},CN=SYM/* 🌽埃镑 👴人民币 🔪美金 */,KS=['EGP','CNY','USD'];
const LS='swapbook.v1';
let L={},EP={},epT=0,mode='',db=null,P='',openId=null,armed=null;

const cur=l=>SYM[l.cur]?l.cur:'EGP',dpay=c=>c==='CNY'?'EGP':'CNY',pay=l=>SYM[l.pay]&&l.pay!==cur(l)?l.pay:dpay(cur(l)); // 旧记录没有 pay，按埃镑和人民币互换
const hi=(c,p)=>KS.indexOf(c)>KS.indexOf(p)?c:p,lo=(c,p)=>hi(c,p)===c?p:c;
const conv=(a,c,p,r)=>r>0?(hi(c,p)===c?a*r:a/r):0;
const ptx=(c,p,r)=>SYM[lo(c,p)]+rtx(r);
const plab=(c,p)=>`1 ${CN[hi(c,p)]} = 多少${CN[lo(c,p)]}`;
const st=l=>{const c=cur(l),p=pay(l);let out=0,got=0,gain=0,n=0;
  (l.outs||[]).forEach(o=>{const a=+o.amt||0;out+=a;if(+o.rate>0){n++;const g=conv(a,c,p,+o.rate);got+=g;gain+=g-conv(a,c,p,+l.rate)}});
  return{out:r2(out),left:r2((+l.amt||0)-out),cost:conv(+l.amt||0,c,p,+l.rate),got,gain,n}};
let T={};
const both=k=>KS.filter(c=>r2(T[c][k])).map(c=>SYM[c]+fmt(T[c][k])).join(' + ')||SYM.EGP+'0';
const sg=(n,c)=>(r2(n)<0?'−':r2(n)>0?'+':'')+SYM[c]+fmt(Math.abs(n));
const cls=n=>r2(n)<0?'dn':r2(n)>0?'up':'';

/* 预计可赚：手上剩的按预计出价全部出掉能赚多少。EP 按「拿的_付的」存预计出价 */
const ek=(c,p)=>c+'_'+p;
const est=(left,c,p,cost)=>{const e=+EP[ek(c,p)];return e>0?conv(left,c,p,e)-cost:null};
const word=n=>r2(n)<0?'预计会亏':'预计可赚';
const box=document.createElement('section');box.className='hest';box.innerHTML='<h2>预计可赚</h2><div id="hEs"></div><div id="hEt"></div>';
document.querySelector('#pgHq .hacts').after(box);
let estKeys='';
function drawEst(vs,G){
  box.hidden=!vs.length;const keys=vs.map(v=>ek(v.c,v.p)).join();
  if(keys!==estKeys){estKeys=keys;
    $('#hEs').innerHTML=vs.map(v=>{const k=ek(v.c,v.p);return `<div class="er" data-ek="${k}"><div class="ei"></div><label for="ep_${k}">预计出价<small>${plab(v.c,v.p)}</small></label><input id="ep_${k}" inputmode="decimal" autocomplete="off"><div class="eo" aria-live="polite"></div></div>`}).join('')}
  const X={};let miss=0;
  vs.forEach(v=>{const k=ek(v.c,v.p),row=box.querySelector(`[data-ek="${k}"]`),i=row.querySelector('input'),up=hi(v.c,v.p)===v.c,avg=up?v.cost/v.left:v.left/v.cost;
    if(document.activeElement!==i)i.value=+EP[k]>0?EP[k]:'';
    const lastO=Object.values(L).filter(l=>cur(l)===v.c&&pay(l)===v.p).flatMap(l=>l.outs||[]).filter(o=>+o.rate>0).sort((a,b)=>(b.t||0)-(a.t||0))[0];
    i.placeholder=lastO?'上次 '+rtx(lastO.rate):'填价格';
    row.querySelector('.ei').innerHTML=`<b>剩 ${SYM[v.c]}${fmt(v.left)}</b><small>平均拿价 ${ptx(v.c,v.p,avg)}，出价${up?'高':'低'}于这个才赚</small>`;
    const e=est(v.left,v.c,v.p,v.cost),o=row.querySelector('.eo');
    if(e===null){miss++;o.className='eo no';o.textContent='填上预计出价就能算'}
    else{X[v.p]=(X[v.p]||0)+e;o.className='eo '+cls(e);o.innerHTML=`<span>${word(e)}</span><b class="num">${sg(e,v.p)}</b>`}});
  const ks=KS.filter(c=>c in X);
  $('#hEt').innerHTML=ks.length?`<p class="note">全部出完，加上已经赚的，一共 <b>${ks.map(c=>sg(X[c]+G[c],c)).join(' ')}</b>${miss?`（还有 ${miss} 种没填出价，没算进去）`:''}</p>`:'';
}
box.addEventListener('input',e=>{const row=e.target.closest('[data-ek]');if(!row)return;const n=num(e.target.value);EP={...EP,[row.dataset.ek]:n>0?n:null};render();
  clearTimeout(epT);epT=setTimeout(async()=>{epT=0;if(mode==='db'){try{await db.doc(cp()).set(EP)}catch(x){flash('预计出价没保存上，请重试')}}else if(mode==='local'){try{localStorage.setItem(LS+'.ep',JSON.stringify(EP))}catch(x){}}},500)});

function card(l){
  const s=st(l),c=cur(l),o=pay(l),op=openId===l.id;
  const rows=(l.outs||[]).slice().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.t||0)-(a.t||0)).map(x=>{
    const g=+x.rate>0?conv(+x.amt,c,o,+x.rate):0;
    return `<div class="o"><div>出了 <b class="num">${SYM[c]}${fmt(x.amt)}</b><small>${esc(x.date)}${g?` · 价格 ${ptx(c,o,x.rate)} · 收到 ${SYM[o]}${fmt(g)}`:' · 没填价格'}${x.note?' · '+esc(x.note):''}</small>${g?`<span class="gn ${cls(g-conv(+x.amt,c,o,+l.rate))}">利润 <b class="num">${sg(g-conv(+x.amt,c,o,+l.rate),o)}</b></span>`:''}</div><button class="x" type="button" data-heo="${esc(l.id)}|${esc(x.id)}" aria-label="修改这笔出钱">✎</button><button class="x" type="button" data-hdo="${esc(l.id)}|${esc(x.id)}" aria-label="删除这笔出钱">×</button></div>`}).join('');
  return `<article class="p${op?' open':''}">
    <button class="ph" type="button" data-htg="${esc(l.id)}" aria-expanded="${op}">
      <div class="pt"><span>${esc(l.date)}${l.who?' · '+esc(l.who):''}</span><span>花了 <span class="num">${SYM[o]}${fmt(s.cost)}</span></span></div>
      <div class="pg3"><div><small>拿了</small><b class="num">${SYM[c]}${fmt(l.amt)}</b></div><div><small>拿的价格</small><b class="num">${ptx(c,o,l.rate)}</b><small>每 1 ${CN[hi(c,o)]}</small></div><div><small>出了</small><b class="num">${SYM[c]}${fmt(s.out)}</b></div></div>
      <div class="pbar"><i style="width:${(l.amt>0?Math.min(100,s.out/l.amt*100):0).toFixed(1)}%"></i></div>
      <div class="pm"><span>${s.left>0?`还剩 <b class="num">${SYM[c]}${fmt(s.left)}</b>`:'已出完'}</span></div>
      ${s.n?`<div class="pft ${cls(s.gain)}"><span>${r2(s.gain)<0?'亏了':'利润'}</span><b class="num">${sg(s.gain,o)}</b></div>`:s.out?'<div class="pft no">出的时候没填价格，算不出利润。点开按 ✎ 补上</div>':''}
      ${(()=>{const e=s.left>0?est(s.left,c,o,conv(s.left,c,o,+l.rate)):null;return e===null?'':`<div class="pex"><span>剩下的${word(e)}</span><b class="num ${cls(e)}">${sg(e,o)}</b></div>`})()}
    </button>
    <div class="pb">
      ${l.note?`<p class="note">${esc(l.note)}</p>`:''}${rows||'<p class="note">这笔还没有出过。</p>'}
      <div class="pf">${s.left>0?`<button class="hbtn sm" type="button" data-hou="${esc(l.id)}">出一笔</button>`:''}<button class="hbtn sm ghost" type="button" data-hed="${esc(l.id)}">修改</button><button class="hbtn sm danger" type="button" data-hdl="${esc(l.id)}">删除</button></div>
    </div></article>`;
}
function render(){
  const all=Object.values(L).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.t||0)-(a.t||0));
  T={};const G={},A={};let n=0;KS.forEach(c=>{T[c]={in:0,out:0,left:0};G[c]=0});
  all.forEach(l=>{const s=st(l),c=cur(l),p=pay(l),t=T[c],k=c+p;t.in+=+l.amt||0;t.out+=s.out;t.left+=s.left;G[p]+=s.gain;n+=s.n;
    if(s.left>0){const v=A[k]||(A[k]={c,p,left:0,cost:0});v.left+=s.left;v.cost+=conv(s.left,c,p,+l.rate)}});
  const has=KS.filter(c=>r2(T[c].left));
  [['EGP','#hE'],['CNY','#hC'],['USD','#hU']].forEach(([c,q])=>{$(q).textContent=has.includes(c)||(!has.length&&c==='EGP')?SYM[c]+fmt(T[c].left):''});
  $('#hSub').textContent=Object.values(A).filter(v=>v.cost>0).map(v=>`${CN[v.c]}平均拿价 ${ptx(v.c,v.p,hi(v.c,v.p)===v.c?v.cost/v.left:v.left/v.cost)}（每 1 ${CN[hi(v.c,v.p)]}）`).join(' · ')||(all.length?'全部出完了':'拿到钱时点「拿一笔」记下来');
  $('#hIn').textContent=both('in');$('#hOut').textContent=both('out');
  drawEst(Object.values(A).filter(v=>v.cost>0).sort((a,b)=>ek(a.c,a.p)<ek(b.c,b.p)?-1:1),G);
  const gs=KS.filter(c=>r2(G[c]));
  $('#hGain').className='num '+(gs.some(c=>G[c]<0)?'dn':n?'up':'');$('#hGain').textContent=n?gs.map(c=>sg(G[c],c)).join(' ')||SYM.CNY+'0':'—';
  const op=all.filter(l=>st(l).left>0),dn=all.filter(l=>st(l).left<=0);
  $('#hList').innerHTML=op.length?op.map(card).join(''):'<div class="hempty">手上没有还没出的钱。</div>';
  $('#hDoneW').hidden=!dn.length;$('#hDoneT').textContent=`已出完（${dn.length}）`;$('#hDone').innerHTML=dn.map(card).join('');
}

/* 存储：独立于记账、还债、欠我钱 */
const lp=()=>P+'/lists/swap',cp=()=>P+'/lists/swapcfg/cfg';
const flash=t=>{$('#hSync').textContent=t};
const saveLocal=()=>{try{localStorage.setItem(LS,JSON.stringify(L))}catch(e){flash('这个浏览器无法保存')}};
async function put(o){L[o.id]=o;render();if(mode==='db'){try{await db.doc(lp()+'/'+o.id).set(o)}catch(e){flash('保存失败，请重试')}}else saveLocal()}
async function del(id){delete L[id];render();if(mode==='db'){try{await db.doc(lp()+'/'+id).delete()}catch(e){flash('删除失败，请重试')}}else saveLocal()}
function useLocal(){mode='local';try{L=JSON.parse(localStorage.getItem(LS)||'{}')||{};EP=JSON.parse(localStorage.getItem(LS+'.ep')||'{}')||{}}catch(e){L=L||{}}flash('只保存在这台设备的浏览器里');render()}
(async()=>{let done=false;const local=()=>{if(!done){done=true;clearTimeout(timer);useLocal()}};const timer=setTimeout(local,10000);
  try{if(!window.claude||!claude.use)throw 0;const d=await claude.use('db'),u=await claude.use('user');if(!d||!u)throw 0;const id=await u.id();if(!id||done)throw 0;
    db=d;P='data/users/'+id;
    db.doc(cp()).onSnapshot(s=>{if(s.exists&&!epT&&mode!=='local'){EP={...s.data()};render()}},()=>{});
    db.collection(lp()).onSnapshot(s=>{if(mode==='local')return;const o={};s.docs.forEach(x=>{const v=x.data();o[x.id]={...v,id:x.id}});L=o;if(!done){done=true;clearTimeout(timer);mode='db';flash('已保存到你的账号，换设备也能看')}render()},()=>{if(done)flash('同步中断，请刷新页面');else local()});
  }catch(e){local()}})();

/* 表单 */
const dlg=$('#hDlg'),form=$('#hForm');let submit=null;
const vals=()=>Object.fromEntries(new FormData(form));
function openForm(h,fn){
  if(!mode){flash('还在连接，稍等一下再记');return false}
  form.innerHTML=h+'<p class="err" id="hErr" role="alert"></p><div class="two"><button class="hbtn ghost" type="button" id="hCancel">取消</button><button class="hbtn" type="submit">保存</button></div>';submit=fn;dlg.classList.add('on');$('#hCancel').onclick=close;setTimeout(()=>form.querySelector('[name=amt]')?.focus(),30);return true}
function close(){dlg.classList.remove('on');submit=null;form.oninput=null}
dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dlg.classList.contains('on'))close()});
form.addEventListener('submit',e=>{e.preventDefault();if(!submit)return;const msg=submit(vals());if(msg)$('#hErr').textContent=msg;else close()});

function inForm(l){
  l=l||{};const last=Object.values(L).sort((a,b)=>(b.t||0)-(a.t||0))[0],c=l.id?cur(l):last?cur(last):'EGP',p=l.id?pay(l):last?pay(last):'CNY',used=(l.outs||[]).length>0;
  const names=[...new Set(Object.values(L).map(x=>x.who).filter(Boolean))];
  if(!openForm(`<h3>${l.id?'修改这笔':'拿一笔'}</h3>
    ${used?`<input type="hidden" name="cur" value="${c}"><input type="hidden" name="pay" value="${p}">`:`<div class="lb">拿的是<div class="cs">${KS.map(k=>`<label><input type="radio" name="cur" value="${k}"${c===k?' checked':''}>${CN[k]}</label>`).join('')}</div></div>
    <div class="lb">用什么换的<div class="cs">${KS.map(k=>`<label data-pay="${k}"><input type="radio" name="pay" value="${k}"${p===k?' checked':''}>${CN[k]}</label>`).join('')}</div></div>`}
    <div class="two"><label>花了多少 <span id="hQs"></span><input name="cost" inputmode="decimal" autocomplete="off" placeholder="填一个就行"></label>
    <label>拿了多少 <span id="hKs"></span><input name="amt" inputmode="decimal" autocomplete="off" placeholder="另一个自动算" value="${esc(l.amt??'')}"></label></div>
    <label>什么价格拿（<span id="hPl"></span>）<input name="rate" inputmode="decimal" autocomplete="off" value="${esc(l.rate??'')}"></label>
    <label>打算什么价格出（<span id="hSl"></span>）<input name="sell" inputmode="decimal" autocomplete="off" placeholder="可不填，试算能赚多少"></label>
    <div class="hint" id="hHint"></div>
    <div class="two"><label>日期<input type="date" name="date" value="${esc(l.date||today())}"></label>
    <label>跟谁拿的<input name="who" maxlength="40" list="hNames" placeholder="可不填" value="${esc(l.who||'')}"><datalist id="hNames">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label></div>
    <label>备注<input name="note" maxlength="200" placeholder="可不填" value="${esc(l.note||'')}"></label>`,
  f=>{const a=r2(num(f.amt)),r=num(f.rate),k=SYM[f.cur]?f.cur:'EGP',q=SYM[f.pay]?f.pay:dpay(k);if(q===k)return'拿的和用来换的不能是同一种钱';
    if(!(r>0))return'价格要填大于 0 的数字';if(!(a>0))return'花了多少或拿了多少，要填一个大于 0 的数字';if(!f.date)return'请选日期';
    const now=l.id&&L[l.id]||l;if(l.id&&a<st(now).out)return`已经出了 ${SYM[k]}${fmt(st(now).out)}，拿的数不能比这个少`;
    put({...now,id:l.id||uid(),cur:k,pay:q,amt:a,rate:r,date:f.date,who:f.who.trim(),note:f.note.trim(),outs:now.outs||[],t:l.t||Date.now()});
  }))return;
  let src='amt'; // 最后手填的是哪一格，另一格按价格推算
  const hint=ev=>{const f=vals(),r=num(f.rate),k=f.cur;let q=f.pay;const nm=ev?.target?.name;if(nm==='amt'||nm==='cost')src=nm;
    if(!used){if(q===k||!q){q=dpay(k);form.querySelector(`[name=pay][value=${q}]`).checked=true}form.querySelectorAll('[data-pay]').forEach(x=>{x.hidden=x.dataset.pay===k})}
    $('#hPl').textContent=$('#hSl').textContent=plab(k,q);$('#hQs').textContent=CN[q];$('#hKs').textContent=CN[k];
    const el=form.elements,byCost=src==='cost',v=num(el[src].value),to=byCost?el.amt:el.cost;
    if(!el[src].value.trim())to.value='';else if(v>0&&r>0)to.value=r2(byCost?conv(v,q,k,r):conv(v,k,q,r));
    const a=r2(num(el.amt.value)),s=num(f.sell);const pv=Object.values(L).filter(x=>cur(x)===k&&pay(x)===q).sort((x,y)=>(y.t||0)-(x.t||0))[0];form.elements.rate.placeholder=pv?'上次 '+rtx(pv.rate):'填数字';
    const cost=conv(a,k,q,r),got=conv(a,k,q,s);
    $('#hHint').innerHTML=!(a>0&&r>0)?'填好价格，再填花了多少或拿了多少，另一个自动算出':`花 ${SYM[q]}${fmt(cost)}，拿 ${SYM[k]}${fmt(a)}`+(s>0?`<br>按 ${ptx(k,q,s)} 全部出掉，收到 ${SYM[q]}${fmt(got)}，${word(got-cost)} <b class="num ${cls(got-cost)}">${sg(got-cost,q)}</b>`:'')};
  form.oninput=hint;hint();
}
function outForm(lid,oid){
  const op=Object.values(L).filter(l=>st(l).left>0||(oid&&l.id===lid)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.t||0)-(b.t||0));
  if(!op.length){inForm();return}
  const l0=op.find(l=>l.id===lid)||op[0],B=oid?(l0.outs||[]).find(x=>x.id===oid):null;
  const room=l=>r2(st(l).left+(B?+B.amt:0));
  if(!openForm(`<h3>${B?'修改这笔出钱':'出一笔'}</h3>
    ${B?'':`<label>出的是哪笔<select name="lid">${op.map(l=>`<option value="${esc(l.id)}"${l.id===l0.id?' selected':''}>${esc(l.date)} 价格 ${ptx(cur(l),pay(l),l.rate)}，剩 ${SYM[cur(l)]}${fmt(st(l).left)}</option>`).join('')}</select></label>`}
    <label>出了多少<input name="amt" inputmode="decimal" autocomplete="off" placeholder="5000" value="${esc(B?.amt??'')}"></label>
    <button type="button" class="all" id="hAll">剩下的全部出</button>
    <label>出的价格（<span id="hPl"></span>）<input name="rate" inputmode="decimal" autocomplete="off" placeholder="可不填，填了才能算利润" value="${esc(B?.rate??'')}"></label>
    <div class="hint" id="hHint"></div>
    <div class="two"><label>日期<input type="date" name="date" value="${esc(B?.date||today())}"></label>
    <label>备注<input name="note" maxlength="100" placeholder="比如出给谁" value="${esc(B?.note||'')}"></label></div>`,
  f=>{const l=L[B?l0.id:f.lid];if(!l)return'请选出的是哪笔';const a=r2(num(f.amt)),r=f.rate.trim()?num(f.rate):null;
    if(!(a>0))return'出了多少要填大于 0 的数字';if(r!==null&&!(r>0))return'价格要填大于 0 的数字，或者留空';if(!f.date)return'请选日期';
    if(a>room(l))return`这笔只剩 ${SYM[cur(l)]}${fmt(room(l))}，多出的部分请在另一笔里再记`;
    const nb={id:B?.id||uid(),date:f.date,amt:a,rate:r,note:f.note.trim(),t:B?.t||Date.now()};
    openId=l.id;put({...l,outs:B?(l.outs||[]).map(x=>x.id===B.id?nb:x):[...(l.outs||[]),nb]});
  }))return;
  const pick=()=>L[B?l0.id:vals().lid];
  const hint=()=>{const l=pick();if(!l)return;const f=vals(),c=cur(l),o=pay(l),a=num(f.amt),r=num(f.rate),m=room(l);$('#hPl').textContent=plab(c,o);
    let t=`这笔可出 ${SYM[c]}${fmt(m)}，拿价 ${ptx(c,o,l.rate)}`;
    if(a>0&&a<=m)t+=`，出完还剩 ${SYM[c]}${fmt(m-a)}`;
    if(a>0&&r>0){const g=conv(a,c,o,r);t+=`。收到 ${SYM[o]}${fmt(g)}，利润 ${sg(g-conv(a,c,o,+l.rate),o)}`}
    $('#hHint').textContent=t};
  $('#hAll').onclick=()=>{const l=pick();if(l){form.elements.amt.value=room(l);hint()}};
  form.oninput=hint;hint();
}

$('#pgHq').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||dlg.contains(b))return;const d=b.dataset;
  if(b.id==='hAdd')inForm();
  else if(b.id==='hGo')outForm();
  else if(d.htg){openId=openId===d.htg?null:d.htg;render()}
  else if(d.hou)outForm(d.hou);
  else if(d.hed&&L[d.hed])inForm(L[d.hed]);
  else if(d.heo){const[l,x]=d.heo.split('|');if(L[l])outForm(l,x)}
  else if(d.hdo||d.hdl){const key=d.hdo||d.hdl;
    if(armed!==key){armed=key;b.textContent=d.hdo?'确认?':'再点一次确认删除';setTimeout(()=>{if(armed===key){armed=null;render()}},3000);return}
    armed=null;
    if(d.hdl){openId=null;del(d.hdl)}
    else{const[l,x]=d.hdo.split('|');if(L[l])put({...L[l],outs:(L[l].outs||[]).filter(y=>y.id!==x)})}
  }
});
render();
}
