import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CleanupClient } from './cleanup-client';
import { getDemoSnapshot } from '@/lib/demo-store';
import { emptyCleanupState, finishCleanup, loadCleanups, saveAfter, saveBefore } from '@/lib/local-cleanups';
import { celebrate } from './confetti';

vi.mock('./confetti', () => ({ celebrate: vi.fn() }));

vi.mock('@/lib/local-cleanups', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/local-cleanups')>(),
  loadCleanups: vi.fn(), saveBefore: vi.fn(), saveAfter: vi.fn(), finishCleanup: vi.fn(),
}));
vi.mock('./app-shell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock('./camera-capture', () => ({
  CameraCapture: ({ phase, onCapture }: { phase: string; onCapture: (value: string) => void }) =>
    <button onClick={() => onCapture(`data:image/jpeg;base64,${phase}`)}>Capture {phase}</button>,
}));

const data = getDemoSnapshot();
const draft = { id: 'camera-session', before: 'data:image/jpeg;base64,before', startedAt: '2026-12-19T12:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(loadCleanups).mockResolvedValue(emptyCleanupState());
});

describe('camera-first cleanup', () => {
  it('starts with a camera action and no file or demo-image picker', async () => {
    const { container } = render(<CleanupClient data={data} />);
    expect(await screen.findByRole('button', { name: /take before photo/i })).toBeEnabled();
    expect(container.querySelector('input[type=file]')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('saves the real before photo, pauses for cleaning, and shows progress automatically after verification', async () => {
    const cleaning = { ...emptyCleanupState(), draft };
    const withAfter = { ...cleaning, draft: { ...draft, after: 'data:image/jpeg;base64,after' } };
    const finished = { ...emptyCleanupState(), totalCompleted: 1, totalPoints: 160, history: [{ ...withAfter.draft, points: 160, completedAt: '2026-12-19T12:05:00Z' }] };
    vi.mocked(saveBefore).mockResolvedValue(cleaning);
    vi.mocked(saveAfter).mockResolvedValue(withAfter);
    vi.mocked(finishCleanup).mockResolvedValue(finished);
    render(<CleanupClient data={data} />);
    fireEvent.click(await screen.findByRole('button', { name: /take before photo/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Capture before' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use photo' }));
    expect(await screen.findByRole('heading', { name: /you can start cleaning now/i })).toBeInTheDocument();
    expect(screen.getByAltText('Your saved before photo')).toHaveAttribute('src', draft.before);
    expect(saveBefore).toHaveBeenCalledWith(data.user.id, draft.before);
    fireEvent.click(screen.getByRole('button', { name: /done cleaning/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Capture after' }));
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole('button', { name: /verify cleanup/i }));
    await act(async () => { await Promise.resolve(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(1700); });
    vi.useRealTimers();
    expect(screen.getByRole('heading', { name: 'Cleanup complete!' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Community cleanup progress' })).toHaveAttribute('value', String(data.campaign.progress + 1));
    expect(screen.getByText('+160')).toBeInTheDocument();
    expect(screen.getByAltText('Completed cleanup before')).toHaveAttribute('src', draft.before);
    expect(screen.queryByRole('button', { name: /show progress/i })).toBeNull();
    expect(finishCleanup).toHaveBeenCalledTimes(1);
    expect(celebrate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: /start another cleanup/i }));
    expect(screen.getByRole('button', { name: /take before photo/i })).toBeEnabled();
    expect(celebrate).toHaveBeenCalledTimes(1);
  });

  it('resumes an unfinished cleanup after navigation or reload', async () => {
    vi.mocked(loadCleanups).mockResolvedValue({ ...emptyCleanupState(), draft });
    render(<CleanupClient data={data} />);
    expect(await screen.findByRole('button', { name: /done cleaning/i })).toBeEnabled();
    expect(screen.getByAltText('Your saved before photo')).toHaveAttribute('src', draft.before);
  });

  it('keeps the before photo in review when device storage fails', async () => {
    vi.mocked(saveBefore).mockRejectedValue(new Error('Device storage is full.'));
    render(<CleanupClient data={data} />);
    fireEvent.click(await screen.findByRole('button', { name: /take before photo/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Capture before' }));
    fireEvent.click(screen.getByRole('button', { name: 'Use photo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Device storage is full.');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Use photo' })).toBeEnabled());
    expect(screen.getByAltText('Your captured before photo')).toHaveAttribute('src', draft.before);
  });
});
