import React, {useEffect, useState} from 'react';
import ScoreService from '../services/ScoreService';
import {readScores} from './readScores';

export default function ScoreComponent() {
    const [attempt, setAttempt] = useState(0);
    const [scores, setScores] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        setFailed(false);
        ScoreService.getScores()
            .then(response => readScores(response.data))
            .then(rows => { if (active) setScores(rows); })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [attempt]);

    return (
        <section aria-labelledby="leaders" className="mt-5">
            <h1 id="leaders" className="h3">Top three players</h1>
            {failed ? <div className="alert alert-warning" role="alert">
                Scores are unavailable.{' '}
                <button type="button" className="btn btn-outline-dark btn-sm"
                    onClick={() => setAttempt(n => n + 1)}>Try again</button>
            </div> : !scores ? <p role="status">Loading scores…</p>
                : scores.length === 0 ? <p role="status">No successful submissions yet.</p>
                : <div className="table-responsive">
                    <table className="table table-striped">
                        <caption>Successful submissions in server ranking order</caption>
                        <thead><tr>
                            <th scope="col">Player</th>
                            <th scope="col">Successful submissions</th>
                            <th scope="col">Tasks</th>
                        </tr></thead>
                        <tbody>{scores.map((score, i) => (
                            <tr key={i}>
                                <th scope="row">{score.userName}</th>
                                <td>{score.successCount}</td>
                                <td>{score.tasks.join(', ') || '—'}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                </div>}
        </section>
    );
}
