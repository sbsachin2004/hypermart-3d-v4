import { ELEVATORS, ESCALATORS, FLOOR_HEIGHT, STAIR_BOUNDS, floorY } from '../zones.js';

/**
 * Multi-floor collision, swept capsule movement, closed elevator door barriers,
 * escalator riding carrier, staircase elevation ramps, and per-floor nav grids.
 */
export class PhysicsWorld {
  constructor() {
    this.boxes = new Map([[1, []], [2, []], [3, []], [0, []]]); // 0 = global vertical shafts / pillars
    this.lifts = new Map();
    for (const e of ELEVATORS) {
      this.lifts.set(e.id, {
        ...e,
        carFloor: 1,
        carY: 0,
        targetFloor: 1,
        queue: [],
        doorOpen: 0, // 0 = closed, 1 = open
        state: 'idle', // idle | opening | hold | closing | moving
        timer: 0,
      });
    }
    this.buildStaticMallColliders();
  }

  addBox(floor, minX, maxX, minZ, maxZ, tag = 'wall') {
    const arr = this.boxes.get(floor) || [];
    arr.push({ minX, maxX, minZ, maxZ, tag });
    this.boxes.set(floor, arr);
  }

  buildStaticMallColliders() {
    // --- FLOOR 1 (y = 0): Shelves s1..s16, Checkouts, Trolley station, Perimeter ---
    for (let i = 0; i < 16; i++) {
      const sx = ((i % 4) - 1.5) * 8;
      const sz = (Math.floor(i / 4) - 1.5) * 8;
      this.addBox(1, sx - 2.65, sx + 2.65, sz - 0.72, sz + 0.72, 'shelf');
    }
    for (const cx of [6, 10, 14]) {
      this.addBox(1, cx - 1.35, cx + 1.35, 16.8, 18.2, 'checkout');
    }
    // Info desk (front-west lobby) & exterior planters
    this.addBox(1, -15.2, -10.8, 15.8, 17.6, 'desk');

    // Side & back walls on Floor 1: open center doorway (|x| <= 3.6) at z = 21
    this.addBox(1, -21.0, -18.0, -27.0, 21.4, 'wall');
    this.addBox(1, 18.0, 21.0, -27.0, 21.4, 'wall');
    this.addBox(1, -21.0, 21.0, -27.2, -25.8, 'wall');
    this.addBox(1, -18.0, -3.5, 20.7, 21.35, 'facade');
    this.addBox(1, 3.5, 18.0, 20.7, 21.35, 'facade');

    // Exterior roadside planters & parking bollards (so player never walks into planters/walls)
    for (const px of [-24, -14, -7.5, 7.5, 14, 24]) {
      this.addBox(1, px - 0.7, px + 0.7, 23.0, 24.4, 'planter');
    }
    // Exterior Security Booth & ATM Kiosk & Side shops
    this.addBox(1, -27.5, -24.5, 26.5, 29.0, 'kiosk');
    this.addBox(1, 24.0, 27.5, 25.0, 28.5, 'kiosk');
    this.addBox(1, -54, -29, -20, 24, 'building');
    this.addBox(1, 29, 54, -20, 24, 'building');

    // --- GLOBAL ATRIUM / SHAFTS / ESCALATOR WALLS ---
    for (const f of [2, 3]) {
      // Floor 2 & 3 outer perimeter walls (x in [-22, 22], z in [-26, 20])
      this.addBox(f, -23.0, -21.6, -26.5, 20.5, 'wall');
      this.addBox(f, 21.6, 23.0, -26.5, 20.5, 'wall');
      this.addBox(f, -22.5, 22.5, -26.8, -25.6, 'wall');
      this.addBox(f, -22.5, 22.5, 19.6, 20.6, 'wall');

      // Central Atrium void glass railing barrier (x in [-8.4, 8.4], z in [-13.4, 9.4])
      this.addBox(f, -8.5, 8.5, -13.5, 9.5, 'atrium-void');

      // Floor 2 Fashion clothing racks & mannequins
      if (f === 2) {
        for (const gz of [-9, -3, 3, 9]) {
          this.addBox(2, -18.2, -13.4, gz - 0.5, gz + 0.5, 'rack');
          this.addBox(2, 13.4, 18.2, gz - 0.5, gz + 0.5, 'rack');
        }
        this.addBox(2, -21.4, -19.0, 12.2, 18.0, 'trial-room');
        this.addBox(2, 19.0, 21.4, 12.2, 18.0, 'trial-room');
      }
      // Floor 3 TechZone tables, Dakshin Food Court counters & CinePlex booths
      if (f === 3) {
        for (const gz of [-8, 0, 8]) {
          this.addBox(3, -17.8, -13.4, gz - 0.85, gz + 0.85, 'display-table');
        }
        this.addBox(3, 18.4, 21.5, -11.5, 1.5, 'food-counter');
        for (const tz of [-9, -3]) {
          this.addBox(3, 12.2, 15.6, tz - 0.9, tz + 0.9, 'dining-table');
        }
        this.addBox(3, 13.8, 21.5, 7.5, 18.5, 'cinema-hall');
      }
    }

    // Elevator shaft side/back enclosures on all 3 floors (front door is dynamically controlled!)
    for (const f of [1, 2, 3]) {
      for (const e of ELEVATORS) {
        this.addBox(f, e.x - e.halfW - 0.25, e.x - e.halfW, e.z - e.halfD, e.z + e.halfD, 'lift-wall');
        this.addBox(f, e.x + e.halfW, e.x + e.halfW + 0.25, e.z - e.halfD, e.z + e.halfD, 'lift-wall');
        this.addBox(f, e.x - e.halfW - 0.25, e.x + e.halfW + 0.25, e.z - e.halfD - 0.25, e.z - e.halfD, 'lift-wall');
      }
      // Side walls separating escalators & stairwells cleanly
      this.addBox(f, -13.4, -13.0, -24.5, -14.8, 'stair-rail');
      this.addBox(f, -5.2, -4.95, -24.2, -14.8, 'esc-rail');
      this.addBox(f, 4.95, 5.2, -24.2, -14.8, 'esc-rail');
    }
  }

