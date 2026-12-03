// Shared world-space dimensions. A conservative swept envelope covers every trolley yaw.
export const EXIT_PLANE=21;
export const TROLLEY_LIMIT=19.05;
export const RETURN_STATION={x:-5.7,z:17};
export const EXIT_NOTICE='Shopping trolleys must remain inside the supermarket. Please return your trolley before leaving.';
export const zoneAt=(x,z)=>z>21?'exterior':z>19.05?'entrance':Math.hypot(x-RETURN_STATION.x,z-RETURN_STATION.z)<=3?'trolley-return':x>4&&z>14?'checkout':'shopping';
export const trolleyAllowed=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&z<=TROLLEY_LIMIT&&z>=-16.5&&Math.abs(x)<=16.5;
export const atStation=(x,z)=>trolleyAllowed(x,z)&&Math.hypot(x-RETURN_STATION.x,z-RETURN_STATION.z)<=3;
export function validatePresence(previous,next){if(next.trolley&&!trolleyAllowed(next.x,next.z))return EXIT_NOTICE;if(next.trolley&&!previous?.trolley&&!atStation(next.x,next.z))return 'Collect a trolley at the designated station first.';if(previous?.trolley&&!next.trolley&&!atStation(next.x,next.z))return 'Return the trolley at the designated station first.';return null}
