'use client';

import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useClinicalClient } from '@/lib/clinical-client-fetch';
import type { ExerciseProvider } from '@/lib/exercise-analysis';
import type { ExerciseInput } from '@/lib/exercise-inputs';
import { elbowSample, exerciseSample, seatedKneeSample } from '@/lib/exercise-sample';
import { createAudioCoach } from '@/lib/pose/audio-coach';
import {
  analyzeExerciseDiagnostics,
  exerciseCatalog,
  type ExerciseErrorCode,
  type FormMetrics,
} from '@/lib/pose/diagnostics';
import {
  createPoseTracker,
  type BiomechanicsSummary,
  type FormWarning,
  type MeasuredCycle,
  type PoseMovement,
} from '@/lib/pose/engine';
import { drawPoseOverlay } from '@/lib/pose/overlay';
import { sampleRecordedFrames } from '@/lib/pose/recorded-frames';
import { ExerciseAnalysisPanel } from './exercise-analysis-panel';
import { ExerciseVideoUpload } from './exercise-video-upload';
import styles from './exercise-client.module.css';
import { useT } from '@/components/language';
import { numberFormat } from '@/lib/format';

type Source = 'live_camera' | 'uploaded_video';
type Framing = 'positioning' | 'waitingForStart' | 'ready' | 'lost';
type Tracker = ReturnType<typeof createPoseTracker>;
type Measurement = ReturnType<Tracker['result']>;

type Capture = {
  source: Source;
  video: HTMLVideoElement;
  tracker: Tracker;
  controller: AbortController;
  landmarker?: PoseLandmarker;
  stream?: MediaStream;
  objectUrl?: string;
  fileSha256: string | null;
  videoBlob: Blob | null;
  lastTimestampMs: number;
  cancelFrame?: () => void;
  removeListeners?: () => void;
};

type Screen =
  | { phase: 'idle' }
  | { phase: 'starting' | 'retake'; message: string }
  | {
      phase: 'running';
      source: Source;
      framing: Framing | null;
      currentAngle: number | null;
      validReps: number;
      shallowReps: number;
      formWarning: FormWarning | null;
    }
  | {
      phase: 'result';
      source: Source;
      measurement: Measurement;
      cycles: MeasuredCycle[];
      feedback: ReturnType<Tracker['feedback']>;
      biomechanics: BiomechanicsSummary;
      fileSha256: string | null;
      videoBlob: Blob | null;
      durationSec: number;
    };

type KeyframeObservationView = {
  cycleNumber: number;
  timeRangeLabel: string;
  visibility: string;
  sourceMode: string;
  observationUz: string;
  uncertaintyNoteUz: string;
  possibleCausesUz: string[];
};

type Report = 'measurement' | 'manual' | 'pain';
type SaveStatus = {
  state: 'saving' | 'saved' | 'error';
  report: Report;
  message: string;
  attemptId?: string;
  sample?: boolean;
};

const maxVideoBytes = 50_000_000;
const minimumFrameIntervalMs = 80;
const framingLostDelayMs = 600;
const longestFrameSide = 384;
const sourceLabel: Record<Source, string> = {
  live_camera: 'Jonli kamera',
  uploaded_video: 'Yuklangan video',
};

const warningLabels: Record<FormWarning, string> = {
  trunk_lean: 'Gavdani tik tuting',
  elbow_drift: 'Tirsakni tanaga yaqin tuting',
  shoulder_asymmetry: 'Yelkani tekis tuting',
};

const errorCodeLabels: Record<ExerciseErrorCode, string> = {
  pain_reported: 'Og‘riq',
  shallow_range: 'Chala amplituda',
  too_fast: 'Juda tez',
  too_slow: 'Sekin sur’at',
  interrupted_tracking: 'Kadr uzilishi',
  below_target_reps: 'Kam takror',
  similar_motion: 'O‘xshash harakat',
  trunk_lean: 'Gavda og‘ishi',
  elbow_drift: 'Tirsak siljishi',
  shoulder_asymmetry: 'Yelka og‘ishi',
  tempo_irregular: 'Notekis marom',
};

function stopTracks(stream?: MediaStream) {
  stream?.getTracks().forEach((track) => track.stop());
}

