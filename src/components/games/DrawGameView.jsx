import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Pencil,
  Eraser,
  PaintBucket,
  Undo2,
  Trash2,
  Download,
  Send,
  SkipForward,
  RotateCcw,
  Trophy,
  CheckCircle2,
} from 'lucide-react';
import { Avatar } from '../Avatar.jsx';
import { CountdownBadge } from '../CountdownBadge.jsx';
import { sfx } from '../../sfx.js';

const CANVAS_W = 800;
const CANVAS_H = 500;

const COLORS = [
  '#1F2937', '#EF4444', '#F97316', '#F59E0B',
  '#FACC15', '#22C55E', '#14B8A6', '#0EA5E9',
  '#2563EB', '#8B5CF6', '#EC4899', '#92400E',
  '#9CA3AF', '#FFFFFF',
];

const SIZES = [
  { label: '细', value: 4 },
  { label: '中', value: 8 },
  { label: '粗', value: 15 },
  { label: '特粗', value: 26 },
];

function hexToRgba(hex) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255, 255];
}

function floodFill(ctx, startX, startY, hexColor) {
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sx >= CANVAS_W || sy < 0 || sy >= CANVAS_H) return;

  const img = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H);
  const data = img.data;
  const idx = (sy * CANVAS_W + sx) * 4;
  const sr = data[idx];
  const sg = data[idx + 1];
  const sb = data[idx + 2];
  const [fr, fg, fb] = hexToRgba(hexColor);

  if (Math.abs(sr - fr) < 12 && Math.abs(sg - fg) < 12 && Math.abs(sb - fb) < 12) {
    return;
  }

  const tol = 38;
  const matches = (pos) =>
    Math.abs(data[pos] - sr) <= tol &&
    Math.abs(data[pos + 1] - sg) <= tol &&
    Math.abs(data[pos + 2] - sb) <= tol;

  const visited = new Uint8Array(CANVAS_W * CANVAS_H);
  const stack = [[sx, sy]];

  while (stack.length) {
    const [x, y] = stack.pop();
    const p = y * CANVAS_W + x;
    if (visited[p]) continue;
    visited[p] = 1;
    const off = p * 4;
    if (!matches(off)) continue;

    data[off] = fr;
    data[off + 1] = fg;
    data[off + 2] = fb;
    data[off + 3] = 255;

    if (x > 0 && !visited[p - 1]) stack.push([x - 1, y]);
    if (x < CANVAS_W - 1 && !visited[p + 1]) stack.push([x + 1, y]);
    if (y > 0 && !visited[p - CANVAS_W]) stack.push([x, y - 1]);
    if (y < CANVAS_H - 1 && !visited[p + CANVAS_W]) stack.push([x, y + 1]);
  }

  ctx.putImageData(img, 0, 0);
}

