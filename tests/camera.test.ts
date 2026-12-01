import { afterEach, describe, expect, it, vi } from 'vitest';
import { CameraController } from '../src/camera';

function makeFakeStream() {
  const track = { stop: vi.fn() };
  const stream = {
    active: true,
    getTracks: () => [track],
  } as unknown as MediaStream;
  return { stream, track };
}

function makeFakeVideo() {
  const video = document.createElement('video');
  Object.defineProperty(video, 'readyState', { value: 2, configurable: true });
  video.play = vi.fn(async () => {});
  return video;
}

describe('CameraController concurrency & track cleanup', () => {
  const originalMediaDevices = navigator.mediaDevices;

  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      value: originalMediaDevices,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it('immediately stops tracks of a pending getUserMedia stream if stop() was called mid-connect', async () => {
    let resolveGum!: (stream: MediaStream) => void;
    const gumPromise = new Promise<MediaStream>((resolve) => {
      resolveGum = resolve;
    });

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia: vi.fn(() => gumPromise) },
      configurable: true,
    });

    const controller = new CameraController();
    const video = makeFakeVideo();

    const startPromise = controller.start(video, 'user');
    controller.stop(video);

    const { stream, track } = makeFakeStream();
    resolveGum(stream);
    await startPromise;

    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(controller.isActive()).toBe(false);
    expect(video.srcObject).toBeNull();
  });

  it('stops the superseded stream when a newer start() call overtakes an older getUserMedia()', async () => {
    let resolveFirst!: (stream: MediaStream) => void;
    let resolveSecond!: (stream: MediaStream) => void;
    const firstPromise = new Promise<MediaStream>((r) => {
      resolveFirst = r;
    });
    const secondPromise = new Promise<MediaStream>((r) => {
      resolveSecond = r;
    });

    const getUserMedia = vi
      .fn()
      .mockReturnValueOnce(firstPromise)
      .mockReturnValueOnce(secondPromise);

    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    });

    const controller = new CameraController();
    const video = makeFakeVideo();

    const p1 = controller.start(video, 'user');
    const p2 = controller.start(video, 'environment');

    const second = makeFakeStream();
    resolveSecond(second.stream);
    await p2;

    const first = makeFakeStream();
    resolveFirst(first.stream);
    await p1;

    expect(first.track.stop).toHaveBeenCalledTimes(1);
    expect(second.track.stop).not.toHaveBeenCalled();
    expect(video.srcObject).toBe(second.stream);
  });
});
