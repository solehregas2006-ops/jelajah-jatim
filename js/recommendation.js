/* Rekomendasi client-side: TF-IDF + cosine (content), item-item collaborative, hybrid. */
(function(){
 const interactions={
  maya:{bromo:5,ijen:5,'tumpak-sewu':4,'pantai-klayar':4,'ranu-kumbolo':5},
  arif:{bromo:5,baluran:4,'pantai-papuma':3,'taman-nasional-alas-purwo':5,'de-djawatan':4},
  dina:{'jatim-park-2':5,'museum-angkut':5,'jatim-park-3':4,'coban-rondo':4,'alun-alun-batu':4},
  bima:{'tugu-pahlawan':5,'house-sampoerna':4,'monumen-kapal-selam':5,'candi-jawi':3,'museum-brawijaya':4},
  sari:{'pantai-klayar':5,'pantai-papuma':5,'pantai-balekambang':4,'goa-gong':4,'pantai-banyu-tibo':4},
  riko:{ijen:5,'tumpak-sewu':5,'coban-pelangi':4,'pantai-tiga-warna':4,'pantai-sukamade':3},
  nita:{'telaga-sarangan':5,bromo:4,'jatim-park-1':4,'coban-rondo':5,'museum-angkut':3},
  agus:{baluran:5,'taman-nasional-meru-betiri':4,'taman-nasional-alas-purwo':5,'pantai-sukamade':5,'pantai-bama':4}
 };
 const tokenize=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)||[];
 function vectorize(items){const docs=items.map(d=>tokenize([d.name,d.city,d.category,...d.tags,d.description].join(' ')));const df={};docs.forEach(doc=>[...new Set(doc)].forEach(t=>df[t]=(df[t]||0)+1));return docs.map(doc=>{const counts={};doc.forEach(t=>counts[t]=(counts[t]||0)+1);const v={};Object.keys(counts).forEach(t=>v[t]=(1+Math.log(counts[t]))*(Math.log((items.length+1)/((df[t]||0)+1))+1));return v;});}
 function cosine(a,b){let dot=0,aa=0,bb=0;for(const k in a){aa+=a[k]*a[k];if(b[k])dot+=a[k]*b[k];}for(const k in b)bb+=b[k]*b[k];return aa&&bb?dot/(Math.sqrt(aa)*Math.sqrt(bb)):0;}
 function makeEngine(items){const vectors=vectorize(items),idx={};items.forEach((d,i)=>idx[d.id]=i);
  function cbf(profile,ratings){const likes=new Set(profile||[]),positive=Object.entries(ratings||{}).filter(([,v])=>v>=4).map(([id])=>id);const seeds=[...new Set([...positive,...items.filter(d=>d.tags.some(t=>likes.has(t))).map(d=>d.id)])].map(id=>idx[id]).filter(i=>i!==undefined);const scores={};items.forEach((d,i)=>{let s=0;seeds.forEach(si=>{if(si!==i)s=Math.max(s,cosine(vectors[si],vectors[i]));});if(likes.size){const tags=new Set(d.tags);s+=.22*[...likes].filter(t=>tags.has(t)).length/likes.size;}scores[d.id]=s;});return scores;}
  function cf(ratings){const scores={},known=Object.entries(ratings||{});const neighbors=Object.values(interactions).map(ur=>{const overlap=known.filter(([id])=>ur[id]);if(!overlap.length)return {ur,similarity:0};const similarity=overlap.reduce((sum,[id,value])=>sum+(1-Math.abs(value-ur[id])/4),0)/overlap.length;return {ur,similarity};});items.forEach(d=>{if(Object.prototype.hasOwnProperty.call(ratings||{},d.id)){scores[d.id]=0;return;}let total=0,weight=0;neighbors.forEach(({ur,similarity})=>{if(similarity>0&&ur[d.id]){total+=similarity*(ur[d.id]/5);weight+=similarity;}});scores[d.id]=weight?total/weight:0;});return scores;}
  function rank(profile=[],ratings={}){const a=cbf(profile,ratings),b=cf(ratings),out={};items.forEach(d=>{out[d.id]=Object.keys(ratings).length?.65*a[d.id]+.35*b[d.id]:a[d.id];});return out;}
  return {rank,contentScores:cbf,collaborativeScores:cf};
 }
 window.RecommendationEngine=makeEngine(window.DESTINATIONS);window.DEMO_INTERACTIONS=interactions;
})();
