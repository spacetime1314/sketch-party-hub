import React, { useEffect, useState } from 'react';
import { X, Copy, Check, Smartphone, Wifi } from 'lucide-react';
import { api } from '../api.js';

export function InviteModal({ roomCode = '', roomName = '', onClose, onToast }) {
  const [network, setNetwork] = useState(null);
  const [selectedBase, setSelectedBase] = useState('');
  const [copied, setCopied] = useState(false);

  const isLocalHost =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const net = await api.getNetwork();
        if (!active) return;
        setNetwork(net);
        if (isLocalHost && net.primaryLanUrl) {
          setSelectedBase(net.primaryLanUrl);
        } else {
          setSelectedBase(window.location.origin);
        }
      } catch {
        if (active) setSelectedBase(window.location.origin);
      }
    })();
    return () => {
      active = false;
    };
  }, [isLocalHost]);

  const base = selectedBase || window.location.origin;
  const inviteUrl = roomCode ? `${base}/?room=${encodeURIComponent(roomCode)}` : base;
  const qrSrc = `/api/qrcode?text=${encodeURIComponent(inviteUrl)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      onToast?.('邀请链接已复制，发给好友即可打开！', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast?.(`请手动复制链接：${inviteUrl}`, 'info');
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card fade-in" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 17 }}>
            <Smartphone size={18} color="var(--coral)" />
            {roomCode ? `扫码加入房间 ${roomCode}` : '同 Wi-Fi 手机扫码联机'}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ textAlign: 'center' }}>
          {roomName && (
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginBottom: 10 }}>
              房间：<strong>{roomName}</strong>（好友扫码登录后自动入房！）
            </div>
          )}

          <div
            style={{
              display: 'inline-flex',
              padding: 12,
              borderRadius: 18,
              background: '#FFFFFF',
              border: '2px solid var(--border-warm)',
              boxShadow: 'var(--shadow-card)',
              marginBottom: 14,
            }}
          >
            <img
              src={qrSrc}
              alt="联机二维码"
              width={216}
              height={216}
              style={{ display: 'block', borderRadius: 8 }}
            />
          </div>

          {isLocalHost && network?.lanUrls?.length > 1 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 12 }}>
              {network.lanUrls.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  className={`btn btn-sm ${selectedBase === item.url ? 'btn-dark' : 'btn-soft'}`}
                  onClick={() => setSelectedBase(item.url)}
                >
                  {item.name} ({item.address})
                </button>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 12,
              background: 'var(--bg-soft)',
              border: '1.5px solid var(--border-warm)',
              marginBottom: 14,
            }}
          >
            <code
              style={{
                flex: 1,
                fontSize: 12.5,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                textAlign: 'left',
              }}
            >
              {inviteUrl}
            </code>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? '已复制' : '复制'}
            </button>
          </div>

          <div
            style={{
              textAlign: 'left',
              padding: '10px 13px',
              borderRadius: 12,
              background: '#FFF8F1',
              border: '1px solid #FDBA74',
              fontSize: 12.5,
              color: '#9A3412',
              lineHeight: 1.6,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 2 }}>
              <Wifi size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              同 Wi-Fi 手机联机小贴士：
            </div>
            1. 手机与电脑连同一个 Wi-Fi，用手机相机或微信扫一扫上方二维码即可进入。
            <br />
            2. 若手机打不开，请允许 Node.js 通过 Windows 防火墙（3000 端口），或改用手机热点互联。
          </div>
        </div>
      </div>
    </div>
  );
}
