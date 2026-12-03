import React, { useState, useRef, useEffect } from 'react';
import {
  Copy,
  Check,
  Bot,
  Sparkles,
  Play,
  LogOut,
  X,
  Send,
  BookOpen,
  Settings2,
  QrCode,
} from 'lucide-react';
import { Avatar } from './Avatar.jsx';

function previewWerewolfRoles(boardId, rawCount) {
  const n = Math.min(12, Math.max(6, Number(rawCount) || 6));
  const wolfCount = n >= 12 ? 4 : n >= 9 ? 3 : 2;
  const roles = [];
  if (boardId === 'wolfking') {
    roles.push('wolfking');
    for (let i = 1; i < wolfCount; i++) roles.push('wolf');
  } else {
    for (let i = 0; i < wolfCount; i++) roles.push('wolf');
  }
  roles.push('seer', 'witch');
  if (boardId === 'classic') {
    if (n >= 7) roles.push('hunter');
  } else if (boardId === 'baichi') {
    roles.push('idiot');
    if (n >= 8) roles.push('hunter');
  } else if (boardId === 'guard' || boardId === 'wolfking') {
    roles.push('guard');
    if (n >= 8) roles.push('hunter');
  }
  while (roles.length < n) roles.push('villager');
  const counts = {};
  for (const r of roles.slice(0, n)) counts[r] = (counts[r] || 0) + 1;
  return { total: n, counts };
}

