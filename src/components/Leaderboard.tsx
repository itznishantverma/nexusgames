import { useState, useEffect } from 'react';
import { Trophy } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { GameScore } from '../lib/types';

interface LeaderboardProps {
  gameId: string;
  currentScore?: number;
}

export default function Leaderboard({ gameId, currentScore }: LeaderboardProps) {
  const [scores, setScores] = useState<GameScore[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function fetch() {
      setLoading(true);
      const { data } = await supabase
        .from('game_scores')
        .select('*')
        .eq('game_id', gameId)
        .order('score', { ascending: false })
        .limit(10);
      if (!cancelled && data) {
        setScores(data);
        setLoading(false);
      }
    }
    fetch();
    return () => { cancelled = true; };
  }, [gameId, currentScore]);

  if (loading) return <div className="lb-loading">Loading scores...</div>;

  return (
    <div className="lb">
      <div className="lb-header">
        <Trophy size={16} />
        <span>Leaderboard</span>
      </div>
      {scores.length === 0 ? (
        <p className="lb-empty">No scores yet. Be the first!</p>
      ) : (
        <div className="lb-list">
          {scores.map((s, i) => (
            <div
              key={s.id}
              className={`lb-row ${currentScore !== undefined && s.score === currentScore ? 'lb-highlight' : ''}`}
            >
              <span className="lb-rank">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
              </span>
              <span className="lb-name">{s.player_name}</span>
              <span className="lb-score">{s.score.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
