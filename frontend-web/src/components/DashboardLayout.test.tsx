import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardLayout from './DashboardLayout';

jest.mock('./ui/ThemeToggle', () => ({
  __esModule: true,
  default: () => <button type="button">Theme</button>,
}));

jest.mock('./dashboard/FacultyNotifications', () => ({
  FacultyNotificationBell: () => null,
}));

describe('DashboardLayout sidebar', () => {
  beforeEach(() => {
    localStorage.setItem('cira_user', JSON.stringify({ id: 'stu-1', name: 'Ganath Avinash', role: 'STUDENT' }));
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: [
          { id: 'ann-1', title: 'Exam Schedule' },
          { id: 'ann-2', title: 'Lab Notice' },
        ],
      }),
    });
  });

  it('renders the Student Portal sidebar with promo image card and announcement badge', async () => {
    render(
      <MemoryRouter>
        <DashboardLayout title="Academic Profile" activeTab="overview" onTabChange={jest.fn()}>
          <div>Main Body</div>
        </DashboardLayout>
      </MemoryRouter>
    );

    expect(screen.getByText('CIRA')).toBeInTheDocument();
    expect(screen.getByText('Student Portal')).toBeInTheDocument();
    expect(screen.getByAltText('CIRA Logo')).toHaveAttribute('src', '/img/android-chrome-512x512.png');
    expect(screen.getByAltText('Track, plan, and achieve — Manage your academics efficiently')).toBeInTheDocument();

    expect(await screen.findByLabelText('2 new announcements')).toBeInTheDocument();
  });

  it('collapses and expands on Ctrl+B and expands when clicking the retracted icon', async () => {
    render(
      <MemoryRouter>
        <DashboardLayout title="Academic Profile" activeTab="overview" onTabChange={jest.fn()}>
          <div>Main Body</div>
        </DashboardLayout>
      </MemoryRouter>
    );

    await screen.findByLabelText('2 new announcements');
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();

    // Press Ctrl+B to collapse
    fireEvent.keyDown(document, { key: 'b', ctrlKey: true });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    });
    expect(screen.queryByText('Student Portal')).not.toBeInTheDocument();
    expect(screen.getByLabelText('2 new announcements')).toBeInTheDocument();

    // Click the retracted C icon to expand
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();
    expect(screen.getByText('Student Portal')).toBeInTheDocument();

    // Press Ctrl+B again to collapse and again to open
    fireEvent.keyDown(document, { key: 'B', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'b', ctrlKey: true });
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();
  });

  it('does not render the sidebar promo image for FACULTY users', () => {
    localStorage.setItem('cira_user', JSON.stringify({ id: 'fac-1', name: 'Dr. Smith', role: 'FACULTY' }));
    render(
      <MemoryRouter>
        <DashboardLayout title="Faculty Workspace" activeTab="home" onTabChange={jest.fn()}>
          <div>Main Body</div>
        </DashboardLayout>
      </MemoryRouter>
    );

    expect(screen.getByText('Faculty Workspace')).toBeInTheDocument();
    expect(screen.queryByAltText('Track, plan, and achieve — Manage your academics efficiently')).not.toBeInTheDocument();
  });

  it('shows the Demo Data toggle only for allowlisted dev accounts', () => {
    localStorage.setItem('cira_user', JSON.stringify({ id: 'stu-regular', name: 'Regular Student', role: 'STUDENT', email: 'regular@ch.students.amrita.edu' }));
    const { unmount } = render(
      <MemoryRouter>
        <DashboardLayout title="Academic Profile" activeTab="overview" onTabChange={jest.fn()} isDemo={false} onToggleDemo={jest.fn()}>
          <div>Main Body</div>
        </DashboardLayout>
      </MemoryRouter>
    );
    expect(screen.queryByRole('button', { name: 'Toggle demo data' })).not.toBeInTheDocument();
    unmount();

    localStorage.setItem('cira_user', JSON.stringify({ id: 'stu-dev', name: 'Dev Student', role: 'STUDENT', email: 'ch.sc.u4cse24142@ch.students.amrita.edu' }));
    render(
      <MemoryRouter>
        <DashboardLayout title="Academic Profile" activeTab="overview" onTabChange={jest.fn()} isDemo={false} onToggleDemo={jest.fn()}>
          <div>Main Body</div>
        </DashboardLayout>
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: 'Toggle demo data' })).toBeInTheDocument();
  });
});
