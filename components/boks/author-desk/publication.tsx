"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowUp, BookOpen, ChevronLeft, ChevronRight, Check, CheckCheck, Download, MessageCircle, Search, Trash2, X } from "lucide-react";
import { defineMessages, plural } from "@/lib/i18n/messages";
import { useMessages, useUiLanguage } from "@/components/boks/ui-language";
import { bokPath, editorialPath, manuscriptPath } from "@/lib/boks/author/cabinet-route";
import { deleteEditorialMessage, loadEditorialChat, messagePhotoUrl, readEditorialChat, sendBokMessage, useEditorialChat, type ChatBook, type ChatPost, type ChatThread } from "@/components/boks/author-cabinet/cabinet-data";
import { editorialInbox, piece } from "@/components/boks/author-cabinet/cabinet-data";
import { requestSpaceChanges } from "@/components/boks/author-spaces/data";
import { useLivePoll } from "@/components/boks/author-spaces/live-poll";
import "./editorial-chat.css";

const words = defineMessages({
  delivered:"Delivered", read:"Read", remove:"Delete message", confirm:"Delete this message?", removeNow:"Delete",
  removeFailed:"Couldn’t delete the message. Try again.", download:"Download photo", attachment:"Profile photo for the editors",
  readError:"Couldn’t update read receipts.",
  editors:"Boks editorial team", general:"General chat", short:"Chat", discussion:"Bok discussion", back:"Back to general chat", close:"Close",
  open:"Open bok", emptyChat:"Write to the editors: a question about the cabinet, the page or a recording. We answer here.", pick:"Discuss a bok", find:"Search by title", missing:"No boks found", untitled:"Untitled",
  placeholder:"Message the editors", reply:"Write a reply", send:"Send", you:"You", received:"Editors",
  today:"Today", more:(n:number)=>n+(n===1?" message":" messages"), unavailable:"This discussion is read-only.", closed:"The chat with the editors opens together with your author page.",
  fail:"Message not sent. Please try again.", tooLong:"Shorten your message to 2,000 characters.",
  revision:"Request changes", fixText:"What should be changed?", cancel:"Cancel", unread:"Unread", chat:"Chat with the editors",
}, {ru:{
  delivered:"Доставлено", read:"Прочитано", remove:"Удалить сообщение", confirm:"Удалить сообщение?", removeNow:"Удалить",
  removeFailed:"Не удалось удалить сообщение. Попробуйте ещё раз.", download:"Скачать фото", attachment:"Фото для редакции",
  readError:"Не удалось обновить статус сообщений.",
  editors:"Редакция Boks", general:"Общий чат", short:"Чат", discussion:"Обсуждение бока", back:"В общий чат", close:"Закрыть",
  open:"Открыть бок", emptyChat:"Напишите редакции: вопрос о кабинете, странице или записи. Ответим здесь же.", pick:"Обсудить бок", find:"Поиск по названию", missing:"Таких боков нет", untitled:"Без названия",
  placeholder:"Напишите редакции", reply:"Сообщение по боку", send:"Отправить", you:"Вы", received:"Редакция",
  today:"Сегодня", more:(n:number)=>n+" "+plural("ru",n,{one:"сообщение",few:"сообщения",many:"сообщений",other:"сообщения"}),
  unavailable:"Эта ветка доступна только для чтения.", closed:"Чат с редакцией откроется вместе с вашей страницей автора.", fail:"Сообщение не отправлено. Попробуйте ещё раз.",
  tooLong:"Сократите сообщение до 2 000 знаков.", revision:"Попросить исправить", fixText:"Что нужно исправить?", cancel:"Отмена", unread:"Непрочитанные", chat:"Чат с редакцией",
}});


