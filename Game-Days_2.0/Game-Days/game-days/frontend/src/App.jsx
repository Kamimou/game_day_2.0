import Arcade from './Arcade.jsx';
import React, { useState, useEffect, useRef } from 'react';
import {
  Gamepad2,
  Menu,
  X,
  ChevronRight,
  Check,
  Clock,
  MapPin,
  Users,
  Trophy,
  Volume2,
  VolumeX,
  Lock,
  LogOut,
  Search,
  Download,
  Play,
  RotateCcw,
  Move,
  Shield,
  Zap,
  CheckCircle2,
} from 'lucide-react';

const games = [
  {
    id: 'mario-kart',
    name: 'Mario Kart',
    sub: '8 DELUXE',
    platform: 'NINTENDO SWITCH',
    tag: 'La course au podium.',
    color: '#ff665a',
    letter: '01',
    icon: '🏁',
  },
  {
    id: 'smash',
    name: 'Super Smash Bros.',
    sub: 'ULTIMATE',
    platform: 'NINTENDO SWITCH',
    tag: 'Deux joueurs entrent, un seul garde ses vies.',
    color: '#bb8cff',
    letter: '02',
    icon: '⚔',
  },
  {
    id: 'fifa',
    name: 'FIFA',
    sub: '2026',
    platform: 'PLAYSTATION 5',
    tag: 'Le terrain est à toi.',
    color: '#6babff',
    letter: '03',
    icon: '⚽',
  },
];

