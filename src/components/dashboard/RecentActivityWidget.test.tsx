import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RecentActivityWidget } from './RecentActivityWidget';

describe('RecentActivityWidget loading indication', () => {
  it('shows a loading indication instead of the empty state while history loads', () => {
    render(<RecentActivityWidget transactions={[]} isHistoryLoading onSeeAll={vi.fn()} />);

    expect(
      screen.getByRole('status', { name: 'Loading recent activity' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('No recent transactions')).not.toBeInTheDocument();
  });

  it('shows the empty state once loading finishes with no transactions', () => {
    render(
      <RecentActivityWidget transactions={[]} isHistoryLoading={false} onSeeAll={vi.fn()} />,
    );

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText('No recent transactions')).toBeInTheDocument();
  });
});