  callElevator(id, targetFloor) {
    const lift = this.lifts.get(id);
    if (!lift) return false;
    const f = Math.max(1, Math.min(3, Math.round(targetFloor)));
    if (lift.carFloor === f && lift.state !== 'moving') {
      lift.state = 'opening';
      lift.timer = 6.5;
      return true;
    }
    if (!lift.queue.includes(f)) lift.queue.push(f);
    if (lift.state === 'idle') this.startNextLiftLeg(lift);
    return true;
  }

  startNextLiftLeg(lift) {
    if (!lift.queue.length) {
      lift.state = 'idle';
      return;
    }
    lift.targetFloor = lift.queue.shift();
    if (lift.targetFloor === lift.carFloor) {
      lift.state = 'opening';
    } else if (lift.doorOpen > 0.02) {
      lift.state = 'closing';
    } else {
      lift.state = 'moving';
    }
  }

  updateLifts(dt, player) {
    const events = [];
    for (const lift of this.lifts.values()) {
      const insideCar =
        Math.abs(player.x - lift.x) <= lift.halfW - 0.1 &&
        Math.abs(player.z - lift.z) <= lift.halfD - 0.1 &&
        Math.abs(player.y - lift.carY) < 1.2;

      // Door safety sensor: never trap a passenger inside a parked lift on their current floor
      if (insideCar && lift.queue.length === 0 && (lift.state === 'idle' || lift.state === 'closing')) {
        lift.state = 'opening';
      }

      if (lift.state === 'opening') {
        lift.doorOpen = Math.min(1, lift.doorOpen + dt * 1.9);
        if (lift.doorOpen >= 1) {
          lift.state = 'hold';
          lift.timer = 6.5;
          events.push({ type: 'lift-arrived', id: lift.id, floor: lift.carFloor, insideCar });
        }
      } else if (lift.state === 'hold') {
        if (!insideCar || lift.queue.length > 0) lift.timer -= dt;
        if (lift.timer <= 0) lift.state = 'closing';
      } else if (lift.state === 'closing') {
        lift.doorOpen = Math.max(0, lift.doorOpen - dt * 1.9);
        if (lift.doorOpen <= 0) {
          if (lift.targetFloor !== lift.carFloor) {
            lift.state = 'moving';
          } else if (lift.queue.length) {
            this.startNextLiftLeg(lift);
          } else {
            lift.state = 'idle';
          }
        }
      } else if (lift.state === 'moving') {
        const destY = floorY(lift.targetFloor);
        const dy = destY - lift.carY;
        const step = Math.sign(dy) * Math.min(Math.abs(dy), dt * 2.4);
        lift.carY += step;
        if (insideCar) {
          player.y = lift.carY;
          player.floor = Math.max(1, Math.min(3, Math.round(lift.carY / FLOOR_HEIGHT) + 1));
        }
        if (Math.abs(destY - lift.carY) < 0.01) {
          lift.carY = destY;
          lift.carFloor = lift.targetFloor;
          if (insideCar) {
            player.y = destY;
            player.floor = lift.carFloor;
          }
          lift.state = 'opening';
        }
      }
    }
    return events;
  }

  doorBlocked(floor, x, z, r) {
    for (const lift of this.lifts.values()) {
      const doorIsPassable = lift.carFloor === floor && lift.doorOpen >= 0.72;
      if (!doorIsPassable) {
        if (Math.abs(x - lift.x) <= lift.halfW + r && z >= lift.doorZ - 0.35 - r && z <= lift.doorZ + 0.35 + r) {
          return true;
        }
      }
    }
    return false;
  }

