import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { CameraCapture } from './camera-capture';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('camera access', () => {
  it('requests a camera without audio and releases it on exit', async () => {
    vi.stubGlobal('isSecureContext', true);
    const stop = vi.fn();
    const stream = { getTracks: () => [{ stop }] };
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { unmount, container } = render(<CameraCapture phase="before" onCapture={vi.fn()} onCancel={vi.fn()} />);
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false })));
    await waitFor(() => expect(container.querySelector('video')?.srcObject).toBe(stream));
    expect(container.querySelector('input[type=file]')).toBeNull();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('explains denied access without providing a gallery-upload fallback', async () => {
    vi.stubGlobal('isSecureContext', true);
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: {
      getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
    } });
    const { container } = render(<CameraCapture phase="after" onCapture={vi.fn()} onCancel={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/allow the camera/i);
    expect(screen.getByRole('button', { name: 'Take after photo' })).toBeDisabled();
    expect(container.querySelector('input[type=file]')).toBeNull();
  });
});
