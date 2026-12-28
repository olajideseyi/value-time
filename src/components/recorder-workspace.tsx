"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowDownToLine, Cloud, CloudDownload, CloudUpload, FileVideo, FolderOpen, HardDrive, Pause, Play, RefreshCw, ScreenShare, ShieldCheck, Square, Trash2, Video, WifiOff } from "lucide-react";
import { supabase } from "@/lib/supabase";

type SavedRecording = { id: string; name: string; createdAt: string; duration: number; size: number; mimeType: string; blob: Blob; source: "screen" | "camera" | "import"; };
type RecorderStatus = "idle" | "requesting" | "recording" | "paused" | "saving" | "error";
type CloudRecording = { id: string; title: string; object_key: string; mime_type: string; file_size_bytes: number; duration_seconds: number; source: "screen" | "camera" | "import"; created_at: string; };
type CloudPreview = { id: string; url: string; mimeType: string };
const DB_NAME = "value-time-recorder";
const STORE = "recordings";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("Local browser storage is unavailable."));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local recording storage."));
  });
}
async function saveRecording(recording: SavedRecording) {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => { const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).put(recording); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
  db.close();
}
async function readRecordings(): Promise<SavedRecording[]> {
  const db = await openDatabase();
  const items = await new Promise<SavedRecording[]>((resolve, reject) => { const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll(); request.onsuccess = () => resolve(request.result as SavedRecording[]); request.onerror = () => reject(request.error); });
  db.close();
  return items.sort((a,b) => b.createdAt.localeCompare(a.createdAt));
}
async function deleteRecording(id: string) {
  const db = await openDatabase();
  await new Promise<void>((resolve,reject) => { const tx=db.transaction(STORE,"readwrite"); tx.objectStore(STORE).delete(id); tx.oncomplete=()=>resolve(); tx.onerror=()=>reject(tx.error); });
  db.close();
}
function RecordingPreview({ item }: { item: SavedRecording }) {
  const [url,setUrl]=useState("");
  useEffect(()=>{const next=URL.createObjectURL(item.blob);setUrl(next);return()=>URL.revokeObjectURL(next);},[item.blob]);
  if(!url)return null;
  return <details className="recording-preview"><summary>Preview recording</summary>{item.mimeType.startsWith("audio/")?<audio controls preload="metadata" src={url}/>:<video controls preload="metadata" playsInline src={url}/>}</details>;
}
function formatBytes(bytes: number) { if (!bytes) return "0 B"; const units=["B","KB","MB","GB"]; const i=Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),3); return (bytes/Math.pow(1024,i)).toFixed(i===0?0:1)+" "+units[i]; }
function formatDuration(seconds: number) { const h=Math.floor(seconds/3600),m=Math.floor((seconds%3600)/60),s=seconds%60; return h ? [h,m,s].map(v=>String(v).padStart(2,"0")).join(":") : [m,s].map(v=>String(v).padStart(2,"0")).join(":"); }

