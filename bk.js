{
const $=s=>document.querySelector(s);
const KEYS=['jzb-v1','debtbook.merged.v1','owebook.v1','secbook.v1','swapbook.v1','swapbook.v1.ep'];
const NAMES={'jzb-v1':'记账','debtbook.merged.v1':'还债','owebook.v1':'欠我钱','secbook.v1':'隐藏页','swapbook.v1':'换钱','swapbook.v1.ep':'换钱设置'};
const pad=n=>String(n).padStart(2,'0');
const stamp=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const msg=(t,bad)=>{const m=$('#bkMsg');m.textContent=t;m.className='bkmsg'+(bad?' bad':'')};

/* ---------- 备份 ---------- */
function collect(){const keys={};for(const k of KEYS){try{const v=localStorage.getItem(k);if(v)keys[k]=JSON.parse(v)}catch(e){}}return{app:'jizhang',v:1,at:new Date().toISOString(),keys}}
async function backup(){
  const data=collect();
  const text=JSON.stringify(data);
  const name=`记账本备份-${stamp()}.json`;
  const file=new File([text],name,{type:'application/json'});
  try{
    if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:name});msg('已生成备份：'+name);mark();return}
  }catch(e){if(e&&e.name==='AbortError'){msg('已取消');return}}
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);
  msg('已生成备份：'+name);mark();
}
function mark(){try{localStorage.setItem('jzb-lastbackup',stamp())}catch(e){}showLast()}
function showLast(){let d='';try{d=localStorage.getItem('jzb-lastbackup')||''}catch(e){}$('#bkLast').textContent=d?`上次备份：${d}`:'还没有备份过'}

/* ---------- 恢复 ---------- */
let pending=null;
$('#bkFile').addEventListener('change',async e=>{
  const f=e.target.files&&e.target.files[0];e.target.value='';if(!f)return;
  try{const d=JSON.parse(await f.text());if(!d||d.app!=='jizhang'||!d.keys)throw 0;
    pending=d;const parts=KEYS.filter(k=>d.keys[k]&&k!=='swapbook.v1.ep').map(k=>{const v=d.keys[k];const n=k==='jzb-v1'?(v.entries||[]).length:k==='debtbook.merged.v1'?Object.keys(v.loans||{}).length:k==='owebook.v1'?Object.keys(v).length:k==='swapbook.v1'?Object.keys(v).length:Object.keys(v.E||{}).length;return`${NAMES[k]} ${n} 条`});
    $('#bkAsk').hidden=false;$('#bkAskT').textContent=`这个备份里有：${parts.join('、')}。恢复后会替换这台手机上现在的所有数据。`;
  }catch(x){msg('这个文件不是记账本的备份',true)}
});
$('#bkYes').onclick=()=>{if(!pending)return;for(const k of KEYS){try{if(pending.keys[k])localStorage.setItem(k,JSON.stringify(pending.keys[k]));else localStorage.removeItem(k)}catch(e){}}location.reload()};
$('#bkNo').onclick=()=>{pending=null;$('#bkAsk').hidden=true};
$('#bkSave').onclick=backup;
showLast();
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

/* ---------- 离线与更新 ---------- */
if('serviceWorker' in navigator&&location.protocol==='https:'){
  let reloading=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)return;reloading=true;location.reload()});
  navigator.serviceWorker.register('./sw.js').then(reg=>{
    const offer=w=>{if(!w)return;const b=$('#upd');b.hidden=false;b.onclick=()=>{b.textContent='正在更新…';w.postMessage('skip')}};
    if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
    const check=()=>{if(navigator.onLine)reg.update().catch(()=>{})};
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
    setInterval(check,30*60*1000);
  }).catch(()=>{});
}
}
