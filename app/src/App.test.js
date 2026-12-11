import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import ScoreComponent from './components/ScoreComponent';
import ScoreService from './services/ScoreService';

jest.mock('./services/ScoreService', () => ({getScores: jest.fn()}));
beforeEach(() => ScoreService.getScores.mockReset());

test('renders the actual scoreboard and readable task names', async () => {
    ScoreService.getScores.mockResolvedValueOnce({data: [
        {userName: 'Ari', successCount: 2, tasks: ['Pairs', 'Paths']}
    ]});
    render(<ScoreComponent/>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(await screen.findByText('Pairs, Paths')).toBeInTheDocument();
    expect(screen.getByRole('rowheader')).toHaveTextContent('Ari');
});

test('allows a retry after a failed request and distinguishes an empty result', async () => {
    ScoreService.getScores.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({data: []});
    render(<ScoreComponent/>);
    fireEvent.click(await screen.findByRole('button', {name: 'Try again'}));
    expect(await screen.findByText('No successful submissions yet.')).toBeInTheDocument();
    expect(ScoreService.getScores).toHaveBeenCalledTimes(2);
});

test('a malformed response shows a recoverable error', async () => {
    ScoreService.getScores.mockResolvedValueOnce({data: [{userName: 'Ari'}]});
    render(<ScoreComponent/>);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
});

test('shows ties and distinguishes repeated titles from tasks with known IDs', async () => {
    ScoreService.getScores.mockResolvedValueOnce({data: [
        {userName: 'Bo', successCount: 2, tasks: ['Pairs', 'Pairs']},
        {userName: 'Ari', successCount: 2, tasks: ['Pairs', 'Pairs'], taskIds: ['p1', 'p2']}
    ]});
    render(<ScoreComponent/>);
    expect(await screen.findByText('IDs unavailable')).toBeInTheDocument();
    expect(screen.getAllByText('2 (tied)')).toHaveLength(2);
    expect(screen.getAllByText('1 distinct · 1 repeated')).toHaveLength(2);
    expect(screen.getByText('2 distinct · 0 repeated')).toBeInTheDocument();
    expect(screen.getAllByRole('rowheader').map(cell => cell.textContent)).toEqual(['Bo', 'Ari']);
});
