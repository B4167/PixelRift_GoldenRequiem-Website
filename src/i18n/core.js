'use strict';
// Locale preferences live outside the v2 save. Also used by the offline book generator.
const RiftI18n = (() => {
  const locales = ['ru','en'];
  const dictionaries = Object.fromEntries(locales.map(l=>[l,Object.create(null)]));
  const formats = {}, plurals = {}, missing = new Set();
  for(const lang of locales) {
    formats[lang]=new Intl.NumberFormat(lang,{maximumFractionDigits:8});
    plurals[lang]=new Intl.PluralRules(lang);
  }
  let language='ru', matcher;
  const phrases=new Map(),templates=[];
  const escape=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
  function template(key,text){
    const re=text.split(/(\{n(?:\|[^}]+)?\})/).map(piece=>{
      if(piece==='{n}')return '([\\d\\u00a0\\u202f]+)';
      if(piece.startsWith('{n|'))return '(?:'+piece.slice(3,-1).split('|').map(escape).join('|')+')';
      return escape(piece);
    }).join('');
    templates.push([key,new RegExp(re+'(?![а-яё])','gi')]);
  }
  function register(group,entries) {
    for(const [name,pair] of Object.entries(entries)){
      const key=group+'.'+name;
      if(key in dictionaries.ru)throw Error('Duplicate key '+key);
      locales.forEach((lang,i)=>{if(pair[i])dictionaries[lang][key]=pair[i]});
      if(pair[0].includes('{n}')&&/[а-яё]/i.test(pair[0]))template(key,pair[0]);
      // Resolve old renderers by source phrase only at the presentation boundary.
      if(/[а-яё]/i.test(pair[0])&&!pair[0].includes('{'))phrases.set(pair[0],key);
    }
    matcher=null;
  }
  const number=(n,lang=language)=>formats[lang].format(n);
  function t(key,params={},lang=language){
    const value=dictionaries[lang]?.[key];
    if(!value)missing.add(key);
    return (value||dictionaries.ru[key]||key).replace(/\{(\w+)(?:\|([^}]+))?\}/g,(token,name,forms)=>{
      const v=params[name];
      if(v==null)return token;
      if(!forms)return typeof v==='number'?number(v,lang):String(v);
      const words=forms.split('|'),category=plurals[lang].select(v);
      return words[category==='one'?0:category==='few'?1:words.length-1]??words.at(-1);
    });
  }
  function validate(){
    const keys=new Set(locales.flatMap(l=>Object.keys(dictionaries[l])));
    const fields=s=>Array.from(s.matchAll(/\{(\w+)[|}]/g),m=>m[1]).sort().join();
    return [...keys].filter(k=>locales.some(l=>!dictionaries[l][k]||fields(dictionaries[l][k])!==fields(dictionaries.ru[k])));
  }
  function translate(text,lang=language){
    if(lang==='ru'||!/[а-яё]/i.test(text))return text;
    if(!matcher){
      const escaped=[...phrases.keys()].sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^$()|[\]\\]/g,'\\$&'));
      matcher=new RegExp(escaped.join('|'),'g');
    }
    if(/\d/.test(text))for(const [key,re] of templates)text=text.replace(re,(_,n)=>t(key,{n:Number(n.replace(/\s/g,''))},lang));
    return text.replace(matcher,phrase=>t(phrases.get(phrase),{},lang));
  }
  // Track only rendered values. Never rewrite a save, an option value or a combat object.
  const source=new WeakMap();
  const attrs=['title','aria-label','alt','placeholder','aria-description','aria-valuetext','data-tooltip'];
  function localize(node,attr){
    const current=attr?node.getAttribute(attr):node.data;
    if(!current)return;
    const cache=source.get(node),prev=cache?.[attr];
    const raw=prev?.result===current?prev.raw:current;
    if(!prev&&!/[а-яё]|\d{4}|\d+\.\d+%/i.test(raw))return;
    const result=translate(raw).replace(/(?<![\d.])\b(\d{4,}|\d+\.\d+(?=%))\b(?!\.\d)/g,(v,_,index,str)=>{
      if(/(?:Зерно генератора|Seed)\s*$/i.test(str.slice(0,index))||/^(?:18|19|20)\d\d$/.test(v)||/^\d{8,}$/.test(v)||str[index-1]==='#')return v;
      return number(+v);
    });
    if(current===result)return;
    const values=cache||Object.create(null);
    values[attr]={raw,result};
    source.set(node,values);
    if(attr)node.setAttribute(attr,result);
    else node.data=result;
  }
  function visit(node){
    if(node.nodeType===3){
      // Inline bundles may still be parsing later scripts when startup runs.
      if(!node.parentElement?.closest('script,style,noscript,textarea,[data-bilingual]'))localize(node);
      return;
    }
    if(node.nodeType!==1||node.matches('script,style,noscript,textarea,[data-bilingual]'))return;
    if(node.hasAttribute('data-i18n')){
      const label=t(node.dataset.i18n,{n:Number(node.dataset.n)});
      if(node.textContent!==label)node.textContent=label;
    }
    for(const attr of attrs)if(node.hasAttribute(attr))localize(node,attr);
    if(node.hasAttribute('data-mark')&&node.dataset.character){
      const name=translate(DATA[node.dataset.character]?.name||'');
      node.dataset.mark=(name.includes(' ')?name.split(' ').map(w=>w[0]).join(''):name).slice(0,2).toUpperCase();
    }
    for(const child of node.childNodes)visit(child);
  }
  function setLanguage(lang){
    if(!locales.includes(lang))return;
    language=lang;
    if(typeof document==='undefined')return;
    document.documentElement.lang=lang;
    visit(document.body);
    for(const select of document.querySelectorAll('[data-option="language"]'))select.value=lang;
  }
  function observe(){
    if(typeof document==='undefined')return;
    if(document.readyState==='loading'){
      document.addEventListener('DOMContentLoaded',observe,{once:true});
      return;
    }
    visit(document.body);
    const observer=new MutationObserver(records=>{
      for(const r of records){
        if(!r.target.isConnected)continue;
        if(r.type==='attributes')localize(r.target,r.attributeName);
        else if(r.type==='characterData')localize(r.target);
        else for(const n of r.addedNodes)if(n.isConnected)visit(n);
      }
    });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attrs});
  }
  return {register,t,translate,number,validate,missing,locales,setLanguage,observe,visit,get language(){return language},get size(){return Object.keys(dictionaries.ru).length}};
})();
const t=RiftI18n.t;
