import React, {useEffect, useState} from 'react';
import ScoreService from '../services/ScoreService';
import {summariseScores} from './readScores';

export default function ScoreComponent() {
    const [attempt, setAttempt] = useState(0);
    const [scores, setScores] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        setFailed(false);
        ScoreService.getScores()
            .then(response => summariseScores(response.data))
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
                        <caption>
                            Server order. Ties cover the displayed rows only. Distinct tasks require IDs.
                            Different tasks can share a title.
                        </caption>
                        <thead><tr>
                            <th scope="col">Player</th>
                            <th scope="col">Successful submissions</th>
                            <th scope="col">Task titles</th>
                            <th scope="col">Title counts</th>
                            <th scope="col">Completed tasks by ID</th>
                        </tr></thead>
                        <tbody>{scores.map((score, i) => (
                            <tr key={i}>
                                <th scope="row">{score.userName}</th>
                                <td>{score.successCount}{score.tied && ' (tied)'}</td>
                                <td>{score.tasks.join(', ') || '—'}</td>
                                <td>{score.distinctTitles} distinct · {score.repeatTitles} repeated</td>
                                <td>{score.uniqueTasks === null ? 'IDs unavailable' :
                                    <>{score.uniqueTasks} distinct · {score.repeatSuccesses} repeated</>}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                </div>}
        </section>
    );
}
