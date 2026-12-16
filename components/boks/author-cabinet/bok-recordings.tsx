"use client";

import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { Download, Pause, Play, Trash2 } from "lucide-react";
import { piece, useCabinet } from "@/components/boks/author-cabinet/cabinet-data";
import { deleteTake, loadTakes, takeBlob } from "./voice-data";
import { defineMessages } from "@/lib/i18n/messages";
import type { VoiceTake } from "@/lib/boks/author/voice/rules";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { Icon } from "./ui";
import { DeskDialog } from "../author-desk/publication";
import type { CabinetWords } from "./messages";

const words = defineMessages({
  download: "Download MP3",
  take:(n:number)=>"Take "+n, published:"Published", back:"Back to bok",
  save:"Download", remove:"Delete", cancel:"Cancel", removing:"Deleting…",
  confirm:"Delete recording?", removeFailed:"Couldn’t delete this take. Try again.",
  kb:"KB", mb:"MB",
  play:"Play", pause:"Pause", seek:"Playback position",
  error:"Couldn’t play this file.", retry:"Try again", empty:"No saved takes yet.",
}, {ru:{
  download:"Скачать MP3",
  take:(n:number)=>"Дубль "+n, published:"Опубликованное", back:"К боку",
  save:"Скачать", remove:"Удалить", cancel:"Отмена", removing:"Удаление…",
  confirm:"Удалить запись?", removeFailed:"Не удалось удалить дубль. Попробуйте ещё раз.",
  kb:"КБ", mb:"МБ",
  play:"Слушать", pause:"Пауза", seek:"Позиция воспроизведения",
  error:"Не удалось воспроизвести запись.", retry:"Повторить", empty:"Сохранённых дублей пока нет.",
}});

export function Mp3Download({url, title, author}: {url:string; title:string; author:string}) {
  const t = useMessages(words);
  const filename = [author,title].filter(Boolean).join(" — ").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").slice(0,105);
  return <a className="sheet-action bk-save-mp3" href={url} download={filename+".mp3"} aria-label={t.download}>
    <Download aria-hidden="true" /><span>{t.download}</span><span className="arrow"><Icon name="arrow"/></span>
  </a>;
}

function stamp(seconds:number) {
  const total = Math.round(seconds || 0);
  return Math.floor(total/60)+":"+String(total%60).padStart(2,"0");
}

type RecordingFile = Pick<VoiceTake,"file"|"durationMs"|"bytes"|"createdAt"> & {
  original:boolean; removable:boolean; name?:string|null; ext?:string; mime?:string;
};

function extension(file:RecordingFile, type?:string) {
  const named = file.name?.match(/\.(mp3|mp4|m4a|wav|aac|webm|ogg|oga|opus|flac|aiff)$/i)?.[1];
  if (file.ext || named) return (file.ext || named)!.toLowerCase();
  const formats: Record<string,string> = {
    "audio/mpeg":"mp3","audio/mp3":"mp3","audio/mp4":"mp4","audio/x-m4a":"m4a",
    "audio/wav":"wav","audio/x-wav":"wav","audio/webm":"webm","video/webm":"webm",
    "audio/ogg":"ogg","audio/opus":"opus","audio/aac":"aac","audio/flac":"flac"
  };
  return formats[(type || file.mime || "").split(";")[0]] || "";
}

// A failed or unsupported offline decode leaves the native scrubber in place.
// Playback and downloading use the untouched bytes, independently of the graph.
async function waveform(media:Blob) {
  if (!window.OfflineAudioContext || media.size>10*1024*1024) return;
  const audio=await new OfflineAudioContext(1,1,8000).decodeAudioData(await media.arrayBuffer());
  const samples=audio.getChannelData(0);
  const count=320;
  const peaks=new Float32Array(count);
  for(let i=0;i<samples.length;i++){
    const bin=Math.floor(i*count/samples.length);
    peaks[bin]=Math.max(peaks[bin],Math.abs(samples[i]));
  }
  const peak=Math.max(...peaks,0.001);
  return Array.from(peaks,p=>Math.sqrt(p/peak));
}

