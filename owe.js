{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>(Math.round((+n||0)*100)/100).toLocaleString('zh-CN',{minimumFractionDigits:0,maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const num=v=>{const s=String(v??'').replace(/[，,\s¥￥]/g,'');if(!/^[\d.+\-]+$/.test(s))return NaN;const m=s.match(/[+\-]?\d*\.?\d+/g);if(!m||m.join('')!==s)return NaN;return Math.round(m.reduce((a,b)=>a+parseFloat(b),0)*100)/100};
const SYM={EGP:'E£',CNY:'¥'};
const LS='owebook.v1';
let L={},mode='',db=null,P='',openId=null,armed=null;

const st=l=>{const back=(l.backs||[]).reduce((a,b)=>a+(+b.amt||0),0),left=Math.round(((+l.amt||0)-back)*100)/100;return{back,left}};
const cur=l=>SYM[l.cur]?l.cur:'EGP';

function card(l){
  const s=st(l),done=s.left<=0,pct=l.amt>0?Math.min(100,s.back/l.amt*100):0,c=cur(l);
  const rows=(l.backs||[]).slice().sort((a,b)=>a.date<b.date?1:-1).map(b=>`<tr><td class="num">${esc(b.date)}${b.note?` <span class="note">· ${esc(b.note)}</span>`:''}</td><td class="num">${SYM[c]}${fmt(b.amt)}</td><td><button class="x" type="button" data-oeb="${esc(l.id)}|${esc(b.id)}" aria-label="修改">✎</button><button class="x" type="button" data-odb="${esc(l.id)}|${esc(b.id)}" aria-label="删除">×</button></td></tr>`).join('');
  return `<article class="p${openId===l.id?' open':''}${done?' done':''}">
    <button class="ph" type="button" data-otg="${esc(l.id)}" aria-expanded="${openId===l.id}">
      <div class="pr"><span class="pn">${esc(l.name)}</span><span class="pv num">${done?'已还清':SYM[c]+fmt(s.left)}</span></div>
      <div class="pm"><span>${esc(l.date)} 借出 <span class="num">${SYM[c]}${fmt(l.amt)}</span></span>${s.back?`<span>已收回 <span class="num">${SYM[c]}${fmt(s.back)}</span></span>`:''}${l.due?`<span>约定 ${esc(l.due)} 还${!done&&l.due<today()?'（已过期）':''}</span>`:''}</div>
      ${s.back&&!done?`<div class="pbar"><i style="width:${pct.toFixed(1)}%"></i></div>`:''}
    </button>
    <div class="pb">
      ${l.note?`<p class="note">${esc(l.note)}</p>`:''}
      ${rows?`<table><thead><tr><th>收回日期</th><th>金额</th><th></th></tr></thead><tbody>${rows}</tbody></table>`:'<p class="note">还没有收回过。</p>'}
      <div class="pf">${done?'':`<button class="obtn sm" type="button" data-obk="${esc(l.id)}">记一笔收回</button>`}<button class="obtn sm ghost" type="button" data-oed="${esc(l.id)}">修改</button><button class="obtn sm danger" type="button" data-odl="${esc(l.id)}">删除</button></div>
    </div></article>`;
}
function render(){
  const all=Object.values(L).sort((a,b)=>a.date<b.date?1:-1);
  const open=all.filter(l=>st(l).left>0),done=all.filter(l=>st(l).left<=0);
  const tot={EGP:0,CNY:0};open.forEach(l=>tot[cur(l)]+=st(l).left);
  $('#oE').textContent=tot.EGP||!tot.CNY?'E£'+fmt(tot.EGP):'';$('#oC').textContent=tot.CNY?'¥'+fmt(tot.CNY):'';
  const late=open.filter(l=>l.due&&l.due<today()).length;
  $('#oSub').textContent=open.length?`${open.length} 笔没还清${late?`，其中 ${late} 笔已过约定日期`:''}`:'目前没人欠你钱';
  $('#oList').innerHTML=open.length?open.map(card).join(''):'<div class="oempty">没有未还清的。<br>借钱给别人时点「借出一笔」记下来。</div>';
  $('#oDoneW').hidden=!done.length;$('#oDoneT').textContent=`已还清（${done.length}）`;$('#oDone').innerHTML=done.map(card).join('');
}

/* 存储：独立于记账和还债 */
const lp=()=>P+'/lists/lent';
function saveLocal(){try{localStorage.setItem(LS,JSON.stringify(L))}catch(e){}}
async function put(o){L[o.id]=o;render();if(mode==='db'){try{await db.doc(lp()+'/'+o.id).set(o)}catch(e){flash('保存失败，请重试')}}else saveLocal()}
async function del(id){delete L[id];render();if(mode==='db'){try{await db.doc(lp()+'/'+id).delete()}catch(e){flash('删除失败，请重试')}}else saveLocal()}
function flash(t){$('#oSync').textContent=t}
function useLocal(){mode='local';try{L=JSON.parse(localStorage.getItem(LS)||'{}')||{}}catch(e){L={}}flash('只保存在这台设备的浏览器里');render()}
(async()=>{let done=false;const timer=setTimeout(()=>{if(!done){done=true;useLocal()}},10000);
  try{if(!window.claude||!claude.use)throw 0;const d=await claude.use('db'),u=await claude.use('user');if(!d||!u)throw 0;const id=await u.id();if(!id||done)throw 0;
    db=d;P='data/users/'+id;
    db.collection(lp()).onSnapshot(s=>{const o={};s.docs.forEach(x=>{const v=x.data();o[v.id||x.id]={...v,id:v.id||x.id}});L=o;if(!done){done=true;clearTimeout(timer);mode='db';flash('已保存到你的账号，换设备也能看')}render()},()=>{if(!done){done=true;clearTimeout(timer);useLocal()}});
  }catch(e){if(!done){done=true;clearTimeout(timer);useLocal()}}})();

/* 表单 */
const dlg=$('#oDlg'),form=$('#oForm');let submit=null;
function openForm(h,fn){form.innerHTML=h+'<p class="err" id="oErr"></p><div class="two"><button class="obtn ghost" type="button" id="oCancel">取消</button><button class="obtn" type="submit">保存</button></div>';submit=fn;dlg.classList.add('on');$('#oCancel').onclick=close;setTimeout(()=>form.querySelector('input,select')?.focus(),30)}
function close(){dlg.classList.remove('on');submit=null;form.oninput=null}
dlg.addEventListener('click',e=>{if(e.target===dlg)close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dlg.classList.contains('on'))close()});
form.addEventListener('submit',e=>{e.preventDefault();if(!submit)return;const msg=submit(Object.fromEntries(new FormData(form)));if(msg)$('#oErr').textContent=msg;else close()});

function lendForm(l){
  l=l||{};const c=cur(l);
  const names=[...new Set(Object.values(L).map(x=>x.name))];
  openForm(`<h3>${l.id?'修改这笔借出':'借出一笔'}</h3>
    <label>借给谁<input name="name" maxlength="40" list="oNames" placeholder="名字" value="${esc(l.name)}"><datalist id="oNames">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></label>
    <label>借了多少<input name="amt" inputmode="decimal" placeholder="1000" value="${esc(l.amt??'')}"></label>
    <div class="lb">币种<div class="cs"><label><input type="radio" name="cur" value="EGP"${c==='EGP'?' checked':''}>埃镑</label><label><input type="radio" name="cur" value="CNY"${c==='CNY'?' checked':''}>人民币</label></div></div>
    <div class="two"><label>借出日期<input type="date" name="date" value="${esc(l.date||today())}"></label>
    <label>约定哪天还<input type="date" name="due" value="${esc(l.due||'')}"></label></div>
    <label>备注<textarea name="note" maxlength="300" placeholder="可不填，比如借钱的原因">${esc(l.note)}</textarea></label>`,
  f=>{const name=f.name.trim(),a=num(f.amt);
    if(!name)return'请填借给谁';if(!(a>0))return'金额要填大于 0 的数字';if(!f.date)return'请选借出日期';
    if(l.id&&a<st(l).back)return`已经收回 ${fmt(st(l).back)}，借出金额不能比这个少`;
    put({...l,id:l.id||uid(),name,amt:a,cur:SYM[f.cur]?f.cur:'EGP',date:f.date,due:f.due||'',note:f.note.trim(),backs:l.backs||[],t:l.t||Date.now()});
  });
}
function backForm(lid,bid){
  const open=Object.values(L).filter(l=>st(l).left>0||(bid&&l.id===lid)).sort((a,b)=>a.name.localeCompare(b.name,'zh'));
  if(!open.length){lendForm();return}
  const l0=open.find(l=>l.id===lid)||open[0],B=bid?(l0.backs||[]).find(b=>b.id===bid):null;
  openForm(`<h3>${B?'修改这笔收回':'记一笔收回'}</h3>
    <label>谁还的<select name="lid"${B?' disabled':''}>${open.map(l=>`<option value="${esc(l.id)}"${l.id===l0.id?' selected':''}>${esc(l.name)} · ${l.date} 借 ${SYM[cur(l)]}${fmt(l.amt)}</option>`).join('')}</select></label>
    <div class="two"><label>收回日期<input type="date" name="date" value="${esc(B?.date||today())}"></label>
    <label>还了多少<input name="amt" inputmode="decimal" placeholder="500" value="${esc(B?.amt??'')}"></label></div>
    <div class="hint" id="oHint"></div>
    <label>备注<input name="note" maxlength="100" placeholder="可不填" value="${esc(B?.note||'')}"></label>`,
  f=>{const l=L[B?l0.id:f.lid];if(!l)return'请选是谁还的';const a=num(f.amt);
    if(!(a>0))return'金额要填大于 0 的数字';if(!f.date)return'请选收回日期';
    const left=st(l).left+(B?+B.amt:0);if(a>left+0.001)return`最多还欠 ${SYM[cur(l)]}${fmt(left)}，金额不能比这个多`;
    const nb={id:B?.id||uid(),date:f.date,amt:a,note:f.note.trim()};
    put({...l,backs:B?(l.backs||[]).map(b=>b.id===B.id?nb:b):[...(l.backs||[]),nb]});openId=l.id;
  });
  const hint=()=>{const f=Object.fromEntries(new FormData(form)),l=L[B?l0.id:f.lid];if(!l)return;const c=SYM[cur(l)],left=st(l).left+(B?+B.amt:0),a=num(f.amt);
    $('#oHint').textContent=`${l.name} 还欠 ${c}${fmt(left)}`+(a>0&&a<=left?`，收回这笔后还欠 ${c}${fmt(left-a)}${left-a<=0?'，就还清了':''}`:'')};
  form.oninput=hint;hint();
}

$('#pgOwe').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(b.id==='oLend')lendForm();
  else if(b.id==='oBack')backForm(openId);
  else if(d.otg){openId=openId===d.otg?null:d.otg;render()}
  else if(d.obk)backForm(d.obk);
  else if(d.oed&&L[d.oed])lendForm(L[d.oed]);
  else if(d.oeb){const[l,x]=d.oeb.split('|');if(L[l])backForm(l,x)}
  else if(d.odb||d.odl){const key=d.odb||d.odl;
    if(armed!==key){armed=key;b.textContent=d.odb?'确认?':'再点一次确认删除';setTimeout(()=>{if(armed===key){armed=null;render()}},3000);return}
    armed=null;
    if(d.odl){del(d.odl);openId=null}
    else{const[l,x]=d.odb.split('|');if(L[l])put({...L[l],backs:(L[l].backs||[]).filter(y=>y.id!==x)})}
  }
});
render();
}
