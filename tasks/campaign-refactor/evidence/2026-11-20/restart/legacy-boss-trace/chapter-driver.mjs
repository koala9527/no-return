import { delay } from './browser-cdp.mjs';

/** Browser-only input driver: reads snapshots, sends physical input, never edits game state. */
export function chapterDriver(browser, { onIntro = async () => undefined, traceRecorder = null } = {}) {
  const held = new Set();
  const setKeys = async (keys) => {
    traceRecorder?.selectedKeys(keys);
    for (const key of [...held]) if (!keys.includes(key)) { await browser.key(key, false); held.delete(key); }
    for (const key of keys) if (!held.has(key)) { await browser.key(key, true); held.add(key); }
  };
  const direction = (dx, dy) => {
    const keys = [];
    if (Math.abs(dx) > Math.abs(dy) * 0.42) keys.push(dx > 0 ? 'KeyD' : 'KeyA');
    if (Math.abs(dy) > Math.abs(dx) * 0.42) keys.push(dy > 0 ? 'KeyS' : 'KeyW');
    return keys;
  };
  const alive = (state) => {
    if (state.scene !== 'BattleScene' || !state.player.alive) throw new Error(`Lost playable state: ${JSON.stringify({ scene: state.scene, frame: state.frame, player: state.player, enemy: state.enemy, defeated: state.defeated, weapon: state.weapon })}`);
  };
  const continueIntro = async (state) => {
    await setKeys([]);
    await onIntro(state);
    await browser.tap('Enter');
  };
  // Read-only map planning for physical keyboard input; never changes scene state.
  // Cardinal grid paths preserve wall clearance under the real keyboard controller.
  const navigate = (state, target, avoidHazards) => {
    if (!state.obstacles || !state.world) return [target];
    const cell = 50, radius = 34;
    const boxes = [...state.obstacles, ...(avoidHazards ? state.hazards.map(item => item.bounds) : [])];
    const cols = Math.ceil(state.world.width / cell), rows = Math.ceil(state.world.height / cell);
    const free = (x, y) => x >= radius && y >= radius && x <= state.world.width - radius && y <= state.world.height - radius
      && !boxes.some(b => x > b.x - radius && x < b.x + b.width + radius && y > b.y - radius && y < b.y + b.height + radius);
    const start = { x: Math.round(state.player.position.x / cell), y: Math.round(state.player.position.y / cell) };
    const end = { x: Math.round(target.x / cell), y: Math.round(target.y / cell) };
    const key = (x, y) => y * cols + x;
    const origin = key(start.x, start.y), goal = key(end.x, end.y);
    const queue = [origin], parent = new Map([[origin, null]]);
    for (let head = 0; head < queue.length && !parent.has(goal); head++) {
      const current = queue[head], x = current % cols, y = Math.floor(current / cols);
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy, id = key(nx, ny);
        if (nx < 0 || nx >= cols || ny < 0 || ny >= rows || parent.has(id) || !free(nx * cell, ny * cell)) continue;
        parent.set(id, current); queue.push(id);
      }
    }
    if (!parent.has(goal)) throw new Error(`No walkable keyboard path to ${JSON.stringify(target)}`);
    const path = [];
    for (let id = goal; id !== null; id = parent.get(id)) path.push({ x: id % cols * cell, y: Math.floor(id / cols) * cell });
    path.reverse();
    const compressed = path.filter((point, index) => index === 0 || index === path.length - 1
      || point.x - path[index - 1].x !== path[index + 1].x - point.x || point.y - path[index - 1].y !== path[index + 1].y - point.y);
    return [...compressed, target];
  };
  const goTo = async (target, tolerance = 8, timeout = 60000, { avoidHazards = true, stopAtIntro = false } = {}) => {
    const end = Date.now() + timeout;
    try {
      const initial = await browser.snapshot(); alive(initial);
      const waypoints = navigate(initial, target, avoidHazards);
      let index = 0;
      while (Date.now() < end) {
        const state = await browser.snapshot(); alive(state);
        if (state.panel === 'intro') {
          if (stopAtIntro) return state;
          await continueIntro(state); continue;
        }
        if (state.paused) throw new Error(`Movement paused: ${state.panel}`);
        const point = waypoints[index];
        const dx = point.x - state.player.position.x, dy = point.y - state.player.position.y;
        if (Math.hypot(dx, dy) <= tolerance) {
          if (++index >= waypoints.length) return state;
          await setKeys([]); continue;
        }
        await setKeys(direction(dx, dy));
        await delay(24);
      }
      throw new Error(`Could not reach waypoint ${JSON.stringify(target)}`);
    } finally { await setKeys([]); }
  };
  const fight = async (targetDefeated, { boss = false, trace = [] } = {}) => {
    const end = Date.now() + 26000;
    const capture = Boolean(traceRecorder?.active && targetDefeated === traceRecorder.targetDefeated);
    try {
      while (Date.now() < end) {
        const state = await browser.snapshot(); alive(state);
        if (state.defeated >= targetDefeated) return state;
        if (state.panel === 'intro') { await continueIntro(state); continue; }
        if (state.paused) throw new Error(`Unexpected panel ${state.panel}`);
        const enemy = state.enemy;
        if (!enemy.alive) { await setKeys([]); await delay(30); continue; }
        const dx = enemy.position.x - state.player.position.x, dy = enemy.position.y - state.player.position.y;
        const distance = Math.hypot(dx, dy);
        const keys = direction(dx, dy);
        const reach = state.attackReach ? state.attackReach + 10 : state.weapon === 'short_knife' ? 57 : state.weapon === 'heavy_saber' ? 78 : 70;
        const facingDot = distance > 0 ? (state.player.facing.x * dx + state.player.facing.y * dy) / distance : 1;
        if (capture) traceRecorder.beginRound({
          frame: state.frame, encounter: state.encounter, defeated: state.defeated, panel: state.panel, paused: state.paused,
          bossFlagPassedToDriver: boss,
          enemy: { alive: enemy.alive, guard: enemy.guard, state: enemy.state, action: enemy.action, phase: enemy.phase,
            framesInPhase: enemy.framesInPhase, phaseFrameCount: enemy.phaseFrameCount, position: enemy.position, facing: enemy.facing },
          distance, directionToEnemy: distance ? { x: dx / distance, y: dy / distance } : { x: 0, y: 0 }, facingDot,
          player: { alive: state.player.alive, position: state.player.position, state: state.player.state, action: state.player.action,
            phase: state.player.phase, facing: state.player.facing, speed: state.player.speed, parrying: state.player.parrying,
            invincible: state.player.invincible },
        });
        if (boss) {
          const phase = `${enemy.action}:${enemy.phase}:${enemy.guard}`;
          if (trace.at(-1) !== phase) trace.push(phase);
          // Face the opponent, block both swings, then use the actual last-recovery opening.
          if (enemy.guard) {
            // Moving enemies can leave a stationary block's frontal cone. Re-face with real movement,
            // rather than assuming the final approach key still points toward the opponent.
            await setKeys(distance > 155 ? keys : distance > Math.min(reach, 73) || facingDot < 0.91 ? [...keys, 'KeyL'] : ['KeyL']);
          } else {
            await setKeys(keys);
            if (distance <= reach && ['Idle', 'Moving', 'Blocking', 'Parrying'].includes(state.player.state)) await browser.tap('KeyJ', 18);
          }
        } else {
          await setKeys(keys);
          if (distance <= reach && ['Idle', 'Moving', 'Blocking', 'Parrying'].includes(state.player.state)) await browser.tap('KeyJ', 18);
        }
        await delay(24);
        if (capture) traceRecorder.endRound();
      }
      throw new Error(`Encounter ${targetDefeated} timed out`);
    } finally { await setKeys([]); }
  };
  return { goTo, fight, stop: () => setKeys([]) };
}
