import { useState } from 'react';
import { Calculator, Dices, Flag, Gamepad2, HeartHandshake, HelpCircle, RefreshCw } from 'lucide-react';
import {
  ICEBREAKER_PROMPTS,
  RED_FLAG_SCENARIOS,
  VIBE_MATCH_QUESTIONS,
  WOULD_YOU_RATHER_PROMPTS,
} from '../data/seedData';
import { computeVibeMatchScore } from '../services/realtimeAdapter';

const QUICK_EMOJIS = ['😊', '😂', '🔥', '🙌', '💜', '☕', '🎧', '✨'];

function checkWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
  }
  return board.every(Boolean) ? 'DRAW' : null;
}

function makeMathQuestion() {
  const ops = ['+', '-', '×'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(4 + Math.random() * 25);
  let b = Math.floor(3 + Math.random() * 14);
  if (op === '×') {
    a = Math.floor(3 + Math.random() * 12);
    b = Math.floor(3 + Math.random() * 12);
  }
  if (op === '-' && b > a) [a, b] = [b, a];
  const answer = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const set = new Set([answer]);
  while (set.size < 4) {
    const delta = Math.floor(Math.random() * 9) - 4 || 3;
    if (answer + delta >= 0) set.add(answer + delta);
  }
  return {
    prompt: `${a} ${op} ${b} = ?`,
    answer,
    options: Array.from(set).sort(() => Math.random() - 0.5),
  };
}

export default function ChatMiniGames({
  onSendPrompt,
  tttBoard,
  setTttBoard,
  isBotOpponent = false,
  onEmitGameMove,
  gameState = {},
  onEmitMiniGame,
}) {
  const [activeGame, setActiveGame] = useState('vibe'); // 'vibe' | 'redflag' | 'wyr' | 'math' | 'ttt' | 'icebreaker'
  const [wyrIdx, setWyrIdx] = useState(0);
  const [myVote, setMyVote] = useState('');
  const [turn, setTurn] = useState('X');

  const [vibeIdx, setVibeIdx] = useState(0);
  const [myVibeAnswers, setMyVibeAnswers] = useState({});
  const [botVibeAnswers, setBotVibeAnswers] = useState({});

  const [rfIdx, setRfIdx] = useState(0);
  const [myRfVote, setMyRfVote] = useState('');

  const [mathQ, setMathQ] = useState(() => makeMathQuestion());
  const [mathScore, setMathScore] = useState(0);
  const [mathStreak, setMathStreak] = useState(0);
  const [mathFeedback, setMathFeedback] = useState('');

  const winner = checkWinner(tttBoard);
  const peerVibeAnswers = isBotOpponent ? botVibeAnswers : (gameState.peerVibeAnswers || {});
  const vibeSummary = computeVibeMatchScore(myVibeAnswers, peerVibeAnswers);
  const peerRedFlag = gameState.peerRedFlag;
  const peerWyrVote = gameState.peerWyrVote;

  const handleCellClick = (idx) => {
    if (winner || tttBoard[idx]) return;
    const next = [...tttBoard];
    next[idx] = turn;
    setTttBoard(next);
    onEmitGameMove?.(next);

    if (isBotOpponent) {
      if (checkWinner(next)) return;
      const empties = next.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      if (empties.length) {
        setTimeout(() => {
          const botMove = empties[Math.floor(Math.random() * empties.length)];
          const afterBot = [...next];
          afterBot[botMove] = 'O';
          setTttBoard(afterBot);
        }, 420);
      }
    } else {
      setTurn(turn === 'X' ? 'O' : 'X');
    }
  };

  const resetTtt = () => {
    const empty = Array(9).fill('');
    setTttBoard(empty);
    setTurn('X');
    onEmitGameMove?.(empty);
  };

  const handleVibePick = (qObj, choice) => {
    setMyVibeAnswers((prev) => ({ ...prev, [qObj.id]: choice }));
    onEmitMiniGame?.('VIBE_ANSWER', { qId: qObj.id, choice });
    if (isBotOpponent) {
      setTimeout(() => {
        const botChoice = Math.random() > 0.42 ? choice : (choice === 'A' ? 'B' : 'A');
        setBotVibeAnswers((prev) => ({ ...prev, [qObj.id]: botChoice }));
      }, 320);
    }
    setVibeIdx((i) => i + 1);
  };

  const handleRedFlagPick = (scenario, flagLabel) => {
    setMyRfVote(flagLabel);
    onEmitMiniGame?.('RED_FLAG_VOTE', { id: scenario.id, vote: flagLabel });
    onSendPrompt(`${flagLabel} on "${scenario.text}" — what do you vote?`);
  };

  const currentVibeQ = VIBE_MATCH_QUESTIONS[vibeIdx % VIBE_MATCH_QUESTIONS.length];
  const currentRf = RED_FLAG_SCENARIOS[rfIdx % RED_FLAG_SCENARIOS.length];
  const currentWyr = WOULD_YOU_RATHER_PROMPTS[wyrIdx % WOULD_YOU_RATHER_PROMPTS.length];

  return (
    <div className="ve-card" style={{ padding: 15, display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.92rem' }}>
          <Gamepad2 size={16} color="var(--coral)" /> Knot Games &amp; Prompts
        </strong>
        <span className="ve-badge moderator" style={{ fontSize: '0.64rem' }}>All Free</span>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" className={`ve-tag${activeGame === 'vibe' ? ' active' : ''}`} onClick={() => setActiveGame('vibe')}>Vibe Match</button>
        <button type="button" className={`ve-tag${activeGame === 'redflag' ? ' active' : ''}`} onClick={() => setActiveGame('redflag')}>Red Flag</button>
        <button type="button" className={`ve-tag${activeGame === 'wyr' ? ' active' : ''}`} onClick={() => setActiveGame('wyr')}>WYR</button>
        <button type="button" className={`ve-tag${activeGame === 'math' ? ' active' : ''}`} onClick={() => setActiveGame('math')}>Math Quiz</button>
        <button type="button" className={`ve-tag${activeGame === 'ttt' ? ' active' : ''}`} onClick={() => setActiveGame('ttt')}>Tic-Tac-Toe</button>
        <button type="button" className={`ve-tag${activeGame === 'icebreaker' ? ' active' : ''}`} onClick={() => setActiveGame('icebreaker')}>Prompts</button>
      </div>

      {activeGame === 'vibe' && (
        <div style={{ display: 'grid', gap: 9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--teal)', fontWeight: 700 }}>
              <HeartHandshake size={14} /> Compatibility Quiz
            </span>
            <span className="ve-mono">
              {vibeSummary.compared > 0 ? `${vibeSummary.percent}% (${vibeSummary.matched}/${vibeSummary.compared})` : `${Object.keys(myVibeAnswers).length}/5`}
            </span>
          </div>
          <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{currentVibeQ.q}</div>
          <button
            type="button"
            className="ve-btn ve-btn-outline ve-btn-sm"
            style={{ justifyContent: 'flex-start', textAlign: 'left', borderColor: myVibeAnswers[currentVibeQ.id] === 'A' ? 'var(--coral)' : undefined }}
            onClick={() => handleVibePick(currentVibeQ, 'A')}
          >
            A: {currentVibeQ.a}
          </button>
          <button
            type="button"
            className="ve-btn ve-btn-outline ve-btn-sm"
            style={{ justifyContent: 'flex-start', textAlign: 'left', borderColor: myVibeAnswers[currentVibeQ.id] === 'B' ? 'var(--teal)' : undefined }}
            onClick={() => handleVibePick(currentVibeQ, 'B')}
          >
            B: {currentVibeQ.b}
          </button>
          {vibeSummary.compared > 0 && (
            <button
              type="button"
              className="ve-btn ve-btn-teal ve-btn-sm"
              onClick={() => onSendPrompt(`✨ Vibe Match Result: We matched ${vibeSummary.percent}% (${vibeSummary.matched}/${vibeSummary.compared} prompts)!`)}
            >
              Share {vibeSummary.percent}% Vibe Score in Chat
            </button>
          )}
        </div>
      )}

      {activeGame === 'redflag' && (
        <div style={{ display: 'grid', gap: 9 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Flag size={13} color="var(--coral)" /> Scenario #{(rfIdx % RED_FLAG_SCENARIOS.length) + 1}
          </div>
          <div style={{ fontSize: '0.88rem', fontWeight: 700, lineHeight: 1.4 }}>{currentRf.text}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ve-btn ve-btn-outline ve-btn-sm"
              style={{ flex: 1, borderColor: myRfVote === '🚩 Red Flag' ? '#ef4444' : undefined }}
              onClick={() => handleRedFlagPick(currentRf, '🚩 Red Flag')}
            >
              🚩 Red
            </button>
            <button
              type="button"
              className="ve-btn ve-btn-outline ve-btn-sm"
              style={{ flex: 1, borderColor: myRfVote === '🟡 Beige Flag' ? '#f59e0b' : undefined }}
              onClick={() => handleRedFlagPick(currentRf, '🟡 Beige Flag')}
            >
              🟡 Beige
            </button>
            <button
              type="button"
              className="ve-btn ve-btn-outline ve-btn-sm"
              style={{ flex: 1, borderColor: myRfVote === '🟢 Green Flag' ? '#22c55e' : undefined }}
              onClick={() => handleRedFlagPick(currentRf, '🟢 Green Flag')}
            >
              🟢 Green
            </button>
          </div>
          {peerRedFlag?.id === currentRf.id && (
            <div className="ve-mono">Stranger voted: {peerRedFlag.vote}</div>
          )}
          <button
            type="button"
            className="ve-btn ve-btn-outline ve-btn-sm"
            onClick={() => { setRfIdx((i) => i + 1); setMyRfVote(''); }}
          >
            <RefreshCw size={13} /> Next Scenario
          </button>
        </div>
      )}

      {activeGame === 'icebreaker' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-soft)' }}>Send an instant conversation starter:</div>
          <button
            type="button"
            className="ve-btn ve-btn-teal ve-btn-sm"
            onClick={() => onSendPrompt(ICEBREAKER_PROMPTS[Math.floor(Math.random() * ICEBREAKER_PROMPTS.length)])}
          >
            <Dices size={14} /> Drop Random Icebreaker
          </button>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {QUICK_EMOJIS.map((em) => (
              <button key={em} type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => onSendPrompt(em)}>{em}</button>
            ))}
          </div>
        </div>
      )}

      {activeGame === 'wyr' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <HelpCircle size={13} /> Pick &amp; share in chat:
          </div>
          <button
            type="button"
            className="ve-btn ve-btn-outline ve-btn-sm"
            style={{ justifyContent: 'flex-start', textAlign: 'left', borderColor: myVote === 'A' ? 'var(--coral)' : undefined }}
            onClick={() => {
              setMyVote('A');
              onEmitMiniGame?.('WYR_VOTE', { idx: wyrIdx, choice: 'A' });
              onSendPrompt(`Would You Rather: A) ${currentWyr.a} OR B) ${currentWyr.b} — I pick A!`);
            }}
          >
            A: {currentWyr.a}
          </button>
          <button
            type="button"
            className="ve-btn ve-btn-outline ve-btn-sm"
            style={{ justifyContent: 'flex-start', textAlign: 'left', borderColor: myVote === 'B' ? 'var(--teal)' : undefined }}
            onClick={() => {
              setMyVote('B');
              onEmitMiniGame?.('WYR_VOTE', { idx: wyrIdx, choice: 'B' });
              onSendPrompt(`Would You Rather: A) ${currentWyr.a} OR B) ${currentWyr.b} — I pick B!`);
            }}
          >
            B: {currentWyr.b}
          </button>
          {peerWyrVote?.idx === wyrIdx && (
            <div className="ve-mono">Stranger picked: Option {peerWyrVote.choice}</div>
          )}
          <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={() => { setWyrIdx((i) => i + 1); setMyVote(''); }}>
            <RefreshCw size={13} /> Next Card
          </button>
        </div>
      )}

      {activeGame === 'math' && (
        <div style={{ display: 'grid', gap: 9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 700, color: 'var(--amber)' }}>
              <Calculator size={14} /> Speed Math
            </span>
            <span className="ve-mono">Score: {mathScore} · Streak: {mathStreak}🔥</span>
          </div>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, textAlign: 'center', padding: '8px 0' }}>
            {mathQ.prompt}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
            {mathQ.options.map((opt) => (
              <button
                key={opt}
                type="button"
                className="ve-btn ve-btn-outline ve-btn-sm"
                onClick={() => {
                  const ok = opt === mathQ.answer;
                  const nextScore = ok ? mathScore + 1 : mathScore;
                  const nextStreak = ok ? mathStreak + 1 : 0;
                  setMathScore(nextScore);
                  setMathStreak(nextStreak);
                  setMathFeedback(ok ? 'Correct! +1' : `Oops, answer was ${mathQ.answer}`);
                  onEmitMiniGame?.('MATH_SCORE', { score: nextScore, streak: nextStreak });
                  setMathQ(makeMathQuestion());
                }}
              >
                {opt}
              </button>
            ))}
          </div>
          {mathFeedback && <div className="ve-mono">{mathFeedback}</div>}
          {gameState.peerMath && (
            <div className="ve-mono">Stranger score: {gameState.peerMath.score} (streak {gameState.peerMath.streak}🔥)</div>
          )}
          <button
            type="button"
            className="ve-btn ve-btn-teal ve-btn-sm"
            onClick={() => onSendPrompt(`🧮 Speed Math Challenge: Solve ${mathQ.prompt} (My current score: ${mathScore}, streak: ${mathStreak}🔥)`)}
          >
            Challenge Stranger in Chat
          </button>
        </div>
      )}

      {activeGame === 'ttt' && (
        <div style={{ display: 'grid', gap: 10 }}>
          <div className="ve-ttt-board">
            {tttBoard.map((val, idx) => (
              <button key={idx} type="button" className="ve-ttt-cell" onClick={() => handleCellClick(idx)}>
                {val}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
            <span className="ve-mono">
              {winner === 'DRAW' ? 'Draw!' : winner ? `Winner: ${winner}` : `Turn: ${turn}`}
            </span>
            <button type="button" className="ve-btn ve-btn-outline ve-btn-sm" onClick={resetTtt}>Reset</button>
          </div>
        </div>
      )}
    </div>
  );
}
