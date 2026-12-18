import { EndSensitivity, GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import {
  HIGHLIGHT_MISTAKE_TOOL,
  appendTranscriptChunk,
  buildSettingsUpdateFallbackText,
  buildStartTaskText,
  buildSystemInstruction,
  buildTurnAnnotations,
  formatGeminiLiveError,
  validateSettings,
  type CorrectionItem,
} from '../trainerPrompt';
import type { AppSettings } from '../types';

export type ClientLiveEvent =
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

export interface DirectLiveController {
  sendAudio: (base64Pcm16k: string) => void;
  updateSettings: (settings: AppSettings) => void;
  close: () => void;
}

const DEFAULT_LIVE_MODEL = 'gemini-4-live';

export async function startDirectGeminiLiveSession(
  apiKey: string,
  initialSettings: AppSettings,
  onEvent: (event: ClientLiveEvent) => void
): Promise<DirectLiveController> {
  const settings = validateSettings(initialSettings);
  const ai = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
  });

  let geminiSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
  let isClosing = false;
  let turnSeq = 0;
  let activeStudentTurn: { id: string; text: string } | null = null;
  let lastCompletedStudentTurn: { id: string; text: string } | null = null;
  let activeTeacherTurn: { id: string; text: string; gotTranscription: boolean } | null = null;
  let pendingCorrections: CorrectionItem[] = [];
  let setupErrorSent = false;

  const finalizeStudentTurn = () => {
    if (activeStudentTurn && activeStudentTurn.text.trim()) {
      lastCompletedStudentTurn = { ...activeStudentTurn };
      onEvent({
        type: 'transcript',
        role: 'student',
        turnId: activeStudentTurn.id,
        text: activeStudentTurn.text.trim(),
        isFinal: true,
      });
    }
    activeStudentTurn = null;
  };

  const applyTurnAnnotations = (
    studentTurn: { id: string; text: string },
    teacherTurn: { id: string; text: string },
    toolCorrections: CorrectionItem[]
  ) => {
    if (isClosing) return;

    const result = buildTurnAnnotations(studentTurn.text, teacherTurn.text, toolCorrections);
    onEvent({
      type: 'annotate_turn',
      studentTurnId: studentTurn.id,
      teacherTurnId: teacherTurn.id,
      studentText: result.studentText,
      teacherText: result.teacherText,
      isCorrect: result.isCorrect,
    });
  };

  const close = () => {
    isClosing = true;
    if (geminiSession) {
      try {
        geminiSession.close();
      } catch {
        // ignore close errors
      }
      geminiSession = null;
    }
  };

  try {
    geminiSession = await ai.live.connect({
      model: DEFAULT_LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: settings.voice },
          },
        },
        tools: [{ functionDeclarations: [HIGHLIGHT_MISTAKE_TOOL] }],
        systemInstruction: buildSystemInstruction(settings),
        realtimeInputConfig: {
          automaticActivityDetection: {
            disabled: false,
            endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
            silenceDurationMs: 1300,
            prefixPaddingMs: 250,
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      },
      callbacks: {
        onmessage: (message: LiveServerMessage) => {
          if (isClosing) return;

          if (message.toolCall?.functionCalls?.length) {
            const responses = message.toolCall.functionCalls.map((call) => {
              if (call.name === 'highlight_mistake' && call.args) {
                const args = call.args as Record<string, unknown>;
                const wrong = typeof args.wrong === 'string' ? args.wrong.trim() : '';
                const correct = typeof args.correct === 'string' ? args.correct.trim() : '';
                const rule = typeof args.rule === 'string' ? args.rule.trim() : undefined;
                if (wrong || correct) {
                  pendingCorrections.push({ wrong, correct, rule });
                }
              }
              return {
                id: call.id,
                name: call.name,
                response: { recorded: true },
              };
            });
            try {
              geminiSession?.sendToolResponse({ functionResponses: responses });
            } catch {
              // ignore mid-turn close
            }
          }

          const content = message.serverContent;
          if (!content) return;

          if (content.inputTranscription?.text) {
            if (!activeStudentTurn) {
              activeStudentTurn = { id: `student-${++turnSeq}`, text: '' };
            }
            activeStudentTurn.text = appendTranscriptChunk(
              activeStudentTurn.text,
              content.inputTranscription.text
            );
            onEvent({
              type: 'transcript',
              role: 'student',
              turnId: activeStudentTurn.id,
              text: activeStudentTurn.text.trim(),
              isFinal: Boolean(content.inputTranscription.finished),
            });
          }

          if (content.outputTranscription?.text) {
            finalizeStudentTurn();
            if (!activeTeacherTurn) {
              activeTeacherTurn = {
                id: `teacher-${++turnSeq}`,
                text: '',
                gotTranscription: true,
              };
            }
            activeTeacherTurn.gotTranscription = true;
            activeTeacherTurn.text = appendTranscriptChunk(
              activeTeacherTurn.text,
              content.outputTranscription.text
            );
            onEvent({
              type: 'transcript',
              role: 'teacher',
              turnId: activeTeacherTurn.id,
              text: activeTeacherTurn.text.trim(),
              isFinal: Boolean(content.outputTranscription.finished),
            });
          }

          if (content.modelTurn?.parts) {
            for (const part of content.modelTurn.parts) {
              if (part.inlineData?.data) {
                finalizeStudentTurn();
                onEvent({ type: 'audio', data: part.inlineData.data });
              } else if (part.text && !part.thought) {
                finalizeStudentTurn();
                if (!activeTeacherTurn) {
                  activeTeacherTurn = {
                    id: `teacher-${++turnSeq}`,
                    text: '',
                    gotTranscription: false,
                  };
                }
                if (!activeTeacherTurn.gotTranscription) {
                  activeTeacherTurn.text = appendTranscriptChunk(
                    activeTeacherTurn.text,
                    part.text
                  );
                  onEvent({
                    type: 'transcript',
                    role: 'teacher',
                    turnId: activeTeacherTurn.id,
                    text: activeTeacherTurn.text.trim(),
                    isFinal: false,
                  });
                }
              }
            }
          }

          if (content.interrupted) {
            onEvent({ type: 'interrupted' });
            if (activeTeacherTurn && activeTeacherTurn.text.trim()) {
              onEvent({
                type: 'transcript',
                role: 'teacher',
                turnId: activeTeacherTurn.id,
                text: activeTeacherTurn.text.trim(),
                isFinal: true,
              });
            }
            activeTeacherTurn = null;
          }

          if (content.turnComplete) {
            if (activeTeacherTurn && activeTeacherTurn.text.trim()) {
              const teacherSnap = {
                id: activeTeacherTurn.id,
                text: activeTeacherTurn.text.trim(),
              };
              onEvent({
                type: 'transcript',
                role: 'teacher',
                turnId: teacherSnap.id,
                text: teacherSnap.text,
                isFinal: true,
              });

              const studentSnap = lastCompletedStudentTurn;
              const correctionsSnap = pendingCorrections;
              lastCompletedStudentTurn = null;
              activeTeacherTurn = null;
              pendingCorrections = [];

              if (studentSnap && studentSnap.text.trim()) {
                applyTurnAnnotations(studentSnap, teacherSnap, correctionsSnap);
              }
            } else {
              activeTeacherTurn = null;
              pendingCorrections = [];
            }
          }
        },
        onerror: (err: unknown) => {
          if (!geminiSession) setupErrorSent = true;
          onEvent({ type: 'error', message: formatGeminiLiveError(err) });
        },
        onclose: () => {
          if (!isClosing && geminiSession) {
            geminiSession = null;
            onEvent({ type: 'closed' });
          }
        },
      },
    });

    if (isClosing) {
      geminiSession.close();
      geminiSession = null;
      return {
        sendAudio: () => {},
        updateSettings: () => {},
        close,
      };
    }

    onEvent({ type: 'connected' });

    geminiSession.sendClientContent({
      turns: [
        {
          role: 'user',
          parts: [{ text: buildStartTaskText(settings) }],
        },
      ],
      turnComplete: true,
    });
  } catch (err) {
    if (!setupErrorSent) {
      onEvent({ type: 'error', message: formatGeminiLiveError(err) });
    }
    throw err;
  }

  return {
    sendAudio: (base64Pcm16k: string) => {
      if (!geminiSession || isClosing) return;
      geminiSession.sendRealtimeInput({
        audio: {
          data: base64Pcm16k,
          mimeType: 'audio/pcm;rate=16000',
        },
      });
    },
    updateSettings: (nextSettings: AppSettings) => {
      if (!geminiSession || isClosing) return;
      const updated = validateSettings(nextSettings);
      const updatedInstruction = buildSystemInstruction(updated);
      try {
        geminiSession.sendContextUpdate({
          systemInstruction: updatedInstruction,
        });
      } catch {
        try {
          geminiSession.sendClientContent({
            turns: [
              {
                role: 'user',
                parts: [{ text: buildSettingsUpdateFallbackText(updated) }],
              },
            ],
            turnComplete: false,
          });
        } catch {
          // ignore update failure
        }
      }
    },
    close,
  };
}
