/** Render a useful, accessible atlas even when the browser cannot execute JavaScript. */
import crypto from 'node:crypto';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colors = {romance:'#bc6375',family:'#6386ad',friend:'#709b75',work:'#9b83bb',crossover:'#b38a43',past:'#9b8068'};
const labels = {romance:'Romance',family:'Family / pet',friend:'Friendship',work:'Professional',crossover:'Crossover',past:'Former / arranged'};
export function renderAtlas(template, data, script) {
  const {books, nodes, links} = data;
  const byId = new Map(nodes.map(n=>[n.id,n]));
  const byBook = new Map(books.map(b=>[b.id,b]));
  const coreIds = new Set([...nodes.filter(n=>n.main).map(n=>n.id),...books.flatMap(b=>b.leads||[])]);
  const core = nodes.filter(n=>coreIds.has(n.id));
  const pos = {winter:[128,180],jimin:[390,180],ning:[652,180],aeri:[914,180],mina:[1175,78],ijun:[1175,205],minjae:[128,325],ryu:[390,325],jun:[652,325],mirei:[914,325],yuna:[128,505],hyun:[128,645],somin:[365,645],chae:[520,505],itsuki:[914,505]};
  const extra=core.filter(n=>!pos[n.id]);
  extra.forEach((n,i)=>pos[n.id]=[128+260*(i%5),810+100*Math.floor(i/5)]);
  const height=extra.length?890+100*Math.floor((extra.length-1)/5):735;
  const clip=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
  const pairs=links.filter(e=>coreIds.has(e.a)&&coreIds.has(e.b));
  const graph='<g><text x="37" y="40" fill="#52675c" font-size="13" font-weight="700">THE IDOL / ENGINEER NETWORK</text><rect x="25" y="460" width="450" height="247" rx="20" fill="#fff7e6" stroke="#c69459" stroke-dasharray="6 5"/><text x="35" y="449" fill="#52675c" font-size="13" font-weight="700">BOOK VII · PREQUEL</text><text x="490" y="449" fill="#52675c" font-size="13" font-weight="700">BOOK V · THE OTHER ROMANCE</text>'+
    pairs.map(e=>{const [x1,y1]=pos[e.a], [x2,y2]=pos[e.b];return '<line class="edge" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+colors[e.type]+'" stroke-width="'+(e.type==='romance'?4:2)+'" stroke-dasharray="'+(e.draft||e.type==='past'?'5 5':'none')+'" opacity=".8"><title>'+esc(byId.get(e.a).name+' — '+e.label+' — '+byId.get(e.b).name)+'</title></line>'}).join('')+
    core.map(n=>{const [x,y]=pos[n.id];const color=esc(byBook.get(n.book).color);return '<g class="node static-node" transform="translate('+x+' '+y+')"><title>'+esc(n.name+' — '+n.desc)+'</title><rect x="-98" y="-28" width="196" height="56" rx="10" fill="#fffefa" stroke="'+color+'"/><rect x="-97" y="-27" width="6" height="54" rx="3" fill="'+color+'"/><text x="-85" y="-4" font-size="12.3" font-weight="700" fill="#26332b">'+esc(clip(n.name,26))+'</text><text x="-85" y="15" font-size="10.5" fill="#6a756c">'+esc(clip(n.role,30))+'</text></g>'}).join('')+'</g>';
  const directory=nodes.map(n=>'<details class="static-person"><summary>'+esc(n.name)+(n.idea?' ★':'')+'<small>'+esc('Book '+n.book+' · '+n.role)+'</small></summary><p>'+esc(n.desc)+'</p><p><strong>References:</strong> '+esc(n.refs)+'</p><ul>'+links.filter(e=>e.a===n.id||e.b===n.id).map(e=>'<li><strong>'+esc(byId.get(e.a===n.id?e.b:e.a).name)+'</strong> — '+esc(e.label)+(e.draft?' (provisional)':'')+' <small>('+esc(e.ref)+')</small></li>').join('')+'</ul>'+(n.idea?'<p><strong>Provisional expansion:</strong> '+esc(n.idea)+'</p>':'')+'</details>').join('');
  const slots={
    BOOK_COUNT:books.length,NODE_COUNT:nodes.length,LINK_COUNT:links.length,
    DATE:esc(new Date(data.reviewedAt+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})),
    GRAPH_HEIGHT:height,GRAPH:graph,
    LEGEND:Object.keys(colors).map(t=>'<span><i class="swatch" style="background:'+colors[t]+'"></i> '+labels[t]+'</span>').join('')+'<span>★ potential lead · dashed = past/provisional</span>',
    IDEAS:nodes.filter(n=>n.idea).map(n=>'<article class="story"><div class="small">BOOK '+esc(n.book)+'</div><h3>'+esc(n.name)+'</h3><p>'+esc(n.idea)+'</p></article>').join(''),
    BOOKS:books.map(b=>'<div class="book" style="--book:'+esc(b.color)+'"><small>BOOK '+esc(b.id)+' · '+esc(b.status.toUpperCase())+'</small><b>'+esc(b.title)+'</b><small>'+esc(b.summary)+'</small><a href="/novel/'+esc(b.slug)+'/">Read novel →</a></div>').join(''),
    DIRECTORY:directory,DIR_COUNT:nodes.length+' entries · expand for relationships',
    DATA:JSON.stringify(data).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026'),
    SCRIPT_HASH:crypto.createHash('sha256').update(script).digest('hex').slice(0,12),
  };
  const result=template.replace(/__ATLAS_([A-Z_]+)__/g,(_,key)=>{if(!(key in slots))throw Error('Unknown atlas template slot '+key);return slots[key]});
  // Fail the build if a template edit removes the static chart or directory.
  if ((result.match(/class="node static-node"/g)||[]).length!==core.length ||
      (result.match(/class="static-person"/g)||[]).length!==nodes.length ||
      (result.match(/<line class="edge"/g)||[]).length!==pairs.length ||
      !result.includes('atlas.js?v='+slots.SCRIPT_HASH)) throw Error('Incomplete static atlas output');
  return result;
}
