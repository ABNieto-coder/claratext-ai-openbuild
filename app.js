'use strict';
/* ClaraText — on-device text intelligence. No network, no paid APIs.
   Extractive summarization (TF-IDF-style sentence scoring), keyword and
   entity extraction, lexicon sentiment, readability, cloze flashcards. */

const STOP = new Set(('the a an and or but if then else of at by for with about into through after over between out against during without before under around among is are was were be been being have has had do does did will would shall should can could may might must i you he she it we they this that these those as to in on from not no yes so than too very just also more most other some such only own same don should now ' +
'el la los las un una unos unas y o pero si entonces de en a con por para sobre entre hasta desde sin tras durante es son fue fueron ser estar ha han he hay no sí se su sus al del lo le les me te nos mi tu que como más mas muy ya también tambien cuando donde quien quienes cual cuales este esta estos estas ese esa eso esto aquel aquella porque pues ni e u').split(/\s+/));

const POS = new Set('good great excellent amazing awesome love loved happy success successful benefit benefits improve improved improvement strong best wonderful fantastic positive growth win wins opportunity opportunities eficaz excelente bueno buena genial éxito exito mejora mejoras beneficio beneficios positivo positiva fuerte mejor oportunidad oportunidades feliz encanta'.split(/\s+/));
const NEG = new Set('bad terrible awful hate hated sad fail failed failure problem problems risk risks weak worst horrible negative loss losses decline crisis error errors difícil dificil malo mala terrible odio triste falla falló problema problemas riesgo riesgos débil debil peor negativo negativa pérdida perdida crisis error errores'.split(/\s+/));

function words(text){ return (String(text||'').toLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)?/gu)||[]); }
function sentences(text){
  const clean = String(text||'').replace(/\s+/g,' ').trim();
  if(!clean) return [];
  const parts = clean.match(/[^.!?…]+[.!?…]+["')\]]*|[^.!?…]+$/g) || [clean];
  return parts.map(s=>s.trim()).filter(s=>words(s).length>=3);
}
function termFreq(tokens){
  const tf=new Map();
  for(const t of tokens){ if(t.length<3||STOP.has(t)||/^\d+$/.test(t)) continue; tf.set(t,(tf.get(t)||0)+1); }
  return tf;
}
function keywords(text, n=10){
  const toks=words(text), tf=termFreq(toks);
  const max=Math.max(1,...tf.values());
  return [...tf.entries()].map(([term,count])=>({term,count,score:+(count/max).toFixed(3)}))
    .sort((a,b)=>b.count-a.count||a.term.localeCompare(b.term)).slice(0,n);
}
function summarize(text, maxSentences=3){
  const sents=sentences(text);
  if(sents.length<=maxSentences) return sents;
  const tf=termFreq(words(text));
  const df=new Map();
  for(const s of sents){ for(const t of new Set(words(s))) if(tf.has(t)) df.set(t,(df.get(t)||0)+1); }
  const scored=sents.map((s,i)=>{
    const toks=words(s).filter(t=>tf.has(t));
    let score=0;
    for(const t of toks) score += tf.get(t) * Math.log(1 + sents.length/(1+(df.get(t)||0)));
    score /= Math.sqrt(Math.max(1,toks.length));
    score *= 1 + 0.15/(1+i);                 // mild lead bias
    if(words(s).length<5) score*=0.6;          // penalize fragments
    return {s,i,score};
  });
  return scored.sort((a,b)=>b.score-a.score).slice(0,maxSentences)
    .sort((a,b)=>a.i-b.i).map(x=>x.s);
}
function entities(text){
  const found=new Map();
  const re=/(?<![.!?…]\s|^)(?:\b[A-ZÁÉÍÓÚÑ][\p{L}]+(?:\s+(?:de|del|la|los|las|of|the|and|y)\s+|\s+)?){1,4}/gu;
  let m;
  while((m=re.exec(String(text||'')))!==null){
    const name=m[0].trim().replace(/\s+/g,' ');
    if(name.length<3||STOP.has(name.toLowerCase())) continue;
    found.set(name,(found.get(name)||0)+1);
  }
  return [...found.entries()].map(([name,count])=>({name,count}))
    .sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)).slice(0,12);
}
function sentiment(text){
  const toks=words(text); let pos=0,neg=0; const hits=[];
  toks.forEach((t,i)=>{
    const negated = i>0 && ['not','no','never','nunca','jamás','jamas'].includes(toks[i-1]);
    if(POS.has(t)){ negated?neg++:pos++; hits.push(t); }
    if(NEG.has(t)){ negated?pos++:neg++; hits.push(t); }
  });
  const total=pos+neg;
  const score= total? +(((pos-neg)/total)).toFixed(3) : 0;
  const label= total===0 ? 'Neutral / no signal' : score>0.25?'Positive':score<-0.25?'Negative':'Mixed / neutral';
  return {pos,neg,score,label,hits:[...new Set(hits)].slice(0,12)};
}
function syllables(word){
  const w=word.toLowerCase().replace(/[^a-záéíóúüñ]/g,'');
  if(w.length<=3) return 1;
  const groups=w.replace(/e$/,'').match(/[aeiouáéíóúü]+/g);
  return Math.max(1, groups?groups.length:1);
}
function readability(text){
  const toks=words(text), sents=sentences(text);
  if(!toks.length||!sents.length) return {flesch:0,grade:0,label:'—',avgSentence:0,avgSyllables:0};
  const syl=toks.reduce((a,t)=>a+syllables(t),0);
  const asl=toks.length/sents.length, asw=syl/toks.length;
  const flesch=Math.max(0,Math.min(100,Math.round(206.835-1.015*asl-84.6*asw)));
  const grade=Math.max(1,Math.round(0.39*asl+11.8*asw-15.59));
  const label=flesch>=80?'Very easy':flesch>=65?'Easy':flesch>=50?'Fairly difficult':flesch>=30?'Difficult':'Very difficult';
  return {flesch,grade,label,avgSentence:+asl.toFixed(1),avgSyllables:+asw.toFixed(2)};
}
function flashcards(text, n=6){
  const keys=keywords(text,24).map(k=>k.term);
  const cards=[];
  for(const s of summarize(text, Math.max(n,8))){
    const hit=keys.find(k=>new RegExp('(^|[^\\p{L}])'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^\\p{L}]|$)','iu').test(s));
    if(!hit) continue;
    const front=s.replace(new RegExp(hit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'iu'),'_____');
    if(front===s) continue;
    cards.push({front,back:hit,source:s});
    if(cards.length>=n) break;
  }
  return cards;
}
function analyzeText(text){
  const toks=words(text), sents=sentences(text);
  const summary=summarize(text,3);
  return {
    stats:{words:toks.length,sentences:sents.length,characters:String(text||'').length,
      readingMinutes:+(toks.length/200).toFixed(1),
      uniqueWords:new Set(toks).size},
    summary, summaryText:summary.join(' '),
    compression: toks.length? Math.round(100*(1-words(summary.join(' ')).length/toks.length)) : 0,
    keywords:keywords(text), entities:entities(text),
    sentiment:sentiment(text), readability:readability(text),
    flashcards:flashcards(text)
  };
}
if(typeof module!=='undefined' && module.exports){
  module.exports={words,sentences,keywords,summarize,entities,sentiment,readability,flashcards,analyzeText};
}

