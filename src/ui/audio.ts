export type SoundCue = "place" | "start" | "pause" | "clear" | "fail";

interface Tone {
  startFrequency: number;
  endFrequency: number;
  duration: number;
  waveform: OscillatorType;
}

const TONES: Record<SoundCue, Tone> = {
  place: {
    startFrequency: 560,
    endFrequency: 820,
    duration: 0.09,
    waveform: "sine",
  },
  start: {
    startFrequency: 360,
    endFrequency: 720,
    duration: 0.18,
    waveform: "triangle",
  },
  pause: {
    startFrequency: 620,
    endFrequency: 380,
    duration: 0.14,
    waveform: "triangle",
  },
  clear: {
    startFrequency: 660,
    endFrequency: 990,
    duration: 0.3,
    waveform: "sine",
  },
  fail: {
    startFrequency: 330,
    endFrequency: 180,
    duration: 0.24,
    waveform: "triangle",
  },
};

export class AudioFeedback {
  private context: AudioContext | undefined;
  enabled = false;

  async toggle(): Promise<boolean> {
    if (this.enabled) {
      this.enabled = false;
      return false;
    }

    if (!window.AudioContext) {
      throw new Error("このブラウザーは Web Audio に対応していません。");
    }

    this.context ??= new AudioContext();
    if (this.context.state !== "running") {
      await this.context.resume();
    }
    this.enabled = true;
    return true;
  }

  play(cue: SoundCue): void {
    if (!this.enabled || !this.context || this.context.state !== "running") {
      return;
    }

    const tone = TONES[cue];
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = tone.waveform;
    oscillator.frequency.setValueAtTime(tone.startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(
      tone.endFrequency,
      now + tone.duration,
    );
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.duration);
    oscillator.connect(gain);
    gain.connect(this.context.destination);
    oscillator.start(now);
    oscillator.stop(now + tone.duration);
  }
}
