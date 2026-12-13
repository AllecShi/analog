/* 本地学习工具。只保存本课程的自评、收藏和上次小节。 */
(function (book) {
'use strict';
const $ = (s, root=document) => root.querySelector(s);
const all = (s,root=document) => [...root.querySelectorAll(s)];
const make = (tag,cl,txt) => {
  const el=document.createElement(tag); el.className='learn-'+cl;
  if(txt!=null) el.textContent=txt;
  return el;
};
function button(cl,txt,fn){
  const b=make('button',cl,txt); b.type='button'; b.onclick=fn; return b;
}
function link(cl,txt,href){
  const a=make('a',cl,txt); a.href=href; return a;
}
function math(el,s) {
  s.split('$').forEach((t,i)=>{
    if(i%2 && window.katex) {
      const span=document.createElement('span');
      katex.render(t,span,{throwOnError:false,strict:'ignore'}); el.append(span);
    } else el.append(t);
  });
  return el;
}
const single=book.id==='r', prefix='study-2:'+book.id+':';
const here=decodeURIComponent(location.pathname.split('/').pop()||'index.html').replace(/\.html$/,'');
const home=single?$('#home'):here==='index'?$('article,.page'):null;
const pages=book.pages.filter(p=>!single||document.getElementById(p.id));
const cards=pages.filter(p=>p.card);
const sections=pages.flatMap(p=>p.sections.map(([id,title])=>({id,title,page:p,href:(single?'':p.id+'.html')+'#'+id})));
const byHref=new Map(sections.map(s=>[s.href,s]));
document.documentElement.dataset.study=book.id;
let memory={},volatile=false;
function get(k) { try {if(!volatile)return localStorage.getItem(prefix+k)||'';}catch{volatile=true;} return memory[k]||''; }
function put(k,v) { memory[k]=v; try {localStorage.setItem(prefix+k,v);} catch {volatile=true;} }
function state(p){return get('q:'+p.id);}
function marked(s){return get('b:'+s.href)==='1';}
const modal=make('dialog','dialog'); modal.setAttribute('aria-label','本课学习工具');
const bar=make('div','bar'),body=make('div','body'),foot=make('div','foot');
const tabs=['找小节','收藏','自测','待复习'];
let mode=0,filter='',last='',active;
const buttons=tabs.map((label,i)=>button('tab',label,()=>draw(i)));
bar.append(...buttons,button('close','关闭',()=>modal.close()));
modal.append(bar,body,foot); document.body.append(modal);
modal.addEventListener('click',e=>{ if(e.target===modal) {const b=modal.getBoundingClientRect(); if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close();}
 if(e.target.closest('a')) {
   document.body.classList.remove('sb-open','nav-open');
   modal.close();
 }
});
modal.addEventListener('keydown',e=>e.stopPropagation());
function open(i){
  if(!modal.open) modal.showModal();
  draw(i);
}
const status=make('div','status');
const resume=link('resume','', '#');
function refresh(){
  const saved=sections.filter(marked).length,done=cards.filter(p=>state(p)==='yes').length,again=cards.filter(p=>state(p)==='again').length;
  buttons[1].textContent='收藏 '+saved; buttons[3].textContent='待复习 '+again;
  all('.learn-mark').forEach(b=>{
    const on=marked(byHref.get(b.dataset.url));
    b.setAttribute('aria-pressed',String(on)); b.title=on?'取消收藏':'收藏小节';
    b.setAttribute('aria-label',b.title+' · '+byHref.get(b.dataset.url).title);
  });
  all('.learn-flag').forEach(b=>b.textContent=({'yes':'已掌握','again':'待复习'})[get('q:'+b.dataset.id)]||'');
  all('.learn-rate').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===get('q:'+b.dataset.id))));
  all('.learn-review').forEach(b=>b.textContent='待复习 '+again);
  const prev=byHref.get(get('last'));
  resume.hidden=!prev;
  if(prev){ resume.href=prev.href;resume.textContent='继续阅读　'+prev.page.name+' · '+prev.title+' →'; }
  status.textContent='自评已掌握 '+done+' / '+cards.length;
  status.style.setProperty('--pct',100*done/cards.length+'%');
  foot.textContent=volatile?'当前浏览器限制存储，记录仅本页有效。':'自评已掌握 '+done+' / '+cards.length+'　·　记录保存在当前浏览器';
}
function drill(p,compact=false) {
  const [anchor,title,prompt,hint,answer]=p.card;
  const box=make('details','drill'),head=make('summary','prompt');
  const flag=make('span','flag'); flag.dataset.id=p.id;
  head.append(make('span','tag',compact?p.name:'随堂自测'),make('strong','what',title),flag);
  box.append(head);
  box.addEventListener('toggle',()=>{
    if(!box.open||box.childElementCount>1)return;
    const area=make('div','flow');
    const tip=make('details','hint'),solution=make('details','solution');
    tip.append(make('summary','toggle','看一步提示'),math(make('div','txt'),hint));
    solution.append(make('summary','toggle','核对答案与思路'),math(make('div','txt'),answer));
    const actions=make('div','actions');
    for (const [v,t] of [['again','再练一次'],['yes','已掌握']]) {
      const b=button('rate',t,()=>{put('q:'+p.id,state(p)===v?'':v);refresh();
        if(modal.open&&mode===3&&state(p)!=='again')draw(3);});
      b.dataset.id=p.id;b.dataset.val=v;actions.append(b);
    }
    actions.append(link('source','回到原文 →',anchor));
    solution.append(actions);
    area.append(math(make('div','question'),prompt),tip,solution); box.append(area);refresh();
  });
  return box;
}
function draw(i){
  mode=i;body.replaceChildren();body.scrollTop=0;
  buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));
  if(i<2){
    const search=make('input','search'); search.type='search';search.placeholder='输入章名、小节或知识点';search.setAttribute('aria-label',search.placeholder);
    const list=make('div','list');
    function results(){
      const words=search.value.toLowerCase().trim().split(/\s+/);
      list.replaceChildren();let found=0;
      for(const p of pages){
        const group=sections.filter(s=>s.page===p&&(!i||marked(s))&&words.every(w=>(p.name+' '+s.title+' '+(p.card?.[0]===s.href?p.card[1]:'')).toLowerCase().includes(w)));
        if(!group.length)continue;
        found+=group.length;list.append(make('div','group',p.name));
        for(const s of group){
          const row=make('div','row');row.append(link('result',s.title,s.href),bookmark(s));list.append(row);
        }
      }
      if(!found)list.append(make('div','empty',i&&!search.value?'点击正文小节标题旁的书签，即可在这里找到它。':'没有匹配的小节，试试更短的关键词。'));
      refresh();
    }
    search.oninput=()=>{filter=search.value;results();};
    search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) $('.learn-result',list)?.click();};
    if(!i)search.value=filter;
    body.append(search,list);results(); if(!i){search.focus();search.select();}
  }else{
    const group=cards.filter(p=>i===2||state(p)==='again');
    body.append(make('div','empty',group.length?'先试着独立作答。核对答案后，选择「再练一次」或「已掌握」。':'暂无待复习题。在自测中核对答案后，选择「再练一次」即可加入。'));
    if(!group.length)body.append(button('solid','查看全部自测',()=>draw(2)));
    for(const p of group)body.append(drill(p,true));
    refresh();
  }
}
function bookmark(s){
  const b=button('mark','',e=>{
    e.preventDefault();e.stopPropagation();
    put('b:'+s.href,marked(s)?'':'1');
    if(modal.open&&mode===1){ const pos=body.scrollTop,query=$('.learn-search',modal).value;draw(1);const f=$('.learn-search',modal); f.value=query;f.oninput();body.scrollTop=pos; }
    refresh();
  }); b.dataset.url=s.href; return b;
}
const nav=make('div','nav');
nav.append(button('find','查找小节',()=>open(0)),button('navbtn','收藏',()=>open(1)),button('navbtn','自测',()=>open(2)),button('review','',()=>open(3)),status);
$('.sb-title,.side .chap').after(nav);
$('.topbar')?.append(button('mobile','复习',()=>open(2)));
document.addEventListener('keydown',e=>{
 if(modal.open||e.altKey||e.isComposing||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;
 if(e.key==='/'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();open(0);}
});
if(home) {
  home.classList.add('learn-home');
  const panel=make('div','path'),top=make('div','switch'),links=make('div','routes');
  const routes=['初次学习',single?'研究训练':'考前复习'].map((t,i)=>button('route',t,()=>select(i)));
  function select(i){
    routes.forEach((el,n)=>el.setAttribute('aria-pressed',String(i===n)));
    links.replaceChildren();
    book.routes[i].forEach(([href,name,text],j)=>{
      const a=link('stop','',href);
      a.append(make('span','num','0'+(j+1)),make('strong','task',name),make('span','brief',text));
      links.append(a);
    });
  }
  top.append(...routes,button('all','全课自测　→',()=>open(2)));
  select(0);panel.append(top,links,resume);
  const h=$('h1',home);
  if(single){
    h.textContent='ISAR 目标识别';
    const intro=make('p','intro','从七篇论文出发，先读懂信号与数据，再核查评估方法，最后把自己的问题写成可复现的实验。');
    intro.classList.add('lead');h.after(intro);
    const note=$(':scope > blockquote.key',home);
    if(note){
      const second=note.nextElementSibling;
      const more=make('details','manual');more.append(make('summary','more','本地阅读与维护说明'));
      note.before(more);more.append(note);if(second?.matches('blockquote'))more.append(second);
    }
  }
  // 首页图形是装饰，不参与正文配图的缩放和编号。
  const motif=make('div','motif'); motif.setAttribute('aria-hidden','true');
  const sketch={
    a:'M4 52H34L41 43L51 61L61 43L71 61L81 43L89 52H113M113 22V82L172 52Z M113 35H98V9H191V52M172 52H231M123 39H131M123 64H131M127 60V68',
    p:'M3 44C24 -8 40 -8 59 44S96 96 115 44S153 -8 171 44S210 96 231 44 M3 44C24 77 40 77 59 44S96 11 115 44S153 77 171 44S210 11 231 44',
    c:'M26 44H209M117 5V83M117 44L184 16M117 44L53 72M153 44A36 36 0 1 1 81 44A36 36 0 1 1 153 44M171 44A54 27 0 1 1 63 44A54 27 0 1 1 171 44',
    e:'M28 22Q72 6 117 26Q161 6 206 22V68Q162 53 117 75Q72 53 28 68ZM117 26V75M44 33Q70 24 101 36M44 45Q70 36 101 48M132 36Q160 24 190 33M132 48Q160 36 190 45',
    m:'M14 74H222M28 67H207M45 60V31H66V60ZM107 60V31H128V60ZM169 60V31H190V60ZM22 24H213L117 4Z',
    r:'M44 78H194M119 76V8M49 75L119 8L189 75M71 54Q119 97 167 54M87 39Q119 68 151 39M103 24Q119 38 135 24'
  };
  motif.innerHTML='<svg viewBox="0 0 236 88" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+sketch[book.id]+'"/></svg>';
  h.before(motif);
  const lead=$(':scope > .lead',home)||h;
  lead.after(panel);
  if(!single&&$('.chgrid',home))$('.chgrid',home).before(make('div','catalog','全部章节'));
}
for(const p of pages){
  const host=single?document.getElementById(p.id):p.id===here?$('article,.page'):null;
  if(!host)continue;
  if(p.card) {
    const h=$('h1',host);
    (h.nextElementSibling?.matches('.lead')?h.nextElementSibling:h).after(drill(p));
  }
}
// 跳到正文锚点时先记下指定小节，之后由滚动观察器接管。
function rememberAnchor(){
 const id=decodeURIComponent(location.hash.slice(1));
 const ref=sections.find(s=>single?s.id===id:s.page.id===here&&s.id===id);
 if(ref){last=ref.href;put('last',last);}
}
rememberAnchor();window.addEventListener('hashchange',rememberAnchor);
const tracker=new IntersectionObserver(entries=>{
  for(const e of entries){
    if(e.isIntersecting&&e.target.getClientRects().length){
      active=e.target.dataset.ref;
      if(active!==last){last=active;put('last',last);}
    }
  }
},{rootMargin:'-8% 0px -62% 0px'});
for(const s of sections) {
  if(!single&&s.page.id!==here)continue;
  const h=document.getElementById(s.id);
  if(h){h.dataset.ref=s.href;h.prepend(bookmark(s));tracker.observe(h);}
}
window.addEventListener('pageshow',refresh);
window.addEventListener('storage',refresh);
window.addEventListener('hashchange',()=>{if(single&&(!location.hash||location.hash==='#home'))refresh();});
refresh();
})(window.STUDY_BOOK);