const Wave = memo(function Wave({peaks}:{peaks:number[]}) {
  const svg=useRef<SVGSVGElement>(null);
  const [bars,setBars]=useState(100);
  useEffect(()=>{
    const observer=new ResizeObserver(([entry])=>{
      setBars(Math.max(1,Math.min(peaks.length,Math.round(entry.contentRect.width/4))));
    });
    observer.observe(svg.current!);
    return ()=>observer.disconnect();
  },[peaks]);
  const step=peaks.length/bars;
  const path=Array.from({length:bars},(_,i)=>{
    const height=Math.max(1.5,21*Math.max(...peaks.slice(Math.floor(i*step),Math.floor((i+1)*step))));
    return "M"+(i*4+2)+" "+(24-height).toFixed(1)+"v"+(2*height).toFixed(1);
  }).join("");
  return <svg aria-hidden="true" ref={svg} viewBox={"0 0 "+4*bars+" 48"} preserveAspectRatio="none">
    <path d={path} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>
    <path className="bk-elapsed" d={path} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>
  </svg>;
});

type RowProps = {
  id:string; file:RecordingFile; title:string; bok:string;
  select:(audio:HTMLAudioElement)=>void; onRemoved:()=>void;
};

function Recording({id,file,title,bok,select,onRemoved}:RowProps) {
  const t = useMessages(words);
  const language = useUiLanguage();
  const locale=language==="ru"?"ru-RU":"en-GB";
  const element = useRef<HTMLAudioElement>(null);
  const [url,setUrl] = useState<string>();
  const [format,setFormat] = useState(()=>extension(file));
  const [peaks,setPeaks] = useState<number[]>();
  const [playing,setPlaying] = useState(false);
  const [position,setPosition] = useState(0);
  const [length,setLength] = useState(file.durationMs/1000);
  const [failed,setFailed] = useState(false);
  const [attempt,retry] = useState(0);
  const [confirming,confirm] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  const filename = [bok,title].join(" — ").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"").slice(0,112)
    .replace(/\.(mp3|mp4|m4a|wav|aac|webm|ogg|oga|opus|flac|aiff)$/i,"")+(format?"."+format:"");
  const size=file.bytes >= 1048576
    ? (file.bytes/1048576).toLocaleString(locale,{maximumFractionDigits:1})+" "+t.mb
    : Math.ceil(file.bytes/1024)+" "+t.kb;
  useEffect(()=>{
    let live = true;
    let objectUrl = "";
    const audio=element.current;
    takeBlob(id,file.file).then(media=>{
      if (!live) return;
      objectUrl=URL.createObjectURL(media);
      setUrl(objectUrl);
      setFormat(extension(file,media.type));
      void waveform(media).then(data=>{if(live)setPeaks(data)}).catch(()=>{});
    }).catch(()=>{if(live)setFailed(true)});
    return ()=>{
      live = false;
      audio?.pause();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  },[id,file.file,attempt]);
  const toggle = () => {
    const audio=element.current;
    if(!audio)return;
    if(!audio.paused) { audio.pause(); return; }
    select(audio);
    void audio.play().catch(error=>{if(error.name!=="AbortError")setFailed(true)});
  };
  const cancel=()=>{
    if(busy)return;
    confirm(false);setError(false);
  };
  const remove=async()=>{
    if(!file.removable || busy)return;
    setBusy(true);setError(false);
    try {
      await deleteTake(id,file.file,"");
      onRemoved();
    } catch { setBusy(false);setError(true); }
  };
  return <article className={"bk-track"+(playing?" is-playing":"")} aria-label={title}>
    <audio ref={element} src={url || undefined} preload="metadata"
      onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}
      onError={()=>{if(url)setFailed(true)}}
      onEnded={e=>{e.currentTarget.currentTime=0;setPosition(0);setPlaying(false)}}
      onLoadedMetadata={e=>{const n=e.currentTarget.duration;if(Number.isFinite(n) && n>0)setLength(n)}}
      onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)}/>
    <div className="bk-track-info">
      <h2>{title}</h2>
      <div className="bk-track-meta">
        {file.createdAt && <time dateTime={file.createdAt}>
          {new Date(file.createdAt).toLocaleString(locale,{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}
        </time>}
        {format && <span>{format.toUpperCase()}</span>}
        {file.bytes>0 && <span>{size}</span>}
      </div>
    </div>
    <div className="bk-track-actions">
      <a className="bk-track-save" href={url} download={filename} aria-disabled={!url}
        aria-label={t.save+" · "+title}><Download aria-hidden="true"/>{t.save}</a>
      {file.removable && <button type="button" className="bk-track-trash" aria-label={t.remove+" · "+title}
        aria-haspopup="dialog" disabled={busy} onClick={()=>confirm(true)}>
        <Trash2 aria-hidden="true"/>
      </button>}
    </div>
    {failed ? <div className="bk-audio-error" role="alert">{t.error} <button type="button" onClick={()=>{
      setFailed(false);setPosition(0);setUrl(undefined);setPeaks(undefined);retry(n=>n+1);
    }}>{t.retry}</button></div> :
      <div className="bk-player">
        <button className="bk-play" type="button" disabled={!url}
          aria-label={(playing?t.pause:t.play)+" · "+title} onClick={toggle}>
          {playing ? <Pause aria-hidden="true"/> : <Play aria-hidden="true"/>}
        </button>
        <div className="bk-scrub" style={{"--elapsed":(length?Math.min(100,position/length*100):0)+"%"} as CSSProperties}>
          {peaks && <Wave peaks={peaks}/>}
          <input type="range" min="0" step="0.1" max={length||1} value={Math.min(position,length||1)}
            aria-label={t.seek+" · "+title} aria-valuetext={stamp(position)+" / "+stamp(length)}
            disabled={!url} onChange={e=>{
              if(element.current)element.current.currentTime=+e.target.value;
              setPosition(+e.target.value);
            }}/>
        </div>
        <span className="bk-track-time">{position>0 ? stamp(position) : stamp(length)}</span>
      </div>}
    {confirming && file.removable && (
      <DeskDialog label={t.confirm} styleName="bk-remove-dialog" close={cancel}>
        <div className="bk-track-confirm">
          <h2>{t.confirm}</h2>
          <p>{title} · {stamp(length)}</p>
          {error && <p role="alert">{t.removeFailed}</p>}
          <div>
            <button type="button" disabled={busy} onClick={cancel}>{t.cancel}</button>
            <button type="button" className="bk-track-delete" disabled={busy} onClick={remove}>{busy?t.removing:t.remove}</button>
          </div>
        </div>
      </DeskDialog>
    )}
  </article>;
}

export function BokRecordings({id,title,cover,onBack,fromLibrary,w}: {
  id:string; title:string; cover?:string|null; onBack:()=>void; fromLibrary:boolean; w:CabinetWords;
}) {
  const t=useMessages(words);
  useCabinet();
  const bok=piece(id);
  const [files,setFiles]=useState<{takes:RecordingFile[]}|null>(null);
  const [failed,setFailed]=useState(false);
  const [attempt,retry]=useState(0);
  const published=bok?.status==="published";
  useEffect(()=>{
    let live=true;
    loadTakes(id).then(voice=>{
      if(!live)return;
      // The take readers hear is the published one and stays; every other take can go.
      const takes=voice.takes.map(take=>({...take,original:published && take.file===voice.chosen,removable:!(published && take.file===voice.chosen)}))
        .sort((a,b)=>Number(b.original)-Number(a.original) || Date.parse(a.createdAt)-Date.parse(b.createdAt));
      setFiles({takes});
      setFailed(false);
    }).catch(()=>{if(live)setFailed(true)});
    return ()=>{live=false};
  },[id,published,attempt]);
  const current=useRef<HTMLAudioElement|null>(null);
  function select(audio:HTMLAudioElement) {
    if(current.current!==audio)current.current?.pause();
    current.current=audio;
  }
  return (
    <main className="page bk-recordings">
      <header className="bk-top">
        <button type="button" className="au-return" onClick={onBack}><Icon name="back"/>{fromLibrary?w.cabinet:t.back}</button>
      </header>
      <div className="bk-recordings-head">
        {cover && <img src={cover} alt="" style={{objectPosition:bok?.focus}}/>}
        <div><p>{title}</p><h1>{w.voiceRecordings}<span aria-hidden="true">.</span></h1></div>
      </div>
      {failed ? <p className="desk-note">{t.error} <button type="button" className="btn btn-quiet" onClick={()=>retry(n=>n+1)}>{t.retry}</button></p>
        : !files ? <p className="desk-note">{w.loading}</p>
        : <>
          {files.takes.map((file,i)=><Recording key={file.file} id={id} select={select} file={file}
            bok={title} onRemoved={()=>retry(n=>n+1)}
            title={file.original ? t.published : file.name || t.take(Number(file.file.match(/^take-(\d+)/)?.[1]) || i+1)}/>)}
          {!files.takes.length && <p className="desk-note">{t.empty}</p>}
        </>}
    </main>
  );
}
