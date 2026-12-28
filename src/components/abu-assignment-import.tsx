"use client";
import {useRef,useState} from "react";
import ExcelJS from "exceljs";
import {createWorker} from "tesseract.js";
import {supabase} from "@/lib/supabase";
const seed=[
["ACCT 329 2026/2027 SEP SEMESTER GROUP ASSIGNMENT","ACCT 329","Corporate Management Information System","SHUAIBU Maiwada","Group","09/12/2026 00:00","23/12/2026 00:00",5,"Available"],
["ACCOUNTING","ACCT 317","Intermediate Financial Accounting and Reporting I","AKUDU Adze Musa","Group","09/12/2026 13:00","23/12/2026 22:30",5,"Available"],
["Partnership Accounting Process","ACCT 317","Intermediate Financial Accounting and Reporting I","AKUDU Adze Musa","Individual","09/12/2026 14:35","20/12/2026 23:00",5,"Available"],
["ACCT 329 2026/2027 SEP SEMESTER GROUP ASSIGNMENT","ACCT 329","Corporate Management Information System","SHUAIBU Maiwada","Group","07/12/2026 00:00","21/12/2026 00:00",5,"Available"],
["ACCT 329 2026/2027 SEP SEMESTER INDIVIDUAL ASSIGNMENT","ACCT 329","Corporate Management Information System","SHUAIBU Maiwada","Individual","07/12/2026 00:00","21/12/2026 00:00",5,"Submitted"],
["INDIVIDUAL ASSIGNMENT","GENS 103","English and Communication Skills","MOHAMMED Labo","Individual","05/12/2026 23:30","26/12/2026 23:30",0,"Submitted"],
["GROUP ASSIGNMENT","GENS 103","English and Communication Skills","MOHAMMED Labo","Group","05/12/2026 23:30","19/12/2026 23:30",5,"Available"],
["Individual assignment","ACCT 325","Forensic Accounting & Fraud Management I","KWANASHIE Jemima Unini","Individual","03/12/2026 16:30","27/12/2026 18:00",5,"Submitted"],
["Group assignment","ACCT 325","Forensic Accounting & Fraud Management I","KWANASHIE Jemima Unini","Group","03/12/2026 17:00","21/12/2026 16:00",5,"Available"],
["Mal. Abdulaziz Muhammad Ishiyaku individual assignment","GENS 101","Nationalism","ABDULAZIZ Muhammad Ishiyaku","Individual","18/11/2026 00:00","30/12/2026 00:00",5,"Submitted"],
["INTRODUCTION TO COST ACCOUNTING","ACCT 321","Cost Accounting","SHAREHU Salisu Biye","Individual","18/11/2026 00:00","09/12/2026 23:30",5,"Submitted"],
["Gens 101 Nationalism Group Assignment","GENS 101","Nationalism","ABDULAZIZ Muhammad Ishiyaku","Group","16/11/2026 00:00","30/12/2026 00:00",5,"Available"]
];
const norm=(v:any)=>String(v??"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"");
function date(v:any){if(v instanceof Date)return v.toISOString();if(typeof v==="number")return new Date(Math.round((v-25569)*86400000)).toISOString();const s=String(v??"").trim();const m=s.match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?$/);if(m){const y=+m[3]<100?2000+(+m[3]):+m[3];return new Date(y,+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0)).toISOString();}const d=new Date(s);return Number.isNaN(d.getTime())?null:d.toISOString();}
export function AbuAssignmentImport({userId,onImported}:{userId:string;onImported:()=>Promise<void>}){
 const input=useRef<HTMLInputElement>(null);const [busy,setBusy]=useState(false);const [note,setNote]=useState("");
 const [imageUrl,setImageUrl]=useState("");const [ocrBusy,setOcrBusy]=useState(false);const [ocrProgress,setOcrProgress]=useState(0);const [ocrText,setOcrText]=useState("");const [ocrFields,setOcrFields]=useState({title:"",code:"",course:"",lecturer:"",due:"",type:"Individual",marks:"5"});
 async function save(raw:any[][]){
  if(!supabase)return;setBusy(true);setNote("");
  try{
   const headers=raw[0].map(norm);const records=raw.slice(1).map(row=>{const x:any={};headers.forEach((h,i)=>x[h]=row[i]);const get=(...keys:string[])=>{for(const k of keys)if(x[k]!==undefined&&x[k]!==null&&String(x[k]).trim())return x[k];return "";};return {title:String(get("assignment_title","title","assignment")),code:String(get("course_code","coursecode","code")).toUpperCase(),course:String(get("course_name","course")),lecturer:String(get("lecturer","lecturer_name","instructor")),type:String(get("assignment_type","type")||"Individual"),available:date(get("available_date","available_at","start_date")),due:date(get("deadline","due_date","due_at","end_date")),marks:Number(get("marks","mark")||0),status:String(get("status")||"Available")};}).filter(x=>x.title&&x.code&&x.due);
   const courseMap=new Map<string,string>();
   for(const x of records){
    if(courseMap.has(x.code))continue;
    const course=await supabase.from("courses").select("id").eq("user_id",userId).eq("code",x.code).maybeSingle();
    if(course.data?.id){courseMap.set(x.code,course.data.id);continue;}
    const created=await supabase.from("courses").insert({user_id:userId,code:x.code,name:x.course||x.code,instructor:x.lecturer||null}).select("id").single();
    if(created.error||!created.data?.id)throw new Error(created.error?.message||"Course setup failed for "+x.code);
    courseMap.set(x.code,created.data.id);
   }
   const payload=records.map(x=>({user_id:userId,course_id:courseMap.get(x.code)||null,title:x.title,description:"Imported from ABU portal. Lecturer: "+x.lecturer+". Type: "+x.type+". Marks: "+x.marks+".",priority:"medium",status:/submitted/i.test(x.status)?"submitted":"not_started",due_at:x.due,available_at:x.available,lecturer_name:x.lecturer,assignment_type:x.type,marks:x.marks,source:"abu_portal",source_fingerprint:[x.code,x.title,x.type,x.due].join("|").toLowerCase(),portal_status:x.status}));
   const result=await supabase.from("assignments").upsert(payload,{onConflict:"user_id,source_fingerprint",ignoreDuplicates:true});
   if(result.error)throw new Error(result.error.message);
   await onImported();setNote("Checked "+records.length+" rows. "+payload.length+" records were submitted for import; matching records are skipped automatically.");
  }catch(e){setNote(e instanceof Error?e.message:"Import failed.");}
  setBusy(false);
 }
 async function upload(file:File){try{const wb=new ExcelJS.Workbook();if(file.name.toLowerCase().endsWith(".csv")){const lines=(await file.text()).split(/\r?\n/).filter(Boolean);await save(lines.map(line=>line.split(",").map(v=>v.replace(/^"|"$/g,""))));}else{await wb.xlsx.load(await file.arrayBuffer());const ws=wb.worksheets[0];const rows:any[][]=[];ws.eachRow(row=>{const values:any[]=[];row.eachCell((cell,col)=>values[col-1]=cell.value);rows.push(values.map((v:any)=>v?.text??v));});await save(rows);}}catch(e){setNote(e instanceof Error?e.message:"Could not read the spreadsheet.");setBusy(false);}}

 async function readAssignmentImage(file:File){
  if(!file.type.startsWith("image/")){setNote("Choose a JPG, PNG or WEBP image.");return;}
  if(file.size>12*1024*1024){setNote("Images must be 12 MB or smaller.");return;}
  setImageUrl(URL.createObjectURL(file));setOcrText("");setNote("");setOcrBusy(true);setOcrProgress(0);
  let worker:any;
  try{
   worker=await createWorker("eng",1,{logger:(message:any)=>{if(message.status==="recognizing text")setOcrProgress(Math.round((message.progress||0)*100));}});
   const result=await worker.recognize(file);const text=String(result.data.text||"").replace(/\r/g,"");
   setOcrText(text);
   const lines=text.split("\n").map((line:string)=>line.trim()).filter(Boolean);
   const code=text.match(/\b[A-Z]{2,5}\s?-?\s?\d{3,4}\b/i)?.[0]?.replace(/\s+/g," ").toUpperCase()||"";
   const dueMatch=text.match(/(?:due|deadline|submission\s+date|end\s+date|closes?)\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}(?:\s+\d{1,2}:\d{2})?)/i)||text.match(/\b(\d{1,2}[\/.-]\d{1,2}[\/.-]20\d{2}(?:\s+\d{1,2}:\d{2})?)\b/);
   const title=lines.find((line:string)=>line.length>5&&!/assignment title|course code|deadline|available from|lecturer|marks?\s*[:]/i.test(line)&&(!code||!line.toUpperCase().includes(code)))||"";
   const lecturerLine=lines.find((line:string)=>/lecturer|instructor|tutor/i.test(line))||"";
   const lecturer=lecturerLine.replace(/.*?(?:lecturer|instructor|tutor)\s*[:\-]?\s*/i,"").trim();
   const marks=text.match(/(?:marks?|score)\s*[:\-]?\s*(\d+(?:\.\d+)?)/i)?.[1]||"5";
   setOcrFields({title,code,course:"",lecturer,due:dueMatch?.[1]||"",type:/group/i.test(text)?"Group":"Individual",marks});
   setNote("Image read. Check every extracted field below before importing; OCR can misread dates and course codes.");
  }catch(error){setNote(error instanceof Error?error.message:"Could not read text from this image.");}
  finally{if(worker)await worker.terminate();setOcrBusy(false);}
 }
 function importRecognizedImage(){
  if(!ocrFields.title.trim()||!ocrFields.code.trim()||!ocrFields.due.trim()){setNote("Please complete the assignment title, course code and deadline before importing.");return;}
  void save([["title","course_code","course_name","lecturer","type","deadline","marks","status"],[ocrFields.title,ocrFields.code,ocrFields.course,ocrFields.lecturer,ocrFields.type,ocrFields.due,ocrFields.marks,"Available"]]);
 }
 async function template(){const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet("Assignments");ws.addRow(["assignment_title","course_code","course_name","lecturer","assignment_type","available_date","deadline","marks","status"]);ws.addRow(["Partnership Accounting Process","ACCT 317","Intermediate Financial Accounting and Reporting I","AKUDU Adze Musa","Individual","09/12/2026 14:35","20/12/2026 23:00",5,"Available"]);const b=await wb.xlsx.writeBuffer();const u=URL.createObjectURL(new Blob([b]));const a=document.createElement("a");a.href=u;a.download="value-time-abu-template.xlsx";a.click();URL.revokeObjectURL(u);}
 return <section className="section-panel" style={{marginBottom:18}}><h2>ABU assignment bulk import</h2><p className="settings-help">Import a spreadsheet or add the 12 ABU assignments already identified. Duplicate records are detected by course, title, type and deadline.</p>
 <div className="section-panel" style={{marginTop:14,marginBottom:14}}>
  <h3 style={{margin:"0 0 7px"}}>Import from an assignment screenshot</h3>
  <p className="settings-help">Upload a clear portal screenshot or assignment notice. Value Time reads the text in your browser, then lets you review the details before saving. The image is not sent to an external OCR service.</p>
  <div className="settings-actions"><label className="secondary-button" style={{display:"inline-flex",alignItems:"center",gap:8,cursor:"pointer"}}>Choose image<input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={ocrBusy||busy} onChange={e=>{const f=e.target.files?.[0];if(f)void readAssignmentImage(f);e.currentTarget.value="";}}/></label>{ocrBusy&&<span className="settings-help">Reading image… {ocrProgress}%</span>}</div>
  {imageUrl&&<img src={imageUrl} alt="Selected assignment screenshot" style={{display:"block",maxWidth:"100%",maxHeight:230,objectFit:"contain",marginTop:12,borderRadius:10,border:"1px solid #e5eaf1"}}/>}
  {ocrText&&<div className="form-grid" style={{marginTop:14}}>
   <label>Assignment title<input value={ocrFields.title} onChange={e=>setOcrFields({...ocrFields,title:e.target.value})}/></label>
   <label>Course code<input value={ocrFields.code} onChange={e=>setOcrFields({...ocrFields,code:e.target.value.toUpperCase()})}/></label>
   <label>Course name<input value={ocrFields.course} onChange={e=>setOcrFields({...ocrFields,course:e.target.value})}/></label>
   <label>Lecturer<input value={ocrFields.lecturer} onChange={e=>setOcrFields({...ocrFields,lecturer:e.target.value})}/></label>
   <label>Deadline<input value={ocrFields.due} placeholder="e.g. 20/12/2026 23:00" onChange={e=>setOcrFields({...ocrFields,due:e.target.value})}/></label>
   <label>Assignment type<select value={ocrFields.type} onChange={e=>setOcrFields({...ocrFields,type:e.target.value})}><option>Individual</option><option>Group</option></select></label>
   <label>Marks<input type="number" min="0" value={ocrFields.marks} onChange={e=>setOcrFields({...ocrFields,marks:e.target.value})}/></label>
  </div>}
  {ocrText&&<details style={{marginTop:12}}><summary style={{cursor:"pointer",fontSize:12}}>View extracted text</summary><pre style={{whiteSpace:"pre-wrap",fontSize:11,color:"#64748b",maxHeight:180,overflow:"auto"}}>{ocrText}</pre></details>}
  {ocrText&&<button type="button" className="primary-button" style={{marginTop:14}} disabled={busy||ocrBusy} onClick={importRecognizedImage}>Review and import assignment</button>}
 </div>
 <div className="settings-actions"><button type="button" className="primary-button" disabled={busy} onClick={()=>void save([["title","course_code","course_name","lecturer","type","available_date","deadline","marks","status"],...seed])}>Import 12 known assignments</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>void template()}>Download Excel template</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>input.current?.click()}>Upload Excel / CSV</button><input ref={input} hidden type="file" accept=".xlsx,.xls,.csv" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.currentTarget.value="";}}/></div>{busy&&<p className="settings-help">Importing…</p>}{note&&<p className="settings-help">{note}</p>}</section>;
}