  blocked(x, z, r = 0.42, floor = 1, hasTrolley = false) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return true;
    // Clamp world perimeter (-95..95 in X, -30..95 in Z outside mall)
    if (Math.abs(x) > 95 || z < -28 || z > 95) return true;
    // Closed elevator doors prevent walking into an open shaft!
    if (this.doorBlocked(floor, x, z, r)) return true;

    // On Floor 1 inside front mall lobby, guard z = 21 perimeter against side wall
    if (floor === 1 && hasTrolley && z > 19.05) return true;

    const list = this.boxes.get(floor) || [];
    for (const b of list) {
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Computes smooth escalator/staircase vertical elevation & carrier velocity when standing on them.
   */
  transportStep(pos, dt) {
    // 1. Escalators
    for (const esc of ESCALATORS) {
      const activeAtFloor =
        (pos.floor === esc.fromFloor && Math.abs(pos.y - floorY(esc.fromFloor)) < 2.8) ||
        (pos.floor === esc.toFloor && Math.abs(pos.y - floorY(esc.toFloor)) < 2.8) ||
        (pos.y > Math.min(floorY(esc.fromFloor), floorY(esc.toFloor)) - 0.5 &&
          pos.y < Math.max(floorY(esc.fromFloor), floorY(esc.toFloor)) + 0.5);
      if (!activeAtFloor) continue;

      const zMin = Math.min(esc.zStart, esc.zEnd);
      const zMax = Math.max(esc.zStart, esc.zEnd);
      if (Math.abs(pos.x - esc.x) <= esc.halfW - 0.08 && pos.z >= zMin - 0.15 && pos.z <= zMax + 0.15) {
        const t = Math.max(0, Math.min(1, (pos.z - esc.zStart) / (esc.zEnd - esc.zStart)));
        const y0 = floorY(esc.fromFloor);
        const y1 = floorY(esc.toFloor);
        pos.y = y0 + (y1 - y0) * t;
        // Carry gently in travel direction
        const dz = Math.sign(esc.zEnd - esc.zStart) * 1.15 * dt;
        if ((esc.zEnd - esc.zStart < 0 && pos.z > esc.zEnd + 0.12) || (esc.zEnd - esc.zStart > 0 && pos.z < esc.zEnd - 0.12)) {
          pos.z += dz;
        }
        const midY = (y0 + y1) * 0.5;
        pos.floor = pos.y >= midY ? Math.max(esc.fromFloor, esc.toFloor) : Math.min(esc.fromFloor, esc.toFloor);
        return 'escalator';
      }
    }

    // 2. Switchback Staircase (x in [-17.4, -13.2], z in [-24.5, -14.8])
    if (pos.x >= STAIR_BOUNDS.minX && pos.x <= STAIR_BOUNDS.maxX && pos.z >= STAIR_BOUNDS.minZ && pos.z <= STAIR_BOUNDS.maxZ) {
      if (!pos.inStairs) {
        const curFloor = Math.max(1, Math.min(3, Math.round(pos.y / FLOOR_HEIGHT) + 1));
        pos.stairBaseFloor = pos.x <= -15.3 ? Math.min(2, curFloor) : Math.max(1, curFloor - 1);
        pos.inStairs = true;
      }
      const base = floorY(pos.stairBaseFloor || 1);
      if (pos.z <= -20.0) {
        pos.y = base + FLOOR_HEIGHT * 0.5;
      } else {
        const t = Math.max(0, Math.min(1, (-15.0 - pos.z) / 5.0));
        if (pos.x <= -15.3) {
          pos.y = base + t * (FLOOR_HEIGHT * 0.5);
        } else {
          pos.y = base + FLOOR_HEIGHT * 0.5 + (1 - t) * (FLOOR_HEIGHT * 0.5);
        }
      }
      pos.floor = pos.y >= FLOOR_HEIGHT * 1.82 ? 3 : pos.y >= FLOOR_HEIGHT * 0.82 ? 2 : 1;
      return 'stairs';
    }
    pos.inStairs = false;

    // Snap cleanly to resting floor when on solid slab (and not inside moving lift)
    const targetY = floorY(pos.floor);
    if (Math.abs(pos.y - targetY) < 0.35) pos.y = targetY;
    return null;
  }

  /**
   * Swept substep capsule resolution so high speed or low FPS never tunnels through shelves/walls.
   */
  movePlayer(pos, dx, dz, radius, hasTrolley) {
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.12));
    const sx = dx / steps;
    const sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      if (!this.blocked(pos.x + sx, pos.z, radius, pos.floor, hasTrolley)) {
        pos.x += sx;
      }
      if (!this.blocked(pos.x, pos.z + sz, radius, pos.floor, hasTrolley)) {
        pos.z += sz;
      }
    }
  }
}
