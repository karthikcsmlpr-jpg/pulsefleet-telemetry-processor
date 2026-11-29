import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HealthGauge } from '../components/HealthGauge';
import { StatusBadge } from '../components/StatusBadge';

describe('PulseFleet UI Components', () => {
  it('renders StatusBadge formatting underscores cleanly', () => {
    render(<StatusBadge value="EN_ROUTE" />);
    expect(screen.getByText('EN ROUTE')).toBeInTheDocument();
  });

  it('renders HealthGauge clamped score', () => {
    render(<HealthGauge score={92.4} />);
    expect(screen.getByText('92')).toBeInTheDocument();
    expect(screen.getByText('Health')).toBeInTheDocument();
  });
});
