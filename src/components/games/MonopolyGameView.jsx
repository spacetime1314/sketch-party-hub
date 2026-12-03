import React, { useEffect, useRef, useState } from 'react';
import {
  Dices,
  Home,
  ArrowUpCircle,
  KeyRound,
  Ticket,
  Send,
  RotateCcw,
  Trophy,
  Sparkles,
  Info,
} from 'lucide-react';
import { Avatar } from '../Avatar.jsx';
import { CountdownBadge } from '../CountdownBadge.jsx';
import { sfx } from '../../sfx.js';

const DICE_FACES = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function getGridPos(index) {
  if (index <= 6) return { col: index + 1, row: 1 };
  if (index <= 12) return { col: 7, row: index - 5 };
  if (index <= 18) return { col: 19 - index, row: 7 };
  return { col: 1, row: 25 - index };
}

function levelIcon(level) {
  if (level === 1) return '🏠';
  if (level === 2) return '🏡';
  if (level >= 3) return '🏨';
  return '';
}

export function MonopolyGameView({ room, user, sendWs }) {
  const gs = room.gameState;
  const isHost = room.hostId === user.id;
  const curPlayer = gs.players.find((p) => p.id === gs.currentPlayerId);
  const me = gs.players.find((p) => p.id === user.id);

  const [inspectedTileIdx, setInspectedTileIdx] = useState(null);
  const [chatText, setChatText] = useState('');
  const logEndRef = useRef(null);
  const prevDiceRef = useRef(null);
  const prevPhaseRef = useRef(gs.phase);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gs.log?.length]);

  useEffect(() => {
    const sig = gs.lastDice
      ? `${gs.lastDice.playerId}_${gs.lastDice.d1}_${gs.lastDice.d2}_${gs.log?.length}`
      : null;
    if (sig && sig !== prevDiceRef.current) {
      prevDiceRef.current = sig;
      sfx.playDice();
    }
  }, [gs.lastDice, gs.log?.length]);

  useEffect(() => {
    if (gs.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      sfx.playVictory();
    }
    prevPhaseRef.current = gs.phase;
  }, [gs.phase]);

  const handleChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendWs({ type: 'game_action', action: { type: 'chat', text: chatText } });
    setChatText('');
  };

  const inspectedTile =
    inspectedTileIdx !== null ? gs.tiles.find((t) => t.index === inspectedTileIdx) : null;

  return (
    <div className="page-container fade-in" style={{ paddingTop: 12 }}>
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="tag" style={{ background: 'var(--emerald-soft)', color: '#065F46' }}>
            {gs.mapIcon} 大富翁 · {gs.mapName}
          </span>
          <span className="tag" style={{ background: 'var(--bg-soft)', color: 'var(--ink-secondary)' }}>
            第 {gs.round}{gs.maxRounds > 0 ? ` / ${gs.maxRounds}` : ''} 回合
          </span>
          <strong style={{ fontSize: 14 }}>
            {gs.phase === 'finished'
              ? '🏆 本局结算完成！'
              : `当前行动：${curPlayer?.nickname || ''}${gs.isMyTurn ? '（轮到你啦！）' : ''}`}
          </strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="tag" style={{ background: '#FEF3C7', color: '#92400E', fontWeight: 800 }}>
            🅿️ 免费停车奖池：¥{gs.pot.toLocaleString()}
          </span>
          {gs.phase !== 'finished' && <CountdownBadge endAt={gs.phaseEndAt} />}
          {isHost && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => sendWs({ type: 'return_waiting' })}
            >
              <RotateCcw size={14} /> 返回准备区
            </button>
          )}
        </div>
      </div>

      <div className="monopoly-layout">
        {/* Left: 7x7 Ring Board */}
        <div className="card monopoly-board-shell">
          <div className="monopoly-grid">
            {gs.tiles.map((tile) => {
              const { col, row } = getGridPos(tile.index);
              const standing = gs.players.filter((p) => !p.bankrupt && p.pos === tile.index);
              const isCurrentSpot = curPlayer && !curPlayer.bankrupt && curPlayer.pos === tile.index;
              const isInspected = inspectedTileIdx === tile.index;

              return (
                <button
                  key={tile.index}
                  type="button"
                  className={`mp-tile ${tile.type} ${isCurrentSpot ? 'active-spot' : ''} ${isInspected ? 'inspected' : ''}`}
                  style={{
                    gridColumn: col,
                    gridRow: row,
                    borderColor: tile.ownerColor || undefined,
                  }}
                  onClick={() =>
                    setInspectedTileIdx((prev) => (prev === tile.index ? null : tile.index))
                  }
                >
                  {tile.type === 'property' && (
                    <div
                      className="mp-tile-bar"
                      style={{ backgroundColor: tile.color }}
                    >
                      <span>{levelIcon(tile.level)}</span>
                      {tile.monopoly && <span className="mp-mono-pip">×2</span>}
                    </div>
                  )}

                  <div className="mp-tile-body">
                    <span className="mp-tile-icon">{tile.icon}</span>
                    <span className="mp-tile-name">{tile.name}</span>
                    {tile.type === 'property' ? (
                      <span className="mp-tile-price">
                        {tile.ownerId ? `租¥${tile.currentRent}` : `¥${tile.price}`}
                      </span>
                    ) : tile.type === 'tax' ? (
                      <span className="mp-tile-price">-¥{tile.amount}</span>
                    ) : tile.type === 'parking' ? (
                      <span className="mp-tile-price" style={{ color: '#D97706' }}>
                        ¥{gs.pot}
                      </span>
                    ) : null}
                  </div>

                  {tile.ownerColor && (
                    <div
                      className="mp-owner-strip"
                      style={{ backgroundColor: tile.ownerColor }}
                      title={`归属：${tile.ownerName}`}
                    />
                  )}

                  {standing.length > 0 && (
                    <div className="mp-tokens">
                      {standing.map((p) => (
                        <span
                          key={p.id}
                          className="mp-token"
                          style={{ backgroundColor: p.tokenColor }}
                          title={`${p.nickname}${p.inJail ? '（在狱中）' : ''}`}
                        >
                          {p.avatar?.emoji || '🦊'}
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}

            {/* Center Plaza inside the 7x7 Ring */}
            <div className="mp-center" style={{ background: gs.mapThemeBg }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                  {gs.mapSubtitle}
                </div>
                <h3 style={{ margin: '2px 0 6px', fontSize: 21, letterSpacing: '-0.02em' }}>
                  {gs.mapIcon} {gs.mapName}
                </h3>
              </div>

              {/* Dice Display */}
              {gs.lastDice && (
                <div className="mp-dice-tray">
                  <span className="mp-die">{DICE_FACES[gs.lastDice.d1]}</span>
                  <span className="mp-die">{DICE_FACES[gs.lastDice.d2]}</span>
                  <div style={{ textAlign: 'left', lineHeight: 1.25 }}>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>
                      点数 {gs.lastDice.sum}
                      {gs.lastDice.isDouble && (
                        <span style={{ color: 'var(--coral)', marginLeft: 5 }}>对子！</span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                      {gs.players.find((p) => p.id === gs.lastDice.playerId)?.nickname} 掷出
                    </div>
                  </div>
                </div>
              )}

              {/* Event Banner */}
              {gs.lastEventBanner && (
                <div className="mp-event-banner">{gs.lastEventBanner}</div>
              )}

              {/* Chance / Fate Card Pop */}
              {gs.lastCard && (
                <div className="mp-card-pop">
                  <div style={{ fontSize: 12, fontWeight: 800, color: gs.lastCard.deck === 'chance' ? '#B45309' : '#6D28D9' }}>
                    {gs.lastCard.deck === 'chance' ? '✨ 机会奇遇卡' : '🎴 命运事件卡'} · {gs.lastCard.playerName}
                  </div>
                  <strong style={{ fontSize: 14.5 }}>{gs.lastCard.title}</strong>
                  <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>{gs.lastCard.desc}</span>
                </div>
              )}

              {/* Active Turn Controls */}
              {gs.phase === 'waiting_roll' && gs.isMyTurn && me && !me.bankrupt && (
                <div className="mp-action-box">
                  {me.inJail ? (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#991B1B' }}>
                        🏛️ 你正在监狱中（{me.jailTurns}/2），可选择保释或掷对子越狱：
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => sendWs({ type: 'game_action', action: { type: 'roll' } })}
                        >
                          <Dices size={16} /> 掷骰子碰运气
                        </button>
                        <button
                          type="button"
                          className="btn btn-dark"
                          disabled={me.cash < 500}
                          onClick={() => {
                            sfx.playCoin();
                            sendWs({ type: 'game_action', action: { type: 'pay_bail' } });
                          }}
                        >
                          <KeyRound size={15} /> 缴 ¥500 保释
                        </button>
                        {me.jailCards > 0 && (
                          <button
                            type="button"
                            className="btn btn-emerald"
                            onClick={() => {
                              sfx.playSuccess();
                              sendWs({ type: 'game_action', action: { type: 'use_jail_card' } });
                            }}
                          >
                            <Ticket size={15} /> 用保释卡 ({me.jailCards})
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      style={{ minWidth: 190 }}
                      onClick={() => sendWs({ type: 'game_action', action: { type: 'roll' } })}
                    >
                      <Dices size={20} /> 轮到你了！掷双骰前进
                    </button>
                  )}
                </div>
              )}

              {gs.phase === 'awaiting_decision' && gs.isMyTurn && gs.pendingDecision && (
                <div className="mp-action-box">
                  <strong style={{ fontSize: 14.5 }}>
                    {gs.pendingDecision.kind === 'buy'
                      ? `🏠 是否以 ¥${gs.pendingDecision.price.toLocaleString()} 买下【${gs.pendingDecision.tileName}】？`
                      : `🏗️ 是否花费 ¥${gs.pendingDecision.price.toLocaleString()} 将【${gs.pendingDecision.tileName}】升至 Lv.${gs.pendingDecision.nextLevel}？`}
                  </strong>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-emerald"
                      onClick={() => {
                        sfx.playCoin();
                        sendWs({
                          type: 'game_action',
                          action: { type: 'decision', choice: 'accept' },
                        });
                      }}
                    >
                      {gs.pendingDecision.kind === 'buy' ? <Home size={16} /> : <ArrowUpCircle size={16} />}
                      {gs.pendingDecision.kind === 'buy' ? '立刻买下！' : '升级加盖！'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'decision', choice: 'skip' },
                        })
                      }
                    >
                      暂不交易
                    </button>
                  </div>
                </div>
              )}

              {gs.phase !== 'finished' && !gs.isMyTurn && (
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', fontWeight: 600 }}>
                  ⏳ 正在等待 <strong>{curPlayer?.nickname}</strong> 操作…（点击任意棋盘格可查看地产详情）
                </div>
              )}

              {/* Inspected Tile Detail Card */}
              {inspectedTile && (
                <div className="mp-inspect-bar">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>
                      <Info size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                      {inspectedTile.icon} {inspectedTile.name}
                    </strong>
                    <button
                      type="button"
                      style={{ fontSize: 12, color: 'var(--ink-muted)' }}
                      onClick={() => setInspectedTileIdx(null)}
                    >
                      关闭
                    </button>
                  </div>
                  {inspectedTile.type === 'property' ? (
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                      地价 ¥{inspectedTile.price} · 建房 ¥{inspectedTile.buildCost} · 租金(0-3级)：
                      {inspectedTile.rents.map((r) => `¥${r}`).join(' / ')}（垄断×2）
                      {inspectedTile.ownerName && ` · 地主：${inspectedTile.ownerName}`}
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                      {inspectedTile.desc}
                    </div>
                  )}
                </div>
              )}

              {/* Game Over Podium inside Center Plaza */}
              {gs.phase === 'finished' && (
                <div className="mp-finish-box">
                  <div style={{ fontSize: 30 }}>🏆</div>
                  <h3 style={{ margin: '4px 0 10px' }}>
                    商业首富：{gs.ranking[0]?.nickname}（¥{gs.ranking[0]?.netWorth.toLocaleString()}）
                  </h3>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => sendWs({ type: 'return_waiting' })}
                  >
                    <Sparkles size={16} /> 返回准备区再来一局
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Rich List + Activity Chat */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontWeight: 800, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <Trophy size={15} color="#D97706" /> 实时富豪资产榜
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {gs.ranking.map((p, idx) => {
                const full = gs.players.find((x) => x.id === p.id);
                const isActive = gs.currentPlayerId === p.id && gs.phase !== 'finished';
                return (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 12,
                      background: p.bankrupt
                        ? '#F3F4F6'
                        : isActive
                        ? 'var(--emerald-soft)'
                        : 'var(--bg-soft)',
                      border: `2px solid ${isActive ? '#059669' : p.id === user.id ? 'var(--coral)' : 'transparent'}`,
                      opacity: p.bankrupt ? 0.55 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          width: 10,
                          height: 28,
                          borderRadius: 99,
                          background: p.tokenColor,
                          flexShrink: 0,
                        }}
                      />
                      <Avatar avatar={p.avatar} size={32} isBot={p.isBot} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {idx === 0 && !p.bankrupt ? '👑 ' : ''}
                          {p.nickname}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                          {p.bankrupt
                            ? '💥 已破产'
                            : `现金 ¥${p.cash.toLocaleString()} · ${p.propertyCount}块地${full?.inJail ? ' · 🏛️狱中' : ''}`}
                        </div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <strong style={{ fontSize: 13.5, color: '#065F46', fontVariantNumeric: 'tabular-nums' }}>
                        ¥{p.netWorth.toLocaleString()}
                      </strong>
                      <div style={{ fontSize: 10.5, color: 'var(--ink-muted)' }}>总资产</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card chat-panel" style={{ maxHeight: 360 }}>
            <div style={{ padding: '11px 14px', borderBottom: '1.5px solid var(--border-warm)', fontWeight: 800, fontSize: 14 }}>
              📰 地产快讯与互动
            </div>
            <div className="chat-messages">
              {(gs.log || []).map((m) => (
                <div
                  key={m.id}
                  className={`chat-msg ${
                    m.kind === 'gain'
                      ? 'correct'
                      : m.kind === 'danger'
                      ? 'reveal'
                      : m.kind === 'card' || m.kind === 'event'
                      ? 'hint'
                      : m.kind === 'system'
                      ? 'system'
                      : ''
                  }`}
                >
                  {m.kind === 'chat' ? (
                    <>
                      <strong style={{ marginRight: 6 }}>{m.nickname}:</strong>
                      {m.text}
                    </>
                  ) : (
                    m.text
                  )}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
            <form className="chat-form" onSubmit={handleChat}>
              <input
                className="input"
                placeholder="和对手喊话或求免房租…"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                maxLength={80}
              />
              <button type="submit" className="btn btn-emerald btn-sm">
                <Send size={14} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
