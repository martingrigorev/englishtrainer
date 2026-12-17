import { useState, useEffect, useCallback, useRef } from 'react';
import type {
  ClientLiveEvent,
  DirectLiveController,
} from '../lib/directGeminiLive';
import { AppSettings, ChatMessage } from '../types';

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

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000 || inputSampleRate <= 0) {
    return input;
  }
  const ratio = inputSampleRate / 16000;
  const outLength = Math.max(1, Math.floor(input.length / ratio));
  const result = new Float32Array(outLength);
  for (let i = 0; i < outLength; i++) {
    const srcIndex = i * ratio;
    const idx0 = Math.floor(srcIndex);
    const idx1 = Math.min(input.length - 1, idx0 + 1);
    const frac = srcIndex - idx0;
    result[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
  }
  return result;
}

function resolveLiveWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/live`;
}

function getAndroidBridge(): { getApiKey?: () => string } | undefined {
  return (window as { AndroidTrainer?: { getApiKey?: () => string } }).AndroidTrainer;
}

function createAudioContext(preferredRate?: number): AudioContext {
  if (typeof preferredRate === 'number' && preferredRate > 0) {
    try {
      return new AudioContext({ sampleRate: preferredRate });
    } catch {
      return new AudioContext();
    }
  }
  return new AudioContext();
}

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export function useGeminiLive(settings: AppSettings, isPaused: boolean) {
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [micActive, setMicActive] = useState(false);
  const [studentLevel, setStudentLevel] = useState(0);
  const [teacherLevel, setTeacherLevel] = useState(0);
  const [audioInputDevices, setAudioInputDevices] = useState<AudioInputDevice[]>([]);
  const [rawMicCount, setRawMicCount] = useState(0);
  const [windowsDevices, setWindowsDevices] = useState<string[]>([]);
  const [isTestingMic, setIsTestingMic] = useState(false);
  const [testMicLevel, setTestMicLevel] = useState(0);
  const [micDiagnostic, setMicDiagnostic] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const directRef = useRef<DirectLiveController | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const muteGainRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const testStreamRef = useRef<MediaStream | null>(null);
  const testCtxRef = useRef<AudioContext | null>(null);
  const testRafRef = useRef<number | null>(null);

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
      const dataArray = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(dataArray);
      let sumSq = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const normalized = (dataArray[i] - 128) / 128;
        sumSq += normalized * normalized;
      }
      const rms = Math.sqrt(sumSq / dataArray.length);
      const boosted = rms > 0.002 ? Math.min(1, Math.pow(rms * 14, 0.55)) : 0;
      setTeacherLevel(boosted);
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

  // Propagate live pedagogical settings (including strictness slider) while connected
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
    if (!isConnected) return;

    const timer = setTimeout(() => {
      if (directRef.current) {
        lastSentSignatureRef.current = settingsSignature;
        directRef.current.updateSettings(settingsRef.current);
        return;
      }
      const currentWs = wsRef.current;
      if (!currentWs || currentWs.readyState !== WebSocket.OPEN) return;
      lastSentSignatureRef.current = settingsSignature;
      currentWs.send(
        JSON.stringify({
          type: 'update_settings',
          settings: settingsRef.current,
        })
      );
    }, 180);

    return () => clearTimeout(timer);
  }, [settingsSignature, isConnected]);

  const stopAudio = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (muteGainRef.current) {
      muteGainRef.current.disconnect();
      muteGainRef.current = null;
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

  const stopMicTest = useCallback(() => {
    if (testRafRef.current !== null) {
      cancelAnimationFrame(testRafRef.current);
      testRafRef.current = null;
    }
    if (testStreamRef.current) {
      testStreamRef.current.getTracks().forEach((t) => t.stop());
      testStreamRef.current = null;
    }
    if (testCtxRef.current) {
      void testCtxRef.current.close().catch(() => {});
      testCtxRef.current = null;
    }
    setIsTestingMic(false);
    setTestMicLevel(0);
  }, []);

  const fetchWindowsAudioEndpoints = useCallback(async (): Promise<string[]> => {
    try {
      const resp = await fetch('/api/system-mics');
      if (!resp.ok) return [];
      const data = (await resp.json()) as { windowsDevices?: string[] };
      const list = Array.isArray(data.windowsDevices) ? data.windowsDevices : [];
      setWindowsDevices(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  const refreshAudioDevices = useCallback(async (): Promise<AudioInputDevice[]> => {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const rawInputs = devices.filter((d) => d.kind === 'audioinput');
      setRawMicCount(rawInputs.length);

      const inputs = rawInputs
        .filter((d) => Boolean(d.deviceId))
        .map((d, index) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Микрофон ${index + 1}`,
        }));
      setAudioInputDevices(inputs);

      if (rawInputs.length === 0) {
        void fetchWindowsAudioEndpoints();
      }
      return inputs;
    } catch {
      return [];
    }
  }, [fetchWindowsAudioEndpoints]);

  useEffect(() => {
    void refreshAudioDevices();
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const onChange = () => {
      void refreshAudioDevices();
    };
    mediaDevices.addEventListener('devicechange', onChange);
    return () => {
      mediaDevices.removeEventListener('devicechange', onChange);
    };
  }, [refreshAudioDevices]);

  const acquireMicStream = useCallback(
    async (preferredId?: string): Promise<MediaStream> => {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('InsecureContextError');
      }

      const targetId = preferredId ?? settingsRef.current.micDeviceId;
      const attempts: MediaStreamConstraints[] = [];
      if (targetId && targetId !== 'default') {
        attempts.push({
          audio: {
            deviceId: { exact: targetId },
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        attempts.push({ audio: { deviceId: { exact: targetId } } });
      }
      attempts.push({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      attempts.push({ audio: true });

      let lastErr: unknown = null;
      for (const constraints of attempts) {
        try {
          const s = await navigator.mediaDevices.getUserMedia(constraints);
          if (s.getAudioTracks().length > 0) {
            return s;
          }
          s.getTracks().forEach((t) => t.stop());
        } catch (err) {
          lastErr = err;
          const errName = err instanceof Error ? err.name : '';
          if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
            throw err;
          }
        }
      }

      if (navigator.mediaDevices.enumerateDevices) {
        const enumerated = await navigator.mediaDevices.enumerateDevices();
        const concreteIds = enumerated
          .filter((d) => d.kind === 'audioinput' && d.deviceId)
          .map((d) => d.deviceId);
        for (const devId of concreteIds) {
          try {
            const s = await navigator.mediaDevices.getUserMedia({
              audio: { deviceId: { exact: devId } },
            });
            if (s.getAudioTracks().length > 0) {
              return s;
            }
            s.getTracks().forEach((t) => t.stop());
          } catch (err) {
            lastErr = err;
          }
        }
      }

      throw lastErr ?? new Error('NotFoundError');
    },
    []
  );

  const formatMicFailureMessage = useCallback(
    async (err: unknown): Promise<string> => {
      const name = err instanceof Error ? err.name : 'Error';
      const detail = err instanceof Error && err.message ? err.message : '';
      if (detail === 'InsecureContextError') {
        return 'ОШИБКА: Микрофон заблокирован на незащищённом HTTP-адресе. Откройте приложение по HTTPS или через http://localhost.';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        const winList = await fetchWindowsAudioEndpoints();
        if (winList.length > 0) {
          return `ОШИБКА: Микрофон не найден движком браузера (${name}), хотя в Windows обнаружены аудиоустройства: ${winList.slice(0, 4).join(', ')}. Проверьте «Параметры Windows → Конфиденциальность → Микрофон» и включите доступ для классических приложений.`;
        }
        return 'ОШИБКА: Микрофон не найден. Проверьте подключение микрофона, выберите устройство в селекторе или проверьте параметры конфиденциальности Windows.';
      }
      if (name === 'NotReadableError' || name === 'TrackStartError') {
        return 'ОШИБКА: Микрофон занят другим приложением или недоступен драйверу Windows.';
      }
      return `ОШИБКА: Нет доступа к микрофону (${name}${detail ? `: ${detail}` : ''}). Разрешите использование микрофона в настройках системы или приложения.`;
    },
    [fetchWindowsAudioEndpoints]
  );

  const probeAndRefreshMicrophones = useCallback(async (): Promise<AudioInputDevice[]> => {
    setMicDiagnostic(null);
    stopMicTest();
    try {
      const stream = await acquireMicStream();
      stream.getTracks().forEach((t) => t.stop());
      const inputs = await refreshAudioDevices();
      if (inputs.length === 0) {
        const msg = await formatMicFailureMessage(new Error('NotFoundError'));
        setMicDiagnostic(msg);
      }
      return inputs;
    } catch (err) {
      const msg = await formatMicFailureMessage(err);
      setMicDiagnostic(msg);
      await refreshAudioDevices();
      return [];
    }
  }, [acquireMicStream, formatMicFailureMessage, refreshAudioDevices, stopMicTest]);

  const toggleMicTest = useCallback(async () => {
    if (isTestingMic) {
      stopMicTest();
      return;
    }
    setMicDiagnostic(null);
    try {
      const stream = await acquireMicStream();
      testStreamRef.current = stream;
      void refreshAudioDevices();

      const ctx = createAudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      testCtxRef.current = ctx;

      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      setIsTestingMic(true);
      const data = new Uint8Array(analyser.fftSize);
      const tick = () => {
        if (!testStreamRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const boosted = rms > 0.002 ? Math.min(1, Math.pow(rms * 16, 0.55)) : 0;
        setTestMicLevel(boosted);
        testRafRef.current = requestAnimationFrame(tick);
      };
      testRafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      stopMicTest();
      const msg = await formatMicFailureMessage(err);
      setMicDiagnostic(msg);
    }
  }, [acquireMicStream, formatMicFailureMessage, isTestingMic, refreshAudioDevices, stopMicTest]);

  const prepareAudioCapture = useCallback(async (): Promise<boolean> => {
    stopMicTest();
    setMicDiagnostic(null);

    try {
      const stream = await acquireMicStream();
      streamRef.current = stream;

      // Refresh labeled device list right after permission is granted
      void refreshAudioDevices();

      // Use native OS sample rate on Windows/desktop WASAPI and downsample cleanly in JS
      const inputCtx = createAudioContext();
      if (inputCtx.state === 'suspended') {
        await inputCtx.resume().catch(() => {});
      }
      inputAudioCtxRef.current = inputCtx;
      return true;
    } catch (err) {
      console.warn('Microphone access denied or unavailable:', err);
      const msg = await formatMicFailureMessage(err);
      setMicDiagnostic(msg);
      addSystemMessage(msg);
      setMicActive(false);
      return false;
    }
  }, [acquireMicStream, addSystemMessage, formatMicFailureMessage, refreshAudioDevices, stopMicTest]);

  const startAudioStreaming = useCallback(async () => {
    let stream = streamRef.current;
    let inputCtx = inputAudioCtxRef.current;

    if (!stream || !inputCtx) {
      const ready = await prepareAudioCapture();
      if (!ready) return;
      stream = streamRef.current;
      inputCtx = inputAudioCtxRef.current;
    }

    if (!stream || !inputCtx) return;

    if (inputCtx.state === 'suspended') {
      await inputCtx.resume().catch(() => {});
    }

    const source = inputCtx.createMediaStreamSource(stream);
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);

    const muteGain = inputCtx.createGain();
    muteGain.gain.value = 0;

    source.connect(processor);
    processor.connect(muteGain);
    muteGain.connect(inputCtx.destination);
    muteGainRef.current = muteGain;

    const actualSampleRate = inputCtx.sampleRate || 16000;

    processor.onaudioprocess = (e) => {
      if (isPausedRef.current) {
        setStudentLevel(0);
        return;
      }

      const direct = directRef.current;
      const ws = wsRef.current;
      const canSendDirect = Boolean(direct);
      const canSendWs = Boolean(ws && ws.readyState === WebSocket.OPEN);

      if (!canSendDirect && !canSendWs) {
        setStudentLevel(0);
        return;
      }

      const rawInput = e.inputBuffer.getChannelData(0);
      const inputData = downsampleTo16k(rawInput, actualSampleRate);
      let sum = 0;
      const pcm16 = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        const sample = Math.max(-1, Math.min(1, inputData[i]));
        sum += sample * sample;
        pcm16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      }

      const rms = Math.sqrt(sum / inputData.length);
      const boosted = rms > 0.002 ? Math.min(1, Math.pow(rms * 16, 0.55)) : 0;
      setStudentLevel(boosted);

      const base64Audio = arrayBufferToBase64(pcm16.buffer);
      if (direct) {
        direct.sendAudio(base64Audio);
      } else if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'audio', data: base64Audio }));
      }
    };

    sourceRef.current = source;
    processorRef.current = processor;
    setMicActive(true);
  }, [prepareAudioCapture]);

  const scheduleAudioChunk = useCallback(
    (base64Pcm: string) => {
      if (isPausedRef.current) return;

      if (!outputAudioCtxRef.current) {
        const outCtx = createAudioContext(24000);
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
    if (directRef.current) {
      const controller = directRef.current;
      directRef.current = null;
      controller.close();
    }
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

  const handleLiveEvent = useCallback(
    (msg: ClientLiveEvent) => {
      switch (msg.type) {
        case 'connected':
          setIsConnected(true);
          addSystemMessage('СИСТЕМА: Подключение установлено. Учитель готов к работе.');
          void startAudioStreaming();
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
    },
    [addSystemMessage, scheduleAudioChunk, startAudioStreaming, stopAudio, stopPlayback]
  );

  const connect = useCallback(async () => {
    disconnect();

    if (!outputAudioCtxRef.current) {
      const outCtx = createAudioContext(24000);
      void outCtx.resume().catch(() => {});
      const analyser = outCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.connect(outCtx.destination);
      outputAudioCtxRef.current = outCtx;
      analyserRef.current = analyser;
    }

    // Request microphone immediately inside user gesture
    const micReady = await prepareAudioCapture();
    if (!micReady) {
      stopAudio();
      return;
    }

    const androidBridge = getAndroidBridge();
    if (androidBridge) {
      const nativeApiKey = androidBridge.getApiKey?.()?.trim();
      if (!nativeApiKey) {
        addSystemMessage(
          'ОШИБКА: Приложение собрано без встроенного ключа API (секрет GEMINI_API_KEY в GitHub Actions).'
        );
        stopAudio();
        return;
      }

      lastSentSignatureRef.current = settingsSignature;
      try {
        const { startDirectGeminiLiveSession } = await import('../lib/directGeminiLive');
        const controller = await startDirectGeminiLiveSession(
          nativeApiKey,
          settingsRef.current,
          handleLiveEvent
        );
        directRef.current = controller;
      } catch {
        setIsConnected(false);
        stopAudio();
      }
      return;
    }

    const ws = new WebSocket(resolveLiveWsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      lastSentSignatureRef.current = settingsSignature;
      ws.send(
        JSON.stringify({
          type: 'start',
          settings: settingsRef.current,
        })
      );
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      let msg: ClientLiveEvent;
      try {
        msg = JSON.parse(event.data as string) as ClientLiveEvent;
      } catch {
        return;
      }
      handleLiveEvent(msg);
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
  }, [
    addSystemMessage,
    disconnect,
    handleLiveEvent,
    prepareAudioCapture,
    settingsSignature,
    stopAudio,
  ]);

  useEffect(() => {
    return () => {
      stopMicTest();
      disconnect();
    };
  }, [disconnect, stopMicTest]);

  return {
    isConnected,
    messages,
    setMessages,
    isRecording: isConnected && micActive && !isPaused,
    studentLevel,
    teacherLevel,
    audioInputDevices,
    rawMicCount,
    windowsDevices,
    isTestingMic,
    testMicLevel,
    micDiagnostic,
    refreshAudioDevices,
    probeAndRefreshMicrophones,
    toggleMicTest,
    connect,
    disconnect,
  };
}
