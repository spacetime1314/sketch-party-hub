import React, { useEffect, useState, useRef, useCallback } from 'react';
import { LogOut, User, X, Wifi, WifiOff, Award, Volume2, VolumeX, QrCode } from 'lucide-react';
import { api, createWsUrl, getSavedToken, saveToken } from './api.js';
import { sfx } from './sfx.js';
import { Avatar } from './components/Avatar.jsx';
import { AuthView } from './components/AuthView.jsx';
import { LobbyView } from './components/LobbyView.jsx';
import { RoomWaitingView } from './components/RoomWaitingView.jsx';
import { InviteModal } from './components/InviteModal.jsx';
import { DrawGameView } from './components/games/DrawGameView.jsx';
import { MonopolyGameView } from './components/games/MonopolyGameView.jsx';
import { UndercoverGameView } from './components/games/UndercoverGameView.jsx';
import { AvalonGameView } from './components/games/AvalonGameView.jsx';
import { WerewolfGameView } from './components/games/WerewolfGameView.jsx';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getSavedToken());
  const [games, setGames] = useState([]);
  const [avatars, setAvatars] = useState([]);
  const [werewolfBoards, setWerewolfBoards] = useState([]);
  const [werewolfRoleMeta, setWerewolfRoleMeta] = useState({});
  const [monopolyMaps, setMonopolyMaps] = useState([]);
  const [muted, setMuted] = useState(() => sfx.isMuted());
  const [rooms, setRooms] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [currentRoom, setCurrentRoom] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);

  const [toasts, setToasts] = useState([]);
  const [rulesModalGame, setRulesModalGame] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editNickname, setEditNickname] = useState('');
  const [editAvatar, setEditAvatar] = useState(null);
  const [invitedRoomCode, setInvitedRoomCode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || '').trim().toUpperCase().slice(0, 6);
    } catch {
      return '';
    }
  });

  const wsRef = useRef(null);
  const eventListenersRef = useRef(new Set());
  const reconnectTimerRef = useRef(null);
  const pendingRoomRef = useRef(invitedRoomCode);

  const addToast = useCallback((text, tone = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    try {
      const res = await api.getLeaderboard();
      setLeaderboard(res.leaderboard || []);
    } catch {
      // ignore
    }
  }, []);

  // Initial load: metadata + restore session
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const meta = await api.getMeta();
        if (!active) return;
        setGames(meta.games || []);
        setAvatars(meta.avatars || []);
        setWerewolfBoards(meta.werewolfBoards || []);
        setWerewolfRoleMeta(meta.werewolfRoleMeta || {});
        setMonopolyMaps(meta.monopolyMaps || []);
      } catch {
        // ignore
      }
      try {
        const me = await api.getMe();
        if (!active) return;
        setUser(me.user);
        if (me.token) {
          saveToken(me.token);
          setToken(me.token);
        }
        refreshLeaderboard();
      } catch {
        saveToken('');
        setToken('');
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshLeaderboard]);

  // WebSocket lifecycle when authenticated
  useEffect(() => {
    if (!user || !token) return;
    let closedByUser = false;

    const connect = () => {
      if (closedByUser) return;
      const ws = new WebSocket(createWsUrl(token));
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        if (pendingRoomRef.current) {
          const code = pendingRoomRef.current;
          pendingRoomRef.current = '';
          setInvitedRoomCode('');
          ws.send(JSON.stringify({ type: 'join_room', code }));
          try {
            window.history.replaceState({}, '', window.location.pathname);
          } catch {
            // ignore
          }
        }
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          switch (msg.type) {
            case 'lobby_rooms':
              setRooms(msg.rooms || []);
              break;
            case 'room_state':
              setCurrentRoom(msg.room);
              break;
            case 'left_room':
              setCurrentRoom(null);
              if (msg.reason) addToast(msg.reason, 'info');
              refreshLeaderboard();
              break;
            case 'user_updated':
              setUser(msg.user);
              refreshLeaderboard();
              break;
            case 'game_event':
              for (const fn of eventListenersRef.current) {
                fn(msg.event, msg.payload);
              }
              break;
            case 'error':
              addToast(msg.message || '操作失败', 'error');
              break;
            case 'auth_error':
              addToast(msg.message || '登录已过期', 'error');
              saveToken('');
              setToken('');
              setUser(null);
              setCurrentRoom(null);
              break;
            default:
              break;
          }
        } catch {
          // ignore invalid message
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByUser) {
          reconnectTimerRef.current = setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByUser = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setWsConnected(false);
    };
  }, [user?.id, token, addToast, refreshLeaderboard]);

  const sendWs = useCallback(
    (payload) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== 1) {
        addToast('正在重新连接服务器，请稍候…', 'error');
        return;
      }
      ws.send(JSON.stringify(payload));
    },
    [addToast]
  );

  const subscribeGameEvent = useCallback((listener) => {
    eventListenersRef.current.add(listener);
    return () => {
      eventListenersRef.current.delete(listener);
    };
  }, []);

  const handleAuthenticated = (loggedUser, newToken) => {
    saveToken(newToken);
    setToken(newToken);
    setUser(loggedUser);
    refreshLeaderboard();
    addToast(`欢迎进入画桌派对，${loggedUser.nickname}！`, 'success');
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    saveToken('');
    setToken('');
    setUser(null);
    setCurrentRoom(null);
    addToast('已安全退出登录', 'info');
  };

  const openProfile = () => {
    if (!user) return;
    setEditNickname(user.nickname);
    setEditAvatar(user.avatar);
    setProfileOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const res = await api.updateProfile({ nickname: editNickname, avatar: editAvatar });
      setUser(res.user);
      setProfileOpen(false);
      refreshLeaderboard();
      addToast('个人资料已更新！', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (booting) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 12,
        }}
      >
        <div className="brand-mark" style={{ width: 56, height: 56, fontSize: 30 }}>
          🎨
        </div>
        <strong>正在进入画桌派对…</strong>
      </div>
    );
  }

  return (
    <>
      {/* Global Toasts */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>

      {!user ? (
        <AuthView
          avatars={avatars}
          invitedRoomCode={invitedRoomCode}
          onAuthenticated={handleAuthenticated}
        />
      ) : (
        <>
          {/* Persistent Top Navigation */}
          <header className="topbar">
            <div
              className="brand"
              style={{ cursor: 'pointer' }}
              onClick={() => {
                if (currentRoom && currentRoom.status === 'waiting') {
                  sendWs({ type: 'leave_room' });
                }
              }}
            >
              <div className="brand-mark">🎨</div>
              <span>画桌派对</span>
              {currentRoom && (
                <span className="tag" style={{ background: 'var(--bg-soft)', color: 'var(--ink-secondary)', fontSize: 12 }}>
                  房号 {currentRoom.code}
                </span>
              )}
            </div>

            <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => setInviteOpen(true)}
                title="同 Wi-Fi 手机扫码联机"
              >
                <QrCode size={15} /> <span className="hide-xs">扫码联机</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const next = !muted;
                  sfx.setMuted(next);
                  setMuted(next);
                  if (!next) sfx.playCoin();
                }}
                title={muted ? '开启桌游音效' : '静音桌游音效'}
              >
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>

              <span
                className="tag"
                style={{
                  background: wsConnected ? 'var(--emerald-soft)' : 'var(--crimson-soft)',
                  color: wsConnected ? '#065F46' : '#991B1B',
                }}
              >
                {wsConnected ? <Wifi size={13} /> : <WifiOff size={13} />}
                {wsConnected ? '联机已就绪' : '重连中…'}
              </span>

              <button type="button" className="user-pill" onClick={openProfile}>
                <Avatar avatar={user.avatar} size={32} />
                <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{user.nickname}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                    {user.stats?.totalScore || 0} 分 · {user.stats?.wins || 0} 胜
                  </div>
                </div>
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLogout}
                title="退出登录"
              >
                <LogOut size={15} />
              </button>
            </div>
          </header>

          {/* Main View Router */}
          {!currentRoom ? (
            <LobbyView
              user={user}
              games={games}
              rooms={rooms}
              leaderboard={leaderboard}
              onCreateRoom={(gameType, autoFillBots) =>
                sendWs({ type: 'create_room', gameType, autoFillBots })
              }
              onJoinRoom={(code) => sendWs({ type: 'join_room', code })}
              onRefreshLobby={() => {
                sendWs({ type: 'sync_lobby' });
                refreshLeaderboard();
              }}
              onOpenRules={(g) => setRulesModalGame(g)}
            />
          ) : currentRoom.status === 'waiting' || !currentRoom.gameState ? (
            <RoomWaitingView
              room={currentRoom}
              user={user}
              games={games}
              werewolfBoards={werewolfBoards}
              werewolfRoleMeta={werewolfRoleMeta}
              monopolyMaps={monopolyMaps}
              sendWs={sendWs}
              onOpenRules={(g) => setRulesModalGame(g)}
              onOpenInvite={() => setInviteOpen(true)}
              onToast={addToast}
            />
          ) : currentRoom.gameType === 'draw' ? (
            <DrawGameView
              room={currentRoom}
              user={user}
              sendWs={sendWs}
              subscribeGameEvent={subscribeGameEvent}
            />
          ) : currentRoom.gameType === 'monopoly' ? (
            <MonopolyGameView room={currentRoom} user={user} sendWs={sendWs} />
          ) : currentRoom.gameType === 'undercover' ? (
            <UndercoverGameView room={currentRoom} user={user} sendWs={sendWs} />
          ) : currentRoom.gameType === 'avalon' ? (
            <AvalonGameView room={currentRoom} user={user} sendWs={sendWs} />
          ) : (
            <WerewolfGameView room={currentRoom} user={user} sendWs={sendWs} />
          )}
        </>
      )}

      {/* Invite QR Modal */}
      {inviteOpen && (
        <InviteModal
          roomCode={currentRoom?.code || ''}
          roomName={currentRoom?.name || ''}
          onClose={() => setInviteOpen(false)}
          onToast={addToast}
        />
      )}

      {/* Rules Modal */}
      {rulesModalGame && (
        <div className="modal-backdrop" onClick={() => setRulesModalGame(null)}>
          <div className="modal-card fade-in" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 28 }}>{rulesModalGame.icon}</span>
                <div>
                  <h3 style={{ margin: 0 }}>{rulesModalGame.name} · 玩法规则</h3>
                  <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    支持 {rulesModalGame.minPlayers}-{rulesModalGame.maxPlayers} 人 · 约 {rulesModalGame.duration}
                  </span>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRulesModalGame(null)}>
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)', lineHeight: 1.65 }}>
              {rulesModalGame.description}
            </p>
            <ol style={{ paddingLeft: 20, fontSize: 14, lineHeight: 1.75, color: 'var(--ink-primary)' }}>
              {rulesModalGame.rules.map((r, i) => (
                <li key={i} style={{ marginBottom: 6 }}>
                  {r}
                </li>
              ))}
            </ol>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 12 }}
              onClick={() => setRulesModalGame(null)}
            >
              我明白了！
            </button>
          </div>
        </div>
      )}

      {/* Profile & Match Stats Modal */}
      {profileOpen && user && (
        <div className="modal-backdrop" onClick={() => setProfileOpen(false)}>
          <div className="modal-card fade-in" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 17 }}>
                <User size={18} color="var(--coral)" /> 玩家资料与战绩
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setProfileOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                marginBottom: 18,
              }}
            >
              <div style={{ padding: 12, borderRadius: 14, background: 'var(--bg-soft)', textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--coral)' }}>
                  {user.stats?.totalScore || 0}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>总积分</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, background: 'var(--bg-soft)', textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 900 }}>{user.stats?.gamesPlayed || 0}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>总局数</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, background: 'var(--bg-soft)', textAlign: 'center' }}>
                <div style={{ fontSize: 22, fontWeight: 900, color: 'var(--emerald)' }}>
                  {user.stats?.wins || 0}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>获胜场次</div>
              </div>
            </div>

            {user.stats?.byGame && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-secondary)', marginBottom: 8 }}>
                  <Award size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} /> 各桌游战绩
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {games.map((g) => {
                    const st = user.stats.byGame[g.id] || { played: 0, wins: 0 };
                    return (
                      <div
                        key={g.id}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 12,
                          background: 'var(--bg-soft)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 13,
                        }}
                      >
                        <span>{g.icon} {g.name}</span>
                        <strong>{st.wins}胜 / {st.played}局</strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveProfile}>
              <div className="form-group">
                <label className="form-label">修改昵称（账号：{user.username}）</label>
                <input
                  className="input"
                  value={editNickname}
                  onChange={(e) => setEditNickname(e.target.value)}
                  maxLength={16}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">更换头像</label>
                <div className="avatar-picker">
                  {avatars.map((av) => (
                    <button
                      key={av.emoji}
                      type="button"
                      className={`avatar-choice ${editAvatar?.emoji === av.emoji ? 'selected' : ''}`}
                      style={{ backgroundColor: av.bg }}
                      onClick={() => setEditAvatar(av)}
                    >
                      {av.emoji}
                    </button>
                  ))}
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                保存个人资料
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