export function DeskDialog({label, close, children, styleName=""}:{
  label:string; close:()=>void; children:ReactNode; styleName?:string
}) {
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const modal=ref.current!;
    const previous=document.activeElement;
    const old=document.documentElement.style.overflow;
    const scroll=window.scrollY;
    modal.showModal();
    const viewport=window.visualViewport;
    function fitKeyboard(){
      if(!viewport || !modal.classList.contains("ed-chat"))return;
      modal.style.setProperty("--chat-height",Math.round(viewport.height)+"px");
      modal.style.setProperty("--chat-top",Math.round(viewport.offsetTop)+"px");
    }
    fitKeyboard();
    viewport?.addEventListener("resize",fitKeyboard);
    viewport?.addEventListener("scroll",fitKeyboard);
    document.documentElement.style.overflow="hidden";
    return ()=>{
      viewport?.removeEventListener("resize",fitKeyboard);
      viewport?.removeEventListener("scroll",fitKeyboard);
      modal.close();
      document.documentElement.style.overflow=old;
      if(previous instanceof HTMLElement && previous.isConnected)previous.focus({preventScroll:true});
      if(window.scrollY!==scroll)window.scrollTo({top:scroll,behavior:"instant"});
    };
  },[]);
  return <dialog className={"ed-dialog "+styleName} ref={ref} aria-label={label}
    onCancel={e=>{e.preventDefault();close()}}
    onClick={e=>{if(e.target===ref.current)close()}}>
    {children}
  </dialog>;
}

function Cover({book}:{book:ChatBook}) {
  return book.art?<img className="ed-thumb" src={book.art} style={{objectPosition:book.focus}} alt=""/>:
    <span className="ed-thumb"><BookOpen aria-hidden/></span>;
}

function Branch({thread,open,pick=false}:{thread:ChatThread; open:()=>void;pick?:boolean}){
  const t=useMessages(words);
  const {book,posts,unread}=thread;
  const last=posts.at(-1);
  return <button type="button" className={"ed-branch"+(pick?" ed-choice":"")} onClick={open}>
    <Cover book={book}/>
    <span className="ed-caption">
      <strong>{book.title||t.untitled}</strong>
      {!pick && last && <span className="ed-preview">{last.from==="author"?t.you:t.received}: {last.text}</span>}
      {last && <small>{t.more(posts.length)}{unread>0 && <b aria-label={t.unread} title={t.unread}/>}</small>}
    </span>
    <ChevronRight aria-hidden/>
  </button>;
}

/** As the database keeps it (`author_space_messages.body`). */
const maxMessage=2000;
const dateKey=(s:string)=>new Date(s).toDateString();
function Day({at}:{at:string}){
  const t=useMessages(words), lang=useUiLanguage();
  const date=new Date(at);
  return <time className="ed-day" dateTime={at}>{dateKey(at)===new Date().toDateString()?t.today:
    date.toLocaleDateString(lang==="ru"?"ru-RU":"en-GB",{day:"numeric",month:"long",year:date.getFullYear()===new Date().getFullYear()?undefined:"numeric"})}</time>;
}
function ChatPhoto({id}:{id:string}) {
  const t=useMessages(words);
  const [url,setUrl]=useState("");
  useEffect(()=>{
    let live=true;
    messagePhotoUrl(id).then(src=>{if(live)setUrl(src)}).catch(()=>{});
    return ()=>{live=false};
  },[id]);
  return <a className="ed-photo" href={url||undefined} download="profile.jpg" aria-label={t.download} title={t.download}>
    {url && <img loading="lazy" src={url} alt={t.attachment}/>}
    <span><Download aria-hidden/></span>
  </a>;
}

function Bubble({msg,remove}:{msg:ChatPost; remove:()=>void}){
  const t=useMessages(words);
  const own=msg.from==="author";
  const receipt=msg.read?t.read:t.delivered;
  return <div className={"ed-line"+(own?" ed-self":"")} aria-label={own?t.you:t.received}>
    <div className={"ed-bubble"+(msg.photo?" ed-with-photo":"")} tabIndex={own?-1:undefined}
      onClick={own?e=>{if(!(e.target as Element).closest("a"))e.currentTarget.focus({preventScroll:true})}:undefined}
      onContextMenu={own?e=>{
        if((e.target as Element).closest("a") || window.getSelection()?.toString())return;
        e.preventDefault();
        remove();
      }:undefined}>
      {msg.photo && <ChatPhoto id={msg.id}/>}
      <span>{msg.text}</span>
      <span className="ed-stamp">
        <time dateTime={msg.at}>{new Date(msg.at).toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})}</time>
        {own && <span className="ed-receipt" role="img" title={receipt} aria-label={receipt}>
          {msg.read?<CheckCheck aria-hidden/>:<Check aria-hidden/>}
        </span>}
      </span>
    </div>
    {own && <button type="button" className="ed-delete" onClick={remove} title={t.remove} aria-label={t.remove}>
      <Trash2 aria-hidden/>
    </button>}
  </div>;
}

