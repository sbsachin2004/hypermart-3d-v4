// Shared world-space bounds across all 3 mall floors + vertical transport systems.
export const EXIT_PLANE = 21;
export const TROLLEY_LIMIT = 19.05;
export const FLOOR_HEIGHT = 5.5;
export const RETURN_STATION = { x: -5.7, z: 17 };
export const EXIT_NOTICE = 'Shopping trolleys must remain inside the supermarket. Please return your trolley before leaving.';
export const TROLLEY_TRANSPORT_NOTICE = 'For your safety, please use the lift when travelling with a shopping trolley.';

export const ELEVATORS = [
  { id: 'lift-west', label: 'West Glass Lift', x: -10.5, z: -15.2, halfW: 1.35, halfD: 1.20, doorZ: -14.0 },
  { id: 'lift-east', label: 'East Glass Lift', x: 10.5, z: -15.2, halfW: 1.35, halfD: 1.20, doorZ: -14.0 },
];

export const ESCALATORS = [
  { id: 'esc-1-up', fromFloor: 1, toFloor: 2, dir: 1, x: -4.0, halfW: 0.85, zStart: -15.0, zEnd: -24.0 },
  { id: 'esc-1-dn', fromFloor: 2, toFloor: 1, dir: -1, x: -1.8, halfW: 0.85, zStart: -24.0, zEnd: -15.0 },
  { id: 'esc-2-up', fromFloor: 2, toFloor: 3, dir: 1, x: 1.8, halfW: 0.85, zStart: -15.0, zEnd: -24.0 },
  { id: 'esc-2-dn', fromFloor: 3, toFloor: 2, dir: -1, x: 4.0, halfW: 0.85, zStart: -24.0, zEnd: -15.0 },
];

export const STAIR_BOUNDS = { minX: -17.5, maxX: -13.2, minZ: -24.8, maxZ: -14.6 };

export const floorY = (floor = 1) => (Math.max(1, Math.min(3, floor)) - 1) * FLOOR_HEIGHT;

export function zoneAt(x, z, floor = 1) {
  if (floor === 2) {
    if (ELEVATORS.some((e) => Math.abs(x - e.x) <= e.halfW && Math.abs(z - e.z) <= e.halfD)) return 'elevator';
    if (z <= -14.5 && x >= -5.5 && x <= 5.5) return 'escalator';
    if (x >= STAIR_BOUNDS.minX && x <= STAIR_BOUNDS.maxX && z >= STAIR_BOUNDS.minZ && z <= STAIR_BOUNDS.maxZ) return 'stairs';
    return x < 0 ? 'fashion-ethnic-women' : 'fashion-men-lifestyle';
  }
  if (floor === 3) {
    if (ELEVATORS.some((e) => Math.abs(x - e.x) <= e.halfW && Math.abs(z - e.z) <= e.halfD)) return 'elevator';
    if (z <= -14.5 && x >= -5.5 && x <= 5.5) return 'escalator';
    if (x >= STAIR_BOUNDS.minX && x <= STAIR_BOUNDS.maxX && z >= STAIR_BOUNDS.minZ && z <= STAIR_BOUNDS.maxZ) return 'stairs';
    return x < 0 ? 'electronics-appliances' : z < 2 ? 'food-court' : 'cinema-arcade';
  }
  if (z > EXIT_PLANE) return 'exterior';
  if (z > TROLLEY_LIMIT) return 'entrance';
  if (Math.hypot(x - RETURN_STATION.x, z - RETURN_STATION.z) <= 3) return 'trolley-return';
  if (x > 4 && z > 14) return 'checkout';
  if (ELEVATORS.some((e) => Math.abs(x - e.x) <= e.halfW && Math.abs(z - e.z) <= e.halfD)) return 'elevator';
  return 'shopping';
}

export function isNonTrolleyTransport(x, z) {
  const onEsc = ESCALATORS.some((e) => Math.abs(x - e.x) <= e.halfW + 0.3 && z <= e.zStart + 0.6 && z >= e.zEnd - 0.6);
  const onStair = x >= STAIR_BOUNDS.minX && x <= STAIR_BOUNDS.maxX && z >= STAIR_BOUNDS.minZ && z <= STAIR_BOUNDS.maxZ;
  return onEsc || onStair;
}

export function trolleyAllowed(x, z, floor = 1) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (isNonTrolleyTransport(x, z)) return false;
  if (floor === 2 || floor === 3) {
    const insideMall = Math.abs(x) <= 21.2 && z >= -25.0 && z <= 19.2;
    const inAtriumHole = Math.abs(x) < 8.4 && z > -13.4 && z < 9.4;
    return insideMall && !inAtriumHole;
  }
  // Keep strict V3/V4 Floor-1 trolley envelope while allowing lifts (at z = -15.2, inside z >= -16.5)
  return z <= TROLLEY_LIMIT && z >= -16.5 && Math.abs(x) <= 16.5;
}

export const atStation = (x, z, floor = 1) =>
  floor === 1 && trolleyAllowed(x, z, 1) && Math.hypot(x - RETURN_STATION.x, z - RETURN_STATION.z) <= 3;

export function validatePresence(previous, next) {
  const floor = Number(next?.floor || 1);
  if (next.trolley && !trolleyAllowed(next.x, next.z, floor)) {
    if (isNonTrolleyTransport(next.x, next.z)) return TROLLEY_TRANSPORT_NOTICE;
    return EXIT_NOTICE;
  }
  if (next.trolley && !previous?.trolley && !atStation(next.x, next.z, floor)) {
    return 'Collect a trolley at the designated station first.';
  }
  if (previous?.trolley && !next.trolley && !atStation(next.x, next.z, floor)) {
    return 'Return the trolley at the designated station first.';
  }
  return null;
}
