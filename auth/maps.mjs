// Only the verified session supplies the owner. Never accept it from a map.
const maxBytes=8*1024*1024;
const uuid=value=>typeof value==='string' && /^[0-9a-f-]{36}$/.test(value);
function validTree(doc){
  if(doc?.format!=='Mindesigned' || ![1,2,3,4].includes(doc.version) ||
    !Array.isArray(doc.nodeList) || !doc.nodeList.length || doc.nodeList.length>2000 ||
    !Array.isArray(doc.edgeList) || doc.edgeList.length!==doc.nodeList.length-1) return false;
  const nodes=new Map(),edges=new Set();
  let root;
  for(const n of doc.nodeList){
    if(typeof n.id!=='string' || !/^[1-9]\d{0,9}$/.test(n.id) || nodes.has(n.id) ||
       typeof n.text!=='string' || !Array.isArray(n.children)) return false;
    if(n.isRoot){
      if(root || n.parentId!==null) return false;
      root=n;
    }
    nodes.set(n.id,n);
  }
  if('tour' in doc && (doc.version!==4 || !Array.isArray(doc.tour) || !doc.tour.length ||
     doc.tour.length>nodes.size || new Set(doc.tour).size!==doc.tour.length ||
     !doc.tour.every(id=>nodes.has(id)))) return false;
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

function memberName(row){
  if(!row.username) return 'Map '+row.member.slice(0,10);
  return row.display_name===row.username ? '@'+row.username : row.display_name+' (@'+row.username+')';
}

export async function maps({request,db,query,owner,guard,reply,fail}){
  const {action,id,revision,title,doc,token,member,role}=await request.json();
  const access="FROM maps m LEFT JOIN map_access a ON m.id=a.map_id AND a.member=? WHERE (m.owner=? OR a.role IS NOT NULL)";
  const columns="m.id,m.title,m.revision,m.modified,m.bytes,coalesce(a.role,'owner') AS role,EXISTS(SELECT 1 FROM map_access WHERE map_id=m.id) AS shared";
  if(action==='list'){
    const result=await query('SELECT '+columns+' '+access+' ORDER BY m.modified DESC,m.id',owner,owner).all();
    const profile=await query('SELECT username FROM profiles WHERE owner=?',owner).first();
    return reply({maps:result.results,token:guard,code:owner,username:profile?.username});
  }
  if(token!==guard) return fail(401);
  if(action!=='create' && !uuid(id)) return fail();
  if(action==='members' || action==='grant' || action==='revoke'){
    if(!await query('SELECT id FROM maps WHERE id=? AND owner=?',id,owner).first()) return fail(403);
    if(action!=='members'){
      if(typeof member!=='string' || member===owner) return fail();
      const byName=!uuid(member);
      const handle=member.replace(/^@/,'');
      if(byName && (action!=='grant' || !/^[A-Za-z0-9_]{3,30}$/.test(handle))) return fail();
      if(action==='grant'){
        if(!['viewer','editor'].includes(role)) return fail();
        const granted=await query(`INSERT INTO map_access(map_id,member,role)
          SELECT m.id,u.id,? FROM accounts u JOIN maps m ON m.id=? AND m.owner=? WHERE u.id<>m.owner AND u.id=${byName ? '(SELECT owner FROM profiles WHERE username=?)' : '?'}
          ON CONFLICT(map_id,member) DO UPDATE SET role=excluded.role RETURNING member`,role,id,owner,byName ? handle : member).first();
        if(!granted) return fail(404);
      }else{
        await db.batch([query('DELETE FROM map_access WHERE map_id=? AND member=?',id,member),
          query('DELETE FROM map_presence WHERE map_id=? AND member=?',id,member)]);
      }
    }
    const rows=await query('SELECT a.member,a.role,p.username,p.display_name FROM map_access a LEFT JOIN profiles p ON p.owner=a.member WHERE a.map_id=? ORDER BY a.member',id).all();
    return reply({members:rows.results.map(row=>({member:row.member,role:row.role,name:memberName(row)}))});
  }
  if(action==='pulse'){
    const map=await query('SELECT '+columns+' '+access+' AND m.id=?',owner,owner,id).first();
    if(!map) return fail(403);
    const peers=[];
    if(map.shared){
      const now=Date.now();
      await query(`INSERT INTO map_presence VALUES (?,?,?)
        ON CONFLICT(map_id,member) DO UPDATE SET seen=excluded.seen WHERE seen<?`,id,owner,now,now-6500).run();
      const rows=await query(`SELECT p.member,n.username,n.display_name,coalesce(a.role,'owner') AS role FROM map_presence p
        JOIN maps m ON m.id=p.map_id LEFT JOIN profiles n ON n.owner=p.member LEFT JOIN map_access a ON a.map_id=m.id AND a.member=p.member
        WHERE m.id=? AND p.member<>? AND p.seen>? AND (p.member=m.owner OR a.role IS NOT NULL)
        ORDER BY p.member`,id,owner,now-18000).all();
      for(const p of rows.results) peers.push({name:memberName(p),role:p.role});
    }
    return reply({map,peers});
  }
  if(action!=='create' && !uuid(revision)) return fail();
  if(action==='open'){
    const rows=await query('SELECT body FROM map_parts WHERE map_id IN (SELECT m.id '+access+' AND m.id=? AND m.revision=?) ORDER BY seq',
      owner,owner,id,revision).all();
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
  const target=action==='create' ? {owner} : await query("SELECT m.owner "+access+
    " AND m.id=? AND m.revision=? AND (m.owner=? OR a.role='editor')",owner,owner,key,revision,owner).first();
  if(!target) return fail(409);
  // Recheck capacity and the previous revision inside the same transaction as the parts.
  const limit='(SELECT coalesce(sum(bytes),0) FROM maps WHERE owner=? AND id<>?)+?<=67108864';
  const write=action==='create' ?
    query('INSERT INTO maps SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM maps WHERE owner=?)<100 AND '+limit,
      key,owner,title,version,modified,bytes,owner,owner,key,bytes) :
    query(`UPDATE maps SET title=?, revision=?, modified=?, bytes=? WHERE owner=? AND id=? AND revision=?
      AND (owner=? OR EXISTS(SELECT 1 FROM map_access WHERE map_id=? AND member=? AND role='editor')) AND `+limit,
      title,version,modified,bytes,target.owner,key,revision,owner,key,owner,target.owner,key,bytes);
  // Only a successful mutation can match the newly generated revision.
  const match='SELECT id FROM maps WHERE owner=? AND id=? AND revision=?';
  const batch=[write,query('DELETE FROM map_parts WHERE map_id IN ('+match+')',target.owner,key,version)];
  for(let start=0,seq=0;start<body.length;seq++){
    let end=Math.min(start+400000,body.length);
    if(/[\uD800-\uDBFF]/.test(body[end-1])) end--;
    batch.push(query('INSERT INTO map_parts SELECT id,?,? FROM maps WHERE owner=? AND id=? AND revision=?',
      seq,body.slice(start,end),target.owner,key,version));
    start=end;
  }
  const [result]=await db.batch(batch);
  if(!result.meta.changes){
    if(action==='update' && !await query("SELECT m.id "+access+" AND m.id=? AND m.revision=? AND (m.owner=? OR a.role='editor')",owner,owner,key,revision,owner).first()) return fail(409);
    return fail(507);
  }
  return reply({id:key,title,revision:version,modified,bytes});
}