export function RoomWaitingView({
  room,
  user,
  games,
  werewolfBoards = [],
  werewolfRoleMeta = {},
  monopolyMaps = [],
  sendWs,
  onOpenRules,
  onOpenInvite,
  onToast,
}) {
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef(null);

  const isHost = room.hostId === user.id;
  const currentGame = games.find((g) => g.id === room.gameType) || games[0];
  const canStart =
    room.players.length >= currentGame.minPlayers &&
    room.players.length <= currentGame.maxPlayers;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat?.length]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      onToast(`房间号 ${room.code} 已复制，发给好友即可加入！`, 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast(`房间号：${room.code}`, 'info');
    }
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendWs({ type: 'room_chat', text: chatText });
    setChatText('');
  };

  const handleQuickFillAndStart = () => {
    sendWs({ type: 'fill_bots', targetCount: currentGame.idealPlayers });
    setTimeout(() => {
      sendWs({ type: 'start_game' });
    }, 260);
  };

  const emptySlots = Math.max(
    0,
    Math.min(currentGame.idealPlayers, currentGame.maxPlayers) - room.players.length
  );

  const selectedBoard = room.settings?.werewolf?.board || 'classic';
  const wwPreview =
    room.gameType === 'werewolf'
      ? previewWerewolfRoles(selectedBoard, Math.max(6, room.players.length))
      : null;

  const selectedMapId = room.settings?.monopoly?.mapId || 'china';
  const selectedMaxRounds =
    room.settings?.monopoly?.maxRounds !== undefined ? room.settings.monopoly.maxRounds : 20;

  return (
    <div className="page-container fade-in">
      {/* Room Header Bar */}
      <div
        className="card"
        style={{
          padding: '16px 22px',
          marginBottom: 18,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div
            className="game-icon-box"
            style={{ background: currentGame.accentSoft, width: 48, height: 48, fontSize: 24 }}
          >
            {currentGame.icon}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>{room.name}</h2>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={copyCode}
                title="点击复制房间号"
              >
                房号 <strong>{room.code}</strong>
                {copied ? <Check size={14} color="var(--emerald)" /> : <Copy size={14} />}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onOpenInvite}
                title="生成同 Wi-Fi 手机扫码进房二维码"
              >
                <QrCode size={14} /> 手机扫码进房
              </button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
              当前游戏：<strong>{currentGame.name}</strong>（需要 {currentGame.minPlayers}-{currentGame.maxPlayers} 人，当前 {room.players.length} 人）
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onOpenRules(currentGame)}
          >
            <BookOpen size={15} /> 玩法规则
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => sendWs({ type: 'leave_room' })}
          >
            <LogOut size={15} /> 退出房间
          </button>
        </div>
      </div>

      <div className="waiting-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Game Switcher */}
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <strong style={{ fontSize: 15 }}>🎮 切换桌游模式（5款合集）</strong>
              {!isHost && (
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>仅房主可切换游戏</span>
              )}
            </div>
            <div className="game-switcher">
              {games.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`game-switch-btn ${room.gameType === g.id ? 'active' : ''}`}
                  disabled={!isHost}
                  onClick={() => sendWs({ type: 'switch_game', gameType: g.id })}
                >
                  <span style={{ fontSize: 22 }}>{g.icon}</span>
                  <span>{g.name}</span>
                  <span style={{ fontSize: 11, fontWeight: 500, opacity: 0.78 }}>
                    {g.minPlayers}-{g.maxPlayers}人
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Dedicated Board / Map Picker for Monopoly & Werewolf */}
          {room.gameType === 'monopoly' && monopolyMaps.length > 0 && (
            <div className="card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 15 }}>🗺️ 选择大富翁经典地图</strong>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  回合上限：
                  <select
                    className="input"
                    style={{ width: 'auto', padding: '5px 10px' }}
                    disabled={!isHost}
                    value={selectedMaxRounds}
                    onChange={(e) =>
                      sendWs({
                        type: 'update_settings',
                        settings: { monopoly: { maxRounds: Number(e.target.value) } },
                      })
                    }
                  >
                    <option value={15}>15 回合（快节奏）</option>
                    <option value={20}>20 回合（标准聚会）</option>
                    <option value={40}>40 回合（持久大亨）</option>
                    <option value={0}>无限制（战至破产）</option>
                  </select>
                </label>
              </div>
              <div className="board-option-grid">
                {monopolyMaps.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={!isHost}
                    className={`board-option-card emerald ${selectedMapId === m.id ? 'active' : ''}`}
                    onClick={() =>
                      sendWs({
                        type: 'update_settings',
                        settings: { monopoly: { mapId: m.id } },
                      })
                    }
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <strong style={{ fontSize: 14.5 }}>
                        {m.icon} {m.name}
                      </strong>
                      {selectedMapId === m.id && (
                        <span className="tag" style={{ background: '#059669', color: '#FFFFFF', fontSize: 10.5 }}>
                          已选
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {m.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {room.gameType === 'werewolf' && werewolfBoards.length > 0 && (
            <div className="card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: 15 }}>🐺 选择中国主流狼人杀板子</strong>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {isHost ? '点击切换板子，角色配置自动按人数平衡' : '当前房主选择的板子'}
                </span>
              </div>
              <div className="board-option-grid">
                {werewolfBoards.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    disabled={!isHost}
                    className={`board-option-card violet ${selectedBoard === b.id ? 'active' : ''}`}
                    onClick={() =>
                      sendWs({
                        type: 'update_settings',
                        settings: { werewolf: { board: b.id } },
                      })
                    }
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%' }}>
                      <strong style={{ fontSize: 14.5 }}>{b.name}</strong>
                      <span
                        className="tag"
                        style={{
                          background: selectedBoard === b.id ? '#6D28D9' : 'var(--bg-soft)',
                          color: selectedBoard === b.id ? '#FFFFFF' : 'var(--ink-secondary)',
                          fontSize: 10.5,
                        }}
                      >
                        {b.badge}
                      </span>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      {b.summary}
                    </span>
                  </button>
                ))}
              </div>

              {wwPreview && (
                <div
                  style={{
                    marginTop: 12,
                    padding: '10px 13px',
                    borderRadius: 12,
                    background: 'var(--bg-soft)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 7,
                  }}
                >
                  <strong style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    按 {wwPreview.total} 人局配置：
                  </strong>
                  {Object.entries(wwPreview.counts).map(([roleKey, cnt]) => {
                    const meta = werewolfRoleMeta[roleKey] || { name: roleKey, icon: '•', team: 'good' };
                    return (
                      <span
                        key={roleKey}
                        className="tag"
                        style={{
                          background: meta.team === 'wolf' ? '#FEE2E2' : '#EDE9FE',
                          color: meta.team === 'wolf' ? '#991B1B' : '#5B21B6',
                          fontSize: 12,
                        }}
                      >
                        {meta.icon} {meta.name}
                        {cnt > 1 ? ` ×${cnt}` : ''}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Players Seat Grid */}
          <div className="card" style={{ padding: 18 }}>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div>
                <strong style={{ fontSize: 15 }}>
                  🪑 玩家席位 ({room.players.length}/{currentGame.maxPlayers})
                </strong>
                <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 2 }}>
                  人数不够？可随时添加 AI 机器人一起开局，真人好友加入时会自动让座！
                </div>
              </div>

              {isHost && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={room.players.length >= currentGame.maxPlayers}
                    onClick={() => sendWs({ type: 'add_bot' })}
                  >
                    <Bot size={15} /> +1 AI玩家
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    disabled={room.players.length >= currentGame.idealPlayers}
                    onClick={() =>
                      sendWs({ type: 'fill_bots', targetCount: currentGame.idealPlayers })
                    }
                  >
                    <Sparkles size={15} color="#D97706" /> 一键补齐至 {currentGame.idealPlayers} 人
                  </button>
                </div>
              )}
            </div>

            <div className="seat-grid">
              {room.players.map((p) => (
                <div key={p.id} className={`seat-card ${p.id === user.id ? 'me' : ''}`}>
                  {isHost && p.id !== user.id && (
                    <button
                      type="button"
                      onClick={() => sendWs({ type: 'remove_player', playerId: p.id })}
                      title="移出房间"
                      style={{
                        position: 'absolute',
                        top: 7,
                        right: 7,
                        width: 24,
                        height: 24,
                        borderRadius: 99,
                        background: 'var(--bg-soft)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                  <Avatar
                    avatar={p.avatar}
                    size={50}
                    isHost={p.id === room.hostId}
                    isBot={p.isBot}
                    online={p.online}
                  />
                  <div style={{ fontWeight: 700, fontSize: 14, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.nickname}
                    {p.id === user.id && <span style={{ color: 'var(--coral)', fontSize: 12 }}> (我)</span>}
                  </div>
                  <span
                    className="tag"
                    style={{
                      background: p.isBot ? '#F3F4F6' : 'var(--emerald-soft)',
                      color: p.isBot ? '#374151' : '#065F46',
                      fontSize: 11.5,
                    }}
                  >
                    {p.isBot ? '智能 AI 已就绪' : p.id === room.hostId ? '房主' : '已就绪'}
                  </span>
                </div>
              ))}

              {Array.from({ length: emptySlots }).map((_, idx) => (
                <div key={`empty_${idx}`} className="seat-card empty">
                  <span style={{ fontSize: 20 }}>+</span>
                  <span style={{ fontSize: 12.5 }}>等待好友或 AI</span>
                </div>
              ))}
            </div>

            {/* Draw & Undercover specific settings */}
            {isHost && (room.gameType === 'draw' || room.gameType === 'undercover') && (
              <div
                style={{
                  marginTop: 16,
                  padding: '12px 14px',
                  borderRadius: 14,
                  background: 'var(--bg-soft)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                  <Settings2 size={15} /> 房间设置
                </div>
                {room.gameType === 'draw' && (
                  <>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                      总轮数：
                      <select
                        className="input"
                        style={{ width: 'auto', padding: '5px 10px' }}
                        value={room.settings.draw?.rounds || 2}
                        onChange={(e) =>
                          sendWs({
                            type: 'update_settings',
                            settings: { draw: { rounds: Number(e.target.value) } },
                          })
                        }
                      >
                        <option value={1}>1 轮（快速）</option>
                        <option value={2}>2 轮（标准）</option>
                        <option value={3}>3 轮（尽兴）</option>
                      </select>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                      作画时间：
                      <select
                        className="input"
                        style={{ width: 'auto', padding: '5px 10px' }}
                        value={room.settings.draw?.drawTime || 75}
                        onChange={(e) =>
                          sendWs({
                            type: 'update_settings',
                            settings: { draw: { drawTime: Number(e.target.value) } },
                          })
                        }
                      >
                        <option value={60}>60 秒</option>
                        <option value={75}>75 秒</option>
                        <option value={90}>90 秒</option>
                      </select>
                    </label>
                  </>
                )}

                {room.gameType === 'undercover' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(room.settings.undercover?.enableBlank)}
                      onChange={(e) =>
                        sendWs({
                          type: 'update_settings',
                          settings: { undercover: { enableBlank: e.target.checked } },
                        })
                      }
                    />
                    加入 1 名「白板」角色（6人以上生效，无词语全靠临场发挥！）
                  </label>
                )}
              </div>
            )}

            {/* Start CTA */}
            <div style={{ marginTop: 18, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {isHost ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    style={{ flex: 1 }}
                    disabled={!canStart}
                    onClick={() => sendWs({ type: 'start_game' })}
                  >
                    <Play size={18} />
                    {canStart
                      ? `开始《${currentGame.name}》（${room.players.length}人局）`
                      : `还差 ${Math.max(0, currentGame.minPlayers - room.players.length)} 人即可开局`}
                  </button>
                  {!canStart && (
                    <button
                      type="button"
                      className="btn btn-dark btn-lg"
                      onClick={handleQuickFillAndStart}
                    >
                      <Bot size={18} /> 自动补齐AI并直接开局
                    </button>
                  )}
                </>
              ) : (
                <div
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: 13,
                    borderRadius: 14,
                    background: 'var(--bg-soft)',
                    fontWeight: 700,
                    color: 'var(--ink-secondary)',
                  }}
                >
                  已就绪！等待房主开启《{currentGame.name}》…
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Waiting Room Chat + Quick Rule Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card chat-panel" style={{ height: 420 }}>
            <div style={{ padding: '12px 16px', borderBottom: '1.5px solid var(--border-warm)', fontWeight: 700, fontSize: 14.5 }}>
              💬 房间聊天室
            </div>
            <div className="chat-messages">
              {(room.chat || []).map((m) => (
                <div key={m.id} className={`chat-msg ${m.kind === 'system' ? 'system' : ''}`}>
                  {m.kind === 'system' ? (
                    m.text
                  ) : (
                    <>
                      <strong style={{ marginRight: 6 }}>{m.nickname}:</strong>
                      <span>{m.text}</span>
                    </>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form className="chat-form" onSubmit={handleChatSubmit}>
              <input
                className="input"
                placeholder="和房间里的朋友打个招呼…"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                maxLength={120}
              />
              <button type="submit" className="btn btn-dark btn-sm">
                <Send size={14} />
              </button>
            </form>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
              📜 {currentGame.name} · 速览规则
            </strong>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
              {currentGame.rules.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