/* ---------- Browser UI ---------- */
if(typeof document!=='undefined'){
  const $=id=>document.getElementById(id);
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const SAMPLES={
    study:`Photosynthesis is the process by which green plants convert sunlight, water, and carbon dioxide into glucose and oxygen. This process takes place mainly in the leaves, inside organelles called chloroplasts. Chlorophyll, the green pigment in chloroplasts, absorbs light energy, especially blue and red light. The light-dependent reactions split water molecules and release oxygen as a byproduct. The Calvin cycle then uses stored chemical energy to build sugars from carbon dioxide. Photosynthesis is essential because it produces most of the oxygen in the atmosphere and forms the base of nearly every food chain on Earth. Factors such as light intensity, temperature, and carbon dioxide concentration can limit the rate of photosynthesis. When light is scarce, plants grow slowly, and when carbon dioxide increases, photosynthesis can improve until another factor becomes limiting.`,
    news:`Mexico City announced a new plan to expand electric bus routes across the capital this year. Officials said the program will add 200 electric buses and improve service in neighborhoods with long commutes. The mayor called the investment a major opportunity to cut emissions and reduce travel times. Transport experts welcomed the plan but warned that charging infrastructure remains a risk. The city expects the first routes to begin operating in June, with the full network completed by December.`,
    opinion:`I love this app because it is fast, beautiful, and genuinely useful every single day. The new update is excellent and the support team solved my problem quickly. However, the export feature is terrible and it failed twice, which is a serious problem. Overall the experience is good, but the company must fix the errors before I can recommend it without hesitation.`
  };
  let last=null, cardIdx=0, flipped=false;
  function renderCard(){
    const box=$('flashcard');
    if(!last||!last.flashcards.length){ box.innerHTML='<p class="muted">No flashcards could be generated from this text yet.</p>'; $('cardMeta').textContent=''; return; }
    const c=last.flashcards[cardIdx%last.flashcards.length];
    box.innerHTML = flipped
      ? `<div class="card-label">Answer</div><div class="card-answer">${esc(c.back)}</div><p class="muted">${esc(c.source)}</p>`
      : `<div class="card-label">Fill in the blank</div><p class="card-front">${esc(c.front)}</p><p class="muted">Click the card to reveal.</p>`;
    $('cardMeta').textContent=`Card ${(cardIdx%last.flashcards.length)+1} of ${last.flashcards.length}`;
  }
  function analyze(){
    const text=$('input').value.trim();
    if(words(text).length<20){ $('status').textContent='Paste at least ~20 words for a meaningful analysis.'; return; }
    last=analyzeText(text); cardIdx=0; flipped=false;
    $('status').textContent=`Analyzed locally in your browser — nothing was uploaded.`;
    $('summary').textContent=last.summaryText||'—';
    $('compression').textContent=`${last.compression}% shorter than the original`;
    $('stats').innerHTML=[
      ['Words',last.stats.words],['Sentences',last.stats.sentences],
      ['Unique words',last.stats.uniqueWords],['Reading time',last.stats.readingMinutes+' min']
    ].map(([k,v])=>`<div class="stat"><strong>${v}</strong><span>${k}</span></div>`).join('');
    $('keywords').innerHTML=last.keywords.map(k=>
      `<div class="kw"><span>${esc(k.term)}</span><div class="bar"><i style="width:${Math.round(k.score*100)}%"></i></div><b>${k.count}</b></div>`).join('')||'<p class="muted">None found.</p>';
    $('entities').innerHTML=last.entities.length
      ? last.entities.map(e=>`<span class="chip">${esc(e.name)}${e.count>1?' ×'+e.count:''}</span>`).join('')
      : '<p class="muted">No capitalized entities detected.</p>';
    const s=last.sentiment;
    $('sentiment').innerHTML=`<div class="big">${esc(s.label)}</div>
      <div class="meter"><i style="left:${Math.round((s.score+1)/2*100)}%"></i></div>
      <p class="muted">Score ${s.score} · ${s.pos} positive / ${s.neg} negative signals${s.hits.length?' · '+esc(s.hits.join(', ')):''}</p>`;
    const r=last.readability;
    $('readability').innerHTML=`<div class="big">${r.flesch}<small>/100 · ${esc(r.label)}</small></div>
      <p class="muted">Approx. grade level ${r.grade} · ${r.avgSentence} words/sentence · ${r.avgSyllables} syllables/word</p>`;
    renderCard();
    $('results').classList.remove('hidden');
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('analyze').addEventListener('click',analyze);
    document.querySelectorAll('[data-sample]').forEach(b=>b.addEventListener('click',()=>{
      $('input').value=SAMPLES[b.dataset.sample]; analyze();
    }));
    $('input').addEventListener('input',()=>{
      $('count').textContent=words($('input').value).length+' words';
    });
    $('flashcard').addEventListener('click',()=>{ flipped=!flipped; renderCard(); });
    $('nextCard').addEventListener('click',()=>{ cardIdx++; flipped=false; renderCard(); });
    $('copySummary').addEventListener('click',async()=>{
      if(!last) return;
      try{ await navigator.clipboard.writeText(last.summaryText); $('status').textContent='Summary copied.'; }
      catch(e){ $('status').textContent='Copy failed — select the summary text manually.'; }
    });
    $('exportMd').addEventListener('click',()=>{
      if(!last) return;
      const md=`# ClaraText analysis\n\n## Summary\n${last.summaryText}\n\n## Keywords\n${last.keywords.map(k=>`- ${k.term} (${k.count})`).join('\n')}\n\n## Sentiment\n${last.sentiment.label} (${last.sentiment.score})\n\n## Readability\n${last.readability.flesch}/100 — ${last.readability.label}\n\n## Flashcards\n${last.flashcards.map(c=>`- Q: ${c.front}\n  A: ${c.back}`).join('\n')}\n`;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown'}));
      a.download='claratext-analysis.md'; a.click(); URL.revokeObjectURL(a.href);
    });
    $('input').value=SAMPLES.study;
    $('count').textContent=words(SAMPLES.study).length+' words';
    analyze();
  });
}
