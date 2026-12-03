import { useEffect, useState, type CSSProperties } from 'react';
import type { PublicPlayer, PublicView } from '../../shared/types';
import { GEN_LABEL } from '../../shared/types';
import { useRoom, type Conn } from '../lib/net';
import * as sfx from '../lib/sound';
import { preloadGsap } from '../lib/motion';
import { Avatar, Icon, Moon, flag } from '../ui/art';
import { Stage, StageFrame } from '../game/Stage';
import { Cloud, Gone, MuteButton } from '../game/common';
import '../styles/game.css';

export default function Screen({ code }: { code: string }) {
  const { conn, pub, host, status } = useRoom(code, 'screen');
  const [unlocked, setUnlocked] = useState(sfx.audioReady());

  useEffect(() => {
    preloadGsap();
    document.title = `Moonlight · ${code}`;
    const unlock = () => {
      sfx.unlock();
      setTimeout(() => setUnlocked(sfx.audioReady()), 50);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    // keep the TV awake through the night
    let lock: any;
    const wake = async () => {
      try {
        lock = await (navigator as any).wakeLock?.request('screen');
      } catch {
        /* not available */
      }
    };
    void wake();
    const vis = () => document.visibilityState === 'visible' && void wake();
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', vis);
      lock?.release?.();
    };
  }, [code]);

  if (status === 'gone') return <Gone code={code} />;
  if (!pub)
    return (
      <div className="sky page-loader">
        <Moon phase={0.3} size={120} />
      </div>
    );

  return (
    <div className="screen sky">
      <StageFrame>{pub.phase.kind === 'lobby' ? <Lobby pub={pub} conn={conn} host={host} /> : <Stage pub={pub} sound />}</StageFrame>
      {host && pub.phase.kind !== 'lobby' && <HostBar pub={pub} conn={conn} />}
      <div className="screen__corner">
        <MuteButton />
      </div>
      {status === 'cloud' && <Cloud />}
      {!unlocked && pub.phase.kind !== 'lobby' && (
        <button className="tapsound" onClick={() => (sfx.unlock(), setUnlocked(true))}>
          <Icon name="sound" size={20} /> Tap anywhere to wake the drums
        </button>
      )}
    </div>
  );
}

