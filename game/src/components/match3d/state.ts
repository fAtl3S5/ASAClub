// The layout of the match's state: two typed arrays, so the whole of it can be copied in two calls (the replay of a goal
// restores a snapshot taken at the shot) and nothing is allocated while it runs.

export const N = 15;            // 0–5 home (LW, C, RW, LD, RD, G), 6–11 away, 12 the referee, 13 / 14 the sixth skater of home / away
export const REF = 12;
export const STRIDE = 30;
// per skater
export const X = 0, Z = 1, VX = 2, VZ = 3, YAW = 4, PHASE = 5, TX = 6, TZ = 7, MAXV = 8, ACT = 9, ACTT = 10, ACTD = 11,
  OFF = 12, PITCH = 13, ROLL = 14, AMP = 15, AIMX = 16, AIMY = 17, AIMZ = 18, FACE = 19, FYAW = 20, YOFF = 21, WANTOFF = 22, GATE = 23, HOLD = 24, SLOW = 25,
  BACK = 26,      // 1 while he skates backwards (the body faces the play, the legs push the other way)
  CHG = 27,       // 1 while he goes to the bench for a line change (he comes back as the next line)
  LOCK = 28,      // the script set his target this step: the formation leaves him alone
  SITS = 29;      // 1: he stays on the bench whatever the play (overtime three on three, the sixth skater, a pulled goalie)

// actions
export const A_NONE = 0, A_SHOOT = 1, A_PASS = 2, A_CELEB = 3, A_SLAP = 4, A_HITGIVE = 5, A_HITTAKE = 6, A_FACEOFF = 7, A_SIT = 8,
  A_BLOCK = 9, A_BUTTERFLY = 10, A_GLOVE = 11, A_SAD = 12, A_REFDROP = 13, A_REFARM = 14, A_BLOCKER = 15, A_POKE = 16;

// globals
export const PUX = 0, PUY = 1, PUZ = 2, PVX = 3, PVY = 4, PVZ = 5, CARRIER = 6, PMODE = 7, PASSTO = 8,
  EV = 9, PH = 10, PT = 11, ET = 12, ATT = 13, SHOOTER = 14, DIR0 = 15, PERIOD = 16, SCORE0 = 17, SCORE1 = 18,
  BOXP0 = 19, BOXP1 = 20, BOXN0 = 21, BOXN1 = 22, EXC0 = 23, EXC1 = 24, LAMP0 = 25, LAMP1 = 26, NET0 = 27, NET1 = 28,
  CAM = 29, TAG = 30, RNG = 31, TIME = 32, SX = 33, SY = 34, SZ = 35, FACEOFF = 36, FOX = 37, FOZ = 38, R0 = 39, R1 = 40, R2 = 41, R3 = 42,
  BUSY = 43, FOCUSX = 44, FOCUSZ = 45, SHOWN = 46, ATBENCH = 47, DONE = 48, HITTER = 49, VICTIM = 50, R4 = 51, R5 = 52, SHOOTOUT = 53, NETV0 = 54, NETV1 = 55, PASSV = 56,
  PULL0 = 57, PULL1 = 58,          // the side has pulled its goalie for a sixth skater
  PRESS0 = 59, PRESS1 = 60,        // the skater of the side who goes at the puck when it defends in its own zone
  LINE0 = 61, LINE1 = 62,          // which forward line of the side is on the ice (its jersey numbers)
  OT = 63,                         // overtime: three on three
  R6 = 64, R7 = 65, R8 = 66,       // scratch of the running event
  STOP = 67,                       // why the play stopped before the next face-off: 0 none, 1 a goal, 2 a frozen puck, 3 a penalty, 4 a new period
  BLOCKER = 68,                    // the skater who goes down in the shooting lane
  PASSX = 69, PASSZ = 70;          // where a pass is aimed (the receiver skates onto it)
export const GSIZE = 72;

// puck modes
export const P_CARRIED = 0, P_FREE = 1, P_PASS = 2, P_DEAD = 3, P_HELD = 4;
// camera modes
export const C_FOLLOW = 0, C_GOAL = 1, C_REPLAY = 2, C_WIDE = 3, C_CLOSE = 4;

/** 0 LW, 1 C, 2 RW, 3 LD, 4 RD, 5 G, 6 the referee, 7 the sixth skater (a forward) */
export const role = (i: number) => (i === REF ? 6 : i > REF ? 7 : i % 6);
export const team = (i: number) => (i === REF ? 2 : i === 13 ? 0 : i === 14 ? 1 : i < 6 ? 0 : 1);
/** which side of the body the stick's blade is on: +1 left, -1 right */
export const stickSide = (i: number) => (i % 3 === 0 ? -1 : 1);
/** the skaters of a side: five, then the sixth (who sits on the bench until his goalie is pulled) */
export const SKATERS: readonly (readonly number[])[] = [[0, 1, 2, 3, 4, 13], [6, 7, 8, 9, 10, 14]];
export const isSkater = (i: number) => i !== REF && (i > REF || i % 6 !== 5);
/** the place of a skater's number in the jersey atlas (the referee has none) */
export const numSlot = (i: number) => (i < REF ? i : i - 1);
export const NUMS = N - 1;
