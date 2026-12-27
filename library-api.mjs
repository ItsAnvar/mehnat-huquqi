// Kutubxona belgilari fan natijalaridan mustaqil. Foydalanuvchi seansdan olinadi.
const createMarks=`CREATE TABLE IF NOT EXISTS library_marks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc TEXT NOT NULL,
  anchor TEXT NOT NULL,
  note TEXT NOT NULL,
  marked INTEGER NOT NULL CHECK (marked IN (0,1)),
  saved INTEGER NOT NULL CHECK (saved IN (0,1)),
  rev INTEGER NOT NULL CHECK (rev>0),
  PRIMARY KEY(user_id,doc,anchor)
)`;
const fields='doc,anchor,note,marked,saved,rev';
const fromRow=row=>({...row,marked:!!row.marked,saved:!!row.saved});

function validItem(item){
  if(!item||typeof item!=='object'||Array.isArray(item))return false;
  const {doc,anchor,note,marked,saved,rev}=item;
  return typeof doc==='string'&&/^[a-zA-Z0-9-]{1,64}$/.test(doc)&&
    typeof anchor==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(anchor)&&
    typeof note==='string'&&note.length<=1000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\uD800-\uDFFF]/u.test(note)&&
    typeof marked==='boolean'&&typeof saved==='boolean'&&
    Number.isSafeInteger(rev)&&rev>=0&&rev<Number.MAX_SAFE_INTEGER;
}

export async function library({db,sql,id,body,method,reply,err}){
  // GET va PUT bilan birga ilovaning umumiy POST yordamchisi ham ishlaydi.
  const list=method==='GET'||(method==='POST'&&Object.keys(body).every(k=>k==='subject'));
  const item=method==='PUT'?body:body.item;
  if(!list&&!validItem(item))return err(400);

  // Ishlayotgan eski D1 bazasi uchun ham birinchi murojaatning o‘zi yetarli.
  await sql(createMarks).run();
  if(list){
    const {results}=await sql(`SELECT ${fields} FROM library_marks WHERE user_id=? ORDER BY doc,anchor`,id).all();
    return reply({items:results.map(fromRow)});
  }

  // O‘chirilgan yozuvning rev qiymati qoladi. Boshqa qurilmadagi eski
  // so‘rov uni qayta tiklamasligi uchun solishtirish va yozish birga bajariladi.
  const {doc,anchor,note,marked,saved,rev}=item;
  const write=rev===0
    ?sql(`INSERT INTO library_marks(user_id,doc,anchor,note,marked,saved,rev)
          VALUES(?,?,?,?,?,?,1) ON CONFLICT(user_id,doc,anchor) DO NOTHING`,
          id,doc,anchor,note,+marked,+saved)
    :sql(`UPDATE library_marks SET note=?,marked=?,saved=?,rev=rev+1
          WHERE user_id=? AND doc=? AND anchor=? AND rev=?`,
          note,+marked,+saved,id,doc,anchor,rev);
  const read=sql(`SELECT ${fields} FROM library_marks WHERE user_id=? AND doc=? AND anchor=?`,id,doc,anchor);
  const [change,current]=await db.batch([write,read]);
  const row=current.results[0];
  const latest=row?fromRow(row):{doc,anchor,note:'',marked:false,saved:false,rev:0};
  return reply({item:latest},change.meta.changes===1?200:409);
}
