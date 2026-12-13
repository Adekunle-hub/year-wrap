"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MAX_SECONDS = 30;

/*
 * Live speech-to-text while recording (Chrome, Edge, Safari): the words show
 * up as the person speaks, and the finished text goes with the voice note, so
 * the backend only has to write the movie line (seconds) instead of
 * transcribing audio (30-50s). Firefox has no speech recognition: there the
 * backend transcribes the audio as before. In Chrome the browser's speech
 * service (Google) does the recognition.
 */
type RecognitionResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: RecognitionResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function createRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export function liveTranscriptionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

/*
 * When the microphone can't start, the browser usually shows nothing: once mic
 * access was blocked it never asks again, and apps' built-in browsers
 * (WhatsApp, Instagram, ...) often have no mic at all. So say what happened
 * and what to tap, instead of only "allow microphone access".
 */
function microphoneErrorMessage(err: unknown): string {
  const name = (err as { name?: string } | null)?.name ?? "";
  const ua = navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const inAppBrowser = /FBAN|FBAV|Instagram|Line\/|Twitter|TikTok|Snapchat|musical_ly|; wv\)/i.test(ua);
  const unsupported = !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined";

  if (!window.isSecureContext) {
    return "Voice notes need a secure link. Open this page with https:// and try again, or switch to typing instead.";
  }
  if (inAppBrowser || unsupported) {
    return isIos
      ? "Voice notes don't work in this app's built-in browser. Tap Share or the menu, choose Open in Safari, and record there. Or switch to typing instead."
      : "Voice notes don't work in this app's built-in browser. Tap the menu (three dots), choose Open in Chrome, and record there. Or switch to typing instead.";
  }
  if (name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError") {
    return isIos
      ? "Your microphone is blocked for this site. Tap aA in the address bar, then Website Settings, set Microphone to Allow, and tap record again. If that doesn't help, turn on Settings > Safari > Microphone. Or switch to typing instead."
      : "Your microphone is blocked for this site. Tap the icon to the left of the web address, open Permissions (or Site settings), set Microphone to Allow, then reload and tap record again. Or switch to typing instead.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
    return "No microphone was found on this device. Switch to typing instead.";
  }
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") {
    return "Your microphone is busy in another app, such as a call or a voice recorder. Close it and tap record again, or switch to typing instead.";
  }
  return "The microphone couldn't start. Tap record again, or switch to typing instead.";
}

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardOnStopRef = useRef(false);
  const audioUrlRef = useRef<string | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const listeningRef = useRef(false);
  const finalTextRef = useRef("");
  const [transcript, setTranscript] = useState("");

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    recognitionRef.current?.stop(); // final words still arrive after this
  }, []);

  const startListening = useCallback(() => {
    const recognition = createRecognition();
    if (!recognition) return;
    finalTextRef.current = "";
    setTranscript("");
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language || "en-US";
    recognition.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalTextRef.current = `${finalTextRef.current} ${piece}`.replace(/\s+/g, " ").trim();
        else interim += piece;
      }
      setTranscript(`${finalTextRef.current} ${interim}`.replace(/\s+/g, " ").trim());
    };
    // Chrome ends recognition after a pause even in continuous mode: keep it
    // going for as long as the recording runs.
    recognition.onend = () => {
      if (listeningRef.current) {
        try {
          recognition.start();
        } catch {
          /* already restarting */
        }
      } else {
        setTranscript(finalTextRef.current);
      }
    };
    recognition.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "language-not-supported") {
        listeningRef.current = false;
      }
    };
    recognitionRef.current = recognition;
    listeningRef.current = true;
    try {
      recognition.start();
    } catch {
      listeningRef.current = false;
    }
  }, []);

  const stop = useCallback(() => {
    stopListening();
    mediaRecorderRef.current?.stop();
    mediaRecorderRef.current?.stream.getTracks().forEach((t) => t.stop());
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
  }, [stopListening]);

  const start = useCallback(async () => {
    setAudioBlob(null);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setAudioUrl(null);
    setError(null);
    discardOnStopRef.current = false;
    chunksRef.current = [];
    setElapsedSec(0);

    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("Voice recording isn't available in this browser.");
      }
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        if (discardOnStopRef.current) {
          discardOnStopRef.current = false;
          return;
        }
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        setAudioBlob(blob);
        setAudioUrl(url);
      };

      recorder.start();
      setIsRecording(true);
      startListening();

      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => {
          const next = prev + 1;
          if (next >= MAX_SECONDS) stop();
          return next;
        });
      }, 1000);
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      setError(microphoneErrorMessage(err));
    }
  }, [stop, startListening]);

  const reset = useCallback(() => {
    listeningRef.current = false;
    recognitionRef.current?.abort();
    finalTextRef.current = "";
    setTranscript("");
    const recorder = mediaRecorderRef.current;
    if (recorder?.state === "recording") {
      discardOnStopRef.current = true;
      recorder.stop();
    }
    recorder?.stream.getTracks().forEach((track) => track.stop());
    if (timerRef.current) clearInterval(timerRef.current);
    setAudioBlob(null);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setAudioUrl(null);
    setElapsedSec(0);
    setIsRecording(false);
    setError(null);
  }, []);

  useEffect(() => () => {
    listeningRef.current = false;
    recognitionRef.current?.abort();
    const recorder = mediaRecorderRef.current;
    if (recorder?.state === "recording") {
      discardOnStopRef.current = true;
      recorder.stop();
    }
    recorder?.stream.getTracks().forEach((track) => track.stop());
    if (timerRef.current) clearInterval(timerRef.current);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
  }, []);

  return { isRecording, elapsedSec, audioBlob, audioUrl, error, maxSeconds: MAX_SECONDS, transcript, start, stop, reset };
}
