import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Volume2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { setMicrophoneMuted, voiceSnapshot } from "@/lib/voice";
import type { Json } from "@/integrations/supabase/types";

type Peer = { connection: RTCPeerConnection; audio: HTMLAudioElement; candidates: RTCIceCandidateInit[] };

export function VoiceChannel({ channelId, name, names, blocked }: { channelId: string; name: string; names: Record<string, string>; blocked: boolean }) {
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  const [status, setStatus] = useState("Not connected");
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<{ id: string; user_id: string }[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, Peer>());
  const [soundBlocked, setSoundBlocked] = useState(false);

  useEffect(() => {
    if (blocked) setJoined(false);
  }, [blocked]);

  useEffect(() => {
    if (!joined || blocked) return;
    const sessionId = crypto.randomUUID();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const peers = peersRef.current;
    const closePeer = (id: string) => {
      const peer = peers.get(id);
      if (!peer) return;
      peer.connection.close(); peer.audio.pause(); peer.audio.srcObject = null;
      peers.delete(id);
    };
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      for (const id of peers.keys()) closePeer(id);
      void supabase.rpc("voice_sync", { _session: sessionId, _channel: channelId, _leave: true });
    };
    const fail = (cause: unknown) => {
      if (stopped) return;
      stop(); setJoined(false); setStatus("Not connected"); setMembers([]);
      setError(cause instanceof Error ? cause.message : "Voice connection failed. Please try again.");
    };
    const send = async (receiver: string, payload: Json) => {
      if (stopped) return;
      const { error: problem } = await supabase.rpc("voice_send", { _session: sessionId, _receiver: receiver, _payload: payload });
      if (problem && !stopped) throw new Error(problem.message);
    };
    const makePeer = (id: string) => {
      const existing = peers.get(id);
      if (existing) return existing;
      const stream = streamRef.current;
      if (!stream) throw new Error("Microphone is unavailable.");
      const connection = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      const audio = new Audio(); audio.autoplay = true;
      const peer: Peer = { connection, audio, candidates: [] };
      peers.set(id, peer);
      for (const track of stream.getTracks()) connection.addTrack(track, stream);
      connection.onicecandidate = (event) => {
        if (event.candidate) void send(id, { type: "candidate", candidate: event.candidate.toJSON() as Json }).catch(fail);
      };
      connection.ontrack = (event) => {
        audio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
        void audio.play().catch(() => { if (!stopped) setSoundBlocked(true); });
      };
      connection.onconnectionstatechange = () => {
        if (!stopped && connection.connectionState === "failed") setError("A voice connection failed. Leave and rejoin, or try another network.");
      };
      return peer;
    };
    const poll = async () => {
      try {
        const { data, error: problem } = await supabase.rpc("voice_sync", { _session: sessionId, _channel: channelId, _leave: false });
        if (stopped) { void supabase.rpc("voice_sync", { _session: sessionId, _channel: channelId, _leave: true }); return; }
        if (problem) throw new Error(problem.message);
        const snapshot = voiceSnapshot.parse(data);
        setMembers(snapshot.members); setStatus("Voice connected");
        const ids = new Set(snapshot.members.map((member) => member.id));
        for (const id of peers.keys()) if (!ids.has(id)) closePeer(id);
        for (const member of snapshot.members) {
          if (member.id === sessionId || peers.has(member.id)) continue;
          const peer = makePeer(member.id);
          // Exactly one side offers, avoiding simultaneous offer collisions.
          if (sessionId < member.id) {
            const offer = await peer.connection.createOffer();
            await peer.connection.setLocalDescription(offer);
            await send(member.id, { type: "offer", sdp: offer.sdp ?? "" });
          }
        }
        for (const signal of snapshot.signals) {
          if (stopped) return;
          if (!ids.has(signal.sender_id) || signal.sender_id === sessionId) continue;
          const peer = makePeer(signal.sender_id);
          const payload = signal.payload;
          if (payload.type === "candidate") {
            const candidate: RTCIceCandidateInit = { candidate: payload.candidate.candidate };
            if (payload.candidate.sdpMid !== undefined) candidate.sdpMid = payload.candidate.sdpMid;
            if (payload.candidate.sdpMLineIndex !== undefined) candidate.sdpMLineIndex = payload.candidate.sdpMLineIndex;
            if (peer.connection.remoteDescription) await peer.connection.addIceCandidate(candidate);
            else peer.candidates.push(candidate);
          } else {
            await peer.connection.setRemoteDescription({ type: payload.type, sdp: payload.sdp });
            for (const candidate of peer.candidates) await peer.connection.addIceCandidate(candidate);
            peer.candidates = [];
            if (payload.type === "offer") {
              const answer = await peer.connection.createAnswer();
              await peer.connection.setLocalDescription(answer);
              await send(signal.sender_id, { type: "answer", sdp: answer.sdp ?? "" });
            }
          }
        }
        if (!stopped) timer = setTimeout(() => void poll(), 1500);
      } catch (cause) { fail(cause); }
    };
    const start = async () => {
      try {
        setError(null); setMuted(false); setStatus("Connecting…");
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Voice chat requires a browser with microphone support and a secure connection.");
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        await poll();
      } catch (cause) {
        fail(cause instanceof DOMException && cause.name === "NotAllowedError" ? new Error("Microphone permission was denied. Allow your microphone to join.") : cause);
      }
    };
    void start();
    return stop;
  }, [joined, channelId, blocked]);

  return <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8 text-center">
    <Volume2 className="mb-3 h-12 w-12 text-primary" />
    <h3 className="max-w-full break-words text-2xl font-semibold">{name}</h3>
    <p role="status" className="mt-2 text-sm text-muted-foreground">{joined ? status : "Not connected"}</p>
    {blocked && <p className="mt-3 text-sm text-muted-foreground">You cannot join voice while muted.</p>}
    {error && <p role="alert" className="mt-3 max-w-md text-sm text-destructive">{error}</p>}
    <div className="mt-5 flex flex-wrap justify-center gap-2">
      {!joined ? <Button disabled={blocked} onClick={() => setJoined(true)}><Mic />Join voice</Button> : <>
        <Button variant="outline" aria-pressed={muted} disabled={status !== "Voice connected"} onClick={() => { const next = !muted; setMuted(next); if (streamRef.current) setMicrophoneMuted(streamRef.current, next); }}>{muted ? <MicOff /> : <Mic />}{muted ? "Unmute" : "Mute"}</Button>
        <Button variant="destructive" onClick={() => { setJoined(false); setMembers([]); }}><PhoneOff />Leave</Button>
      </>}
      {joined && soundBlocked && <Button variant="outline" onClick={async () => { try { await Promise.all([...peersRef.current.values()].map((peer) => peer.audio.play())); setSoundBlocked(false); } catch { setError("Your browser is blocking voice playback."); } }}><Volume2 />Enable sound</Button>}
    </div>
    {joined && <ul aria-label="Voice participants" className="mt-6 w-full max-w-sm space-y-2 text-left">{members.map((member) => <li key={member.id} className="flex min-w-0 items-center gap-2 rounded-md bg-accent/50 px-3 py-2"><Mic className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="truncate">{names[member.user_id] ?? "Member"}</span></li>)}</ul>}
  </div>;
}