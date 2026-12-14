import React, { useState, useEffect, useRef } from 'react';
import { Zap, Play, RotateCcw, Move, Volume2, VolumeX, Trophy } from 'lucide-react';
import { createGame, stepGame } from './arcade-engine.js';

async function request(path, body) {
  const response = await fetch('/api' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Enregistrement indisponible.');
  return data;
}

export default function Arcade() {
  const canvas = useRef(),
    engine = useRef({ playing: false, x: 500, keys: {}, game: createGame(0), inputs: [] }),
    onEnd = useRef(),
    audio = useRef(null);
  const [firstName, setFirstName] = useState(''),
    [lastName, setLastName] = useState(''),
    [playing, setPlaying] = useState(false),
    [score, setScore] = useState(0),
    [seconds, setSeconds] = useState(0),
    [over, setOver] = useState(false),
    [outcome, setOutcome] = useState(null),
    [resultSplash, setResultSplash] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saveStatus, setSaveStatus] = useState(''),
    [muted, setMuted] = useState(true),
    [leader, setLeader] = useState(null),
    [best, setBest] = useState(() => {
      try {
        return Number(localStorage.getItem('gd-best-v2')) || 0;
      } catch {
        return 0;
      }
    });
  const refreshLeader = () =>
    fetch('/api/arcade/leader')
      .then((r) => r.json())
      .then(setLeader)
      .catch(() => {});
  useEffect(() => {
    refreshLeader();
  }, []);
  useEffect(() => {
    if (!resultSplash) return;
    const timeout = setTimeout(() => setResultSplash(false), 1600);
    return () => clearTimeout(timeout);
  }, [resultSplash]);
  useEffect(() => {
    engine.current.sound = !muted;
  }, [muted]);
  function beep(freq) {
    if (!engine.current.sound) return;
    try {
      const context =
        audio.current || (audio.current = new (window.AudioContext || window.webkitAudioContext)());
      const osc = context.createOscillator(),
        gain = context.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.03, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + 0.12);
    } catch {}
  }
  onEnd.current = async () => {
    const e = engine.current,
      value = Math.floor(e.game.score),
      isRecord = value > e.recordToBeat;
    setOutcome({ kind: isRecord ? 'record' : 'over', previous: e.recordToBeat });
    setResultSplash(true);
    beep(isRecord ? 880 : 140);
    setPlaying(false);
    setOver(true);
    setScore(value);
    setBest((old) => {
      const next = Math.max(old, value);
      try {
        localStorage.setItem('gd-best-v2', String(next));
      } catch {}
      return next;
    });
    setSaveStatus('Enregistrement de ton score…');
    try {
      await request('/arcade/finish', { runId: e.runId, ticks: e.game.tick, inputs: e.inputs });
      setSaveStatus('Ton score est enregistré. L’équipe peut le retrouver dans le classement.');
      refreshLeader();
    } catch (err) {
      setSaveStatus('');
      setError(err.message);
    }
  };
  useEffect(() => {
    const el = canvas.current,
      ctx = el.getContext('2d');
    el.width = 800;
    el.height = 480;
    const e = engine.current;
    let frame,
      last = 0,
      accumulator = 0;
    const down = (ev) => {
        if (
          ['ArrowLeft', 'ArrowRight', 'a', 'd', 'q', 'A', 'D', 'Q'].includes(ev.key) &&
          document.activeElement === el
        ) {
          ev.preventDefault();
          e.keys[ev.key] = true;
        }
      },
      up = (ev) => delete e.keys[ev.key],
      blur = () => {
        e.keys = {};
      };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    const render = (time) => {
      frame = requestAnimationFrame(render);
      const dt = Math.min((time - last) / 1000, 0.05) || 0;
      last = time;
      if (e.playing) {
        accumulator += dt;
        while (accumulator >= 1 / 60 && e.playing) {
          accumulator -= 1 / 60;
          if (e.keys.ArrowLeft || e.keys.q || e.keys.a || e.keys.Q || e.keys.A) e.x -= 12;
          if (e.keys.ArrowRight || e.keys.d || e.keys.D) e.x += 12;
          e.x = Math.max(30, Math.min(970, Math.round(e.x)));
          if (!e.inputs.length || e.inputs.at(-1)[1] !== e.x) e.inputs.push([e.game.tick, e.x]);
          const previous = e.game.score,
            previousPower = e.game.invincibleUntil;
          stepGame(e.game, e.x);
          if (e.game.invincibleUntil > previousPower) beep(1040);
          if (e.game.score - previous > 90) beep(700);
          setScore(Math.floor(e.game.score));
          setSeconds(Math.floor(e.game.tick / 60));
          if (e.game.finished) {
            e.playing = false;
            onEnd.current();
          }
        }
      } else accumulator = 0;
      ctx.fillStyle = '#0d0d18';
      ctx.fillRect(0, 0, 800, 480);
      ctx.strokeStyle = '#242239';
      for (let x = 0; x < 800; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 480);
        ctx.stroke();
      }
      for (let y = (time * 0.035) % 50; y < 480; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(800, y);
        ctx.stroke();
      }
      const hue = (time * 0.12) % 360,
        powered = e.playing && e.game.tick < e.game.invincibleUntil;
      const rainbow = () => {
        const gradient = ctx.createLinearGradient(-24, -24, 24, 24);
        for (let i = 0; i <= 6; i++) gradient.addColorStop(i / 6, `hsl(${(hue + i * 60) % 360},100%,68%)`);
        return gradient;
      };
      for (const item of e.game.items) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.shadowBlur = 18;
        ctx.shadowColor = item.power
          ? `hsl(${hue},100%,65%)`
          : item.bonus
            ? '#d2ff69'
            : item.color === 'yellow'
              ? '#ffd34e'
              : item.color === 'blue'
                ? '#5cafff'
                : item.color === 'red'
                  ? '#ff5b62'
                  : '#ad62ff';
        ctx.fillStyle = ctx.shadowColor;
        if (item.power) {
          ctx.rotate(time * 0.002);
          ctx.fillStyle = rainbow();
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffffd9';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(-5, -6, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = rainbow();
          ctx.beginPath();
          ctx.ellipse(0, 0, 25, 20, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (item.bonus) {
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-9, -9, 18, 18);
        } else {
          const w = item.color === 'red' ? 12 : 18;
          ctx.fillRect(-w, -13, w * 2, 26);
          ctx.fillStyle = '#0d0d18';
          ctx.fillRect(-w + 5, -7, w * 2 - 10, 14);
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(e.game.x * 0.8, 419);
      ctx.shadowColor = powered ? `hsl(${hue},100%,65%)` : '#d2ff69';
      ctx.shadowBlur = powered ? 35 : 24;
      if (powered) {
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = rainbow();
        ctx.beginPath();
        ctx.arc(0, 0, 38 + Math.sin(time * 0.008) * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = rainbow();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 8; i++) {
          const angle = time * 0.003 + (i * Math.PI) / 4,
            radius = 35 + Math.sin(time * 0.006 + i) * 8;
          ctx.fillStyle = `hsl(${(hue + i * 45) % 360},100%,75%)`;
          const sx = Math.cos(angle) * radius,
            sy = Math.sin(angle) * radius;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 4);
          ctx.lineTo(sx + 2, sy);
          ctx.lineTo(sx, sy + 4);
          ctx.lineTo(sx - 2, sy);
          ctx.closePath();
          ctx.fill();
        }
        if (e.game.invincibleUntil - e.game.tick < 60)
          ctx.globalAlpha = 0.55 + 0.45 * Math.sin(time * 0.012) ** 2;
      }
      ctx.fillStyle = powered ? rainbow() : '#d2ff69';
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(20, 17);
      ctx.lineTo(0, 9);
      ctx.lineTo(-20, 17);
      ctx.closePath();
      ctx.fill();
      if (powered) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fillStyle = powered ? rainbow() : '#fff';
      ctx.fillRect(-3, 18, 6, 12 + Math.sin(time * 0.02) * 6);
      ctx.restore();
      if (powered) {
        ctx.save();
        ctx.fillStyle = '#0d0d18dd';
        ctx.fillRect(16, 16, 214, 39);
        ctx.strokeStyle = `hsl(${hue},100%,68%)`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(16, 16, 214, 39);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(
          'INVINCIBLE — ' + ((e.game.invincibleUntil - e.game.tick) / 60).toFixed(1) + ' s',
          29,
          41,
        );
        ctx.restore();
      }
    };
    render(0);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      audio.current?.close();
    };
  }, []);
  async function start(ev) {
    ev.preventDefault();
    setBusy(true);
    setError('');
    setSaveStatus('');
    try {
      const run = await request('/arcade/start', {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        rulesVersion: 7,
      });
      if (run.rulesVersion !== 7) throw Error('Le jeu a été mis à jour. Actualise la page avant de rejouer.');
      Object.assign(engine.current, {
        runId: run.runId,
        recordToBeat: best,
        game: createGame(run.seed),
        playing: true,
        x: 500,
        keys: {},
        inputs: [],
      });
      setOver(false);
      setOutcome(null);
      setResultSplash(false);
      setPlaying(true);
      setScore(0);
      setSeconds(0);
      canvas.current.focus();
      audio.current?.resume();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  function point(ev) {
    if (!engine.current.playing) return;
    const bounds = canvas.current.getBoundingClientRect();
    engine.current.x = Math.max(
      30,
      Math.min(970, Math.round(((ev.clientX - bounds.left) / bounds.width) * 1000)),
    );
  }
  return (
    <section className="section page-section arcade-page">
      <div className="eyebrow">NOTRE MINI-JEU MAISON</div>
      <div className="section-heading">
        <div>
          <h1 className="page-title">
            NEON<span className="outline-title"> DODGE.</span>
          </h1>
          <p>
            Évite tous les blocs. Après 30 secondes, les jaunes arrivent ; après une minute, les bleus
            s’ajoutent. À 1 min 30, les rouges arrivent. À 2 minutes, les blocs se multiplient : tiens le plus
            longtemps possible ! Attrape les cristaux verts ! Toutes les 30 secondes, une boule arc-en-ciel
            apparaît : attrape-la pour traverser les blocs pendant 5 secondes.
          </p>
        </div>
        <span className="badge">CHALLENGE GOURMAND</span>
      </div>
      <div className="arcade-prize">
        <Trophy size={26} />
        <div>
          <strong>Le meilleur score gagne 1 cookie + 1 bissap gratuit !</strong>
          <p>
            Le gagnant sera confirmé par l’équipe à la fin du challenge. En cas d’égalité, le premier score
            réalisé l’emporte.
          </p>
        </div>
        <span>
          {leader?.score != null
            ? 'Score à battre : ' + leader.score
            : 'Le premier record sera peut-être le tien.'}
        </span>
      </div>
      <div className="arcade-shell">
        <div className="arcade-bar">
          <span>
            <Zap size={18} /> NEON DODGE
          </span>
          <div>
            <span>
              SCORE <strong>{String(score).padStart(5, '0')}</strong>
            </span>
            <span>
              RECORD <strong>{String(best).padStart(5, '0')}</strong>
            </span>
            <button aria-label={muted ? 'Activer le son' : 'Couper le son'} onClick={() => setMuted(!muted)}>
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
        </div>
        <div className="play-area">
          <canvas
            ref={canvas}
            tabIndex={0}
            aria-label="Neon Dodge : flèches gauche et droite pour déplacer la navette"
            onPointerDown={(ev) => {
              ev.currentTarget.setPointerCapture(ev.pointerId);
              point(ev);
            }}
            onPointerMove={(ev) => {
              if (ev.pointerType === 'mouse' || ev.buttons) point(ev);
            }}
          />
          {resultSplash && (
            <div className={'arcade-result-splash ' + outcome.kind} role="status">
              <div className="result-halo" aria-hidden="true" />
              {outcome.kind === 'record' && (
                <div className="record-confetti" aria-hidden="true">
                  {Array.from({ length: 28 }, (_, i) => (
                    <i
                      key={i}
                      style={{
                        '--x': ((i * 37) % 100) + '%',
                        '--delay': (i % 7) * 0.055 + 's',
                        '--drift': ((i % 5) - 2) * 38 + 'px',
                        '--spin': (i % 2 ? 540 : -450) + 'deg',
                        '--color': ['#d2ff69', '#ad77ff', '#ffd34e', '#5cafff'][i % 4],
                      }}
                    />
                  ))}
                </div>
              )}
              <div className="result-emblem" aria-hidden="true">
                {outcome.kind === 'record' ? <Trophy size={56} /> : <Zap size={56} />}
              </div>
              <h2>{outcome.kind === 'record' ? 'NOUVEAU RECORD !' : 'GAME OVER'}</h2>
              <p>
                {String(score).padStart(5, '0')} <span>POINTS</span>
              </p>
            </div>
          )}
          {!playing && !resultSplash && (
            <div className={'game-overlay named-game-overlay ' + (over ? 'arcade-result-form' : '')}>
              <span className="badge">
                {over
                  ? outcome?.kind === 'record'
                    ? 'NOUVEAU RECORD'
                    : 'GAME OVER'
                  : 'TON NOM SUR LE PODIUM ?'}
              </span>
              <h2>
                {over
                  ? outcome?.kind === 'record'
                    ? 'Record battu !'
                    : 'Encore une partie ?'
                  : 'PRÊT À JOUER ?'}
              </h2>
              <p>
                {over
                  ? 'Ton score : ' + score + ' (record perso : ' + best + ')'
                  : 'Chaque cristal vaut 100 points. Maximum : 5 minutes par partie.'}
              </p>
              {over && (
                <p className="score-save" role="status">
                  {saveStatus}
                </p>
              )}
              <form className="arcade-player-form" onSubmit={start}>
                <div className="form-grid">
                  <label>
                    Prénom
                    <input
                      value={firstName}
                      onChange={(ev) => setFirstName(ev.target.value)}
                      required
                      maxLength={80}
                      autoComplete="given-name"
                      disabled={busy || saveStatus === 'Enregistrement de ton score…'}
                    />
                  </label>
                  <label>
                    Nom
                    <input
                      value={lastName}
                      onChange={(ev) => setLastName(ev.target.value)}
                      required
                      maxLength={80}
                      autoComplete="family-name"
                      disabled={busy || saveStatus === 'Enregistrement de ton score…'}
                    />
                  </label>
                </div>
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <button className="button" disabled={busy || saveStatus === 'Enregistrement de ton score…'}>
                  {over ? <RotateCcw size={18} /> : <Play size={18} />}{' '}
                  {busy ? 'Préparation…' : over ? 'Rejouer' : 'Lancer la partie'}
                </button>
              </form>
            </div>
          )}
        </div>
        <div
          className={
            'arcade-stage ' +
            (seconds >= 120
              ? 'extreme'
              : seconds >= 90
                ? 'red'
                : seconds >= 60
                  ? 'blue'
                  : seconds >= 30
                    ? 'yellow'
                    : 'purple')
          }
          role="status"
        >
          <strong>
            {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
          </strong>
        </div>
        <div className="arcade-controls">
          <span>
            <Move size={18} /> Flèches ← → ou Q / D
          </span>
          <span>Mobile : glisse ton doigt sur le jeu</span>
          <span>Les scores sont conservés par l’équipe</span>
        </div>
      </div>
      <p className="arcade-privacy">
        Ton nom, ton prénom et tes scores servent à identifier le gagnant. Seule l’équipe peut consulter ces
        informations ; ils seront supprimés après le projet.
      </p>
    </section>
  );
}