export function RecorderWorkspace() {
  const [status,setStatus] = useState<RecorderStatus>("idle");
  const [message,setMessage] = useState("");
  const [recordings,setRecordings] = useState<SavedRecording[]>([]);
  const [cloudRecordings,setCloudRecordings] = useState<CloudRecording[]>([]);
  const [cloudError,setCloudError] = useState("");
  const [uploadingId,setUploadingId] = useState<string|null>(null);
  const [cloudPreview,setCloudPreview] = useState<CloudPreview|null>(null);
  const [quality,setQuality] = useState<"economy"|"standard"|"high">("standard");
  const [recordingFormat,setRecordingFormat] = useState<"auto"|"mp4"|"webm">("auto");
  const [elapsed,setElapsed] = useState(0);
  const [audioAvailable,setAudioAvailable] = useState<boolean|null>(null);
  const [storageEstimate,setStorageEstimate] = useState<{usage?:number;quota?:number}>({});
  const [search,setSearch] = useState("");
  const [renaming,setRenaming] = useState<string|null>(null);
  const [renameValue,setRenameValue] = useState("");
  const recorderRef = useRef<MediaRecorder|null>(null);
  const streamRef = useRef<MediaStream|null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const elapsedRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement|null>(null);
  const isMobileDevice = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const canCapture = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia && typeof MediaRecorder !== "undefined";
  const canRecordCamera = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined";

  const refresh = useCallback(async () => {
    try { setRecordings(await readRecordings()); } catch { setMessage("Local recording storage could not be opened in this browser."); }
    if (supabase) {
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || !authData.user) throw new Error("Sign in again to access cloud recordings.");
        const { data, error } = await supabase.from("recordings").select("id,title,object_key,mime_type,file_size_bytes,duration_seconds,source,created_at").eq("storage_provider","supabase_storage").eq("status","ready").order("created_at",{ascending:false});
        if (error) throw error;
        setCloudRecordings((data || []) as CloudRecording[]); setCloudError("");
      } catch (error) { setCloudError(error instanceof Error ? error.message : "Cloud library could not be loaded."); }
    }
    try { if (navigator.storage?.estimate) { const estimate=await navigator.storage.estimate(); setStorageEstimate({usage:estimate.usage,quota:estimate.quota}); } } catch {}
  },[]);
  useEffect(()=>{ void refresh(); },[refresh]);
  useEffect(()=>{
    if(status!=="recording") return;
    const timer=window.setInterval(()=>setElapsed(elapsedRef.current+Math.floor((Date.now()-startedAtRef.current)/1000)),500);
    return ()=>window.clearInterval(timer);
  },[status]);

  const startRecording = async () => {
    setMessage(""); setStatus("requesting"); setAudioAvailable(null); chunksRef.current=[];
    try {
      if(!canCapture) throw new Error("Screen recording is not supported in this browser. You can still import a recording from your device.");
      const stream=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:30,max:30}},audio:true});
      streamRef.current=stream;
      const audioTracks=stream.getAudioTracks();
      setAudioAvailable(audioTracks.length>0);
      const mimeCandidates=recordingFormat==="mp4"?["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4"]:recordingFormat==="webm"?["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"]:["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
      const mimeType=mimeCandidates.find(type=>MediaRecorder.isTypeSupported(type))||"";
      if(recordingFormat!=="auto"&&!mimeType)throw new Error(recordingFormat.toUpperCase()+" recording is not supported by this browser. Choose Auto or another available format.");
      const bitrates={economy:650000,standard:1400000,high:2600000};
      const recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:bitrates[quality],audioBitsPerSecond:96000});
      recorderRef.current=recorder;
      recorder.ondataavailable=(event)=>{if(event.data.size>0)chunksRef.current.push(event.data);};
      recorder.onerror=()=>{setMessage("The browser reported a recording error. Try again or import a saved recording.");setStatus("error");};
      recorder.onstop=async()=>{
        setStatus("saving");
        const blob=new Blob(chunksRef.current,{type:recorder.mimeType||"video/webm"});
        const duration=Math.max(1,Math.floor((Date.now()-startedAtRef.current)/1000)+elapsedRef.current);
        const item:SavedRecording={id:crypto.randomUUID(),name:"Screen recording "+new Date().toLocaleString(),createdAt:new Date().toISOString(),duration,size:blob.size,mimeType:blob.type,blob,source:"screen"};
        try { await saveRecording(item); await refresh(); setMessage("Recording saved on this device. Cloud backup is not connected yet."); setStatus("idle"); }
        catch { setMessage("The recording finished, but this browser could not save it locally. Check device storage and try importing/exporting a smaller file."); setStatus("error"); }
        chunksRef.current=[]; setElapsed(0); elapsedRef.current=0;
        stream.getTracks().forEach(track=>track.stop()); streamRef.current=null; recorderRef.current=null;
      };
      startedAtRef.current=Date.now(); elapsedRef.current=0; setElapsed(0); recorder.start(1000); setStatus("recording");
      stream.getVideoTracks()[0]?.addEventListener("ended",()=>{if(recorder.state!=="inactive")recorder.stop();});
    } catch(error) {
      streamRef.current?.getTracks().forEach(track=>track.stop()); streamRef.current=null;
      setStatus("error"); setMessage(error instanceof Error?error.message:"Screen capture could not start. Check browser permissions and try again.");
    }
  };
  const startCameraRecording = async () => {
    setMessage("");
    setStatus("requesting");
    setAudioAvailable(null);
    chunksRef.current = [];
    let stream: MediaStream | null = null;
    try {
      if (!canRecordCamera) throw new Error("Camera and microphone recording are not supported by this browser. You can still import a recording from your phone.");
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } },
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      streamRef.current = stream;
      setAudioAvailable(stream.getAudioTracks().length > 0);
      const mimeCandidates = recordingFormat === "mp4"
        ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4"]
        : recordingFormat === "webm"
          ? ["video/webm;codecs=vp8,opus", "video/webm"]
          : ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"];
      const mimeType = mimeCandidates.find(type => MediaRecorder.isTypeSupported(type)) || "";
      if (recordingFormat !== "auto" && !mimeType) throw new Error(recordingFormat.toUpperCase() + " recording is not supported by this browser. Choose Auto or another available format.");
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: quality === "economy" ? 650000 : quality === "high" ? 2600000 : 1400000,
        audioBitsPerSecond: 96000
      });
      recorderRef.current = recorder;
      recorder.ondataavailable = event => { if (event.data.size > 0) chunksRef.current.push(event.data); };
      recorder.onerror = () => {
        setMessage("The browser reported a camera recording error. Check camera and microphone permissions, then try again.");
        setStatus("error");
      };
      recorder.onstop = async () => {
        setStatus("saving");
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        const duration = Math.max(1, Math.floor((Date.now() - startedAtRef.current) / 1000) + elapsedRef.current);
        const extension = blob.type.includes("mp4") ? "mp4" : "webm";
        const item: SavedRecording = {
          id: crypto.randomUUID(),
          name: "Camera and microphone recording " + new Date().toLocaleString() + "." + extension,
          createdAt: new Date().toISOString(),
          duration,
          size: blob.size,
          mimeType: blob.type,
          blob,
          source: "camera"
        };
        try {
          await saveRecording(item);
          await refresh();
          setMessage("Camera and microphone recording saved on this device. You can back it up to your private cloud library.");
          setStatus("idle");
        } catch {
          setMessage("The recording finished, but this browser could not save it locally. Check device storage and try a shorter recording.");
          setStatus("error");
        }
        chunksRef.current = [];
        setElapsed(0);
        elapsedRef.current = 0;
        stream?.getTracks().forEach(track => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
      };
      startedAtRef.current = Date.now();
      elapsedRef.current = 0;
      setElapsed(0);
      recorder.start(1000);
      setStatus("recording");
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (recorder.state !== "inactive") recorder.stop();
      });
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Camera and microphone recording could not start. Check browser permissions.");
    }
  };
  const pauseRecording=()=>{const recorder=recorderRef.current;if(recorder?.state==="recording"){recorder.pause();elapsedRef.current+=Math.floor((Date.now()-startedAtRef.current)/1000);setElapsed(elapsedRef.current);setStatus("paused");}};
  const resumeRecording=()=>{const recorder=recorderRef.current;if(recorder?.state==="paused"){startedAtRef.current=Date.now();recorder.resume();setStatus("recording");}};
  const stopRecording=()=>{const recorder=recorderRef.current;if(recorder&&recorder.state!=="inactive")recorder.stop();};

  const importFiles=async(files:FileList|null)=>{
    if(!files?.length)return; setMessage(""); setStatus("saving");
    try {
      for(const file of Array.from(files)){
        if(!file.type.startsWith("video/")&&!file.type.startsWith("audio/"))continue;
        const item:SavedRecording={id:crypto.randomUUID(),name:file.name,createdAt:new Date().toISOString(),duration:0,size:file.size,mimeType:file.type,blob:file,source:"import"};
        await saveRecording(item);
      }
      await refresh(); setMessage("Your selected media has been added to this device's local library."); setStatus("idle");
    } catch {setMessage("The file could not be saved. It may be too large for the available browser storage.");setStatus("error");}
    if(fileInputRef.current)fileInputRef.current.value="";
  };
  const backupToCloud=async(item:SavedRecording)=>{
    if(!supabase){setCloudError("Cloud backup is not configured.");return;}
    if(item.size>50*1024*1024){setCloudError("This file exceeds the 50 MB free-plan upload limit. Keep it on this device for now.");return;}
    setUploadingId(item.id);setCloudError("");let objectKey="";
    try{
      const {data:authData,error:authError}=await supabase.auth.getUser();
      if(authError||!authData.user)throw new Error("Your session has expired. Sign in again.");
      const extension=item.name.match(/\.([a-z0-9]{1,8})$/i)?.[1]?.toLowerCase()||(item.mimeType.includes("mp4")?"mp4":"webm");
      objectKey=authData.user.id+"/"+item.id+"."+extension;
      let uploadError:Error|null=null;
      for(let attempt=0;attempt<3;attempt++){
        const result=await supabase.storage.from("recordings").upload(objectKey,item.blob,{contentType:item.mimeType||"application/octet-stream",cacheControl:"3600",upsert:true});
        if(!result.error){uploadError=null;break;} uploadError=result.error;
        if(attempt<2)await new Promise(resolve=>window.setTimeout(resolve,1000*(attempt+1)));
      }
      if(uploadError)throw uploadError;
      const metadata={user_id:authData.user.id,title:item.name,object_key:objectKey,storage_provider:"supabase_storage",mime_type:item.mimeType||"application/octet-stream",file_size_bytes:item.size,duration_seconds:item.duration,status:"ready"};
      let metadataResult=await supabase.from("recordings").insert({...metadata,source:item.source});
      // Older production schemas allow only screen/import until the camera-source migration is applied.
      if(metadataResult.error?.code==="23514"&&item.source==="camera")metadataResult=await supabase.from("recordings").insert({...metadata,source:"import"});
      if(metadataResult.error){await supabase.storage.from("recordings").remove([objectKey]);throw metadataResult.error;}
      await refresh();setMessage("Cloud backup completed. This recording is now available on your other signed-in devices.");
    }catch(error){setCloudError(error instanceof Error?error.message:"Cloud backup failed. Your local recording is safe.");}
    finally{setUploadingId(null);}
  };
  const previewCloud=async(item:CloudRecording)=>{
    if(!supabase)return;
    if(cloudPreview?.id===item.id){setCloudPreview(null);return;}
    const {data,error}=await supabase.storage.from("recordings").createSignedUrl(item.object_key,3600);
    if(error||!data?.signedUrl){setCloudError(error?.message||"Could not create a secure preview link.");return;}
    setCloudPreview({id:item.id,url:data.signedUrl,mimeType:item.mime_type});
  };
  const downloadCloud=async(item:CloudRecording)=>{
    if(!supabase)return;const {data,error}=await supabase.storage.from("recordings").download(item.object_key);
    if(error||!data){setCloudError(error?.message||"Cloud download failed.");return;}
    const url=URL.createObjectURL(data);const a=document.createElement("a");a.href=url;a.download=item.title||"value-time-recording";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const deleteCloud=async(item:CloudRecording)=>{
    if(!supabase||!window.confirm("Delete this cloud recording? It will no longer be available on any device."))return;
    const {error:storageError}=await supabase.storage.from("recordings").remove([item.object_key]);
    if(storageError){setCloudError(storageError.message);return;}
    const {error:rowError}=await supabase.from("recordings").delete().eq("id",item.id);
    if(rowError){setCloudError("The file was removed, but its library entry could not be updated. Refresh the library.");return;}
    await refresh();
  };
  const download=(item:SavedRecording)=>{const url=URL.createObjectURL(item.blob);const a=document.createElement("a");a.href=url;a.download=item.name.replace(/[^a-z0-9._-]+/gi,"-")||"value-time-recording";a.click();window.setTimeout(()=>URL.revokeObjectURL(url),30000);};
  const remove=async(item:SavedRecording)=>{if(!window.confirm("Delete this local recording from this device? This cannot be undone."))return;await deleteRecording(item.id);await refresh();};
  const rename=async(item:SavedRecording)=>{const next=renameValue.trim();if(!next)return;const updated={...item,name:next};await saveRecording(updated);setRenaming(null);await refresh();};
  const filtered=recordings.filter(item=>item.name.toLowerCase().includes(search.toLowerCase()));
  const usagePercent=storageEstimate.usage&&storageEstimate.quota?Math.min(100,storageEstimate.usage/storageEstimate.quota*100):0;

  return <div className="recorder-page">
    <div className="recorder-heading"><div><span className="eyebrow muted">RECORD, SAVE AND REVISIT</span><h1>Recorder &amp; Meetings</h1><p>Record with a supported device, import phone screen captures, and keep your recordings organised.</p></div><div className="recorder-heading-badge"><ShieldCheck size={17}/> Private on this device</div></div>
    <section className="recorder-hero">
      <div className="recorder-hero-copy"><span className="recorder-live-label"><i/> LOCAL-FIRST RECORDING</span><h2>Keep the important<br/><em>moments.</em></h2><p>On phones, record camera and microphone directly here, or import a screen recording made with your phone. Desktop browsers can capture a supported screen share.</p><div className="recorder-hero-actions"><button className="recorder-primary" onClick={startRecording} disabled={!canCapture||status==="recording"||status==="paused"||status==="requesting"||status==="saving"}><ScreenShare size={17}/>{!canCapture?"Screen capture unavailable":status==="requesting"?"Requesting permission…":"Start screen recording"}</button><button className="recorder-secondary" onClick={startCameraRecording} disabled={!canRecordCamera||status==="recording"||status==="paused"||status==="requesting"||status==="saving"}><Video size={17}/> Record camera + mic</button><button className="recorder-secondary" onClick={()=>fileInputRef.current?.click()}><FolderOpen size={17}/> Import recording</button><input ref={fileInputRef} type="file" accept="video/*,audio/*" multiple hidden onChange={e=>void importFiles(e.target.files)}/></div><small>Screen sharing requires a supported browser, a secure connection and your permission each time.</small></div>
      <div className="recorder-visual"><div className="recorder-visual-screen"><div className="recorder-screen-top"><span/><span/><span/><b>VALUE TIME · RECORDER</b></div><div className="recorder-screen-center"><div className="recorder-screen-icon"><Video size={29}/></div><strong>{status==="recording"?"Recording in progress":status==="paused"?"Recording paused":"Ready when you are"}</strong><span>{status==="recording"||status==="paused"?formatDuration(elapsed):"Your next session starts here"}</span></div><div className="recorder-screen-bottom"><i className={status==="recording"?"is-recording":""}/>{status==="recording"?"REC":status==="paused"?"PAUSED":"READY"}<span>LOCAL SESSION</span></div></div><div className="recorder-floating-chip"><HardDrive size={15}/> Saved locally first</div></div>
    </section>
    {(status==="recording"||status==="paused"||status==="saving")&&<section className="recorder-control-panel"><div className="recorder-control-status"><span className={status==="recording"?"recording-dot":""}/><div><strong>{status==="recording"?"Recording your screen":status==="paused"?"Recording paused":"Saving recording"}</strong><small>{status==="saving"?"Writing the recording to this device…":audioAvailable===true?"A shareable audio track was detected.":audioAvailable===false?"No shareable audio track was provided by the browser.":"Keep this tab open until you stop and save."}</small></div></div><strong className="recorder-timer">{formatDuration(elapsed)}</strong><div className="recorder-controls">{status==="recording"?<button onClick={pauseRecording}><Pause size={16}/> Pause</button>:status==="paused"?<button onClick={resumeRecording}><Play size={16}/> Resume</button>:null}{status!=="saving"&&<button className="stop" onClick={stopRecording}><Square size={15}/> Stop &amp; save</button>}</div></section>}
    {!canCapture&&<div className="recorder-message error"><AlertCircle size={17}/><span>{isMobileDevice?"Direct screen capture is not provided by mobile browsers. Use Record camera + mic for a camera-and-microphone recording, or use your phone’s built-in Screen Record control and import the saved video here. Phone screen recordings can include system audio according to your device settings.":"This browser does not provide screen capture. Open Value Time in a supported desktop browser, or import a recording made on another device."}</span></div>}
    {message&&<div className={"recorder-message "+(status==="error"?"error":"")}><AlertCircle size={17}/><span>{message}</span><button onClick={()=>setMessage("")} aria-label="Dismiss message">×</button></div>}
    <div className="recorder-section-title"><div><span className="eyebrow muted">CAPTURE SETTINGS</span><h2>Recording quality</h2></div><span className="recorder-setting-note">Changes apply to your next recording</span></div>
    <section className="recorder-format-setting"><label htmlFor="recording-format">File format</label><select id="recording-format" value={recordingFormat} onChange={e=>setRecordingFormat(e.target.value as typeof recordingFormat)} disabled={status==="recording"||status==="paused"||status==="requesting"||status==="saving"}><option value="auto">Automatic (best supported)</option><option value="mp4">MP4 (if supported by this browser)</option><option value="webm">WebM</option></select><small>MP4 is convenient for sharing and editing. Some browsers only record WebM. Imported videos keep their original format.</small></section>
    <section className="recorder-quality-grid">
      {[{id:"economy",name:"Economy",desc:"Smaller files for longer sessions",rate:"Approx. 650 kbps video"},{id:"standard",name:"Standard",desc:"Balanced quality for classes and meetings",rate:"Approx. 1.4 Mbps video"},{id:"high",name:"High",desc:"More detail, larger files",rate:"Approx. 2.6 Mbps video"}].map(option=><button key={option.id} className={"recorder-quality-card "+(quality===option.id?"selected":"")} onClick={()=>setQuality(option.id as typeof quality)}><span className="quality-radio"/><strong>{option.name}</strong><small>{option.desc}</small><em>{option.rate}</em></button>)}
    </section>
    <div className="recorder-section-title library-title"><div><span className="eyebrow muted">PRIVATE CLOUD BACKUP</span><h2>Cloud library <span>{cloudRecordings.length}</span></h2></div><button className="recorder-cloud-refresh" onClick={()=>void refresh()} aria-label="Refresh cloud library"><RefreshCw size={15}/> Refresh</button></div>
    {cloudError&&<div className="recorder-message error"><AlertCircle size={17}/><span>{cloudError}</span><button onClick={()=>setCloudError("")} aria-label="Dismiss message">×</button></div>}
    <section className="recorder-library recorder-cloud-library">
      {cloudRecordings.length?cloudRecordings.map(item=><article className="recording-card" key={item.id}><div className="recording-file-icon cloud-file-icon"><Cloud size={22}/></div><div className="recording-card-main"><strong title={item.title}>{item.title}</strong><small>{new Date(item.created_at).toLocaleString()} · Cloud backup · {formatBytes(item.file_size_bytes)}{item.duration_seconds?" · "+formatDuration(item.duration_seconds):""}</small>{cloudPreview?.id===item.id&&<div className="cloud-recording-preview">{item.mime_type.startsWith("audio/")?<audio controls preload="metadata" src={cloudPreview.url}/>:<video controls preload="metadata" playsInline src={cloudPreview.url}/>}<small>Secure preview link expires after one hour.</small></div>}</div><div className="recording-card-actions"><button onClick={()=>void previewCloud(item)} title="Preview cloud recording"><Play size={16}/></button><button onClick={()=>void downloadCloud(item)} title="Download from cloud"><CloudDownload size={17}/></button><button className="danger" onClick={()=>void deleteCloud(item)} title="Delete cloud recording"><Trash2 size={16}/></button></div></article>):<div className="recorder-empty"><div><Cloud size={24}/></div><strong>Your private cloud library</strong><p>Back up a local recording to make it available on your other signed-in devices. Files over 50 MB stay on this device on the free plan.</p></div>}
    </section>
    <div className="recorder-section-title library-title"><div><span className="eyebrow muted">ON THIS DEVICE</span><h2>My recordings <span>{recordings.length}</span></h2></div><div className="library-tools"><input aria-label="Search recordings" placeholder="Search recordings…" value={search} onChange={e=>setSearch(e.target.value)}/><button onClick={()=>void refresh()} aria-label="Refresh recordings"><RefreshCw size={15}/></button></div></div>
    <section className="recorder-library">
      {filtered.length?filtered.map(item=><article className="recording-card" key={item.id}><div className="recording-file-icon"><FileVideo size={22}/></div><div className="recording-card-main">{renaming===item.id?<div className="recording-rename"><input value={renameValue} onChange={e=>setRenameValue(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void rename(item);if(e.key==="Escape")setRenaming(null);}} autoFocus/><button onClick={()=>void rename(item)}>Save</button></div>:<strong title={item.name}>{item.name}</strong>}<small>{new Date(item.createdAt).toLocaleString()} · {item.source==="screen"?"Screen capture":item.source==="camera"?"Camera + microphone":"Imported media"} · {formatBytes(item.size)}{item.duration? " · "+formatDuration(item.duration):""}</small><RecordingPreview item={item}/></div><div className="recording-card-actions"><button onClick={()=>void backupToCloud(item)} title="Back up to private cloud" disabled={uploadingId===item.id||cloudRecordings.some(cloud=>cloud.object_key.includes("/"+item.id+"."))}>{uploadingId===item.id?<RefreshCw size={16}/>:<CloudUpload size={17}/>}</button><button onClick={()=>download(item)} title="Download"><ArrowDownToLine size={17}/></button><button onClick={()=>{setRenaming(item.id);setRenameValue(item.name);}} title="Rename"><FileVideo size={16}/></button><button className="danger" onClick={()=>void remove(item)} title="Delete"><Trash2 size={16}/></button></div></article>):<div className="recorder-empty"><div><Video size={24}/></div><strong>{search?"No matching recordings":"Your recording library is ready"}</strong><p>{search?"Try another search term.":"Start a screen recording or import a video from your phone. Recordings are stored in this browser on this device."}</p><button onClick={()=>fileInputRef.current?.click()}>Import a recording</button></div>}
    </section>
    <section className="recorder-storage-panel"><div className="storage-icon"><HardDrive size={20}/></div><div className="storage-copy"><strong>Device storage</strong><span>{storageEstimate.usage?formatBytes(storageEstimate.usage)+" used by this site's browser data":"Browser storage estimate unavailable"}{storageEstimate.quota?" · "+formatBytes(storageEstimate.quota)+" available quota":""}</span><div className="storage-meter"><i style={{width:usagePercent+"%"}}/></div></div><div className="storage-status"><Cloud size={15}/> Private cloud enabled · {formatBytes(cloudRecordings.reduce((total,item)=>total+item.file_size_bytes,0))} backed up</div></section>
    <p className="recorder-footnote"><ShieldCheck size={14}/> Your recordings stay in this browser's local storage until you download or delete them. Clearing browser data may remove local recordings. Private cloud backup is available for files up to 50 MB. Local recordings remain on this device until you choose to back them up.</p>
  </div>;
}
