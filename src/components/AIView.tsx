import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type FileUIPart, type UIMessage } from "ai";
import { useEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { Bot, ImagePlus, Plus, Send, Square, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Thread = { id: string; title: string; updatedAt: number; messages: UIMessage[] };
const KEY = "astral-ai-threads";
const load = (): Thread[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const save = (t: Thread[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(t)); }
  catch { // screenshots can fill browser storage; keep the text, drop saved images
    const lite = t.map((x) => ({ ...x, messages: x.messages.map((m) => ({ ...m, parts: m.parts.filter((p) => p.type !== "file") })) }));
    try { localStorage.setItem(KEY, JSON.stringify(lite)); } catch { /* storage full */ }
  }
};
const readFile = (f: File) => new Promise<FileUIPart>((res, rej) => {
  const r = new FileReader(); r.onload = () => res({ type: "file", mediaType: f.type, filename: f.name, url: r.result as string }); r.onerror = rej; r.readAsDataURL(f);
});
const fresh = (): Thread => ({ id: crypto.randomUUID(), title: "New chat", updatedAt: Date.now(), messages: [] });

export function AIView() {
  const [threads, setThreads] = useState<Thread[] | null>(null);
  const [active, setActive] = useState("");
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    let t = load();
    if (!t.length) { t = [fresh()]; save(t); }
    setThreads(t); setActive(t[0]!.id);
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  const update = (fn: (t: Thread[]) => Thread[]) => setThreads((prev) => { const n = fn(prev ?? []); save(n); return n; });
  const newChat = () => { const t = fresh(); update((p) => [t, ...p]); setActive(t.id); };
  const remove = (id: string) => update((p) => {
    const n = p.filter((x) => x.id !== id); const out = n.length ? n : [fresh()];
    if (id === active) setActive(out[0]!.id); return out;
  });
  if (!threads || signedIn === null) return null;
  if (!signedIn) return <div className="glass-strong mx-auto mt-10 w-full max-w-xl rounded-2xl p-10 text-center text-sm text-muted-foreground">Sign in on the Chat tab to use Astral AI.</div>;
  const thread = threads.find((t) => t.id === active) ?? threads[0]!;
  return (
    <div className="flex h-[calc(100dvh-8.5rem)] gap-2 md:h-[calc(100vh-5rem)]">
      <aside className="glass-strong hidden w-52 shrink-0 flex-col gap-1 rounded-2xl p-2 sm:flex">
        <button onClick={newChat} className="mb-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-accent"><Plus className="h-4 w-4" />New chat</button>
        <div className="flex-1 space-y-0.5 overflow-y-auto">
          {[...threads].sort((a, b) => b.updatedAt - a.updatedAt).map((t) => (
            <div key={t.id} className={`group flex items-center rounded-lg text-sm ${t.id === thread.id ? "bg-accent" : "hover:bg-accent"}`}>
              <button onClick={() => setActive(t.id)} className="flex-1 truncate px-3 py-2 text-left">{t.title}</button>
              <button aria-label="Delete chat" onClick={() => remove(t.id)} className="px-2 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
      </aside>
      <ChatWindow key={thread.id} thread={thread} onNew={newChat} threads={threads} onPick={setActive} onDelete={remove}
        onSave={(messages) => update((p) => p.map((t) => t.id !== thread.id ? t : {
          ...t, messages, updatedAt: Date.now(),
          title: t.title === "New chat" ? (messages[0]?.parts.find((x) => x.type === "text") as { text?: string } | undefined)?.text?.slice(0, 40) || t.title : t.title,
        }))} />
    </div>
  );
}

function ChatWindow({ thread, onSave, onNew, threads, onPick, onDelete }: { thread: Thread; onSave: (m: UIMessage[]) => void; onNew: () => void; threads: Thread[]; onPick: (id: string) => void; onDelete: (id: string) => void }) {
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<FileUIPart[]>([]);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const addFiles = async (list: FileList | File[]) => {
    const imgs = [...list].filter((f) => f.type.startsWith("image/"));
    if (imgs.some((f) => f.size > 5 * 1024 * 1024)) { setFileErr("Each screenshot must be under 5MB."); return; }
    setFileErr(null);
    const parts = await Promise.all(imgs.map(readFile));
    setFiles((p) => [...p, ...parts].slice(0, 4));
  };
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const { messages, sendMessage, status, stop, error } = useChat({
    id: thread.id, messages: thread.messages,
    transport: new DefaultChatTransport({
      api: "/api/chat",
      headers: async (): Promise<Record<string, string>> => {
        const { data } = await supabase.auth.getSession();
        return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
      },
    }),
  });
  const busy = status === "submitted" || status === "streaming";
  const saveRef = useRef(onSave); saveRef.current = onSave;
  useEffect(() => { if (status === "ready" && messages.length) saveRef.current(messages); }, [status, messages]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  useEffect(() => { if (!busy) box.current?.focus(); }, [busy]);
  const submit = (e?: FormEvent) => { e?.preventDefault(); const t = input.trim(); if ((!t && !files.length) || busy) return; sendMessage({ text: t || "What's in this screenshot?", files }); setInput(""); setFiles([]); };
  return (
    <section className="glass-strong flex min-w-0 flex-1 flex-col rounded-2xl">
      <header className="flex items-center gap-2 border-b border-glass-border px-4 py-3">
        <Bot className="h-5 w-5" /><span className="font-semibold">Astral AI</span>
        <select aria-label="Chat history" value={thread.id} onChange={(e) => onPick(e.target.value)} className="ml-auto min-w-0 max-w-[45%] truncate rounded-lg border border-glass-border bg-glass px-2 py-1 text-xs sm:hidden">
          {[...threads].sort((a, b) => b.updatedAt - a.updatedAt).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        <button onClick={() => onDelete(thread.id)} className="shrink-0 rounded-lg p-1.5 hover:bg-accent sm:hidden" aria-label="Delete this chat"><Trash2 className="h-4 w-4" /></button>
        <button onClick={onNew} className="shrink-0 rounded-lg p-1.5 hover:bg-accent sm:hidden" aria-label="New chat"><Plus className="h-4 w-4" /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {!messages.length && <p className="mt-10 text-center text-sm text-muted-foreground">Ask me anything — homework help, ideas, code…</p>}
        {messages.map((m) => (
          <div key={m.id} className={m.role === "user" ? "flex justify-end" : ""}>
            <div className={m.role === "user" ? "max-w-[80%] rounded-2xl bg-foreground px-4 py-2 text-sm text-background" : "prose-sm max-w-none text-sm leading-relaxed [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-5"}>
              {m.parts.map((p, i) => p.type === "file" && p.mediaType.startsWith("image/") ? <img key={i} src={p.url} alt="Screenshot" className="mb-1 ml-auto max-h-48 rounded-lg" /> : p.type === "text" ? (m.role === "user" ? <span key={i} className="whitespace-pre-wrap">{p.text}</span> : <ReactMarkdown key={i}>{p.text}</ReactMarkdown>) : null)}
            </div>
          </div>
        ))}
        {status === "submitted" && <p className="animate-pulse text-sm text-muted-foreground">Thinking…</p>}
        {error && <p className="text-sm text-destructive">{error.message || "Something went wrong."}</p>}
        <div ref={end} />
      </div>
      {(files.length > 0 || fileErr) && (
        <div className="flex flex-wrap gap-2 border-t border-glass-border px-3 pt-3">
          {files.map((f, i) => (
            <div key={i} className="relative">
              <img src={f.url} alt="" className="h-16 w-16 rounded-lg object-cover" />
              <button type="button" aria-label="Remove screenshot" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="absolute -right-1 -top-1 rounded-full bg-background p-0.5"><X className="h-3 w-3" /></button>
            </div>
          ))}
          {fileErr && <p className="text-xs text-destructive">{fileErr}</p>}
        </div>
      )}
      <form onSubmit={submit} className="flex min-w-0 items-end gap-2 border-t border-glass-border p-3">
        <input ref={picker} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
        <button type="button" aria-label="Add screenshot" onClick={() => picker.current?.click()} className="rounded-xl bg-accent p-2.5"><ImagePlus className="h-4 w-4" /></button>
        <textarea ref={box} rows={1} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message Astral AI (paste a screenshot too)"
          onPaste={(e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addFiles(f); } }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
          className="max-h-40 min-w-0 flex-1 resize-none rounded-xl border border-glass-border bg-glass px-3 py-2 text-sm outline-none placeholder:text-muted-foreground" />
        {busy ? <button type="button" onClick={stop} aria-label="Stop" className="rounded-xl bg-accent p-2.5"><Square className="h-4 w-4" /></button>
          : <button type="submit" aria-label="Send" className="rounded-xl bg-foreground p-2.5 text-background disabled:opacity-40" disabled={!input.trim() && !files.length}><Send className="h-4 w-4" /></button>}
      </form>
    </section>
  );
}