function releaseCapture(capture: Capture | null) {
  if (!capture) return;
  const { video, objectUrl } = capture;
  capture.controller.abort();
  capture.cancelFrame?.();
  capture.removeListeners?.();
  stopTracks(capture.stream);
  video.pause();
  video.srcObject = null;
  if (objectUrl) {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
  capture.landmarker?.close();
}

async function loadLandmarker() {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks('/models/wasm');
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

async function sha256(file: Blob): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function nextVideoFrame(video: HTMLVideoElement, process: (timeSeconds: number) => void): () => void {
  if (typeof video.requestVideoFrameCallback === 'function') {
    const id = video.requestVideoFrameCallback((_, metadata) => process(metadata.mediaTime));
    return () => video.cancelVideoFrameCallback(id);
  }
  const id = requestAnimationFrame(() => process(video.currentTime));
  return () => cancelAnimationFrame(id);
}

function saveMessage(body: unknown, ok: boolean, report: Report): SaveStatus {
  if (typeof body === 'object' && body !== null && 'status' in body) {
    if (ok && (body.status === 'saved' || body.status === 'already_saved') && 'level' in body && (
      body.level === 0 || body.level === 1 || body.level === 2 || body.level === 3 || body.level === 4
    )) {
      const sample = 'sample' in body && body.sample === true;
      const saved = sample ? 'Namuna qaydi saqlandi' : report === 'pain' ? 'Og‘riq xabari saqlandi' : 'Mashq qaydi saqlandi';
      const label = body.status === 'already_saved' ? 'Qayd avval saqlangan' : saved;
      const retry = !sample && 'primary' in body && body.primary === false && report !== 'pain' ? ' · Qayta urinish' : '';
      const similar = 'similarMotion' in body && body.similarMotion === true ? ' · O‘xshash harakat tekshiriladi' : '';
      const attemptId = 'id' in body && typeof body.id === 'string' ? body.id : undefined;
      return { state: 'saved', report, message: `${label} · L${body.level}${retry}${similar}.`, attemptId, sample };
    }
    if (body.status === 'duplicate') {
      return { state: 'error', report, message: 'Bu video oldin qayd etilgan. Boshqa video tanlang.' };
    }
    if (body.status === 'retake') {
      return { state: 'error', report, message: 'O‘lchov yetarli emas. Qayta urinib ko‘ring yoki qo‘lda qayd eting.' };
    }
    if (body.status === 'invalid') {
      return { state: 'error', report, message: 'Qayd qabul qilinmadi. Sahifani yangilang va qayta urinib ko‘ring.' };
    }
  }
  return { state: 'error', report, message: 'Qayd saqlanganini tekshirib bo‘lmadi. Qayta urinib ko‘ring.' };
}

function averageCycleDurationSeconds(cycles: readonly MeasuredCycle[]): number | null {
  if (cycles.length === 0) return null;
  const totalMs = cycles.reduce((sum, cycle) => sum + Math.max(0, cycle.toMs - cycle.fromMs), 0);
  return totalMs / cycles.length / 1000;
}

function toFormMetrics(bio: BiomechanicsSummary): FormMetrics {
  return {
    trunkLeanMaxDeg: bio.trunkLeanMaxDeg,
    elbowDriftMaxDeg: bio.elbowDriftMaxDeg,
    shoulderTiltMaxDeg: bio.shoulderTiltMaxDeg,
    compensationCycles: bio.compensationCycles,
    tempoSpreadSeconds: bio.tempoSpreadSeconds,
  };
}

async function extractCycleKeyframes(
  videoBlob: Blob,
  fromMs: number,
  toMs: number,
): Promise<{ timestampMs: number; mimeType: 'image/jpeg'; dataBase64: string }[]> {
  const url = URL.createObjectURL(videoBlob);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Video load failed'));
    });
    const width = Math.min(384, Math.max(160, video.videoWidth || 320));
    const height = Math.max(120, Math.round((width * (video.videoHeight || 240)) / (video.videoWidth || 320)));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    const startMs = Math.max(0, fromMs);
    const endMs = Math.max(startMs + 200, toMs);
    const midMs = Math.round((startMs + endMs) / 2);
    const points = [startMs, midMs, endMs];
    const frames: { timestampMs: number; mimeType: 'image/jpeg'; dataBase64: string }[] = [];

    for (const ms of points) {
      video.currentTime = Math.min(ms / 1000, Math.max(0, (video.duration || endMs / 1000) - 0.05));
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        window.setTimeout(resolve, 350);
      });
      ctx.drawImage(video, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
      const base64 = dataUrl.split(',')[1] ?? '';
      if (base64.length >= 4) {
        frames.push({ timestampMs: ms, mimeType: 'image/jpeg', dataBase64: base64 });
      }
    }
    return frames;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export function ExerciseClient({
  targetAngle,
  targetReps = 5,
  maxShallow = 1,
  painColor = 'yellow',
  preview = false,
  analysisProviders = [],
  movement = 'chair_stand',
  isDemo = true,
}: {
  targetAngle: number;
  targetReps?: number;
  maxShallow?: number;
  painColor?: 'yellow' | 'red';
  preview?: boolean;
  analysisProviders?: readonly ExerciseProvider[];
  movement?: PoseMovement;
  isDemo?: boolean;
}) {
  const t = useT();
  const client = useClinicalClient();
  const useClinicalApi = !isDemo || client.bearerToken !== null;
  const copy = exerciseCatalog[movement];
  const analysisProvider = analysisProviders.find((provider) => provider !== 'gemini');
  const example =
    movement === 'elbow_bend'
      ? elbowSample
      : movement === 'chair_stand'
        ? exerciseSample
        : movement === 'seated_knee_ext'
          ? seatedKneeSample
          : null;
  const isCdcSampleButton = movement === 'chair_stand' || movement === 'elbow_bend';

  const framingMessage: Record<Framing, string> = {
    positioning: t(`Kameraga yon tomoningizni tuting. ${copy.pointsLabel} kadrga sig‘sin.`),
    waitingForStart: t(`Tayanch nuqtalar ko‘rinyapti. Sanoqni boshlash uchun ${copy.startCue}.`),
    ready: t(`Sanoq tayyor. ${copy.cycleCue}`),
    lost: t(`Tayanch nuqtalar yo‘qoldi. Kadrga qaytib, ${copy.startCue}.`),
  };
  const [screen, setScreen] = useState<Screen>({ phase: 'idle' });
  const [confirmed, setConfirmed] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus | null>(null);
  const [reviewingSample, setReviewingSample] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [keyframeStatus, setKeyframeStatus] = useState<
    | { status: 'idle' }
    | { status: 'loading'; cycleIndex: number }
    | { status: 'error'; message: string }
    | { status: 'ready'; observation: KeyframeObservationView }
  >({ status: 'idle' });

  const audioRef = useRef<ReturnType<typeof createAudioCoach> | null>(null);
  const audioEnabledRef = useRef(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const activeCapture = useRef<Capture | null>(null);
  const request = useRef<{ controller: AbortController; report: Report } | null>(null);
  const videoAlternative = preview ? t('Namuna yoki video tanlang.') : t('Video tanlang yoki takrorlarni qo‘lda kiriting.');

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
    if (!audioEnabled) audioRef.current?.stop();
  }, [audioEnabled]);

  useEffect(() => () => {
    const capture = activeCapture.current;
    activeCapture.current = null;
    request.current?.controller.abort();
    request.current = null;
    audioRef.current?.stop();
    releaseCapture(capture);
  }, []);

  function announce(text: string, tone: 'ready' | 'rep' | 'warn' | 'done') {
    if (!audioEnabledRef.current) return;
    audioRef.current ??= createAudioCoach();
    audioRef.current.speak(text, tone);
  }

  function takeCapture() {
    const capture = activeCapture.current;
    activeCapture.current = null;
    releaseCapture(capture);
    const overlay = overlayRef.current;
    if (overlay) overlay.getContext('2d')?.clearRect(0, 0, overlay.width, overlay.height);
    const frameCanvas = videoCanvasRef.current;
    if (frameCanvas) frameCanvas.getContext('2d')?.clearRect(0, 0, frameCanvas.width, frameCanvas.height);
    return capture;
  }

  function fallback(capture: Capture, message: string) {
    if (activeCapture.current !== capture) return;
    takeCapture();
    setScreen({ phase: 'retake', message });
  }

  function finish(capture: Capture) {
    if (activeCapture.current !== capture) return;
    const { tracker, source, fileSha256, videoBlob, lastTimestampMs } = capture;
    const measurement = tracker.result();
    const cycles = tracker.cycles();
    const feedback = tracker.feedback();
    const biomechanics = tracker.biomechanics();
    const durationSec = Math.max(1, Math.round((lastTimestampMs || cycles.at(-1)?.toMs || 1000) / 1000));
    takeCapture();
    if (measurement.analyzedFrames < 5 || measurement.minAngle === null || measurement.confidence === null || measurement.confidence < 0.75) {
      setScreen({
        phase: 'retake',
        message: preview
          ? t('Tayanch nuqtalar yetarli ko‘rinmadi. Kadrni to‘g‘rilab qayta urinib ko‘ring.')
          : t('Tayanch nuqtalar yetarli ko‘rinmadi. Qayta urinib ko‘ring yoki takrorlarni qo‘lda kiriting.'),
      });
      return;
    }
    announce(`${measurement.validReps} ta to‘liq harakat yakunlandi.`, 'done');
    setScreen({ phase: 'result', source, measurement, cycles, feedback, biomechanics, fileSha256, videoBlob, durationSec });
  }

  function begin(source: Source, message: string): Capture | null {
    if (!videoRef.current || activeCapture.current || request.current) return null;
    const tracker = createPoseTracker({ targetAngle, movement, liveCamera: source === 'live_camera' });
    const capture: Capture = {
      source,
      video: videoRef.current,
      tracker,
      controller: new AbortController(),
      fileSha256: null,
      videoBlob: null,
      lastTimestampMs: 0,
    };
    activeCapture.current = capture;
    setKeyframeStatus({ status: 'idle' });
    setConfirmed(false);
    setSaveStatus(null);
    setReviewingSample(false);
    setScreen({ phase: 'starting', message });
    return capture;
  }

  async function processCapture(capture: Capture, file?: Blob) {
    const { video, source, tracker } = capture;
    const landmarker = await loadLandmarker();
    if (activeCapture.current !== capture) {
      landmarker.close();
      return;
    }
    capture.landmarker = landmarker;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Video frame canvas unavailable');

    let framing: Framing | null = source === 'live_camera' ? 'positioning' : null;
    let lastTrackedTimestamp = -Infinity;
    let lastValid = 0;
    let lastShallow = 0;
    let lastFraming: Framing | null = framing;
    let lastWarning: FormWarning | null = null;
    let lastWarningVoiceMs = -Infinity;

    const analyze = (timestampMs: number, frameWidth: number, frameHeight: number, draw: (width: number, height: number) => void) => {
      if (!frameWidth || !frameHeight) return;
      if (timestampMs > capture.lastTimestampMs) capture.lastTimestampMs = timestampMs;
      const scale = Math.min(1, longestFrameSide / Math.max(frameWidth, frameHeight));
      const width = Math.max(1, Math.round(frameWidth * scale));
      const height = Math.max(1, Math.round(frameHeight * scale));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      draw(width, height);
      const { landmarks } = landmarker.detectForVideo(canvas, timestampMs);
      const trackedFrame = tracker.update(landmarks[0] ?? [], { width, height, timestampMs });
      if (source === 'uploaded_video' && videoCanvasRef.current) {
        const frameCanvas = videoCanvasRef.current;
        if (frameCanvas.width !== width) frameCanvas.width = width;
        if (frameCanvas.height !== height) frameCanvas.height = height;
        frameCanvas.getContext('2d')?.drawImage(canvas, 0, 0, width, height);
      }
      if (overlayRef.current) {
        drawPoseOverlay(overlayRef.current, width, height, trackedFrame?.joints ?? [], {
          angle: trackedFrame?.angle,
          targetAngle,
          direction: copy.direction,
          warning: trackedFrame?.formWarning,
          torsoJoints: trackedFrame?.torsoJoints,
        });
      }
      if (framing !== null) {
        if (tracker.isTracking()) {
          framing = tracker.feedback().ready ? 'ready' : 'waitingForStart';
          lastTrackedTimestamp = timestampMs;
        } else if (lastTrackedTimestamp !== -Infinity && timestampMs - lastTrackedTimestamp >= framingLostDelayMs) {
          framing = 'lost';
        }
      }
      const { validReps, shallowReps } = tracker.result();
      const formWarning = trackedFrame?.formWarning ?? null;
      if (source === 'live_camera') {
        if (framing !== lastFraming) {
          if (framing === 'ready') announce('Sanoq tayyor', 'ready');
          else if (framing === 'lost') announce('Kadrga qayting', 'warn');
          lastFraming = framing;
        }
        if (validReps > lastValid) {
          announce(`${validReps}`, 'rep');
          lastValid = validReps;
        } else if (shallowReps > lastShallow) {
          announce('Chuqurroq bajaring', 'warn');
          lastShallow = shallowReps;
        } else if (formWarning && formWarning !== lastWarning && timestampMs - lastWarningVoiceMs >= 4000) {
          announce(warningLabels[formWarning], 'warn');
          lastWarningVoiceMs = timestampMs;
        }
        lastWarning = formWarning;
      }
      const currentFraming = framing;
      const currentAngle = trackedFrame ? Math.round(trackedFrame.angle / 5) * 5 : null;
      setScreen((current) => current.phase === 'running' && (
        currentFraming !== current.framing || currentAngle !== current.currentAngle ||
        validReps !== current.validReps || shallowReps !== current.shallowReps ||
        formWarning !== current.formWarning
      ) ? { phase: 'running', source, framing: currentFraming, currentAngle, validReps, shallowReps, formWarning } : current);
    };
    const analyzeVideo = (timestampMs: number) => analyze(timestampMs, video.videoWidth, video.videoHeight,
      (width, height) => context.drawImage(video, 0, 0, width, height));
    setScreen({ phase: 'running', source, framing, currentAngle: null, validReps: 0, shallowReps: 0, formWarning: null });

    if (file) {
      const signal = capture.controller.signal;
      let decoded = false;
      if (typeof VideoDecoder !== 'undefined') {
        const decoder = await import('@/lib/pose/sequential-frames').catch(() => null);
        signal.throwIfAborted();
        if (decoder) {
          decoded = await decoder.sampleSequentialFrames(file, minimumFrameIntervalMs, signal, (frame) => {
            analyze(frame.timestampMs, frame.width, frame.height, (width, height) => frame.draw(context, width, height));
          });
        }
      }
      if (!decoded) await sampleRecordedFrames(video, minimumFrameIntervalMs, signal, analyzeVideo);
      finish(capture);
      return;
    }

    const onEnded = () => finish(capture);
    const onError = () => fallback(capture, t('Video o‘qilmadi. Qayta urinib ko‘ring yoki takrorlarni qo‘lda kiriting.'));
    video.addEventListener('ended', onEnded);
    video.addEventListener('error', onError);
    capture.removeListeners = () => {
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('error', onError);
    };
    await video.play();
    if (activeCapture.current !== capture) return;

    let previousTimestamp = -Infinity;
    function onFrame(timeSeconds: number) {
      if (activeCapture.current !== capture) return;
      const timestampMs = Math.round(timeSeconds * 1000);
      if (timestampMs - previousTimestamp >= minimumFrameIntervalMs) {
        previousTimestamp = timestampMs;
        try {
          analyzeVideo(timestampMs);
        } catch {
          fallback(capture, t('Kadrlarni tahlil qilib bo‘lmadi. Qayta urinib ko‘ring yoki takrorlarni qo‘lda kiriting.'));
          return;
        }
      }
      capture.cancelFrame = nextVideoFrame(video, onFrame);
    }
    capture.cancelFrame = nextVideoFrame(video, onFrame);
  }

  async function startCamera() {
    const capture = begin('live_camera', t('Kamera ruxsati kutilmoqda…'));
    if (!capture) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      fallback(capture, t(`Bu brauzerda kamera ochilmadi. ${videoAlternative}`));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'user' } },
      });
      if (activeCapture.current !== capture) {
        stopTracks(stream);
        return;
      }
      capture.stream = stream;
      capture.video.srcObject = stream;
      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        fallback(capture, t('Kamera to‘xtadi. Qayta urinib ko‘ring yoki takrorlarni qo‘lda kiriting.'));
      }, { once: true }));
      setScreen({ phase: 'starting', message: t('Mashq modeli yuklanmoqda…') });
    } catch (error) {
      const denied = error instanceof DOMException && error.name === 'NotAllowedError';
      fallback(capture, `${denied ? t('Kameraga ruxsat berilmadi.') : t('Kamera ochilmadi.')} ${videoAlternative}`);
      return;
    }

    try {
      await processCapture(capture);
    } catch {
      fallback(capture, t(`Kamera tahlili ishga tushmadi. ${videoAlternative}`));
    }
  }

  async function analyzeLocalVideo(capture: Capture, file: Blob) {
    if (activeCapture.current !== capture) return;
    capture.videoBlob = file;
    capture.fileSha256 = await sha256(file);
    if (activeCapture.current !== capture) return;
    capture.objectUrl = URL.createObjectURL(file);
    capture.video.src = capture.objectUrl;
    await processCapture(capture, file);
  }

  async function selectVideo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (file.size === 0 || file.size > maxVideoBytes) {
      setSaveStatus(null);
      setScreen({ phase: 'retake', message: t('Hajmi 50 MB gacha bo‘lgan video tanlang.') });
      return;
    }

    const capture = begin('uploaded_video', t('Video tahlilga tayyorlanmoqda…'));
    if (!capture) return;
    try {
      await analyzeLocalVideo(capture, file);
    } catch {
      fallback(capture, t('Videoni tahlil qilib bo‘lmadi. Boshqa video tanlang yoki takrorlarni qo‘lda kiriting.'));
    }
  }

  async function playSample() {
    if (!example) return;
    const capture = begin('uploaded_video', t('Namuna videosi tayyorlanmoqda…'));
    if (!capture) return;
    setReviewingSample(true);
    try {
      const response = await fetch(example.path, { signal: capture.controller.signal });
      if (!response.ok) throw new Error('Demo video is unavailable');
      await analyzeLocalVideo(capture, await response.blob());
    } catch {
      fallback(capture, t('Namuna videosini ochib bo‘lmadi. Qurilmangizdan video tanlang.'));
    }
  }

  async function submit(input: ExerciseInput, report: Report) {
    if (request.current && (report !== 'pain' || request.current.report === 'pain')) return;
    request.current?.controller.abort();
    const controller = new AbortController();
    request.current = { controller, report };
    setSaveStatus({ state: 'saving', report, message: t('Yuborilmoqda…') });
    const endpoint = useClinicalApi ? '/api/clinical/exercise' : '/api/demo/exercise';
    try {
      const response = await client.fetchJson(endpoint, {
        method: 'POST',
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      const body: unknown = await response.json();
      if (request.current?.controller === controller) {
        const nextStatus = saveMessage(body, response.ok, report);
        setSaveStatus(nextStatus);
        if (nextStatus.state === 'saved') {
          client.hapticNotify('success');
          if (client.bearerToken) client.refresh();
        } else {
          client.hapticNotify('error');
        }
      }
    } catch {
      if (request.current?.controller === controller) {
        client.hapticNotify('error');
        setSaveStatus(saveMessage(null, false, report));
      }
    } finally {
      if (request.current?.controller === controller) request.current = null;
    }
  }

  function saveMeasurement() {
    if (screen.phase !== 'result') return;
    const { source, measurement, cycles, feedback, biomechanics, fileSha256 } = screen;
    const avgCycleSeconds = averageCycleDurationSeconds(cycles);
    const metrics = {
      movement,
      ...measurement,
      motionSignature: measurement.motionSignature && [...measurement.motionSignature],
      avgCycleSeconds,
      interruptedCycles: feedback.interruptedCycles,
      incompleteCycles: feedback.incompleteCycles,
      formMetrics: toFormMetrics(biomechanics),
    };
    if (source === 'live_camera') {
      void submit({ ...metrics, source, fileSha256: null, patientConfirmed: true }, 'measurement');
    } else if (confirmed && fileSha256) {
      void submit({ ...metrics, source, fileSha256, patientConfirmed: true }, 'measurement');
    }
  }

  async function requestKeyframeAiReview(cycle: MeasuredCycle, cycleIndex: number) {
    if (screen.phase !== 'result' || !screen.videoBlob) return;
    setKeyframeStatus({ status: 'loading', cycleIndex });
    try {
      const keyframes = await extractCycleKeyframes(screen.videoBlob, cycle.fromMs, cycle.toMs);
      if (keyframes.length < 3) {
        setKeyframeStatus({ status: 'error', message: t('Sikl kadrlari ajratilmadi.') });
        return;
      }
      const attemptId =
        saveStatus?.state === 'saved' && saveStatus.report === 'measurement' && saveStatus.attemptId
          ? saveStatus.attemptId
          : undefined;

      const response = await client.fetchJson('/api/clinical/exercise/keyframe-review', {
        method: 'POST',
        body: JSON.stringify({
          ...(attemptId ? { attemptId } : {}),
          movement,
          cycleIndex,
          fromMs: Math.round(cycle.fromMs),
          toMs: Math.round(cycle.toMs),
          severity: cycle.reachesTarget ? 'ok' : 'yellow',
          peakAngleDeg: cycle.minAngle,
          targetAngle,
          errorCodes: cycle.reachesTarget ? [] : ['shallow_range'],
          keyframes,
        }),
      });
      if (!response.ok) {
        setKeyframeStatus({ status: 'error', message: t('Kadr kuzatuvi xizmati hozircha javob bermadi.') });
        return;
      }
      const observation = (await response.json()) as KeyframeObservationView;
      setKeyframeStatus({ status: 'ready', observation });
    } catch {
      setKeyframeStatus({ status: 'error', message: t('Kadr tahlilida xatolik yuz berdi.') });
    }
  }

  function reportPain(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    takeCapture();
    setScreen({ phase: 'idle' });
    void submit({ source: 'self_report', reason: 'pain', movement }, 'pain');
  }

  function saveManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('reps');
    if (typeof value !== 'string' || !/^\d{1,3}$/.test(value)) return;
    void submit({ source: 'self_report', reason: 'manual', reps: Number(value), movement }, 'manual');
  }

  const capturing = screen.phase === 'starting' || screen.phase === 'running';
  const saving = saveStatus?.state === 'saving';
  const sample = screen.phase === 'result' && example !== null && screen.fileSha256 === example.sha256;
  const poseCycles = sample ? screen.cycles : undefined;
  const showVideo = capturing;
  const showVideoCanvas = screen.phase === 'running' && screen.source === 'uploaded_video';
  const diagnostics = screen.phase === 'result' ? analyzeExerciseDiagnostics({
    movement,
    reason: 'measured',
    targetAngle,
    targetReps,
    maxShallow,
    painColor,
    validReps: screen.measurement.validReps,
    shallowReps: screen.measurement.shallowReps,
    minAngle: screen.measurement.minAngle,
    avgCycleSeconds: averageCycleDurationSeconds(screen.cycles),
    interruptedCycles: screen.feedback.interruptedCycles,
    incompleteCycles: screen.feedback.incompleteCycles,
    sample,
    formMetrics: toFormMetrics(screen.biomechanics),
  }) : null;

  function angleProgressPercent(currentAngle: number) {
    if (copy.direction === 'extend') {
      return Math.min(100, Math.max(8, Math.round((currentAngle / Math.max(1, targetAngle)) * 100)));
    }
    return Math.min(100, Math.max(8, Math.round(((180 - currentAngle) / Math.max(1, 180 - targetAngle)) * 100)));
  }

  const flaggedCycleEntry = screen.phase === 'result'
    ? screen.cycles.map((c, idx) => ({ cycle: c, idx })).find(({ cycle }) => !cycle.reachesTarget) ??
      (screen.cycles[0] ? { cycle: screen.cycles[0], idx: 0 } : null)
    : null;

  return (
    <div className={styles.exercise}>
      <p>{t(`${copy.pointsLabel} kadrda bir tomondan ko‘rinsin. Video qurilmangizda qoladi.`)}</p>
      {example ? (
        <div className={styles.sample}>
          <div>
            <strong>{t('Avval tayyor video bilan sinang')}</strong>
            <p>{t('Namuna uchun kamera va kirish talab qilinmaydi.')}</p>
          </div>
          <button className={styles.primary} type="button" disabled={capturing || saving} onClick={playSample}>
            {isCdcSampleButton ? t('CDC namunasini sinash') : t('Tayyor namunani sinash')}
          </button>
          <p>
            {movement === 'elbow_bend'
              ? t('CDC videosidan qirqilgan klip.')
              : movement === 'seated_knee_ext'
                ? t('James City County Fitness in 5 o‘tirib oyoq tekislash klipi.')
                : t('Oldindan yozilgan klip.')}{' '}
            {preview ? t('Mashq natijasi faqat shu sahifada ko‘rinadi.') : t('Namuna kunlik asosiy urinishga kirmaydi.')}{' '}
            <a href={example.source}>{t('Video manbasi')}</a>
          </p>
        </div>
      ) : (
        <p className={styles.notice}>
          {t('Bu mashq uchun alohida ochiq CDC klipi biriktirilmagan. Jonli kamera (L3) yoki qurilmangizdagi video (L2) orqali texnika tahlilini sinang.')}
        </p>
      )}
      <div className={styles.actions}>
        {!capturing ? (
          <button className={styles.primary} type="button" disabled={saving} onClick={startCamera}>{t('Kamerani boshlash')}</button>
        ) : (
          <button className={styles.primary} type="button" onClick={() => {
            if (screen.phase === 'running' && activeCapture.current?.source === 'live_camera') finish(activeCapture.current);
            else {
              takeCapture();
              setScreen({ phase: 'idle' });
              setReviewingSample(false);
            }
          }}>{t('To‘xtatish')}</button>
        )}
        <button
          type="button"
          className="switch-chip"
          aria-pressed={audioEnabled}
          onClick={() => setAudioEnabled((prev) => !prev)}
        >
          {t(`Ovozli murabbiy · ${audioEnabled ? t('Yoqilgan') : t('O‘chirilgan')}`)}
        </button>
        <button type="button" className="switch-chip" disabled={!audioEnabled} onClick={() => announce('Sanoq tayyor', 'ready')}>
          {t('Ovozni sinash')}
        </button>
        {!preview && (
          <form onSubmit={reportPain} aria-label={t('Og‘riq haqida xabar')}>
            <button className={styles.pain} type="submit" disabled={saving && saveStatus.report === 'pain'}>{t('Og‘riq bor')}</button>
          </form>
        )}
      </div>
      <p>{t('Ovoz yoqilganda jonli kamerada takrorlar aytiladi. Namuna video tez tahlil qilinadi va faqat yakunda ovozli xabar beriladi.')}</p>
      {screen.phase === 'starting' && <p role="status">{t(screen.message)}</p>}
      {screen.phase === 'retake' && <p className={styles.notice} role="status">{t(screen.message)}</p>}
      {screen.phase === 'running' && (
        <div className="angle-gauge">
          {screen.framing && <p role="status">{t(framingMessage[screen.framing])}</p>}
          <output className={styles.counter}>{t(`${sourceLabel[screen.source]} · To‘liq ${screen.validReps} · Chala ${screen.shallowReps}`)}</output>
          <span className={`status-pill ${screen.formWarning ? 'status-warn' : 'status-ok'}`}>
            {screen.formWarning ? t(warningLabels[screen.formWarning]) : t('Texnika: Me’yor')}
          </span>
          {screen.currentAngle !== null && (
            <>
              <p>{t(`${copy.jointLabel} burchagi taxminan ${screen.currentAngle}° · maqsad ${targetAngle}°`)}</p>
              <div className="progress-track" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{ width: `${angleProgressPercent(screen.currentAngle)}%` }}
                />
              </div>
            </>
          )}
        </div>
      )}
      <div className={styles.preview} hidden={!showVideo}>
        <video ref={videoRef} className={styles.video} width={640} height={480} muted playsInline preload="none" hidden={showVideoCanvas} aria-label={t('Mashq videosi')} />
        <canvas ref={videoCanvasRef} className={styles.video} width={640} height={480} hidden={!showVideoCanvas} aria-label={t('Mashq kadrlari')} />
        <canvas ref={overlayRef} className={styles.overlay} aria-hidden="true" />
      </div>
      <label className={styles.file} htmlFor="exercise-video">
        {t('Video tanlash (50 MB gacha)')}
        <input id="exercise-video" type="file" accept="video/*" disabled={capturing || saving} onChange={selectVideo} />
      </label>
      {screen.phase === 'result' && (
        <div className={styles.result}>
          <h2>{t('MediaPipe o‘lchovi')}</h2>
          {sample && <p>{movement === 'seated_knee_ext' ? t('Tayyor namuna videosi') : t('CDC namuna videosi')}</p>}
          <p className={styles.counter}>{t(`${sourceLabel[screen.source]} · To‘liq ${screen.measurement.validReps} · Chala ${screen.measurement.shallowReps}`)}</p>
          <p>
            {t(`${copy.direction === 'extend' ? t('Eng katta burchak') : t('Eng kichik burchak')} ${Math.round(screen.measurement.minAngle ?? 0)}° · O‘lchov ishonchi ${Math.round((screen.measurement.confidence ?? 0) * 100)}% · ${screen.measurement.analyzedFrames} kadr`)}
          </p>
          {diagnostics && (
            <div className={styles.notice} role="region" aria-label={t('Texnika va biomexanik tahlil')}>
              <div className="brief-header">
                <strong>{t(`Texnika bahosi: ${diagnostics.formScore}/100`)}</strong>
                <span
                  className={`status-pill ${
                    diagnostics.severity === 'red'
                      ? 'status-urgent'
                      : diagnostics.severity === 'yellow'
                        ? 'status-warn'
                        : 'status-ok'
                  }`}
                >
                  {diagnostics.severity === 'red'
                    ? t('Shifokor ko‘rigi')
                    : diagnostics.severity === 'yellow'
                      ? t('E’tibor')
                      : t('Yaxshi')}
                </span>
              </div>
              {diagnostics.errorCodes.length > 0 && (
                <p>
                  {t(diagnostics.errorCodes.map((code) => errorCodeLabels[code]).join(' · '))}
                </p>
              )}
              <p>{t(diagnostics.patientCoachingUz)}</p>
              {!sample && diagnostics.needsDoctorReview && (
                <p>{t('Yuborilgach, ushbu harakat tafsiloti shifokor navbatiga chiqadi.')}</p>
              )}
              <details>
                <summary>{t('Texnika izohini ko‘rish')}</summary>
                <p><strong>{t('Keyingi e’tibor:')}</strong> {t(diagnostics.focusCueUz)}</p>
                <p className={styles.modelName}>{t(`Shifokor uchun xulosa: ${t(diagnostics.doctorSummaryUz)}`)}</p>
              </details>
              <div className={styles.actions}>
                {!preview && screen.videoBlob && flaggedCycleEntry && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={keyframeStatus.status === 'loading'}
                    onClick={() => void requestKeyframeAiReview(flaggedCycleEntry.cycle, flaggedCycleEntry.idx)}
                  >
                    {keyframeStatus.status === 'loading' ? (
                      <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                    ) : (
                      <Sparkles data-icon="inline-start" aria-hidden="true" />
                    )}
                    <span>{t('Belgilangan sikl AI kuzatuvi')}</span>
                  </Button>
                )}
              </div>
              {!preview && screen.videoBlob && flaggedCycleEntry && (
                <p className={styles.modelName}>
                  {t('Bu tugma faqat shu takrordan olingan kadrlarni serverga va tashqi AI xizmatiga yuboradi. Videoning o‘zi yuborilmaydi.')}
                </p>
              )}
              {keyframeStatus.status === 'error' && <p role="status">{t(keyframeStatus.message)}</p>}
              {keyframeStatus.status === 'ready' && (
                <div className="mt-2 rounded-lg border border-border bg-card p-3 text-sm" role="region" aria-label={t('Kadr AI kuzatuvi')}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>
                      {t(`${keyframeStatus.observation.cycleNumber}-takror · ${keyframeStatus.observation.timeRangeLabel}`)}
                    </strong>
                    <Badge variant={keyframeStatus.observation.sourceMode === 'ai' ? 'ok' : 'secondary'}>
                      {keyframeStatus.observation.sourceMode === 'ai' ? t('AI kuzatuv') : t('Deterministik kuzatuv')}
                    </Badge>
                  </div>
                  <p className="mt-1">{t(keyframeStatus.observation.observationUz)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{t(keyframeStatus.observation.uncertaintyNoteUz)}</p>
                </div>
              )}
            </div>
          )}
          {screen.source === 'live_camera' && screen.feedback.interruptedCycles > 0 && (
            <p>{t(`Kuzatuv ${screen.feedback.interruptedCycles} ta harakat paytida uzildi. Tayanch nuqtalar kadrga sig‘ishini tekshiring.`)}</p>
          )}
          {screen.source === 'live_camera' && screen.feedback.incompleteCycles > 0 && (
            <p>{t(`${screen.feedback.incompleteCycles} ta harakatda ${copy.direction === 'extend' ? 'yozilish' : 'bukilish'} yoki boshlang‘ich holatga qaytish to‘liq qayd etilmadi.`)}</p>
          )}
          {screen.cycles.length > 0 && (
            <table className={styles.cycles}>
              <caption>{t(`Sikllar · ${copy.jointLabel.toLowerCase()} burchagi maqsadi ${targetAngle}°`)}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('Vaqt')}</th>
                  <th scope="col">{copy.direction === 'extend' ? t('Maks. burchak') : t('Min. burchak')}</th>
                  <th scope="col">{t('Natija')}</th>
                </tr>
              </thead>
              <tbody>
                {screen.cycles.map((cycle) => (
                  <tr key={cycle.fromMs}>
                    <td>{numberFormat.format(cycle.fromMs / 1000)}–{numberFormat.format(cycle.toMs / 1000)} s</td>
                    <td>{Math.round(cycle.minAngle)}°</td>
                    <td>{cycle.reachesTarget ? t('Maqsadga yetdi') : t('Maqsadga yetmadi')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!preview && screen.source === 'uploaded_video' && (
            <label className={styles.confirm}>
              <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.currentTarget.checked)} />
              {t('Videodagi mashq natijasini tasdiqlayman')}
            </label>
          )}
          {!preview && (
            <button
              className={styles.primary}
              type="button"
              onClick={saveMeasurement}
              disabled={
                saving ||
                (saveStatus?.state === 'saved' && saveStatus.report === 'measurement') ||
                (screen.source === 'uploaded_video' && !confirmed)
              }
            >
              {t('Natijani yuborish')}
            </button>
          )}
          {!preview &&
            saveStatus?.state === 'saved' &&
            saveStatus.report === 'measurement' &&
            saveStatus.attemptId &&
            !saveStatus.sample &&
            screen.videoBlob && (
              <ExerciseVideoUpload
                attemptId={saveStatus.attemptId}
                videoBlob={screen.videoBlob}
                durationSec={screen.durationSec}
              />
            )}
        </div>
      )}
      {reviewingSample && analysisProvider && <ExerciseAnalysisPanel provider={analysisProvider} poseCycles={poseCycles} />}
      {saveStatus && <p className={styles.notice} role="status">{t(saveStatus.message)}</p>}
      {!preview && (
        <details className={styles.manual} open={screen.phase === 'retake' || undefined}>
          <summary id="exercise-manual-heading">{t('Takrorni qo‘lda kiritish')}</summary>
          <form onSubmit={saveManual} className={styles.manualForm} aria-labelledby="exercise-manual-heading">
            <label htmlFor="exercise-reps">{t('Takrorlar soni')}</label>
            <input id="exercise-reps" name="reps" type="number" inputMode="numeric" min={0} max={999} step={1} required />
            <button className={styles.primary} type="submit" disabled={capturing || saving}>{t('Qo‘lda qayd yuborish')}</button>
          </form>
        </details>
      )}
    </div>
  );
}
