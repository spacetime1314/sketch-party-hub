import React, { useState } from 'react';
import { LogIn, UserPlus, Sparkles, Users, Gamepad2 } from 'lucide-react';
import { api } from '../api.js';

const DEFAULT_AVATARS = [
  { emoji: '🦊', bg: '#FFE8D6' },
  { emoji: '🐼', bg: '#E5E7EB' },
  { emoji: '🐱', bg: '#FEF3C7' },
  { emoji: '🐶', bg: '#FDE68A' },
  { emoji: '🦁', bg: '#FED7AA' },
  { emoji: '🐸', bg: '#D1FAE5' },
  { emoji: '🦄', bg: '#F3E8FF' },
  { emoji: '🐙', bg: '#FCE7F3' },
  { emoji: '🦉', bg: '#E0E7FF' },
  { emoji: '🐧', bg: '#DBEAFE' },
  { emoji: '🐻', bg: '#F5E6D3' },
  { emoji: '🐰', bg: '#FFE4E6' },
];

export function AuthView({ avatars = DEFAULT_AVATARS, invitedRoomCode = '', onAuthenticated }) {
  const [mode, setMode] = useState('login'); // login | register
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(avatars[0] || DEFAULT_AVATARS[0]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const list = avatars.length ? avatars : DEFAULT_AVATARS;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await api.login({ username, password })
          : await api.register({
              username,
              password,
              nickname: nickname || username,
              avatar: selectedAvatar,
            });
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ username: 'demo', password: '123456' });
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.guest('');
      onAuthenticated(res.user, res.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell fade-in">
      <div className="auth-hero">
        <div className="brand">
          <div className="brand-mark">🎨</div>
          <span>画桌派对 · PartyHub</span>
        </div>

        <h1>
          你画我猜 + 经典多人桌游
          <br />
          <span style={{ color: 'var(--coral)' }}>5人以上才够味</span> 的聚会客厅
        </h1>

        <p>
          支持真实账号注册登录、多人房间实时联机，内置智能 AI 陪玩机器人——哪怕独自测试也能一键补齐 6-10 人满员开黑！
        </p>

        <div className="auth-showcase">
          <div className="showcase-tile">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 26 }}>🎨</span>
              <span className="tag" style={{ background: '#FFF0EC', color: '#C94426' }}>2-12人 · 招牌</span>
            </div>
            <strong>你画我猜</strong>
            <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              流畅画板 + 油漆桶填充 + 实时抢答，AI 画师也能一笔一画作画！
            </span>
          </div>

          <div className="showcase-tile">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 26 }}>🕵️</span>
              <span className="tag" style={{ background: '#FEF3C7', color: '#B45309' }}>5-12人</span>
            </div>
            <strong>谁是卧底</strong>
            <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              相近词条暗中博弈，轮流描述与公投放逐，支持白板模式！
            </span>
          </div>

          <div className="showcase-tile">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 26 }}>⚔️</span>
              <span className="tag" style={{ background: '#DBEAFE', color: '#1E40AF' }}>5-10人</span>
            </div>
            <strong>阿瓦隆</strong>
            <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              梅林、派西维尔、莫甘娜与刺客巅峰对决，全程无淘汰烧脑神作！
            </span>
          </div>

          <div className="showcase-tile">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 26 }}>🐺</span>
              <span className="tag" style={{ background: '#EDE9FE', color: '#6D28D9' }}>6-12人 · 4大板子</span>
            </div>
            <strong>狼人杀</strong>
            <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              预女猎 / 预女猎白 / 预女猎守 / 狼王守卫四大主流板子全覆盖！
            </span>
          </div>

          <div className="showcase-tile" style={{ gridColumn: '1 / -1', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 28 }}>🎲</span>
              <div>
                <strong>大富翁（经典中国城 / 环游世界 / 梦幻海岛）</strong>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                  双骰买地盖酒店、同色垄断翻倍收租、命运机会卡与免费停车大奖池！
                </div>
              </div>
            </div>
            <span className="tag" style={{ background: '#D1FAE5', color: '#065F46', flexShrink: 0 }}>
              2-8人 · 3大地图
            </span>
          </div>
        </div>
      </div>

      <div className="card auth-card">
        {invitedRoomCode && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 13,
              background: 'var(--emerald-soft)',
              color: '#065F46',
              fontSize: 13,
              fontWeight: 700,
              marginBottom: 14,
              textAlign: 'center',
            }}
          >
            🎉 收到房间 <code>{invitedRoomCode}</code> 的联机邀请！登录或点「游客快速体验」后将自动入房
          </div>
        )}

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            <LogIn size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            账号登录
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            <UserPlus size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            注册新账号
          </button>
        </div>

        {error && <div className="alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">用户名</label>
            <input
              className="input"
              placeholder={mode === 'login' ? '输入用户名（如 demo）' : '2-20位字母、数字或中文'}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoComplete="username"
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label">游戏昵称</label>
              <input
                className="input"
                placeholder="大家在房间里看到的名字"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                maxLength={16}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">密码</label>
            <input
              className="input"
              type="password"
              placeholder={mode === 'login' ? '输入密码（演示密码 123456）' : '至少 4 位密码'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label className="form-label">选择你的桌游头像</label>
              <div className="avatar-picker">
                {list.map((av) => {
                  const isSel = selectedAvatar.emoji === av.emoji;
                  return (
                    <button
                      key={av.emoji}
                      type="button"
                      className={`avatar-choice ${isSel ? 'selected' : ''}`}
                      style={{ backgroundColor: av.bg }}
                      onClick={() => setSelectedAvatar(av)}
                    >
                      {av.emoji}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%', marginTop: 6 }}
            disabled={loading}
          >
            <Gamepad2 size={18} />
            {loading ? '正在进入派对大厅…' : mode === 'login' ? '立即登录' : '注册并进入大厅'}
          </button>
        </form>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            margin: '18px 0 14px',
            color: 'var(--ink-muted)',
            fontSize: 12,
          }}
        >
          <div style={{ flex: 1, height: 1, background: 'var(--border-warm)' }} />
          <span>快捷登录通道</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border-warm)' }} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleDemoLogin}
            disabled={loading}
          >
            <Sparkles size={15} color="#D97706" />
            演示账号登录
          </button>
          <button
            type="button"
            className="btn btn-soft"
            onClick={handleGuestLogin}
            disabled={loading}
          >
            <Users size={15} />
            游客快速体验
          </button>
        </div>

        <p style={{ fontSize: 12, color: 'var(--ink-muted)', textAlign: 'center', margin: '14px 0 0' }}>
          演示账号：<code>demo</code> / 密码：<code>123456</code>（注册账号与战绩将持久保存在本地）
        </p>
      </div>
    </div>
  );
}
