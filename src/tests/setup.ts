import '@testing-library/jest-dom';
import { vi } from 'vitest';

Object.defineProperty(window, 'speechSynthesis', {
  value: {
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: vi.fn().mockReturnValue([]),
  },
  writable: true,
});

Object.defineProperty(window, 'SpeechRecognition', {
  value: undefined,
  writable: true,
});

Object.defineProperty(window, 'webkitSpeechRecognition', {
  value: undefined,
  writable: true,
});
