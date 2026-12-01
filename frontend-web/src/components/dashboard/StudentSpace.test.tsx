import { render, screen, waitFor } from '@testing-library/react';
import StudentSpace from './StudentSpace';

describe('StudentSpace Bento Overview', () => {
  beforeEach(() => {
    localStorage.setItem('cira_user', JSON.stringify({ id: 'stu-1', name: 'Ganath Avinash', role: 'STUDENT' }));
    (global.fetch as jest.Mock).mockImplementation((url: string) => {
      if (url.includes('/api/v1/student/improvement/sis')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            success: true,
            data: {
              sis: 82,
              components: { currentPerformance: 85, improvement: 78, topicMastery: 80, consistency: 88, recovery: 75 },
              insufficientData: false,
              attemptCount: 12,
              trend: 5,
              latestScore: 88,
            },
          }),
        });
      }
      if (url.includes('/api/v1/student/tasks')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            tasks: [{ id: 't1', title: 'Solve DP Sheet', completed: false, date: new Date().toISOString(), estimatedTime: 30 }],
            streak: 4,
          }),
        });
      }
      if (url.includes('/api/v1/student/habits')) {
        return Promise.resolve({
          ok: true,
          json: async () => [{ id: 'h1', title: 'Read Notes', completedDates: [] }],
        });
      }
      if (url.includes('/api/v1/student/calendar')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, data: [] }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({ success: true, data: [] }) });
    });
  });

  it('renders Greet, Daily Action Plan, Calendar, and Habits in the bento grid without Announcements, with Performance Overview below', async () => {
    render(<StudentSpace onNavigateTab={jest.fn()} />);

    expect(await screen.findByText(/Ganath/i)).toBeInTheDocument();
    expect(screen.getByText('Daily Action Plan')).toBeInTheDocument();
    expect(screen.getByText('Solve DP Sheet')).toBeInTheDocument();
    expect(screen.getByText('Calendar')).toBeInTheDocument();
    expect(screen.getByText('Daily Core Habits')).toBeInTheDocument();
    expect(screen.getByText('Read Notes')).toBeInTheDocument();

    // Announcements & Notices must not be on the overview page
    expect(screen.queryByText('Announcements & Notices')).not.toBeInTheDocument();

    // Performance overview appears below the bento grid
    const perfSection = screen.getByRole('region', { name: 'Current Performance Overview' });
    const bentoSection = screen.getByRole('region', { name: 'Greeting and Daily Plan' });
    expect(perfSection).toBeInTheDocument();
    expect(screen.getByText('88')).toBeInTheDocument();
    expect(screen.getByText('82')).toBeInTheDocument();

    // Verify DOM order: bento grid precedes current performance overview
    await waitFor(() => {
      expect(bentoSection.compareDocumentPosition(perfSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });
});