function currentThread() {
  const match = /^#thread\/([^/]+)$/.exec(window.location.hash);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}
const noSubscription=()=>()=>{};
export function EditorialPage(){
  // The conversation is the browser's: its address (`#thread/<id>`) and the author's session.
  const client=useSyncExternalStore(noSubscription,()=>true,()=>false);
  return <main className="acab ed-page">{client && <EditorialChat page/>}</main>;
}
type ChatProps = {request?:boolean; onChange?:()=>void} & (
  {page:true;initialBok?:never;onClose?:never} | {page?:false;initialBok:string;onClose:()=>void}
);
export function EditorialChat({page, initialBok, request=false, onClose, onChange}:ChatProps){
  const t=useMessages(words);
  const chat=useEditorialChat();
  const [,setInbox]=useState(0);
  const inbox=editorialInbox();
  // New answers while the chat is open: every 15 seconds, as My page always did.
  useLivePoll(()=>loadEditorialChat(true),15_000,Boolean(chat?.open));
  const [active,setActive]=useState<string|null>(()=>page ? currentThread() : initialBok||null);
  const [picker,setPicker]=useState(false);
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  const [deleting,setDeleting]=useState<ChatPost|null>(null);
  const [deleteFailed,setDeleteFailed]=useState(false);
  const [fix,setFix]=useState(request);
  const [body,setBody]=useState("");
  const drafts=useRef(new Map<string|null,string>());
  const list=useRef<HTMLDivElement>(null);
  const field=useRef<HTMLDivElement>(null);
  const thread=active?inbox.topics.get(active):undefined;
  const book=thread?.book;
  const posts=active?thread?.posts||[]:inbox.feed;
  // Messages live on the author's page (`author_space_messages`): no page yet, nothing to write in.
  const closed=inbox.loaded && !inbox.open;
  const readOnly=closed || (!!active && (!book || ["withdrawn","archived"].includes(book.status)));
  const title=book?book.title||t.untitled:t.editors;
  const href=book && book.status!=="archived"?(manuscriptPath(piece(book.id))||bokPath(book.id)):null;
  const currentPage=!!book && ["bok","w","stats"].some(v=>location.hash.startsWith("#"+v+"/"+book.id+"/")||location.hash==="#"+v+"/"+book.id);
  const ask=fix && active===initialBok;
  const placeholder=ask?t.fixText:book?t.reply:t.placeholder;
  const current=useRef(onChange);
  useEffect(()=>{current.current=onChange});
  useEffect(()=>{
    if(!page)return;
    const sync=()=>{setPicker(false);setSearch("");setActive(currentThread())};
    window.addEventListener("hashchange",sync);
    window.addEventListener("popstate",sync);
    return ()=>{
      window.removeEventListener("hashchange",sync);
      window.removeEventListener("popstate",sync);
    };
  },[page]);
  useEffect(()=>{
    let alive=true;
    async function refresh(){
      await loadEditorialChat(true);
      if(!alive)return;
      const next=editorialInbox();
      const unread=active?next.topics.get(active)?.unread:next.feed.some(row=>!row.bokId&&row.unread);
      if(unread){
        await readEditorialChat(active);
        if(alive)current.current?.();
      }
      if(alive)setInbox(n=>n+1);
    }
    const update=()=>{void refresh().catch(()=>{})};
    update();
    window.addEventListener("focus",update);
    return ()=>{alive=false;window.removeEventListener("focus",update)};
  },[active]);
  const previousLog=useRef({active,picker,size:0});
  useLayoutEffect(()=>{
    const node=list.current;
    const before=previousLog.current;
    if(node && (active!==before.active || picker!==before.picker || posts.length>=before.size)) {
      node.scrollTop=picker?0:node.scrollHeight;
    }
    previousLog.current={active,picker,size:posts.length};
  },[active,picker,posts.length,posts.at(-1)?.id]);
  useLayoutEffect(()=>{
    const draft=drafts.current.get(active)||"";
    if(field.current)field.current.textContent=draft;
    setBody(draft);
    setFailed(false);
  },[active,picker]);
  function choose(id:string|null){
    if(busy)return;
    if(!page) {
      window.location.assign(editorialPath(id||undefined));
      return;
    }
    if (id!==active) window.history.pushState(null,"",editorialPath(id||undefined));
    setPicker(false);setSearch("");setActive(id);
  }
  function pick(){
    if(!busy){setSearch("");setPicker(true)}
  }
  function cancelRemoval(){
    if(!busy)setDeleting(null);
  }
  async function removeMessage(){
    if(!deleting || busy)return;
    setBusy(true);
    setDeleteFailed(false);
    try {
      await deleteEditorialMessage(deleting.id);
      setDeleting(null);
      setInbox(n=>n+1);
      current.current?.();
    } catch {setDeleteFailed(true)}
    finally {setBusy(false)}
  }
  async function send(){
    const text=body.trim();
    if(!text || busy || text.length>maxMessage || readOnly)return;
    setBusy(true);
    setFailed(false);
    try{
      if(ask && book?.workId) await requestSpaceChanges(book.workId,text);
      else if(active) await sendBokMessage(active,text);
      else await sendBokMessage(null,text);
      if(ask)await loadEditorialChat(true);
      if(ask)setFix(false);
      const input=field.current;
      if(drafts.current.get(active)?.trim()===text){
        drafts.current.delete(active);
        setBody("");
        if(input)input.textContent="";
      }
      setInbox(n=>n+1);
      current.current?.();
      input?.focus({preventScroll:true});
    }catch{setFailed(true)}
    finally{setBusy(false)}
  }
  const clean=(s:string)=>s.trim().toLocaleLowerCase().replaceAll("ё","е");
  const matches=picker?[...inbox.topics.values()].filter(row=>
    !["withdrawn","archived"].includes(row.book.status) && clean(row.book.title||t.untitled).includes(clean(search))
  ).sort((a,b)=>(b.posts.at(-1)?.at||"").localeCompare(a.posts.at(-1)?.at||"")):[];
  const covers = !active && !picker && !posts.length
    ? [...inbox.topics.values()].filter(th=>th.book.art && !["withdrawn","archived"].includes(th.book.status)).slice(0,3)
    : [];
  const content = <div className="ed-window">
      <header className="ed-head">
        {picker||active?<button type="button" className="ed-back" title={t.back} aria-label={t.back} onClick={()=>choose(null)} disabled={busy}><ChevronLeft aria-hidden/><span>{t.general}</span><span>{t.short}</span></button>:
          <h1>{t.chat}<span aria-hidden="true">.</span></h1>}
        {!picker&&!active?null:picker?<strong>{t.pick}</strong>:book && href?<a href={href} className="ed-context" title={t.open}
          onClick={e=>{if(currentPage && !e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();onClose?.()}}}>
          <Cover book={book}/><span><small>{t.discussion}</small><strong>{title}</strong></span>
        </a>:<div className="ed-context"><span><strong>{title}</strong><small>{book?t.discussion:t.general}</small></span></div>}
        {!picker&&!active&&posts.length>0&&inbox.topics.size>0 && <button type="button" className="ed-pick" title={t.pick} aria-label={t.pick} onClick={pick} disabled={busy}><BookOpen aria-hidden/><span>{t.pick}</span></button>}
        {!page && <button type="button" className="ed-round ed-close" aria-label={t.close} onClick={onClose}><X aria-hidden/></button>}
      </header>
      {picker && <label className="ed-search"><Search aria-hidden/><input type="search" autoFocus value={search} aria-label={t.find} placeholder={t.find}
        onChange={e=>setSearch(e.target.value)}/></label>}
      <div className="ed-log" ref={list} aria-live="polite" role={picker?"region":"log"} aria-label={picker?t.pick:active?t.discussion:t.general}>
        {picker?matches.length?matches.map(th=><Branch key={th.book.id} thread={th} open={()=>choose(th.book.id)} pick/>):<p className="ed-none">{t.missing}</p>:
          posts.length?posts.map((msg,i)=>{
            const branch=!active&&msg.bokId?inbox.topics.get(msg.bokId):undefined;
            return <div key={msg.id}>
              {(!i || dateKey(posts[i-1].at)!==dateKey(msg.at)) && <Day at={msg.at}/>}
              {branch?<Branch thread={branch} open={()=>choose(branch.book.id)}/>:<Bubble msg={msg} remove={()=>{if(!busy){setDeleteFailed(false);setDeleting(msg)}}}/>}
            </div>;
          }):<div className="ed-empty">
            {book?<><Cover book={book}/><strong>{title}</strong></>:
              inbox.topics.size>0?<button type="button" className="ed-start" onClick={pick}>
                <span className="ed-stack" aria-hidden>{covers.length?covers.map(({book})=><Cover book={book} key={book.id}/>):<BookOpen/>}</span>
                <span>{t.pick}<ChevronRight aria-hidden/></span>
              </button>:<><MessageCircle aria-hidden/><p className="ed-empty__note">{t.emptyChat}</p></>}
          </div>}
      </div>
      {!picker && (readOnly?<p className="ed-none">{closed?t.closed:t.unavailable}</p>:
        <footer className="ed-bottom">
          {ask&&<div className="ed-alert"><b>{t.revision}</b><button type="button" onClick={()=>setFix(false)}>{t.cancel}</button></div>}
          {(failed||body.trim().length>maxMessage)&&<p role="alert">{failed?t.fail:t.tooLong}</p>}
          <div className="ed-compose">
            <div ref={field} className="ed-input" contentEditable="plaintext-only" role="textbox" aria-multiline="true" aria-label={placeholder}
              data-placeholder={placeholder} data-empty={!body} enterKeyHint="send" onInput={e=>{
                const value=e.currentTarget.innerText.replace(/\r/g,"");
                const draft=e.currentTarget.textContent?value:"";
                setBody(draft);drafts.current.set(active,draft);setFailed(false);
              }} onKeyDown={e=>{
                if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}
              }}/>
            <button className="ed-send" aria-label={ask?t.revision:t.send} type="button" title={ask?t.revision:t.send}
              disabled={busy||!body.trim()||body.trim().length>maxMessage} onMouseDown={e=>e.preventDefault()} onClick={()=>void send()}><ArrowUp aria-hidden/></button>
          </div>
        </footer>)}
    </div>;
  return <>
    {page ? content : <DeskDialog label={t.chat} close={onClose} styleName="ed-chat">{content}</DeskDialog>}
    {deleting && <DeskDialog label={t.confirm} close={cancelRemoval} styleName="bk-remove-dialog">
      <div className="bk-track-confirm ed-confirm">
        <h2>{t.confirm}</h2>
        <p>{deleting.text}</p>
        {deleteFailed && <p role="alert">{t.removeFailed}</p>}
        <div>
          <button type="button" disabled={busy} onClick={cancelRemoval}>{t.cancel}</button>
          <button type="button" disabled={busy} className="bk-track-delete" onClick={removeMessage}>{t.removeNow}</button>
        </div>
      </div>
    </DeskDialog>}
  </>;
}


export function ThreadLink({id,onClick}:{id:string;onClick:()=>void}){
  const t=useMessages(words);
  const topic=editorialInbox().topics.get(id);
  const last=topic?.posts.at(-1);
  if(!topic)return null;
  return <button type="button" className="ed-branch ed-launch" onClick={onClick}>
    <img src="/author/boks-disc.png" className="ed-disc" alt=""/>
    <span className="ed-caption">
      <strong>{t.chat}</strong>
      {last && <span className="ed-preview">{last.from==="author"?t.you:t.received}: {last.text}</span>}
      {last && <small>{t.more(topic.posts.length)}</small>}
    </span>
    <ChevronRight aria-hidden/>
  </button>;
}
