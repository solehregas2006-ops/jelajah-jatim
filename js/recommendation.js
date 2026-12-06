/* Browser-only TF-IDF/CBF and item-based CF. */
(function(){
 'use strict';
 const CONFIG={baseCbfWeight:.6,minUsers:5,minRatings:20,minCoRaters:2,maturityUsers:10,maturityRatings:40,accessScoreWeight:.1};
 const tokenize=s=>(s||'').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)||[];
 const idKey=id=>String(id);
 function makeText(d){return `${Array(3).fill(d.category||d.kategori||'').join(' ')} ${d.city||d.region||''} ${d.description||''} ${(d.facilities||[]).join(' ')}`}
 function vectorize(items){
  const docs=items.map(d=>{const words=tokenize(makeText(d)),terms=[...words];for(let i=0;i<words.length-1;i++)terms.push(`${words[i]}_${words[i+1]}`);return terms});
  const df={};docs.forEach(doc=>[...new Set(doc)].forEach(t=>df[t]=(df[t]||0)+1));
  return docs.map(doc=>{const counts={};doc.forEach(t=>counts[t]=(counts[t]||0)+1);const v={};Object.keys(counts).forEach(t=>v[t]=(1+Math.log(counts[t]))*(Math.log((items.length+1)/((df[t]||0)+1))+1));return v})
 }
 function cosine(a,b){let dot=0,aa=0,bb=0;for(const k in a){aa+=a[k]*a[k];if(b[k])dot+=a[k]*b[k]}for(const k in b)bb+=b[k]*b[k];return aa&&bb?dot/(Math.sqrt(aa)*Math.sqrt(bb)):0}
 function makeEngine(items){
  const destinations=Array.isArray(items)?items:[],vectors=vectorize(destinations),idx={},byId={};destinations.forEach((d,i)=>{idx[idKey(d.id)]=i;byId[idKey(d.id)]=d});
  let interactions={},itemSimilarities={},cfState={loaded:false,active:false,reason:'Data interaksi sedang dimuat.',users:0,ratings:0,itemPairs:0,coRatersNeeded:CONFIG.minCoRaters};
  function similarity(i,j){const text=cosine(vectors[i],vectors[j]),a=destinations[i].accessScore==null?NaN:Number(destinations[i].accessScore),b=destinations[j].accessScore==null?NaN:Number(destinations[j].accessScore);if(!Number.isFinite(a)||!Number.isFinite(b))return text;const access=Math.max(0,1-Math.abs(a-b)/4);return (1-CONFIG.accessScoreWeight)*text+CONFIG.accessScoreWeight*access}
  function loadInteractionData(payload){
   interactions={};itemSimilarities={};let users=Array.isArray(payload?.users)?payload.users:[];let validRatings=0;
   users.forEach(user=>{if(!user||typeof user.userId!=='string'||!user.ratings||typeof user.ratings!=='object')return;const row={};Object.entries(user.ratings).forEach(([id,value])=>{const n=Number(value);if(idx[id]!==undefined&&Number.isFinite(n)&&n>=1&&n<=5){row[id]=n;validRatings++}});if(Object.keys(row).length)interactions[user.userId]=row});
   const userCount=Object.keys(interactions).length;let pairs=0;
   const itemIds=[...new Set(Object.values(interactions).flatMap(row=>Object.keys(row)))];
   for(let x=0;x<itemIds.length;x++)for(let y=x+1;y<itemIds.length;y++){const co=Object.values(interactions).filter(row=>row[itemIds[x]]!==undefined&&row[itemIds[y]]!==undefined);if(co.length<CONFIG.minCoRaters)continue;let dot=0,aa=0,bb=0;co.forEach(row=>{const a=row[itemIds[x]]-3,b=row[itemIds[y]]-3;dot+=a*b;aa+=a*a;bb+=b*b});if(aa&&bb){const sim=dot/(Math.sqrt(aa)*Math.sqrt(bb));itemSimilarities[`${itemIds[x]}|${itemIds[y]}`]=sim;itemSimilarities[`${itemIds[y]}|${itemIds[x]}`]=sim;pairs++}}
   cfState={loaded:true,active:false,users:userCount,ratings:validRatings,itemPairs:pairs,coRatersNeeded:CONFIG.minCoRaters,reason:''};
   if(userCount<CONFIG.minUsers||validRatings<CONFIG.minRatings)cfState.reason=`CF tidak aktif: memerlukan minimal ${CONFIG.minUsers} pengguna dan ${CONFIG.minRatings} rating valid; tersedia ${userCount} pengguna dan ${validRatings} rating.`;
   else if(!pairs)cfState.reason=`CF tidak aktif: belum ada pasangan wisata dengan sedikitnya ${CONFIG.minCoRaters} co-rater dan variasi rating yang dapat dihitung.`;
   else{cfState.active=true;cfState.reason=`Item-CF aktif: ${userCount} pengguna, ${validRatings} rating, ${pairs} pasangan item dengan co-rater.`}
   return status();
  }
  function markUnavailable(error){interactions={};cfState={loaded:false,active:false,users:0,ratings:0,itemPairs:0,coRatersNeeded:CONFIG.minCoRaters,reason:`Data interaksi tidak dapat dimuat; rekomendasi menggunakan CBF saja${error?'.':''}.`};return status()}
  function status(){return {...cfState,config:{...CONFIG}}}
  function contentScores(profile=[],ratings={}){
   const preferences=new Set((Array.isArray(profile)?profile:[]).map(v=>String(v).toLowerCase())),entries=Object.entries(ratings||{}).filter(([id,v])=>idx[id]!==undefined&&Number.isFinite(Number(v))&&Number(v)>=1&&Number(v)<=5),out={};
   const anchors=entries.filter(([,v])=>Number(v)!==3).map(([id,v])=>({i:idx[id],value:Number(v),weight:Math.abs(Number(v)-3)})),hasPositiveAnchor=anchors.some(anchor=>anchor.value>3);
   destinations.forEach((d,i)=>{let sum=0,den=0,positive=[],negative=[];anchors.forEach(anchor=>{if(anchor.i===i)return;const sim=similarity(i,anchor.i),signed=anchor.value>3?sim:-sim;sum+=signed*anchor.weight;den+=anchor.weight;(anchor.value>3?positive:negative).push({id:destinations[anchor.i].id,similarity:sim,weight:anchor.weight})});let ratingScore=den?sum/den:0;if(den&&!hasPositiveAnchor)ratingScore+=1;
    const tags=new Set((d.tags||[]).map(t=>String(t).toLowerCase()));const matches=[...preferences].filter(tag=>tags.has(tag)||String(d.category||'').toLowerCase()===tag);const prefScore=preferences.size ? 0.22*matches.length/preferences.size : 0;
    // Access score is a bounded 10% numeric similarity component; TF-IDF remains 90%.
    let score=ratingScore+prefScore;if(!preferences.size&&!anchors.length){let total=0,count=0;destinations.forEach((_,other)=>{if(other!==i){total+=similarity(i,other);count++}});score=count?total/count:0}const mostPositive=positive.sort((a,b)=>b.similarity*a.weight-a.similarity*b.weight)[0],mostNegative=negative.sort((a,b)=>b.similarity*a.weight-a.similarity*b.weight)[0];
    const seedAccess=mostPositive?byId[idKey(mostPositive.id)]?.accessScore:null;const accessMatch=mostPositive&&d.accessScore!=null&&seedAccess!=null&&Number.isFinite(Number(d.accessScore))&&Number.isFinite(Number(seedAccess))?Math.max(0,1-Math.abs(Number(d.accessScore)-Number(seedAccess))/4):0;
   out[idKey(d.id)]={score,contentScore:score,positive,negative,matches,accessMatch,similarityToPositive:mostPositive?.similarity||0,similarityToNegative:mostNegative?.similarity||0,coldStart:!preferences.size&&!anchors.length};
   });return out;
  }
  function collaborativeScores(ratings={}){
   const scores={},trainedItems=[...new Set(Object.values(interactions).flatMap(row=>Object.keys(row)))],rated=Object.entries(ratings||{}).filter(([id,v])=>idx[id]!==undefined&&Number.isFinite(Number(v))&&Number(v)>=1&&Number(v)<=5);
   if(!cfState.active)return scores;
   const normalizedRatings=Object.fromEntries(rated.map(([id,v])=>[id,Number(v)]));
   destinations.forEach((d,i)=>{const id=idKey(d.id);if(normalizedRatings[id]!==undefined||!trainedItems.includes(id))return;let numerator=0,denominator=0,neighbors=0;for(const [sourceId,value] of Object.entries(normalizedRatings)){if(!trainedItems.includes(sourceId))continue;const sim=itemSimilarities[`${id}|${sourceId}`]||0;const deviation=value-3;if(Math.abs(sim)<=1e-8||deviation===0)continue;numerator+=sim*deviation;denominator+=Math.abs(sim);neighbors++}if(!denominator)return;const prediction=Math.max(1,Math.min(5,3+numerator/denominator));if(prediction>3)scores[id]={score:(prediction-3)/2,prediction,neighbors};});return scores;
  }
  function rank(profile=[],ratings={}){
   const ratedIds=new Set(Object.keys(ratings||{}).filter(id=>idx[id]!==undefined)),content=contentScores(profile,ratings),cf=collaborativeScores(ratings),cbfRaw={},cfRaw={};
   destinations.forEach(d=>{const id=idKey(d.id);if(ratedIds.has(id))return;if(content[id]&&content[id].score>0)cbfRaw[id]=content[id].score;if(cf[id]?.score>0)cfRaw[id]=cf[id].score});
   const norm=scores=>{const values=Object.values(scores);if(!values.length)return {};const low=Math.min(...values),high=Math.max(...values);return Object.fromEntries(Object.entries(scores).map(([id,v])=>[id,high===low?1:(v-low)/(high-low)]))};
   const cbf=norm(cbfRaw),collab=norm(cfRaw),hasBoth=Object.keys(cbf).length>0&&Object.keys(collab).length>0;
   const localRated=Object.keys(ratings||{}).filter(id=>idx[id]!==undefined).length,historyConfidence=Math.min(1,localRated/3),dataConfidence=Math.min(1,cfState.users/CONFIG.maturityUsers,cfState.ratings/CONFIG.maturityRatings);
   let cfWeight=hasBoth&&cfState.active?(1-CONFIG.baseCbfWeight)*historyConfidence*dataConfidence:0,cbfWeight=hasBoth?1-cfWeight:hasBoth?CONFIG.baseCbfWeight:1;
   if(Object.keys(cbf).length===0&&Object.keys(collab).length){cbfWeight=0;cfWeight=1}if(!Object.keys(collab).length)cfWeight=0;
   const results={};destinations.forEach(d=>{const id=idKey(d.id);if(ratedIds.has(id)||(!cbf[id]&&!collab[id]))return;const inCbf=cbf[id]!==undefined,inCf=collab[id]!==undefined,score=cbfWeight*(inCbf?cbf[id]:0)+cfWeight*(inCf?collab[id]:0),details=content[id]||{},reasons=[];
    if(details.matches?.length)reasons.push(`Cocok dengan minat ${details.matches.slice(0,2).join(' dan ')} yang kamu pilih.`);
    if(details.similarityToPositive>0)reasons.push('Memiliki kemiripan karakteristik dengan wisata yang kamu beri rating tinggi.');
    if(details.similarityToNegative>0){if(!details.positive?.length)reasons.push('Diprioritaskan karena lebih berbeda dari wisata yang kamu beri rating rendah.');else reasons.push('Skor dikurangi untuk kemiripan dengan wisata yang kamu beri rating rendah.');}
    if(details.accessMatch>=.75)reasons.push('Memiliki tingkat akses yang serupa dengan wisata yang kamu sukai.');
    if(inCf&&cfState.active)reasons.push('Direkomendasikan berdasarkan pola rating wisatawan pada destinasi yang sama-sama dinilai.');
    if(!reasons.length&&inCbf)reasons.push(details.coldStart?'Pilihan awal berdasarkan kemiripan fitur katalog.':'Dipilih dari kemiripan fitur kategori, lokasi, deskripsi, dan fasilitas katalog.');
    results[id]={id:d.id,score,reasons,reason:reasons.join(' '),method:inCbf&&inCf?'hybrid':inCf?'cf':'cbf',cbfScore:inCbf?cbf[id]:null,cfScore:inCf?collab[id]:null,cbfWeight,cfWeight};
   });
   return results;
  }
  return {rank,contentScores,collaborativeScores,get status(){return status()},loadInteractionData,markUnavailable,similarity,config:{...CONFIG},get interactions(){return interactions}};
 }
 window.RecommendationEngine=makeEngine(window.DESTINATIONS||[]);
 window.RecommendationEngine.loadInteractions=async function(url='data/interactions.json'){try{const response=await fetch(url);if(!response.ok)throw new Error(`HTTP ${response.status}`);const payload=await response.json();return this.loadInteractionData(payload)}catch(error){return this.markUnavailable(error)}};
 window.RecommendationReady=window.RecommendationEngine.loadInteractions().then(status=>{window.dispatchEvent(new CustomEvent('jelajah-recommendation-ready',{detail:status}));return status});
})();
