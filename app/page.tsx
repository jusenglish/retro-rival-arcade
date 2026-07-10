"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Fighter = { x: number; hp: number; facing: 1 | -1; action: string; stun: number; airborne: boolean };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export default function Home() {
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [player, setPlayer] = useState<Fighter>({ x: 18, hp: 100, facing: 1, action: "idle", stun: 0, airborne: false });
  const [enemy, setEnemy] = useState<Fighter>({ x: 72, hp: 100, facing: -1, action: "idle", stun: 0, airborne: false });
  const [timer, setTimer] = useState(60);
  const [round, setRound] = useState(1);
  const [wins, setWins] = useState([0, 0]);
  const [banner, setBanner] = useState("PRESS START");
  const [combo, setCombo] = useState(0);
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number }[]>([]);
  const state = useRef({ player, enemy, started, paused, over: false });
  const cooldown = useRef(false);
  const enemyWindup = useRef(false);

  useEffect(() => { state.current = { ...state.current, player, enemy, started, paused }; }, [player, enemy, started, paused]);

  const resetRound = useCallback((nextRound = round) => {
    setPlayer({ x: 18, hp: 100, facing: 1, action: "idle", stun: 0, airborne: false });
    setEnemy({ x: 72, hp: 100, facing: -1, action: "idle", stun: 0, airborne: false });
    setTimer(60); setCombo(0); setRound(nextRound); setBanner(`ROUND ${nextRound} — FIGHT!`);
    state.current.over = false;
    window.setTimeout(() => setBanner(""), 1200);
  }, [round]);

  const startGame = () => { setStarted(true); setWins([0, 0]); setRound(1); resetRound(1); };

  const finishRound = useCallback((winner: 0 | 1) => {
    if (state.current.over) return;
    state.current.over = true;
    const nextWins = [...wins]; nextWins[winner] += 1; setWins(nextWins);
    const matchWon = nextWins[winner] >= 2;
    setBanner(matchWon ? (winner === 0 ? "YOU WIN!" : "RIVAL WINS") : (winner === 0 ? "K.O. — YOU WIN" : "K.O. — RIVAL WINS"));
    window.setTimeout(() => {
      if (matchWon) { setStarted(false); setBanner(winner === 0 ? "CHAMPION! PRESS START" : "GAME OVER — TRY AGAIN"); }
      else resetRound(round + 1);
    }, 2200);
  }, [resetRound, round, wins]);

  const hit = useCallback((attacker: "player" | "enemy", power: number, range: number, action: string) => {
    if (!started || paused || state.current.over || cooldown.current) return;
    const p = state.current.player, e = state.current.enemy;
    const distance = Math.abs(p.x - e.x);
    cooldown.current = true;
    if (attacker === "player") {
      setPlayer(v => ({ ...v, action }));
      if (distance < range && !e.airborne) {
        const damage = Math.max(2, power + Math.floor(Math.random() * 5) - 2);
        const hp = clamp(e.hp - damage, 0, 100);
        setEnemy(v => ({ ...v, hp, action: "hurt" })); setCombo(v => v + 1);
        setSparks(v => [...v, { id: Date.now(), x: e.x, y: 48 }]);
        if (hp <= 0) window.setTimeout(() => finishRound(0), 120);
      } else setCombo(0);
    } else {
      setEnemy(v => ({ ...v, action }));
      if (distance < range && !p.airborne) {
        const hp = clamp(p.hp - power, 0, 100);
        setPlayer(v => ({ ...v, hp, action: "hurt" })); setCombo(0);
        setSparks(v => [...v, { id: Date.now(), x: p.x + 5, y: 48 }]);
        if (hp <= 0) window.setTimeout(() => finishRound(1), 120);
      }
    }
    window.setTimeout(() => { setPlayer(v => ({ ...v, action: "idle" })); setEnemy(v => ({ ...v, action: "idle" })); setSparks([]); cooldown.current = false; }, action === "special" ? 620 : 340);
  }, [finishRound, paused, started]);

  const move = useCallback((dir: -1 | 1) => {
    if (!started || paused || state.current.over) return;
    setPlayer(v => ({ ...v, x: clamp(v.x + dir * 3.5, 3, 88), facing: state.current.enemy.x >= v.x ? 1 : -1, action: "walk" }));
    window.setTimeout(() => setPlayer(v => ({ ...v, action: "idle" })), 140);
  }, [paused, started]);

  const jump = useCallback(() => {
    if (!started || paused || state.current.over || state.current.player.action === "jump") return;
    setPlayer(v => ({ ...v, action: "jump", airborne: true }));
    window.setTimeout(() => setPlayer(v => ({ ...v, action: "land", airborne: false })), 560);
    window.setTimeout(() => setPlayer(v => ({ ...v, action: "idle" })), 700);
  }, [paused, started]);

  const crouch = useCallback(() => {
    if (!started || paused || state.current.over) return;
    setPlayer(v => ({ ...v, action: "crouch" }));
    window.setTimeout(() => setPlayer(v => ({ ...v, action: "idle" })), 420);
  }, [paused, started]);

  useEffect(() => {
    const down = (ev: KeyboardEvent) => {
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "w", "s", "j", "k", "l", "u", "i", "o", "c", " "].includes(ev.key.toLowerCase())) ev.preventDefault();
      const k = ev.key.toLowerCase();
      if (k === "a" || k === "arrowleft") move(-1);
      if (k === "d" || k === "arrowright") move(1);
      if (k === "w" || k === "arrowup") jump();
      if (k === "s" || k === "arrowdown") crouch();
      if (k === "j") hit("player", 8, 16, "punch");
      if (k === "k") hit("player", 12, 19, "kick");
      if (k === "l" || k === " ") hit("player", 17, 34, "special");
      if (k === "u") hit("player", 14, 17, "heavy");
      if (k === "i") hit("player", 15, 22, "jumpkick");
      if (k === "o") hit("player", 18, 18, "uppercut");
      if (k === "c") hit("player", 11, 23, "sweep");
      if (k === "p" && started) setPaused(v => !v);
    };
    window.addEventListener("keydown", down); return () => window.removeEventListener("keydown", down);
  }, [crouch, hit, jump, move, started]);

  useEffect(() => {
    if (!started || paused) return;
    const clock = window.setInterval(() => setTimer(t => {
      if (t <= 1) { window.setTimeout(() => finishRound(player.hp >= enemy.hp ? 0 : 1), 0); return 0; }
      return t - 1;
    }), 1000);
    return () => clearInterval(clock);
  }, [enemy.hp, finishRound, paused, player.hp, started]);

  useEffect(() => {
    if (!started || paused) return;
    const ai = window.setInterval(() => {
      if (state.current.over) return;
      const p = state.current.player, e = state.current.enemy, distance = Math.abs(p.x - e.x);
      if (distance > 17) setEnemy(v => ({ ...v, x: clamp(v.x + (p.x < v.x ? -2.3 : 2.3), 5, 91), facing: p.x < v.x ? -1 : 1, action: "walk" }));
      else if (Math.random() > .2 && !enemyWindup.current) {
        const roll = Math.random();
        const power = roll > .78 ? 17 : roll > .45 ? 12 : 8;
        const range = roll > .78 ? 23 : 20;
        const action = roll > .78 ? "uppercut" : roll > .45 ? "kick" : "punch";
        enemyWindup.current = true;
        setEnemy(v => ({ ...v, action: "windup" }));
        window.setTimeout(() => {
          enemyWindup.current = false;
          hit("enemy", power, range, action);
        }, 180);
      }
      else setEnemy(v => ({ ...v, x: clamp(v.x + (p.x < v.x ? 3 : -3), 5, 91), action: "idle" }));
    }, 560);
    return () => clearInterval(ai);
  }, [hit, paused, started]);

  return (
    <main>
      <div className="marquee"><span>RETRO</span> RIVAL <i>ARCADE</i></div>
      <section className="cabinet" aria-label="Retro Rival fighting game">
        <div className="screen">
          <div className="scanlines" />
          <div className="hud">
            <div className="fighter-info"><strong>KADE</strong><div className="health"><i style={{ width: `${player.hp}%` }} /></div><small>★ {wins[0]} WINS</small></div>
            <div className="timer">{String(timer).padStart(2, "0")}<small>ROUND {round}</small></div>
            <div className="fighter-info right"><strong>VEX</strong><div className="health"><i style={{ width: `${enemy.hp}%` }} /></div><small>{wins[1]} WINS ★</small></div>
          </div>
          <div className="arena">
            <div className="moon" /><div className="skyline s1" /><div className="skyline s2" /><div className="floor-grid" />
            <div className={`sprite player ${player.action}`} style={{ left: `${player.x}%`, transform: `scaleX(${player.facing})` }}><div className="head"/><div className="band"/><div className="body"/><div className="arm a1"/><div className="arm a2"/><div className="leg l1"/><div className="leg l2"/>{player.action === "special" && <div className="fireball" />}</div>
            <div className={`sprite enemy ${enemy.action}`} style={{ left: `${enemy.x}%`, transform: `scaleX(${enemy.facing})` }}><div className="head"/><div className="hair"/><div className="body"/><div className="arm a1"/><div className="arm a2"/><div className="leg l1"/><div className="leg l2"/></div>
            {sparks.map(s => <div className="spark" key={s.id} style={{ left: `${s.x}%`, top: `${s.y}%` }}>✦</div>)}
            {combo > 1 && <div className="combo">{combo} HIT<br/><span>COMBO!</span></div>}
            {banner && <div className="banner">{banner}</div>}
            {paused && <div className="banner">PAUSED</div>}
          </div>
          {!started && <button className="start" onClick={startGame}>START FIGHT</button>}
        </div>
        <div className="controls">
          <div className="control-help"><b>MOVE</b><span>A/D · W jump · S crouch</span><span>J/K light · U heavy · I air kick</span><span>O uppercut · C sweep · L special</span></div>
          <div className="touch-pad"><button onPointerDown={() => move(-1)} aria-label="Move left">◀</button><div><button onPointerDown={jump} aria-label="Jump">▲</button><button onPointerDown={crouch} aria-label="Crouch">▼</button></div><button onPointerDown={() => move(1)} aria-label="Move right">▶</button></div>
          <div className="brand"><span>1 PLAYER</span><button className="pause" onClick={() => started && setPaused(v => !v)}>P</button></div>
          <div className="action-buttons"><button className="jab" onPointerDown={() => hit("player", 8, 16, "punch")}><kbd>J</kbd><span>PUNCH</span></button><button className="kick-btn" onPointerDown={() => hit("player", 12, 19, "kick")}><kbd>K</kbd><span>KICK</span></button><button className="heavy-btn" onPointerDown={() => hit("player", 14, 17, "heavy")}><kbd>U</kbd><span>HEAVY</span></button><button className="upper-btn" onPointerDown={() => hit("player", 18, 18, "uppercut")}><kbd>O</kbd><span>UPPERCUT</span></button><button className="sweep-btn" onPointerDown={() => hit("player", 11, 23, "sweep")}><kbd>C</kbd><span>SWEEP</span></button><button className="special-btn" onPointerDown={() => hit("player", 17, 34, "special")}><kbd>L</kbd><span>SPECIAL</span></button></div>
        </div>
      </section>
      <p className="tagline">AN ORIGINAL ARCADE-STYLE FIGHTER · BEST OF 3 ROUNDS</p>
    </main>
  );
}
