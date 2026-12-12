import { useDrill } from '../games/useDrill';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Bot, RotateCcw } from 'lucide-react';
import HutGameHead, { HutResult } from '../components/HutGameHead';
import ChessPiece from '../components/ChessPiece';
import { api } from '../api/client';
import ChessBoard from '../components/ChessBoard';
import { bestMove } from '../utils/chessBot';

type Color = 'w' | 'b';
const LEVEL_NAME: Record<number, string> = { 1: 'Лёгкий', 2: 'Средний', 3: 'Сложный' };

function uciToMove(uci: string) {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined };
}

export default function ChessBot() {
  const navigate = useNavigate();
  const { level } = useParams();
  const lvl = Math.max(1, Math.min(3, Number(level) || 1));

  const gameRef = useRef(new Chess());
  const [fen, setFen] = useState(gameRef.current.fen());
  const [myColor, setMyColor] = useState<Color | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<{ text: string; win: boolean | null } | null>(null);
  useDrill('chess', !!over);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const colorRef = useRef<Color | null>(null);
  const reported = useRef(false);
  const busy = useRef(false);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const turn = fen.split(' ')[1] as Color;

  function sync() { setFen(gameRef.current.fen()); }

  function checkOver(): boolean {
    const g = gameRef.current;
    if (!g.isGameOver()) return false;
    let result: 'win' | 'loss' | 'draw' = 'draw';
    if (g.isCheckmate()) {
      const winner: Color = g.turn() === 'w' ? 'b' : 'w';
      const iWon = winner === colorRef.current;
      result = iWon ? 'win' : 'loss';
      setOver({ text: iWon ? 'Мат! Ты победил' : 'Мат. Победил бот', win: iWon });
    } else {
      setOver({ text: 'Ничья', win: null });
    }
    // Запись результата для статистики PvE (одна запись на партию).
    if (!reported.current) {
      reported.current = true;
      api.chessBotResult(result, lvl).catch(() => {});
    }
    return true;
  }

  function botMove() {
    const g = gameRef.current;
    if (g.isGameOver()) return;
    busy.current = true; setThinking(true);
    timer.current = setTimeout(() => {
      const uci = bestMove(g, lvl);
      if (uci) {
        g.move(uciToMove(uci));
        setLastMove({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
        sync();
      }
      timer.current = null; busy.current = false; setThinking(false);
      checkOver();
    }, 350);
  }

  function onMove(uci: string) {
    const g = gameRef.current;
    if (busy.current || g.isGameOver() || g.turn() !== colorRef.current) return;
    try { g.move(uciToMove(uci)); } catch { return; }
    setLastMove({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
    sync();
    if (!checkOver()) botMove();
  }

  function start(color: Color) {
    if (timer.current) clearTimeout(timer.current);
    colorRef.current = color; reported.current = false; busy.current = false; setThinking(false);
    gameRef.current = new Chess();
    setMyColor(color);
    setLastMove(null);
    setOver(null);
    sync();
    if (color === 'b') botMove();
  }

  function reset() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null; busy.current = false; colorRef.current = null;
    setThinking(false); setMyColor(null);
  }

  // Выбор цвета перед стартом
  if (!myColor) {
    return (
      <div className="asa-hut hut-game hg-chess">
        <HutGameHead kicker={`Шахматы · бот · ${LEVEL_NAME[lvl]}`} title="Против бота" back="/chess" backLabel="К шахматам" />
        <div className="chess-color-choice">
          <div className="chess-choice-art" aria-hidden="true"><ChessPiece type="n" color="w" /><ChessPiece type="n" color="b" /></div>
          <h2 className="chess-choice-title">Каким цветом играешь?</h2>
          <div className="chess-color-grid">
            <button className="ah-tile lit" aria-label="Белые" onClick={() => start('w')}>
              <span className="chess-player-mark" data-color="w" aria-hidden="true" /><b>Белые</b><small>ходишь первым</small></button>
            <button className="ah-tile" aria-label="Чёрные" onClick={() => start('b')}>
              <span className="chess-player-mark" data-color="b" aria-hidden="true" /><b>Чёрные</b><small>первым ходит бот</small></button>
          </div>
        </div>
        <p className="hg-note">Тренировка · без XP и монет</p>
      </div>
    );
  }

  const canMove = !over && !thinking && turn === myColor;
  const tone = over ? (over.win === true ? 'win' : over.win === false ? 'loss' : 'draw') : undefined;

  return (
    <div className="asa-hut hut-game hg-chess">
      <HutGameHead kicker={`Шахматы · бот · ${LEVEL_NAME[lvl]}`} title="Партия" back="/chess" backLabel="К шахматам">
        {!over && <button className="hg-icon" aria-label="Новая партия" title="Новая партия"
          onClick={() => { if (window.confirm('Завершить тренировку и начать новую партию?')) reset(); }}><RotateCcw size={19} /></button>}
      </HutGameHead>
      <div className="chess-player" data-active={!canMove && !over}><Bot size={20} /><span className="chess-player-name">Компьютер</span><small>{thinking ? 'Думает…' : LEVEL_NAME[lvl]}</small></div>
      <ChessBoard fen={fen} orientation={myColor} canMove={canMove} myColor={myColor}
        lastMove={lastMove} onMove={onMove} />
      <div className="chess-player" data-active={canMove}><span className="chess-player-mark" data-color={myColor} aria-hidden="true" /><span className="chess-player-name">Ты · {myColor === 'w' ? 'белые' : 'чёрные'}</span>{canMove && <small>твой ход</small>}</div>

      {over && tone && (
        <HutResult tone={tone} title={tone === 'win' ? 'Победа' : tone === 'loss' ? 'Поражение' : 'Ничья'} detail={over.text}>
          <button className={`ah-btn ${tone === 'win' ? 'gold' : 'primary'}`} onClick={reset}>Новая партия</button>
          <button className="ah-btn line" onClick={() => navigate('/chess')}>В меню</button>
        </HutResult>
      )}

      <p className="hg-note">Тренировка · без XP и монет</p>
    </div>
  );
}