function drawStrokeOnCtx(ctx, s) {
  if (!s || !s.points || s.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.color || '#1F2937';
  ctx.fillStyle = s.color || '#1F2937';
  ctx.lineWidth = s.width || 6;

  if (s.points.length === 1) {
    const [x, y] = s.points[0];
    ctx.beginPath();
    ctx.arc(x * CANVAS_W, y * CANVAS_H, (s.width || 6) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(s.points[0][0] * CANVAS_W, s.points[0][1] * CANVAS_H);
  for (let i = 1; i < s.points.length - 1; i++) {
    const xc = ((s.points[i][0] + s.points[i + 1][0]) / 2) * CANVAS_W;
    const yc = ((s.points[i][1] + s.points[i + 1][1]) / 2) * CANVAS_H;
    ctx.quadraticCurveTo(s.points[i][0] * CANVAS_W, s.points[i][1] * CANVAS_H, xc, yc);
  }
  const last = s.points[s.points.length - 1];
  ctx.lineTo(last[0] * CANVAS_W, last[1] * CANVAS_H);
  ctx.stroke();
  ctx.restore();
}

export function DrawGameView({ room, user, sendWs, subscribeGameEvent }) {
  const gs = room.gameState;
  const isPainter = gs.painterId === user.id;
  const isHost = room.hostId === user.id;
  const canDraw = isPainter && gs.phase === 'drawing';

  const canvasRef = useRef(null);
  const strokesRef = useRef([]);
  const drawingRef = useRef(null); // { id, pendingPoints, lastFlush }
  const chatEndRef = useRef(null);

  const [tool, setTool] = useState('pen'); // pen | eraser | fill
  const [color, setColor] = useState('#1F2937');
  const [brushSize, setBrushSize] = useState(8);
  const [guessText, setGuessText] = useState('');
  const [chatItems, setChatItems] = useState(() => gs.chatLog || []);

  const redrawAll = useCallback((list) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const item of list) {
      if (item.type === 'fill') {
        floodFill(ctx, item.x * CANVAS_W, item.y * CANVAS_H, item.color);
      } else {
        drawStrokeOnCtx(ctx, item);
      }
    }
  }, []);

  // Sync canvas when turn/phase resets or initial load
  const turnKey = `${gs.round}_${gs.turnIndex}_${gs.phase}`;
  useEffect(() => {
    strokesRef.current = (gs.strokes || []).map((s) =>
      s.points ? { ...s, points: [...s.points] } : { ...s }
    );
    redrawAll(strokesRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey, redrawAll]);

  // Keep chat log in sync when full room_state arrives
  useEffect(() => {
    if (Array.isArray(gs.chatLog)) {
      setChatItems(gs.chatLog);
    }
  }, [gs.chatLog]);

  // Listen to real-time incremental draw & chat events
  useEffect(() => {
    return subscribeGameEvent((event, payload) => {
      if (event === 'draw_stroke_start') {
        const copy = { ...payload, points: [...(payload.points || [])] };
        strokesRef.current.push(copy);
        const canvas = canvasRef.current;
        if (canvas) {
          drawStrokeOnCtx(canvas.getContext('2d', { willReadFrequently: true }), copy);
        }
      } else if (event === 'draw_stroke_points') {
        const target = strokesRef.current.find((s) => s.id === payload.id);
        if (target && Array.isArray(payload.points)) {
          target.points.push(...payload.points);
          redrawAll(strokesRef.current);
        }
      } else if (event === 'draw_fill') {
        strokesRef.current.push(payload);
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          floodFill(ctx, payload.x * CANVAS_W, payload.y * CANVAS_H, payload.color);
        }
      } else if (event === 'draw_sync_canvas') {
        strokesRef.current = (payload.strokes || []).map((s) =>
          s.points ? { ...s, points: [...s.points] } : { ...s }
        );
        redrawAll(strokesRef.current);
      } else if (event === 'draw_chat') {
        if (payload.kind === 'correct') sfx.playSuccess();
        setChatItems((prev) => {
          if (prev.some((m) => m.id === payload.id)) return prev;
          return [...prev.slice(-79), payload];
        });
      }
    });
  }, [subscribeGameEvent, redrawAll]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatItems.length]);

  const getNormPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return [+x.toFixed(4), +y.toFixed(4)];
  };

  const handlePointerDown = (e) => {
    if (!canDraw) return;
    e.preventDefault();
    const [x, y] = getNormPos(e);

    if (tool === 'fill') {
      const entry = { id: `f_${Date.now()}`, type: 'fill', color, x, y };
      strokesRef.current.push(entry);
      const ctx = canvasRef.current.getContext('2d', { willReadFrequently: true });
      floodFill(ctx, x * CANVAS_W, y * CANVAS_H, color);
      sendWs({ type: 'game_action', action: { type: 'fill', color, x, y } });
      return;
    }

    canvasRef.current.setPointerCapture(e.pointerId);
    const id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const strokeColor = tool === 'eraser' ? '#FFFFFF' : color;
    const width = tool === 'eraser' ? Math.max(16, brushSize * 1.8) : brushSize;
    const entry = { id, type: 'stroke', color: strokeColor, width, points: [[x, y]] };
    strokesRef.current.push(entry);
    drawStrokeOnCtx(canvasRef.current.getContext('2d', { willReadFrequently: true }), entry);

    drawingRef.current = { id, entry, pending: [], lastFlush: Date.now() };
    sendWs({
      type: 'game_action',
      action: { type: 'stroke_start', id, color: strokeColor, width, points: [[x, y]] },
    });
  };

  const handlePointerMove = (e) => {
    if (!canDraw || !drawingRef.current) return;
    e.preventDefault();
    const [x, y] = getNormPos(e);
    const cur = drawingRef.current;
    const lastPt = cur.entry.points[cur.entry.points.length - 1];
    if (lastPt && Math.hypot(x - lastPt[0], y - lastPt[1]) < 0.004) return;

    cur.entry.points.push([x, y]);
    cur.pending.push([x, y]);
    redrawAll(strokesRef.current);

    const now = Date.now();
    if (cur.pending.length >= 4 || now - cur.lastFlush > 45) {
      sendWs({
        type: 'game_action',
        action: { type: 'stroke_points', id: cur.id, points: cur.pending },
      });
      cur.pending = [];
      cur.lastFlush = now;
    }
  };

  const finishStroke = () => {
    const cur = drawingRef.current;
    if (!cur) return;
    if (cur.pending.length > 0) {
      sendWs({
        type: 'game_action',
        action: { type: 'stroke_points', id: cur.id, points: cur.pending },
      });
    }
    drawingRef.current = null;
  };

  const handleUndo = () => {
    if (!canDraw || strokesRef.current.length === 0) return;
    strokesRef.current.pop();
    redrawAll(strokesRef.current);
    sendWs({ type: 'game_action', action: { type: 'undo' } });
  };

  const handleClear = () => {
    if (!canDraw) return;
    strokesRef.current = [];
    redrawAll([]);
    sendWs({ type: 'game_action', action: { type: 'clear' } });
  };

  const handleDownloadCanvas = () => {
    if (!canvasRef.current) return;
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = `画桌派对-${gs.revealedWord || '画作'}.png`;
    a.click();
  };

  const handleGuessSubmit = (e) => {
    e.preventDefault();
    if (!guessText.trim()) return;
    sendWs({ type: 'game_action', action: { type: 'guess', text: guessText } });
    setGuessText('');
  };

  const painter = room.players.find((p) => p.id === gs.painterId);

  return (
    <div className="page-container fade-in" style={{ paddingTop: 14 }}>
      {/* Top Status Strip */}
      <div
        className="card"
        style={{
          padding: '12px 18px',
          marginBottom: 14,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className="tag" style={{ background: 'var(--coral-soft)', color: 'var(--coral)' }}>
            🎨 你画我猜 · 第 {gs.round}/{gs.totalRounds} 轮
          </span>
          <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            当前画师：<strong>{painter?.nickname}</strong>
            {isPainter && <span style={{ color: 'var(--coral)', fontWeight: 700 }}>（轮到你画啦！）</span>}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {gs.phase === 'drawing' && (
            <div
              style={{
                padding: '6px 16px',
                borderRadius: 12,
                background: isPainter ? 'var(--coral-soft)' : 'var(--bg-soft)',
                border: `1.5px solid ${isPainter ? '#FDB8A8' : 'var(--border-warm)'}`,
                fontWeight: 800,
                fontSize: 16,
                letterSpacing: isPainter ? '0.04em' : '0.18em',
              }}
            >
              {isPainter ? (
                <>题目：{gs.wordHint}</>
              ) : gs.hasGuessed ? (
                <span style={{ color: 'var(--emerald)' }}>✅ 已猜中：{gs.wordHint}</span>
              ) : (
                <>
                  <span style={{ fontSize: 12, letterSpacing: 0, color: 'var(--ink-muted)', marginRight: 8 }}>
                    {gs.wordCategory} · {gs.wordLength}字
                  </span>
                  {gs.wordHint}
                </>
              )}
            </div>
          )}

          {gs.phase !== 'finished' && <CountdownBadge endAt={gs.phaseEndAt} />}

          {isHost && gs.phase !== 'finished' && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => sendWs({ type: 'return_waiting' })}
            >
              <RotateCcw size={14} /> 结束返回
            </button>
          )}
        </div>
      </div>

      <div className="draw-layout">
        {/* Left: Live Score Ranking */}
        <div className="card draw-ranking-col" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Trophy size={15} color="#D97706" /> 实时积分榜
          </div>
          {gs.ranking.map((p, idx) => (
            <div
              key={p.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 12,
                background: p.isPainter
                  ? 'var(--coral-soft)'
                  : p.guessed
                  ? 'var(--emerald-soft)'
                  : 'var(--bg-soft)',
                border: p.id === user.id ? '1.5px solid var(--coral)' : '1.5px solid transparent',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <span style={{ fontWeight: 800, fontSize: 12, width: 16, color: 'var(--ink-muted)' }}>
                  {idx + 1}
                </span>
                <Avatar avatar={p.avatar} size={32} isBot={p.isBot} />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {p.nickname}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                    {p.isPainter ? '🖌️ 作画中' : p.guessed ? '✅ 已猜中' : '🤔 思考中'}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <strong style={{ fontSize: 14, fontVariantNumeric: 'tabular-nums' }}>{p.score}</strong>
                {p.delta > 0 && (
                  <div style={{ fontSize: 11, color: 'var(--emerald)', fontWeight: 700 }}>
                    +{p.delta}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Center: Drawing Canvas + Toolbar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="canvas-stage">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              style={{ cursor: canDraw ? (tool === 'fill' ? 'cell' : 'crosshair') : 'default' }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={finishStroke}
              onPointerCancel={finishStroke}
              onPointerLeave={finishStroke}
            />

            {/* Word Choice Overlay */}
            {gs.phase === 'choosing' && (
              <div className="word-choice-overlay">
                {isPainter ? (
                  <>
                    <h3 style={{ margin: '0 0 6px', fontSize: 22 }}>轮到你当画师啦！</h3>
                    <p style={{ margin: '0 0 20px', color: 'var(--ink-secondary)', fontSize: 14 }}>
                      从下面 3 个词语中挑选 1 个开始绘画：
                    </p>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', justifyContent: 'center' }}>
                      {gs.wordChoices.map((c) => (
                        <button
                          key={c.word}
                          type="button"
                          className="word-choice-btn"
                          onClick={() =>
                            sendWs({
                              type: 'game_action',
                              action: { type: 'select_word', word: c.word },
                            })
                          }
                        >
                          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>{c.word}</div>
                          <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                            {c.category} · {c.word.length}字
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <Avatar avatar={painter?.avatar} size={64} isBot={painter?.isBot} />
                    <h3 style={{ margin: '14px 0 6px' }}>
                      {painter?.nickname} 正在挑选画题…
                    </h3>
                    <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
                      准备好键盘，马上开启极速抢答！
                    </p>
                  </>
                )}
              </div>
            )}

            {/* Turn Summary Overlay */}
            {gs.phase === 'turn_summary' && (
              <div className="word-choice-overlay" style={{ background: 'rgba(250, 246, 240, 0.86)' }}>
                <span className="tag" style={{ background: 'var(--coral-soft)', color: 'var(--coral)', marginBottom: 8 }}>
                  本轮揭晓
                </span>
                <div style={{ fontSize: 34, fontWeight: 900, marginBottom: 14 }}>
                  「{gs.revealedWord}」
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 520 }}>
                  {gs.ranking
                    .filter((r) => r.delta > 0)
                    .map((r) => (
                      <span
                        key={r.id}
                        className="tag"
                        style={{ background: '#FFFFFF', border: '1.5px solid var(--border-warm)', padding: '6px 12px' }}
                      >
                        {r.avatar?.emoji} {r.nickname} <strong style={{ color: 'var(--emerald)' }}>+{r.delta}</strong>
                      </span>
                    ))}
                </div>
                <p style={{ fontSize: 13, color: 'var(--ink-muted)', marginTop: 14 }}>
                  即将切换下一位画师…
                </p>
              </div>
            )}

            {/* Final Game Over Podium Overlay */}
            {gs.phase === 'finished' && (
              <div className="word-choice-overlay">
                <div style={{ fontSize: 40, marginBottom: 4 }}>🏆</div>
                <h2 style={{ margin: '0 0 16px' }}>本局《你画我猜》圆满结束！</h2>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 22 }}>
                  {gs.ranking.slice(0, 3).map((r, i) => (
                    <div
                      key={r.id}
                      className="card"
                      style={{
                        padding: '14px 18px',
                        minWidth: 130,
                        borderColor: i === 0 ? '#F59E0B' : 'var(--border-warm)',
                        background: i === 0 ? '#FFFBEB' : '#FFFFFF',
                      }}
                    >
                      <div style={{ fontSize: 22 }}>{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</div>
                      <div style={{ margin: '6px auto', display: 'flex', justifyContent: 'center' }}>
                        <Avatar avatar={r.avatar} size={42} isBot={r.isBot} />
                      </div>
                      <strong style={{ display: 'block', fontSize: 14 }}>{r.nickname}</strong>
                      <span style={{ fontSize: 13, color: 'var(--coral)', fontWeight: 800 }}>
                        {r.score} 分
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={() => sendWs({ type: 'return_waiting' })}
                  >
                    <RotateCcw size={17} /> 返回房间再来一局 / 换游戏
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleDownloadCanvas}>
                    <Download size={16} /> 保存最后画作
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Drawing Toolbar */}
          <div className="draw-toolbar">
            {canDraw ? (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`color-swatch ${tool !== 'eraser' && color === c ? 'active' : ''}`}
                      style={{ backgroundColor: c }}
                      onClick={() => {
                        setColor(c);
                        if (tool === 'eraser') setTool('pen');
                      }}
                      title={c}
                    />
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {SIZES.map((s) => (
                    <button
                      key={s.value}
                      type="button"
                      className={`tool-btn ${brushSize === s.value ? 'active' : ''}`}
                      onClick={() => setBrushSize(s.value)}
                    >
                      {s.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`tool-btn ${tool === 'pen' ? 'active' : ''}`}
                    onClick={() => setTool('pen')}
                  >
                    <Pencil size={14} /> 画笔
                  </button>
                  <button
                    type="button"
                    className={`tool-btn ${tool === 'fill' ? 'active' : ''}`}
                    onClick={() => setTool('fill')}
                  >
                    <PaintBucket size={14} /> 填充
                  </button>
                  <button
                    type="button"
                    className={`tool-btn ${tool === 'eraser' ? 'active' : ''}`}
                    onClick={() => setTool('eraser')}
                  >
                    <Eraser size={14} /> 橡皮
                  </button>
                  <button type="button" className="tool-btn" onClick={handleUndo}>
                    <Undo2 size={14} /> 撤销
                  </button>
                  <button type="button" className="tool-btn" onClick={handleClear}>
                    <Trash2 size={14} /> 清空
                  </button>
                  <button
                    type="button"
                    className="tool-btn"
                    onClick={() => sendWs({ type: 'game_action', action: { type: 'skip_turn' } })}
                    title="提前结束本轮作画"
                  >
                    <SkipForward size={14} /> 交卷
                  </button>
                </div>
              </>
            ) : (
              <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  {gs.hasGuessed ? (
                    <strong style={{ color: 'var(--emerald)' }}>
                      <CheckCircle2 size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                      你已经猜中了！静静欣赏画作吧～
                    </strong>
                  ) : (
                    <>👀 仔细观察上方实时画作，在抢答区输入框猜词！</>
                  )}
                </span>
                <button type="button" className="tool-btn" onClick={handleDownloadCanvas}>
                  <Download size={14} /> 保存画作
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: Guessing Chat Box */}
        <div className="card chat-panel" style={{ maxHeight: 610 }}>
          <div style={{ padding: '12px 14px', borderBottom: '1.5px solid var(--border-warm)', fontWeight: 800, fontSize: 14 }}>
            💬 抢答与互动区
          </div>
          <div className="chat-messages">
            {chatItems.map((m) => (
              <div key={m.id} className={`chat-msg ${m.kind || ''}`}>
                {m.kind === 'chat' ? (
                  <>
                    <strong style={{ marginRight: 6 }}>{m.nickname}:</strong>
                    <span>{m.text}</span>
                  </>
                ) : (
                  m.text
                )}
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <form className="chat-form" onSubmit={handleGuessSubmit}>
            <input
              className="input"
              placeholder={
                isPainter
                  ? '给猜词者加油（不可剧透答案）…'
                  : gs.hasGuessed
                  ? '已猜中，和大家聊聊天…'
                  : '输入你猜到的词语按回车提交！'
              }
              value={guessText}
              onChange={(e) => setGuessText(e.target.value)}
              maxLength={40}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
