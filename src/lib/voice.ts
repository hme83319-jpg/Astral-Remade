import { z } from "zod";

export const voiceSnapshot = z.object({
  members: z.array(z.object({ id: z.string().uuid(), user_id: z.string().uuid() })),
  signals: z.array(z.object({ id: z.number(), sender_id: z.string().uuid(), payload: z.discriminatedUnion("type", [
    z.object({ type: z.literal("offer"), sdp: z.string() }),
    z.object({ type: z.literal("answer"), sdp: z.string() }),
    z.object({ type: z.literal("candidate"), candidate: z.object({ candidate: z.string(), sdpMid: z.string().nullable().optional(), sdpMLineIndex: z.number().nullable().optional() }) }),
  ]) })),
});

export function setMicrophoneMuted(stream: MediaStream, muted: boolean) {
  for (const track of stream.getAudioTracks()) track.enabled = !muted;
}