function Lobby({ pub, conn, host }: { pub: PublicView; conn: Conn; host: boolean }) {
  const [qr, setQr] = useState('');
  const [family, setFamily] = useState(pub.family);
  const [editing, setEditing] = useState(false);
  const [confirmKick, setConfirmKick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const joinUrl = `${location.origin}/room/${pub.code}`;
  const people = pub.order.map((id) => pub.players[id]).filter(Boolean);
  useEffect(() => {
    import('qrcode').then((Q) => Q.toString(joinUrl, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0E1638', light: '#F3EBD300' } }).then(setQr));
  }, [joinUrl]);
  useEffect(() => setFamily(pub.family), [pub.family]);
  const prevCount = useState({ n: people.length })[0];
  useEffect(() => {
    if (people.length > prevCount.n) sfx.kalimba(people.length * 2, 0, 0.3);
    prevCount.n = people.length;
  }, [people.length, prevCount]);

  const start = async (length: 'short' | 'full') => {
    sfx.unlock();
    setBusy(true);
    await conn.host({ type: 'start', length });
    setBusy(false);
  };
  const saveFamily = async () => {
    setEditing(false);
    if (family.trim() && family !== pub.family) await conn.host({ type: 'family', name: family.trim() });
  };
  const ready = people.length >= 3;
  return (
    <div className="stage stage--lobby">
      <div className="stage__band" />
      <div className="lobby">
        <div className="lobby__left">
          <div className="lobby__moonrow">
            <Moon phase={0.14} size={120} />
            <div>
              <p className="kicker">Tonight under the moon</p>
              {editing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveFamily();
                  }}
                >
                  <input className="input lobby__family-input" autoFocus maxLength={30} value={family} onChange={(e) => setFamily(e.target.value)} onBlur={saveFamily} />
                </form>
              ) : (
                <h1 className="lobby__family" onClick={() => host && setEditing(true)} title={host ? 'Rename' : undefined}>
                  {pub.family}
                  {host && <Icon name="pen" size={26} />}
                </h1>
              )}
            </div>
          </div>

          <div className="lobby__join">
            <p>
              On your phone, scan the code or go to <b>{location.host}</b> and enter
            </p>
            <div className="lobby__code" aria-label={`Room code ${pub.code.split('').join(' ')}`}>
              {pub.code.split('').map((c, i) => (
                <span key={i}>{c}</span>
              ))}
            </div>
          </div>

          <div className="lobby__people">
            {people.length === 0 && <p className="lobby__empty">The first lantern is waiting to be lit…</p>}
            {people.map((p, i) => (
              <div key={p.id} className="lobby__seat" style={{ '--i': i } as CSSProperties}>
                <Avatar p={p} size={84} lit />
                <b>{p.name}</b>
                <small>
                  {GEN_LABEL[p.gen]}
                  {p.remote ? ` · ${p.city ?? 'far away'} ${flag(p.country)}` : ''}
                </small>
                {host && (
                  <button className={`lobby__kick ${confirmKick === p.id ? 'lobby__kick--sure' : ''}`} onClick={() => (confirmKick === p.id ? (conn.host({ type: 'kick', playerId: p.id }), setConfirmKick(null)) : setConfirmKick(p.id))} aria-label={`Remove ${p.name}`}>
                    {confirmKick === p.id ? 'Remove?' : <Icon name="close" size={16} />}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="lobby__right">
          {qr ? <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} /> : <div className="qr" />}
          {host ? (
            <div className="lobby__start">
              <button className="btn btn--big btn--wide" disabled={!ready || busy} onClick={() => start('full')}>
                <Icon name="moon" /> Begin the full night <small>~20 min</small>
              </button>
              <button className="btn btn--ghost btn--wide" disabled={!ready || busy} onClick={() => start('short')}>
                Short night <small>~10 min</small>
              </button>
              <p className="lobby__need">{ready ? `${people.length} around the fire. Ready when you are.` : `${3 - people.length} more to begin · 3 to 12 players`}</p>
            </div>
          ) : (
            <p className="lobby__need">Waiting for the host to begin…</p>
          )}
        </div>
      </div>
    </div>
  );
}

function HostBar({ pub, conn }: { pub: PublicView; conn: Conn }) {
  const [sure, setSure] = useState<'end' | null>(null);
  const [open, setOpen] = useState(false);
  const [kick, setKick] = useState<string | null>(null);
  const people: PublicPlayer[] = pub.order.map((id) => pub.players[id]).filter(Boolean);
  if (pub.phase.kind === 'book') return null;
  return (
    <div className="hostbar" role="toolbar" aria-label="Host controls">
      {pub.paused ? (
        <button className="iconbtn" onClick={() => conn.host({ type: 'resume' })} title="Resume">
          <Icon name="play" size={20} />
        </button>
      ) : (
        <button className="iconbtn" onClick={() => conn.host({ type: 'pause' })} title="Pause">
          <Icon name="pause" size={20} />
        </button>
      )}
      <button className="iconbtn" onClick={() => conn.host({ type: 'skip' })} title="Skip ahead">
        <Icon name="skip" size={20} />
      </button>
      <button className="iconbtn" onClick={() => setOpen((o) => !o)} title="Players">
        <Icon name="people" size={20} />
      </button>
      {sure === 'end' ? (
        <button className="btn btn--kola btn--small" onClick={() => (conn.host({ type: 'end' }), setSure(null))}>
          End the night?
        </button>
      ) : (
        <button className="iconbtn" onClick={() => setSure('end')} title="End the night">
          <Icon name="stop" size={20} />
        </button>
      )}
      {open && (
        <div className="hostbar__people">
          {people.map((p) => (
            <div key={p.id}>
              <Avatar p={p} size={30} /> <span>{p.name}</span>
              {!p.bot && (
                <button className="btn btn--ghost btn--small" onClick={() => (kick === p.id ? (conn.host({ type: 'kick', playerId: p.id }), setKick(null)) : setKick(p.id))}>
                  {kick === p.id ? 'Sure?' : 'Remove'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
