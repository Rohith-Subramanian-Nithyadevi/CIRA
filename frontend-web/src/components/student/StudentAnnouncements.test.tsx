import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import StudentAnnouncements from './StudentAnnouncements';

describe('StudentAnnouncements DB persistence', () => {
  beforeEach(() => {
    localStorage.setItem('cira_user', JSON.stringify({ id: 'stu-1', name: 'Student One', role: 'STUDENT' }));
  });

  it('marks unseen announcements as seen on load and persists dismiss/restore via backend API', async () => {
    const fetchMock = global.fetch as jest.Mock;
    fetchMock.mockImplementation((url: string, opts?: RequestInit) => {
      if (url.endsWith('/api/v1/student/announcements') && (!opts?.method || opts.method === 'GET')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            unreadCount: 1,
            data: [
              {
                id: 'ann-1',
                title: 'Midterm Notice',
                content: '<p>Room 101</p>',
                date: new Date().toISOString(),
                audience: 'ALL',
                faculty: { name: 'Dr. Rao' },
                isSurvey: false,
                isSeen: false,
                isDismissed: false,
                responses: [],
              },
            ],
          }),
        });
      }
      if (url.endsWith('/api/v1/student/announcements/seen') && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, json: async () => ({ success: true, unreadCount: 0 }) });
      }
      if (url.endsWith('/api/v1/student/announcements/ann-1') && opts?.method === 'DELETE') {
        return Promise.resolve({ ok: true, json: async () => ({ success: true }) });
      }
      if (url.endsWith('/api/v1/student/announcements/ann-1/restore') && opts?.method === 'POST') {
        return Promise.resolve({ ok: true, json: async () => ({ success: true }) });
      }
      return Promise.resolve({ ok: true, json: async () => ({ success: true }) });
    });

    const events: CustomEvent[] = [];
    const listener = (e: Event) => events.push(e as CustomEvent);
    window.addEventListener('cira_announcements_updated', listener);

    render(<StudentAnnouncements />);

    expect(await screen.findByText('Midterm Notice')).toBeInTheDocument();

    // Seen call persisted to backend and updated unreadCount to 0
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/student/announcements/seen'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ announcementIds: ['ann-1'] }),
        })
      );
    });
    expect(events.some((e) => e.detail?.unreadCount === 0)).toBe(true);

    // Dismissing calls DELETE /api/v1/student/announcements/ann-1
    fireEvent.click(screen.getByTitle('Delete notice'));
    const dialog = await screen.findByRole('dialog');
    const input = within(dialog).getByPlaceholderText('Type CONFIRM to proceed');
    fireEvent.change(input, { target: { value: 'CONFIRM' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/student/announcements/ann-1'),
        expect.objectContaining({ method: 'DELETE' })
      );
    });
    expect(await screen.findByText('Dismissed (1)')).toBeInTheDocument();

    // Switching to Dismissed tab and clicking Restore calls POST /restore
    fireEvent.click(screen.getByText('Dismissed (1)'));
    fireEvent.click(await screen.findByRole('button', { name: 'Restore' }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/student/announcements/ann-1/restore'),
        expect.objectContaining({ method: 'POST' })
      );
    });

    window.removeEventListener('cira_announcements_updated', listener);
  });
});