const api = async (path, options = {}) => {
  const response = await fetch('/api' + path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Une erreur est survenue.');
  return data;
};

function useRoute() {
  const read = () => location.hash.slice(1) || '/';
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const handler = () => {
      setRoute(read());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  return route;
}

function Link({ to, children, ...props }) {
  return (
    <a href={'#' + to} {...props}>
      {children}
    </a>
  );
}

function Orb() {
  const ref = useRef();
  useEffect(() => {
    let disposed = false,
      frame,
      renderer,
      observer;
    import('three')
      .then((T) => {
        if (disposed) return;
        const host = ref.current;
        try {
          renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
        } catch {
          return;
        }
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
        host.appendChild(renderer.domElement);
        const scene = new T.Scene(),
          camera = new T.PerspectiveCamera(40, 1, 0.1, 100);
        camera.position.z = 6;
        const group = new T.Group();
        scene.add(group);
        const orb = new T.Mesh(
          new T.IcosahedronGeometry(1.35, 1),
          new T.MeshStandardMaterial({
            color: 0x8c42ff,
            metalness: 0.85,
            roughness: 0.22,
            flatShading: true,
          }),
        );
        group.add(orb);
        const edges = new T.LineSegments(
          new T.EdgesGeometry(orb.geometry),
          new T.LineBasicMaterial({ color: 0xc9a6ff, transparent: true, opacity: 0.7 }),
        );
        group.add(edges);
        const ring = new T.Mesh(
          new T.TorusGeometry(1.95, 0.022, 12, 100),
          new T.MeshBasicMaterial({ color: 0xd2ff69 }),
        );
        ring.rotation.x = 1.05;
        ring.rotation.y = 0.35;
        group.add(ring);
        const ring2 = ring.clone();
        ring2.scale.setScalar(0.93);
        ring2.rotation.x = 2.05;
        ring2.material = new T.MeshBasicMaterial({ color: 0x9b67ff });
        group.add(ring2);
        scene.add(new T.AmbientLight(0xffffff, 2));
        const light = new T.PointLight(0xcfaaff, 55);
        light.position.set(3, 2, 4);
        scene.add(light);
        const light2 = new T.PointLight(0x6f38ff, 30);
        light2.position.set(-3, -2, 1);
        scene.add(light2);
        const resize = () => {
          const { width, height } = host.getBoundingClientRect();
          renderer.setSize(width, height);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        };
        observer = new ResizeObserver(resize);
        observer.observe(host);
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const animate = (time) => {
          frame = requestAnimationFrame(animate);
          if (!reduced) {
            group.rotation.y = time * 0.00016;
            orb.rotation.x = Math.sin(time * 0.0003) * 0.18;
            edges.rotation.copy(orb.rotation);
            group.position.y = Math.sin(time * 0.001) * 0.06;
          }
          renderer.render(scene, camera);
        };
        animate(0);
      })
      .catch(() => {});
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, []);
  return (
    <div ref={ref} className="orb" aria-label="Orbe 3D animée de Game Day">
      <div className="orb-glow" />
    </div>
  );
}

function Header({ route }) {
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [route]);
  return (
    <header className="header">
      <Link to="/" className="brand">
        <span className="brand-icon">
          <Gamepad2 size={23} />
        </span>
        GAME<span className="brand-outline">DAY</span>
        <span className="brand-dot">®</span>
      </Link>
      <button
        className="menu-toggle"
        aria-label={menu ? 'Fermer le menu' : 'Ouvrir le menu'}
        onClick={() => setMenu(!menu)}
      >
        {menu ? <X /> : <Menu />}
      </button>
      <nav className={menu ? 'nav open' : 'nav'} aria-label="Navigation principale">
        <Link className={route === '/' ? 'active' : ''} to="/">
          L’événement
        </Link>
        <Link className={route === '/tournois' ? 'active' : ''} to="/tournois">
          Tournois & règles
        </Link>
        <Link className={route === '/arcade' ? 'active' : ''} to="/arcade">
          L’arcade <span className="tiny-label">PLAY</span>
        </Link>
        <Link className={route === '/infos' ? 'active' : ''} to="/infos">
          Infos pratiques
        </Link>
      </nav>
      <Link className="button small header-cta" to="/inscription">
        Je m’inscris <Gamepad2 size={17} />
      </Link>
    </header>
  );
}

function Home({ slots }) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="line" /> BUT MMI, promo 2026—2027
          </div>
          <h1>
            ENTRE DEUX COURS,
            <br />
            ON SORT LES MANETTES.
            <br />
            <span className="outline-title">LE GAME.</span>
            <span className="asterisk">✳</span>
          </h1>
          <p>
            Une session chill, trois tournois à fond, et une seule règle : on vient pour jouer, pas pour la
            perf parfaite.
          </p>
          <div className="hero-actions">
            <Link to="/inscription" className="button">
              À toi de jouer <Gamepad2 size={20} />
            </Link>
            <Link to="/tournois" className="text-link">
              Découvrir les tournois <ChevronRight size={18} />
            </Link>
          </div>
          <div className="hero-meta">
            <span>
              <MapPin size={15} /> À l’IUT
            </span>
            <span>
              <Clock size={15} /> Date à venir
            </span>
            <span>
              <Users size={15} /> Réservé aux étudiants de l’IUT
            </span>
          </div>
        </div>
        <div className="hero-art">
          <div className="orbit-label top">
            PLAYER ONE <span>READY?</span>
          </div>
          <Orb />
          <div className="art-caption">
            <span className="crosshair">+</span> ENTRE DANS LE NEXT LEVEL
            <span className="coordinate">
              03 GAMES
              <br />
              01 CAMPUS
            </span>
          </div>
          <span className="art-sticker">
            <Zap size={18} /> PRESS START
          </span>
        </div>
      </section>
      <div className="ticker" aria-hidden="true">
        <div>
          CHILL HARD × PLAY HARDER <span>✳</span> MARIO KART <span>✳</span> SMASH BROS <span>✳</span> FIFA{' '}
          <span>✳</span> CHILL HARD × PLAY HARDER <span>✳</span> MARIO KART <span>✳</span> SMASH BROS{' '}
          <span>✳</span> FIFA <span>✳</span>
        </div>
      </div>
      <section className="section games-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">NIVEAU 01 — CHOISIS TON TERRAIN</div>
            <h2>
              Trois jeux.
              <br />
              <span className="muted">À chacun son podium.</span>
            </h2>
          </div>
          <p>
            8 joueurs par jeu. Deux vies pour aller au bout.
            <br />
            Les deux premiers repartent avec un lot.
          </p>
        </div>
        <div className="game-grid">
          {games.map((g) => (
            <Link
              to={'/inscription?game=' + g.id}
              className="game-card"
              style={{ '--game-color': g.color }}
              key={g.id}
            >
              <div className="game-top">
                <span>{g.platform}</span>
                <span>{g.letter}</span>
              </div>
              <div className="game-mark" aria-hidden="true">
                {g.id === 'mario-kart' ? (
                  <span className="checkered">MK</span>
                ) : g.id === 'smash' ? (
                  <span className="smash-symbol">S</span>
                ) : (
                  <span className="football-number">26</span>
                )}
              </div>
              <h3>{g.name}</h3>
              <div className="game-sub">{g.sub}</div>
              <p>{g.tag}</p>
              <div className="game-bottom">
                <span>{slots ? slots[g.id].remaining + ' / 8 places libres' : '8 places au total'}</span>
                <span className="round-link">
                  <ChevronRight size={20} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="section mode-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">NIVEAU 02 — TON MOOD, TES RÈGLES</div>
            <h2>
              Team chill
              <br />
              ou team tryhard ?
            </h2>
          </div>
        </div>
        <div className="mode-grid">
          <article className="mode-card chill">
            <div className="mode-title">
              <span>01</span>
              <Volume2 size={30} />
            </div>
            <h3>Juste pour le plaisir.</h3>
            <p>
              Une heure de jeu libre, de la musique, des cookies, des pancakes et du bissap. Aucun classement.
              Juste du bon temps.
            </p>
            <div className="mode-facts">
              <span>20 places</span>
              <span>1 heure</span>
              <span>Sans compétition</span>
            </div>
            <Link className="button light" to="/inscription?mode=chill">
              Je viens chiller
            </Link>
          </article>
          <article className="mode-card tryhard">
            <div className="mode-title">
              <span>02</span>
              <Trophy size={30} />
            </div>
            <h3>Le podium t’attend.</h3>
            <p>
              Choisis ton jeu, affronte les autres étudiants et tente de décrocher un des six lots. Deux
              défaites, et la partie s’arrête.
            </p>
            <div className="mode-facts">
              <span>24 compétiteurs</span>
              <span>3 jeux</span>
              <span>6 lots</span>
            </div>
            <Link className="button" to="/inscription?mode=tournament">
              Je relève le défi
            </Link>
          </article>
        </div>
      </section>
      <section className="arcade-teaser">
        <div>
          <div className="eyebrow">BONUS STAGE</div>
          <h2>Un petit échauffement ?</h2>
          <p>
            Esquive les blocs, choppe les cristaux et grimpe au classement — notre mini-jeu maison t’attend
            déjà.
          </p>
        </div>
        <Link className="button" to="/arcade">
          Entrer dans l’arcade <Play size={18} />
        </Link>
      </section>
    </>
  );
}

function Register({ slots, onRegistered }) {
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const [mode, setMode] = useState(params.get('mode') || 'tournament');
  const [game, setGame] = useState(params.get('game') || 'mario-kart');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const selected = mode === 'chill' ? 'chill' : game;
  const full = slots?.[selected]?.remaining === 0;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(e.currentTarget);
    try {
      const result = await api('/registrations', {
        method: 'POST',
        body: JSON.stringify({
          firstName: form.get('firstName'),
          lastName: form.get('lastName'),
          nickname: form.get('nickname'),
          email: form.get('email'),
          category: selected,
          rules: form.get('rules') === 'on',
          imageConsent: form.get('imageConsent') === 'on',
        }),
      });
      setSuccess(result);
      onRegistered();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="section page-section">
      <div className="eyebrow">REJOINS LA PARTIE</div>
      <h1 className="page-title">
        Ton prochain
        <br />
        <span className="outline-title">bon moment.</span>
      </h1>
      {success ? (
        <div className="success-panel">
          <CheckCircle2 size={48} />
          <h2>Demande envoyée !</h2>
          <p>Ton inscription est en attente de validation par l’équipe.</p>
          <p>
            Aucun email automatique n’est envoyé pour le moment. L’équipe te contactera pour confirmer ta
            place.
          </p>
          <Link to="/arcade" className="button">
            Jouer en attendant <Play size={18} />
          </Link>
        </div>
      ) : (
        <div className="register-layout">
          <form className="register-form" onSubmit={submit}>
            <h2>Choisis ta session</h2>
            <div className="choice-row">
              {[
                ['tournament', 'Tryhard', 'Un tournoi, un podium', Trophy],
                ['chill', 'Chill', 'Du jeu, sans pression', Volume2],
              ].map(([id, title, sub, Icon]) => (
                <button
                  type="button"
                  className={'choice ' + (mode === id ? 'selected' : '')}
                  key={id}
                  onClick={() => setMode(id)}
                  aria-pressed={mode === id}
                >
                  <Icon size={24} />
                  <strong>{title}</strong>
                  <span>{sub}</span>
                  {mode === id && <Check className="choice-check" size={18} />}
                </button>
              ))}
            </div>
            {mode === 'tournament' && (
              <fieldset>
                <legend>Ton jeu</legend>
                <div className="game-choices">
                  {games.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      aria-pressed={game === g.id}
                      onClick={() => setGame(g.id)}
                      className={game === g.id ? 'selected' : ''}
                    >
                      {g.name}
                      <small>
                        {slots ? slots[g.id].remaining + ' places disponibles' : '8 places au total'}
                      </small>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <h2>Et toi, c’est qui ?</h2>
            <div className="form-grid">
              <label>
                Prénom
                <input
                  name="firstName"
                  required
                  maxLength={80}
                  autoComplete="given-name"
                  placeholder="Alexis"
                />
              </label>
              <label>
                Nom
                <input
                  name="lastName"
                  required
                  maxLength={80}
                  autoComplete="family-name"
                  placeholder="Ton nom"
                />
              </label>
              <label>
                Pseudo
                <input
                  name="nickname"
                  required
                  maxLength={40}
                  autoComplete="nickname"
                  placeholder="Ton nom de joueur"
                />
              </label>
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={180}
                  autoComplete="email"
                  placeholder="toi@exemple.fr"
                />
              </label>
            </div>
            <label className="checkbox-label">
              <input name="rules" type="checkbox" required />
              <span>
                J’ai lu et j’accepte le <Link to="/tournois">règlement</Link>. Je confirme être étudiant de
                l’IUT.
              </span>
            </label>
            <label className="checkbox-label">
              <input name="imageConsent" type="checkbox" />
              <span>
                J’accepte d’apparaître sur les photos et vidéos de l’événement.{' '}
                <span className="muted">Facultatif.</span>
              </span>
            </label>
            <p className="privacy-note">
              Tes informations servent à organiser l’événement et à te contacter. Elles sont accessibles à
              l’équipe organisatrice et seront supprimées après le projet. Tu peux demander leur suppression
              via l’équipe ou depuis Discord, une fois le lien annoncé.
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {full && (
              <p className="notice">
                Cette session est complète. Ta demande pourra être placée en attente par l’équipe.
              </p>
            )}
            <button className="button submit" disabled={busy}>
              {busy ? 'Envoi en cours…' : 'Envoyer ma demande'}
              <ChevronRight size={18} />
            </button>
          </form>
          <aside className="register-aside">
            <div className="eyebrow">TA SESSION</div>
            <h3>{mode === 'chill' ? 'CHILL.' : 'LET’S PLAY.'}</h3>
            <span className="aside-icon">
              {mode === 'chill' ? <Volume2 size={65} /> : <Trophy size={65} />}
            </span>
            <dl>
              <div>
                <dt>Session</dt>
                <dd>{mode === 'chill' ? 'Jeu libre' : games.find((g) => g.id === game)?.name}</dd>
              </div>
              <div>
                <dt>Capacité</dt>
                <dd>{mode === 'chill' ? '20 personnes' : '8 joueurs'}</dd>
              </div>
              <div>
                <dt>Lieu</dt>
                <dd>À l’IUT, salle à confirmer</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>À venir</dd>
              </div>
            </dl>
            <p>
              <Shield size={18} /> L’équipe valide chaque inscription avant de confirmer ta place.
            </p>
          </aside>
        </div>
      )}
    </section>
  );
}

function Rules() {
  const [game, setGame] = useState('smash');
  const selected = games.find((g) => g.id === game);
  return (
    <section className="section page-section">
      <div className="eyebrow">LE TERRAIN DE JEU</div>
      <h1 className="page-title">
        Les règles.
        <br />
        <span className="outline-title">Le fair-play.</span>
      </h1>
      <div className="tabs" role="group" aria-label="Choisir le règlement">
        {games.map((g) => (
          <button
            key={g.id}
            aria-pressed={game === g.id}
            className={game === g.id ? 'active' : ''}
            onClick={() => setGame(g.id)}
          >
            {g.name}
          </button>
        ))}
      </div>
      <div className="rules-layout">
        <article className="rule-detail">
          <span className="eyebrow">{selected.platform}</span>
          <h2>
            {selected.name} <span className="muted">{selected.sub}</span>
          </h2>
          <div className="rule-stats">
            <div>
              <strong>08</strong>
              <span>joueurs</span>
            </div>
            <div>
              <strong>02</strong>
              <span>vies au départ</span>
            </div>
            <div>
              <strong>02</strong>
              <span>lots à gagner</span>
            </div>
          </div>
          {game === 'smash' ? (
            <>
              <h3>Les matchs</h3>
              <p>
                Duels en 1 contre 1, en BO3 : le premier à gagner deux manches remporte le match. Chaque
                manche se joue avec trois vies, sans limite de temps selon le règlement actuel.
              </p>
              <p>
                Les stages, objets autorisés et éventuels ajustements de durée seront annoncés avant
                l’ouverture des inscriptions.
              </p>
            </>
          ) : game === 'fifa' ? (
            <>
              <h3>Les matchs</h3>
              <p>
                Duels en 1 contre 1 sur PlayStation 5. Matchs rapides en version accélérée, avec une durée
                maximale prévue de dix minutes par match.
              </p>
              <p>Les équipes autorisées et le départage en cas d’égalité restent à confirmer.</p>
            </>
          ) : (
            <>
              <h3>Les courses</h3>
              <p>
                Courses par groupes de quatre. Chaque groupe dispute cinq courses : les deux premiers au
                classement gardent leurs vies, les deux derniers en perdent une.
              </p>
              <p>La cylindrée, les circuits et le départage des égalités restent à confirmer.</p>
            </>
          )}
          <h3>Respect et arbitrage</h3>
          <p>
            Le tournoi est réservé aux étudiants de l’IUT. Présente-toi à l’accueil, récupère ton bracelet et
            suis l’ordre de passage. Les arbitres règlent les litiges ; chacun doit respecter les joueurs et
            le matériel.
          </p>
          <div className="notice">
            <Clock size={20} />
            <span>
              Le format et les horaires définitifs seront confirmés avant le tournoi. La compétition est
              actuellement estimée à environ trois heures.
            </span>
          </div>
        </article>
        <aside className="bracket-intro">
          <Trophy size={34} />
          <h3>
            Deux vies.
            <br />
            Une seconde chance.
          </h3>
          <p>À la première défaite, tu passes au repêchage. À la deuxième, ton tournoi s’arrête.</p>
          <p>
            Pour Smash et FIFA, si le joueur du repêchage gagne la finale, un dernier match départage les deux
            finalistes.
          </p>
          <Link className="button" to={'/inscription?game=' + game}>
            Choisir ce tournoi
          </Link>
        </aside>
      </div>
      <div className="bracket-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">COMPRENDRE LE BRACKET</div>
            <h2>{game === 'mario-kart' ? 'Le parcours en groupes' : 'Le parcours vers la finale'}</h2>
          </div>
          <span className="badge">SCHÉMA EXPLICATIF</span>
        </div>
        <p className="muted">
          {game === 'mario-kart'
            ? 'Le tableau détaillé de Mario Kart reste à valider. Voici le principe de perte des vies.'
            : 'Ce schéma explique le format ; ce n’est pas le tableau des joueurs inscrits.'}
        </p>
        <div className="bracket-flow">
          <div className="bracket-node">
            <span>ÉTAPE 01</span>
            <strong>{game === 'mario-kart' ? 'Groupes de 4' : 'Tableau principal'}</strong>
            <small>Tu commences avec 2 vies</small>
          </div>
          <ChevronRight />
          <div className="bracket-node purple">
            <span>APRÈS UNE DÉFAITE</span>
            <strong>{game === 'mario-kart' ? '1 vie restante' : 'Repêchage'}</strong>
            <small>
              {game === 'mario-kart' ? 'Finir 3e ou 4e coûte une vie' : 'Tu continues avec 1 vie'}
            </small>
          </div>
          <ChevronRight />
          <div className="bracket-node lime">
            <span>DERNIÈRE LIGNE DROITE</span>
            <strong>{game === 'mario-kart' ? 'Dernier groupe' : 'Grande finale'}</strong>
            <small>
              {game === 'mario-kart' ? 'Déroulé final à confirmer' : 'Une revanche peut être nécessaire'}
            </small>
          </div>
        </div>
      </div>
    </section>
  );
}

function Infos() {
  return (
    <section className="section page-section">
      <div className="eyebrow">RENDEZ-VOUS AU CAMPUS</div>
      <h1 className="page-title">
        Tout pour
        <br />
        <span className="outline-title">venir jouer.</span>
      </h1>
      <div className="info-grid">
        {[
          [
            MapPin,
            'Le lieu',
            'Une salle de cours de l’IUT. Le bâtiment et la salle exacte seront annoncés dès leur confirmation.',
          ],
          [
            Clock,
            'La date',
            'La date et les horaires restent à confirmer. Ils seront affichés ici avant l’ouverture officielle des inscriptions.',
          ],
          [
            Gamepad2,
            'Le matériel',
            'Deux Nintendo Switch, une PlayStation 5, des écrans et des manettes fournis sur place.',
          ],
          [
            Users,
            'Les participants',
            'L’événement est réservé aux étudiants de l’IUT. 20 places en session chill et 24 places en compétition.',
          ],
        ].map(([Icon, title, text]) => (
          <article key={title}>
            <Icon size={26} />
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
      <div className="schedule">
        <div className="eyebrow">LE PROGRAMME PRÉVISIONNEL</div>
        <h2>Une journée pour jouer ensemble.</h2>
        {[
          ['01', 'Session chill', '1 heure', 'Jeu libre, musique et gourmandises.'],
          [
            '02',
            'Accueil des compétiteurs',
            '15 minutes',
            'Vérification des inscriptions, bracelets et rappel des règles.',
          ],
          [
            '03',
            'Les trois tournois',
            'Environ 3 heures',
            'Mario Kart, Smash et FIFA en parallèle. Durée à confirmer.',
          ],
          ['04', 'Remise des lots', '20 minutes', 'Six lots, photos des gagnants et fin de l’événement.'],
        ].map(([n, title, time, text]) => (
          <div className="schedule-row" key={n}>
            <span>{n}</span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
            <strong>{time}</strong>
          </div>
        ))}
      </div>
      <div className="notice">
        Pour poser une question ou modifier ton inscription, contacte l’équipe organisatrice à l’IUT. Le lien
        Discord sera ajouté dès qu’il sera disponible.
      </div>
    </section>
  );
}

function formatRegistrationDate(value, part) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    ...(part === 'date' ? { dateStyle: 'short' } : { timeStyle: 'short' }),
  }).format(date);
}

function ArcadeRanking() {
  const [rows, setRows] = useState([]),
    [error, setError] = useState('');
  useEffect(() => {
    api('/admin/arcade-scores')
      .then((data) => setRows(data.scores))
      .catch((err) => setError(err.message));
  }, []);
  return (
    <section className="admin-arcade-ranking">
      <div className="section-heading">
        <div>
          <div className="eyebrow">NEON DODGE</div>
          <h2>Le classement gourmand</h2>
          <p>
            Le meilleur score de chaque joueur. Le premier repart avec 1 cookie et 1 bissap, une fois
            confirmé par l’équipe.
          </p>
        </div>
        <Trophy size={28} />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Rang</th>
              <th>Joueur</th>
              <th>Meilleur score</th>
              <th>Date et heure</th>
              <th>Récompense</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, index) => (
              <tr key={r.id}>
                <td>{index + 1}</td>
                <td>
                  <strong>
                    {r.firstName} {r.lastName}
                  </strong>
                </td>
                <td>
                  <strong>{r.score}</strong>
                </td>
                <td>
                  <time className="registration-date" dateTime={r.createdAt}>
                    <strong>{formatRegistrationDate(r.createdAt, 'date')}</strong>
                    <span>{formatRegistrationDate(r.createdAt, 'time')}</span>
                  </time>
                </td>
                <td>
                  {index === 0 ? <span className="session-type tournament">1 cookie + 1 bissap</span> : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <div className="empty">
            <p>Aucune partie enregistrée pour le moment.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function Admin({ onUpdated }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function refresh() {
    try {
      const data = await api('/admin/registrations');
      setRows(data.registrations);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    api('/admin/session')
      .then((data) => {
        setUser(data.user);
        if (data.user) refresh();
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  async function login(ev) {
    ev.preventDefault();
    setBusy(true);
    setError('');
    const data = new FormData(ev.currentTarget);
    try {
      const result = await api('/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
      });
      setUser(result.user);
      refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function update(id, next) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api('/admin/registrations/' + id, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await refresh();
      onUpdated();
      setMessage('Le statut a été mis à jour.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const visible = rows.filter(
    (r) =>
      (filter === 'all' || r.category === filter) &&
      (status === 'all' || r.status === status) &&
      [r.firstName, r.lastName, r.nickname, r.email].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  function exportCsv() {
    const values = [
      [
        'Prénom',
        'Nom',
        'Pseudo',
        'Email',
        'Type',
        'Jeu / session',
        'Date inscription',
        'Heure inscription (Paris)',
        'Statut',
        'Image consentie',
      ],
      ...visible.map((r) => [
        r.firstName,
        r.lastName,
        r.nickname,
        r.email,
        r.category === 'chill' ? 'Chill' : 'Tournoi',
        r.category === 'chill' ? 'Jeu libre' : games.find((g) => g.id === r.category)?.name,
        formatRegistrationDate(r.createdAt, 'date'),
        formatRegistrationDate(r.createdAt, 'time'),
        r.status,
        r.imageConsent ? 'Oui' : 'Non',
      ]),
    ];
    const content =
      '\ufeff' +
      values
        .map((row) =>
          row
            .map((v) => '"' + String(/^[=+@\-]/.test(String(v)) ? "'" + v : v).replaceAll('"', '""') + '"')
            .join(';'),
        )
        .join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'game-days-inscriptions.csv';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="section page-section admin-page">
      <div className="eyebrow">ÉQUIPE GAME DAY</div>
      <div className="section-heading">
        <h1 className="page-title">
          Le poste
          <br />
          <span className="outline-title">de contrôle.</span>
        </h1>
        {user && (
          <button
            className="button secondary"
            onClick={async () => {
              await api('/admin/logout', { method: 'POST' });
              setUser(null);
              setRows([]);
            }}
          >
            <LogOut size={16} /> Déconnexion
          </button>
        )}
      </div>
      {loading ? (
        <p>Chargement…</p>
      ) : !user ? (
        <form className="login-form" onSubmit={login}>
          <Lock size={28} />
          <h2>Connexion organisateur</h2>
          <label>
            Email
            <input type="email" name="email" required autoComplete="username" />
          </label>
          <label>
            Mot de passe
            <input type="password" name="password" required autoComplete="current-password" />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="button" disabled={busy}>
            {busy ? 'Connexion…' : 'Se connecter'}
          </button>
          <p className="muted">Accès réservé à l’équipe organisatrice.</p>
        </form>
      ) : (
        <>
          <div className="admin-stats">
            {[
              ['Demandes', rows.length],
              ['En attente', rows.filter((r) => r.status === 'pending').length],
              ['Acceptées', rows.filter((r) => r.status === 'accepted').length],
              ['Refusées', rows.filter((r) => r.status === 'rejected').length],
            ].map(([title, count]) => (
              <article key={title}>
                <span>{title}</span>
                <strong>{count}</strong>
              </article>
            ))}
          </div>
          <div className="admin-toolbar">
            <label className="search">
              <Search size={18} />
              <input
                aria-label="Rechercher un participant"
                placeholder="Nom, pseudo, email…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="Filtrer par session"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Toutes les sessions</option>
              <option value="chill">Chill</option>
              {games.map((g) => (
                <option value={g.id} key={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par statut"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">Tous les statuts</option>
              <option value="pending">En attente</option>
              <option value="accepted">Acceptées</option>
              <option value="rejected">Refusées</option>
            </select>
            <button className="button secondary" onClick={exportCsv}>
              <Download size={17} /> Exporter
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="notice">
              {message}
            </p>
          )}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Type</th>
                  <th>Jeu / session</th>
                  <th>Inscription</th>
                  <th>Statut</th>
                  <th>Image</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>
                        {r.firstName} {r.lastName}
                      </strong>
                      <span>
                        {r.nickname} — {r.email}
                      </span>
                    </td>
                    <td>
                      <span className={'session-type ' + (r.category === 'chill' ? 'chill' : 'tournament')}>
                        {r.category === 'chill' ? 'Chill' : 'Tournoi'}
                      </span>
                    </td>
                    <td>
                      {r.category === 'chill' ? 'Jeu libre' : games.find((g) => g.id === r.category)?.name}
                    </td>
                    <td>
                      <time className="registration-date" dateTime={r.createdAt}>
                        <strong>{formatRegistrationDate(r.createdAt, 'date')}</strong>
                        <span>{formatRegistrationDate(r.createdAt, 'time')}</span>
                      </time>
                    </td>
                    <td>
                      <span className={'status ' + r.status}>
                        {{ pending: 'En attente', accepted: 'Acceptée', rejected: 'Refusée' }[r.status]}
                      </span>
                    </td>
                    <td>{r.imageConsent ? 'Oui' : 'Non'}</td>
                    <td>
                      <div className="row-actions">
                        {r.status !== 'accepted' && (
                          <button
                            disabled={busy}
                            onClick={() => update(r.id, 'accepted')}
                            aria-label={'Accepter ' + r.nickname}
                          >
                            <Check size={16} /> Accepter
                          </button>
                        )}
                        {r.status !== 'rejected' && (
                          <button
                            disabled={busy}
                            onClick={() => update(r.id, 'rejected')}
                            aria-label={'Refuser ' + r.nickname}
                          >
                            <X size={16} /> Refuser
                          </button>
                        )}
                        {r.status !== 'pending' && (
                          <button disabled={busy} onClick={() => update(r.id, 'pending')}>
                            En attente
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && (
              <div className="empty">
                <Users size={32} />
                <h3>Aucune demande pour le moment.</h3>
                <p>Les inscriptions reçues apparaîtront ici.</p>
              </div>
            )}
          </div>
          <ArcadeRanking />
        </>
      )}
    </section>
  );
}

export default function App() {
  const route = useRoute();
  const page = route.split('?')[0];
  const [slots, setSlots] = useState(null);
  const [apiError, setApiError] = useState(false);
  const refresh = () =>
    api('/availability')
      .then((data) => {
        setSlots(data);
        setApiError(false);
      })
      .catch(() => setApiError(true));
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    document.title =
      {
        '/': 'Game Day — À toi de jouer',
        '/inscription': 'Inscription — Game Day',
        '/tournois': 'Tournois et règles — Game Day',
        '/arcade': 'Neon Dodge — Game Day',
        '/infos': 'Infos pratiques — Game Day',
        '/admin': 'Administration — Game Day',
      }[page] || 'Game Day';
  }, [page]);
  return (
    <>
      <Header route={page} />
      <main>
        {apiError && (
          <div className="api-banner" role="status">
            Les inscriptions sont momentanément indisponibles. Réessaie dans un instant.
          </div>
        )}
        {page === '/' ? (
          <Home slots={slots} />
        ) : page === '/inscription' ? (
          <Register key={route} slots={slots} onRegistered={refresh} />
        ) : page === '/tournois' ? (
          <Rules />
        ) : page === '/arcade' ? (
          <Arcade />
        ) : page === '/infos' ? (
          <Infos />
        ) : page === '/admin' ? (
          <Admin onUpdated={refresh} />
        ) : (
          <section className="section page-section">
            <h1>Cette page n’existe pas.</h1>
            <Link to="/" className="button">
              Retour à l’accueil
            </Link>
          </section>
        )}
      </main>
      <footer>
        <Link to="/" className="brand">
          GAME<span className="brand-outline">DAY</span>
        </Link>
        <p>
          Un projet du BUT MMI, promo 2026—2027.
          <br />
          Fait par Imène, Alexis, Ylan-Tamta et Killian.
        </p>
        <div>
          <Link to="/tournois">Règlement</Link>
          <Link to="/infos">Infos & confidentialité</Link>
          <Link to="/admin">
            <Lock size={13} /> Espace équipe
          </Link>
        </div>
        <span className="footer-bottom">
          FAIT POUR JOUER ENSEMBLE. <span>© GAME DAY</span>
        </span>
      </footer>
    </>
  );
}
