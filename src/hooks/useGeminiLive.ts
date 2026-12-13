import { useState, useEffect, useCallback, useRef } from 'react';
import { AppSettings, ChatMessage } from '../types';

type ServerWsMessage =
  | { type: 'connected' }
  | { type: 'closed' }
  | { type: 'error'; message: string }
  | { type: 'interrupted' }
  | { type: 'audio'; data: string }
  | {
      type: 'transcript';
      role: 'teacher' | 'student';
      turnId: string;
      text: string;
      isFinal?: boolean;
    }
  | {
      type: 'annotate_turn';
      studentTurnId: string;
      teacherTurnId: string;
      studentText?: string;
      teacherText?: string;
      isCorrect?: boolean;
    };

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToInt16Array(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export function useGeminiLive(settings: AppSettings, isPaused: boolean) {
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [micActive, setMicActive] = useState(false);
  const [studentLevel, setStudentLevel] = useState(0);
  const [teacherLevel, setTeacherLevel] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef(0);
  const levelRafRef = useRef<number | null>(null);

  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const isPausedRef = useRef(isPaused);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const addSystemMessage = useCallback((text: string) => {
    const now = Date.now();
    setMessages((prev) => [
      ...prev,
      {
        id: `sys-${now}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'teacher',
        text,
        timestamp: now,
      },
    ]);
  }, []);

  const stopTeacherMeter = useCallback(() => {
    if (levelRafRef.current !== null) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    setTeacherLevel(0);
  }, []);

  const startTeacherMeter = useCallback(() => {
    if (levelRafRef.current !== null) return;

    const tick = () => {
      const analyser = analyserRef.current;
      if (!analyser || activeSourcesRef.current.size === 0) {
        levelRafRef.current = null;
        setTeacherLevel(0);
        return;
      }
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      setTeacherLevel(Math.min(1, (sum / dataArray.length / 255) * 1.8));
      levelRafRef.current = requestAnimationFrame(tick);
    };

    levelRafRef.current = requestAnimationFrame(tick);
  }, []);

  const stopPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.onended = null;
        source.stop();
        source.disconnect();
      } catch {
        // ignore already stopped source
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    stopTeacherMeter();
  }, [stopTeacherMeter]);

  useEffect(() => {
    if (isPaused) {
      stopPlayback();
      setStudentLevel(0);
    }
  }, [isPaused, stopPlayback]);

  // Propagate live pedagogical settings updates while connected
  const settingsSignature = JSON.stringify({
    mode: settings.mode,
    practiceMode: settings.practiceMode,
    enRuSources: settings.enRuSources,
    grade: settings.grade,
    schoolTopics: settings.schoolTopics,
    schoolGrammar: settings.schoolGrammar,
    levels: settings.levels,
    tenses: settings.tenses,
    topics: settings.topics,
    strictness: settings.strictness,
  });
  const lastSentSignatureRef = useRef(settingsSignature);

  useEffect(() => {
    if (lastSentSignatureRef.current === settingsSignature) return;
    lastSentSignatureRef.current = settingsSignature;
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && isConnected) {
      ws.send(
        JSON.stringify({
          type: 'update_settings',
          settings: settingsRef.current,
        })
      );
    }
  }, [settingsSignature, isConnected]);

  const stopAudio = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    stopPlayback();
    if (outputAudioCtxRef.current) {
      void outputAudioCtxRef.current.close().catch(() => {});
      outputAudioCtxRef.current = null;
      analyserRef.current = null;
    }
    setMicActive(false);
    setStudentLevel(0);
  }, [stopPlayback]);

  const startAudio = useCallback(async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      addSystemMessage(
        'ОШИБКА: Браузер блокирует микрофон на незащищённом HTTP-адресе. Откройте приложение по HTTPS (через Synology Reverse Proxy) или через http://localhost.'
      );
      setMicActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      await inputCtx.resume();
      inputAudioCtxRef.current = inputCtx;

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);

      // Keep ScriptProcessor alive without routing mic audio to speakers
      const muteGain = inputCtx.createGain();
      muteGain.gain.value = 0;

      source.connect(processor);
      processor.connect(muteGain);
      muteGain.connect(inputCtx.destination);

      processor.onaudioprocess = (e) => {
        if (isPausedRef.current) {
          setStudentLevel(0);
          return;
        }
        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          setStudentLevel(0);
          return;
        }

        const inputData = e.inputBuffer.getChannelData(0);
        let sum = 0;
        const pcm16 = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const sample = Math.max(-1, Math.min(1, inputData[i]));
          sum += sample * sample;
          pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        }

        const rms = Math.sqrt(sum / inputData.length);
        setStudentLevel(Math.min(1, rms * 2.5));

        ws.send(
          JSON.stringify({
            type: 'audio',
            data: arrayBufferToBase64(pcm16.buffer),
          })
        );
      };

      sourceRef.current = source;
      processorRef.current = processor;
      setMicActive(true);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      addSystemMessage('ОШИБКА: Нет доступа к микрофону. Разрешите использование микрофона в браузере.');
      setMicActive(false);
    }
  }, [addSystemMessage]);

  const scheduleAudioChunk = useCallback(
    (base64Pcm: string) => {
      if (isPausedRef.current) return;

      if (!outputAudioCtxRef.current) {
        const outCtx = new AudioContext({ sampleRate: 24000 });
        const analyser = outCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.connect(outCtx.destination);
        outputAudioCtxRef.current = outCtx;
        analyserRef.current = analyser;
      }

      const outCtx = outputAudioCtxRef.current;
      const analyser = analyserRef.current;
      if (!outCtx || !analyser) return;

      if (outCtx.state === 'suspended') {
        void outCtx.resume();
      }

      const pcmData = base64ToInt16Array(base64Pcm);
      if (pcmData.length === 0) return;

      const floatData = new Float32Array(pcmData.length);
      for (let i = 0; i < pcmData.length; i++) {
        floatData[i] = pcmData[i] / 0x8000;
      }

      const buffer = outCtx.createBuffer(1, floatData.length, 24000);
      buffer.getChannelData(0).set(floatData);

      const source = outCtx.createBufferSource();
      source.buffer = buffer;

      const speed = Math.min(2, Math.max(0.5, settingsRef.current.speed || 1));
      const pitch = Math.min(2, Math.max(0.5, settingsRef.current.pitch || 1));
      source.playbackRate.value = speed;
      if (pitch !== 1) {
        source.detune.value = Math.log2(pitch) * 1200;
      }

      source.connect(analyser);

      const now = outCtx.currentTime;
      const startTime = Math.max(now + 0.02, nextStartTimeRef.current);
      nextStartTimeRef.current = startTime + buffer.duration / speed;

      activeSourcesRef.current.add(source);
      startTeacherMeter();

      source.onended = () => {
        activeSourcesRef.current.delete(source);
        source.disconnect();
        if (activeSourcesRef.current.size === 0) {
          nextStartTimeRef.current = 0;
          stopTeacherMeter();
        }
      };

      source.start(startTime);
    },
    [startTeacherMeter, stopTeacherMeter]
  );

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }
    setIsConnected(false);
    stopAudio();
  }, [stopAudio]);

  const connect = useCallback(async () => {
    disconnect();

    if (!outputAudioCtxRef.current) {
      const outCtx = new AudioContext({ sampleRate: 24000 });
      await outCtx.resume();
      const analyser = outCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(outCtx.destination);
      outputAudioCtxRef.current = outCtx;
      analyserRef.current = analyser;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      lastSentSignatureRef.current = JSON.stringify({
        mode: settingsRef.current.mode,
        practiceMode: settingsRef.current.practiceMode,
        enRuSources: settingsRef.current.enRuSources,
        grade: settingsRef.current.grade,
        schoolTopics: settingsRef.current.schoolTopics,
        schoolGrammar: settingsRef.current.schoolGrammar,
        levels: settingsRef.current.levels,
        tenses: settingsRef.current.tenses,
        topics: settingsRef.current.topics,
        strictness: settingsRef.current.strictness,
      });
      ws.send(
        JSON.stringify({
          type: 'start',
          settings: settingsRef.current,
        })
      );
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      let msg: ServerWsMessage;
      try {
        msg = JSON.parse(event.data as string) as ServerWsMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'connected':
          setIsConnected(true);
          addSystemMessage('СИСТЕМА: Подключение установлено. Учитель готов к работе.');
          void startAudio();
          break;

        case 'audio':
          scheduleAudioChunk(msg.data);
          break;

        case 'interrupted':
          stopPlayback();
          break;

        case 'transcript':
          setMessages((prev) => {
            const idx = prev.findIndex((m) => m.id === msg.turnId);
            if (idx !== -1) {
              const updated = [...prev];
              updated[idx] = {
                ...updated[idx],
                text: msg.text,
                timestamp: Date.now(),
              };
              return updated;
            }
            return [
              ...prev,
              {
                id: msg.turnId,
                role: msg.role,
                text: msg.text,
                timestamp: Date.now(),
              },
            ];
          });
          break;

        case 'annotate_turn':
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id === msg.studentTurnId) {
                return {
                  ...m,
                  text: msg.studentText ?? m.text,
                  isCorrect: msg.isCorrect,
                };
              }
              if (m.id === msg.teacherTurnId && msg.teacherText) {
                return {
                  ...m,
                  text: msg.teacherText,
                };
              }
              return m;
            })
          );
          break;

        case 'error':
          addSystemMessage(`ОШИБКА: ${msg.message}`);
          break;

        case 'closed':
          setIsConnected(false);
          stopAudio();
          addSystemMessage('СИСТЕМА: Соединение закрыто.');
          break;
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      addSystemMessage('ОШИБКА: Не удалось установить соединение с сервером.');
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      setIsConnected((wasConnected) => {
        if (wasConnected) {
          addSystemMessage('СИСТЕМА: Соединение закрыто.');
        }
        return false;
      });
      stopAudio();
    };
  }, [addSystemMessage, disconnect, scheduleAudioChunk, startAudio, stopAudio, stopPlayback]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    isConnected,
    messages,
    setMessages,
    isRecording: isConnected && micActive && !isPaused,
    studentLevel,
    teacherLevel,
    connect,
    disconnect,
  };
}
