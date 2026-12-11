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
