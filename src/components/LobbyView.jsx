import React, { useState } from 'react';
import { Plus, Bot, ArrowRight, Trophy, BookOpen, RefreshCw, Users } from 'lucide-react';
import { Avatar } from './Avatar.jsx';

export function LobbyView({
  user,
  games,
  rooms,
  leaderboard,
  onCreateRoom,
  onJoinRoom,
  onRefreshLobby,
  onOpenRules,
}) {
  const [joinCode, setJoinCode] = useState('');

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div className="page-container fade-in">
      <div className="lobby-banner">
        <div>
          <span className="tag" style={{ background: '#FFFFFF', color: 'var(--coral)', marginBottom: 8 }}>
            🎉 欢迎回来，{user.nickname}
          </span>
          <h2 style={{ margin: '4px 0 6px', fontSize: 26, letterSpacing: '-0.02em' }}>
            选择一款派对游戏，随时开一桌！
          </h2>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14.5 }}>
            既可创建房间分享房间号邀请好友多端联机，也可一键补齐 AI 机器人独自畅玩 5-10 人桌游。
          </p>
        </div>

        <form className="join-bar" onSubmit={handleJoinSubmit}>
          <input
            placeholder="输入6位房间号"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            maxLength={6}
          />
          <button type="submit" className="btn btn-dark">
            加入房间 <ArrowRight size={15} />
          </button>
        </form>
      </div>

      <div className="lobby-grid">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 18 }}>🎲 精选多人桌游合集</h3>
            <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              招牌你画我猜 + 4 款经典多人桌游（含大富翁与狼人杀 4 大板子）
            </span>
          </div>

          <div className="game-cards-grid">
            {games.map((g) => (
              <div key={g.id} className={`card game-card ${g.featured ? 'game-card-featured' : ''}`}>
                <div className="game-card-head">
                  <div style={{ display: 'flex', gap: 13, alignItems: 'center' }}>
                    <div
                      className="game-icon-box"
                      style={{ background: g.accentSoft, border: `1.5px solid ${g.accent}33` }}
                    >
                      {g.icon}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <h4 style={{ margin: 0, fontSize: 18 }}>{g.name}</h4>
                        <span
                          className="tag"
                          style={{ background: g.accentSoft, color: g.accent }}
                        >
                          {g.badge}
                        </span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                        {g.englishName} · 约 {g.duration}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onOpenRules(g)}
                    title="查看玩法规则"
                  >
                    <BookOpen size={15} />
                  </button>
                </div>

                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.6, flex: 1 }}>
                  {g.description}
                </p>

                <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flex: 1, background: g.accent, boxShadow: 'none' }}
                    onClick={() => onCreateRoom(g.id, false)}
                  >
                    <Plus size={16} /> 创建房间
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onCreateRoom(g.id, true)}
                    title={`一键创建房间并自动补齐至 ${g.idealPlayers} 人 AI 对局`}
                  >
                    <Bot size={15} /> {g.idealPlayers}人AI速开
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Active Public Rooms */}
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 15 }}>
                <Users size={17} color="var(--coral)" />
                <span>大厅实时房间 ({rooms.length})</span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onRefreshLobby}
                title="刷新房间列表"
              >
                <RefreshCw size={14} />
              </button>
            </div>

            {rooms.length === 0 ? (
              <div
                style={{
                  padding: '22px 12px',
                  textAlign: 'center',
                  borderRadius: 14,
                  background: 'var(--bg-soft)',
                  color: 'var(--ink-muted)',
                  fontSize: 13,
                }}
              >
                当前暂无等待中的房间
                <br />
                点击左侧任意游戏立即创建一桌吧！
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {rooms.map((r) => (
                  <div key={r.code} className="room-list-item">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{r.gameIcon}</span>
                        <strong style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.name}
                        </strong>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {r.gameName} · 房号 <code>{r.code}</code> · {r.playerCount}/{r.maxPlayers}人
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`btn btn-sm ${r.status === 'waiting' ? 'btn-primary' : 'btn-soft'}`}
                      disabled={r.status !== 'waiting'}
                      onClick={() => onJoinRoom(r.code)}
                    >
                      {r.status === 'waiting' ? '加入' : '游戏中'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Leaderboard */}
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 15, marginBottom: 14 }}>
              <Trophy size={17} color="#D97706" />
              <span>派对积分榜</span>
            </div>

            {leaderboard.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--ink-muted)', textAlign: 'center', padding: 12 }}>
                完成首局游戏即可登上排行榜！
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {leaderboard.slice(0, 6).map((u, idx) => (
                  <div
                    key={u.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '7px 10px',
                      borderRadius: 12,
                      background: u.id === user.id ? 'var(--coral-soft)' : 'var(--bg-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                      <span
                        style={{
                          width: 22,
                          textAlign: 'center',
                          fontWeight: 800,
                          fontSize: 13,
                          color: idx === 0 ? '#D97706' : idx === 1 ? '#64748B' : idx === 2 ? '#B45309' : 'var(--ink-muted)',
                        }}
                      >
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}`}
                      </span>
                      <Avatar avatar={u.avatar} size={30} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {u.nickname}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {u.stats.wins} 胜 / {u.stats.gamesPlayed} 局
                        </div>
                      </div>
                    </div>
                    <strong style={{ fontSize: 14, color: 'var(--coral)', fontVariantNumeric: 'tabular-nums' }}>
                      {u.stats.totalScore} 分
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
