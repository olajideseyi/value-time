"use client";
import {useRef,useState} from "react";
import ExcelJS from "exceljs";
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
 async function template(){const wb=new ExcelJS.Workbook();const ws=wb.addWorksheet("Assignments");ws.addRow(["assignment_title","course_code","course_name","lecturer","assignment_type","available_date","deadline","marks","status"]);ws.addRow(["Partnership Accounting Process","ACCT 317","Intermediate Financial Accounting and Reporting I","AKUDU Adze Musa","Individual","09/12/2026 14:35","20/12/2026 23:00",5,"Available"]);const b=await wb.xlsx.writeBuffer();const u=URL.createObjectURL(new Blob([b]));const a=document.createElement("a");a.href=u;a.download="value-time-abu-template.xlsx";a.click();URL.revokeObjectURL(u);}
 return <section className="section-panel" style={{marginBottom:18}}><h2>ABU assignment bulk import</h2><p className="settings-help">Import a spreadsheet or add the 12 ABU assignments already identified. Duplicate records are detected by course, title, type and deadline.</p><div className="settings-actions"><button type="button" className="primary-button" disabled={busy} onClick={()=>void save([["title","course_code","course_name","lecturer","type","available_date","deadline","marks","status"],...seed])}>Import 12 known assignments</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>void template()}>Download Excel template</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>input.current?.click()}>Upload Excel / CSV</button><input ref={input} hidden type="file" accept=".xlsx,.xls,.csv" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.currentTarget.value="";}}/></div>{busy&&<p className="settings-help">Importing…</p>}{note&&<p className="settings-help">{note}</p>}</section>;
}