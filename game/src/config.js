// Global tuning constants for the racing game. All distances in world pixels, speeds in px/s.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const MAX_FRAME = 0.25;

export const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

export const TRACK = {
  roadWidth: 148,
  kerbWidth: 12,
  cornerKerbWiden: 6,       // extra kerb width at tight corners for readability
  grassFriction: 0.38,
  stripeWidth: 90,
};

export const CAR = {
  length: 44,
  width: 24,
  maxSpeed: 520,
  accel: 285,
  brake: 440,
  coastDecel: 85,
  friction: 50,
  turnRate: 2.85,
  turnSpeedRef: 260,
  grip: 6.2,               // stronger asphalt grip rewards braking early
  driftGrip: 2.0,
  grassGrip: 2.4,          // lower grip on grass for higher lateral slip
  offroadFactor: 0.44,
  drag: 0.55,
};

export const RACE = {
  totalLaps: 3,
  countdownSteps: ['3', '2', '1', 'GO'],
  countdownInterval: 1.0,
  goHold: 0.6,
};

export const AI = {
  lookAhead: 85,
  lookAheadFar: 175,
  steerGain: 2.5,
  brakeAngle: 0.72,
  cautionAngle: 0.38,
  brakeSpeed: 315,
  cautionSpeed: 385,
  targetSpeed: 465,
  separation: 56,
  // Per-car driving styles: aggressive late braker, smooth, cautious, rubber-band closer
  styles: [
    null, // player slot
    { name: 'aggressive', skill: 1.01, brakeBias: 1.12, cornerThrottle: 0.72, lookScale: 0.92, rubberBand: 0.0 },
    { name: 'smooth',      skill: 0.98, brakeBias: 0.98, cornerThrottle: 0.58, lookScale: 1.08, rubberBand: 0.0 },
    { name: 'cautious',    skill: 0.95, brakeBias: 0.88, cornerThrottle: 0.45, lookScale: 1.12, rubberBand: 0.0 },
    { name: 'closer',      skill: 0.96, brakeBias: 1.00, cornerThrottle: 0.55, lookScale: 1.00, rubberBand: 0.035 },
  ],
};

export const CARS = [
  { name: 'YOU',   color: '#e63946', accent: '#ffd7d7', shape: 'player' },
  { name: 'Viper', color: '#3a86ff', accent: '#dbeafe', shape: 'wedge'  },
  { name: 'Bolt',  color: '#ffbe0b', accent: '#fff3c4', shape: 'rounded'},
  { name: 'Mint',  color: '#06d6a0', accent: '#d1fae5', shape: 'square' },
  { name: 'Nova',  color: '#b388ff', accent: '#ede9fe', shape: 'tail'   },
];

export const PALETTE = {
  bg: '#182512',
  grassDark: '#294020',
  grassLight: '#355228',
  grassStripe: 'rgba(255,255,255,0.025)',
  road: '#4b5058',
  roadEdge: '#23272e',
  kerbRed: '#d94f4f',
  kerbWhite: '#f3f4f6',
  centerLine: 'rgba(255,255,255,0.28)',
  finishWhite: '#f5f5f5',
  finishDark: '#1f2937',
  startLine: '#ffffff',
  skid: 'rgba(25,20,15,',
  shadow: 'rgba(0,0,0,0.28)',
  hudText: '#f8fafc',
  hudMuted: '#94a3b8',
  hudPanel: 'rgba(8,14,24,0.58)',
  hudPanelBorder: 'rgba(255,255,255,0.14)',
  hudAccent: '#facc15',
  minimapBg: 'rgba(10,14,20,0.68)',
  minimapRoad: 'rgba(255,255,255,0.6)',
  minimapPlayer: '#ffffff',
};
