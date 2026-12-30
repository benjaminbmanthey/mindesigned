// Only the verified session supplies the owner. Never accept it from a map.
const maxBytes=8*1024*1024;
const uuid=value=>typeof value==='string' && /^[0-9a-f-]{36}$/.test(value);
function validTree(doc){
  if(doc?.format!=='Mindesigned' || ![1,2].includes(doc.version) ||
    !Array.isArray(doc.nodeList) || !doc.nodeList.length || doc.nodeList.length>2000 ||
    !Array.isArray(doc.edgeList) || doc.edgeList.length!==doc.nodeList.length-1) return false;
  const nodes=new Map(),edges=new Set();
  let root;
  for(const n of doc.nodeList){
    if(typeof n.id!=='string' || !/^[1-9]\d{0,9}$/.test(n.id) || nodes.has(n.id) ||
       typeof n.text!=='string' || n.text.length>100000 || !Array.isArray(n.children)) return false;
    if(n.isRoot){
      if(root || n.parentId!==null) return false;
      root=n;
    }
    nodes.set(n.id,n);
  }
  for(const e of doc.edgeList){
    if(!nodes.has(e.parent) || nodes.get(e.child)?.parentId!==e.parent || edges.has(e.child)) return false;
    edges.add(e.child);
  }
  const stack=[[root,0]];
  while(stack.length){
    const [n,d]=stack.pop();
    if(!n || d>256 || !nodes.delete(n.id)) return false;
    for(const id of n.children){
      const child=nodes.get(id);
      if(child?.parentId!==n.id) return false;
      stack.push([child,d+1]);
    }
  }
  return !nodes.size;
}

export async function maps({request,db,query,owner,guard,reply,fail}){
  const {action,id,revision,title,doc,token}=await request.json();
  const columns='id,title,revision,modified,bytes';
  if(action==='list'){
    const result=await query('SELECT '+columns+' FROM maps WHERE owner=? ORDER BY modified DESC,id',owner).all();
    return reply({maps:result.results,token:guard});
  }
  if(token!==guard) return fail(401);
  if(action!=='create' && (!uuid(id) || !uuid(revision))) return fail();
  if(action==='open'){
    const rows=await query('SELECT body FROM maps JOIN map_parts ON map_id=id WHERE owner=? AND id=? AND revision=? ORDER BY seq',
      owner,id,revision).all();
    if(!rows.results.length) return fail(409);
    return new Response(rows.results.map(r=>r.body).join(''),{headers:{
      'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
  if(action==='delete'){
    const row=await query('DELETE FROM maps WHERE owner=? AND id=? AND revision=? RETURNING id',owner,id,revision).first();
    return row ? reply({deleted:true}) : fail(409);
  }
  if(!['create','update'].includes(action) || typeof title!=='string' || !title.trim() ||
     title.length>100 || !validTree(doc)) return fail();
  const body=JSON.stringify(doc);
  const bytes=new TextEncoder().encode(body).length;
  if(bytes>maxBytes) return fail(413);
  const key=action==='create' ? crypto.randomUUID() : id;
  const version=crypto.randomUUID(), modified=Date.now();
  // Recheck capacity and the previous revision inside the same transaction as the parts.
  const limit='(SELECT coalesce(sum(bytes),0) FROM maps WHERE owner=? AND id<>?)+?<=67108864';
  const write=action==='create' ?
    query('INSERT INTO maps SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM maps WHERE owner=?)<100 AND '+limit,
      key,owner,title,version,modified,bytes,owner,owner,key,bytes) :
    query('UPDATE maps SET title=?, revision=?, modified=?, bytes=? WHERE owner=? AND id=? AND revision=? AND '+limit,
      title,version,modified,bytes,owner,key,revision,owner,key,bytes);
  // Only a successful mutation can match the newly generated revision.
  const match='SELECT id FROM maps WHERE owner=? AND id=? AND revision=?';
  const batch=[write,query('DELETE FROM map_parts WHERE map_id IN ('+match+')',owner,key,version)];
  for(let start=0,seq=0;start<body.length;seq++){
    let end=Math.min(start+400000,body.length);
    if(/[\uD800-\uDBFF]/.test(body[end-1])) end--;
    batch.push(query('INSERT INTO map_parts SELECT id,?,? FROM maps WHERE owner=? AND id=? AND revision=?',
      seq,body.slice(start,end),owner,key,version));
    start=end;
  }
  const [result]=await db.batch(batch);
  if(!result.meta.changes){
    if(action==='update' && !await query('SELECT id FROM maps WHERE owner=? AND id=? AND revision=?',owner,key,revision).first()) return fail(409);
    return fail(507);
  }
  return reply({id:key,title,revision:version,modified,bytes});
}
