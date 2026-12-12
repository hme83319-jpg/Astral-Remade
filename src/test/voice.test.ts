import { describe, expect, it } from "vitest";
import { setMicrophoneMuted, voiceSnapshot } from "@/lib/voice";

describe("Voice channels", () => {
  it("mute stops every outgoing microphone track and unmute restores them", () => {
    const tracks = [{ enabled: true }, { enabled: true }];
    const stream = { getAudioTracks: () => tracks } as unknown as MediaStream;
    setMicrophoneMuted(stream, true);
    expect(tracks.map((track) => track.enabled)).toEqual([false, false]);
    setMicrophoneMuted(stream, false);
    expect(tracks.map((track) => track.enabled)).toEqual([true, true]);
  });
  it("rejects malformed connection signals", () => {
    expect(voiceSnapshot.safeParse({ members: [], signals: [{ id: 1, sender_id: "not-a-session", payload: { type: "offer", sdp: "offer" } }] }).success).toBe(false);
    expect(voiceSnapshot.safeParse({ members: [], signals: [] }).success).toBe(true);
  });
});