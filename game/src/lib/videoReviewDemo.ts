// Synthetic poses for the dev demo of the review screen (?demo=1): a three-rep squat and one shot.
import type { Frame, Poses } from './videoReview';

const fps = 12;
function person(wristY: number, kneeBend: number): Frame['kp'] {
  const k = (x: number, y: number) => ({ x, y, score: 0.9 });
  return { nose: k(300, 100), left_shoulder: k(280, 200), right_shoulder: k(320, 200), left_hip: k(285, 380), right_hip: k(315, 380),
    left_knee: k(285 + kneeBend, 510), right_knee: k(315 + kneeBend, 510), left_ankle: k(285, 640), right_ankle: k(315, 640),
    left_elbow: k(260, 260), right_elbow: k(340, 260), left_wrist: k(250, wristY), right_wrist: k(350, wristY) };
}
export function demoPoses(kind: 'barbell' | 'shot'): Poses {
  const frames: Frame[] = [];
  let t = 0;
  if (kind === 'barbell') {
    const push = (y: number, bend: number) => { frames.push({ t, kp: person(y, bend) }); t += 1 / fps; };
    for (let i = 0; i < 6; i++) push(300, 0);
    for (let rep = 0; rep < 4; rep++) {
      const slow = 1 + rep * 0.25;
      for (let i = 1; i <= 12; i++) push(300 + i * 15, i * 6);
      for (let i = 1; i <= Math.round(12 * slow); i++) push(480 - i * 15 / slow, Math.max(0, 72 - i * 6 / slow));
      for (let i = 0; i < 4; i++) push(300, 0);
    }
  } else {
    for (let i = 0; i < 30; i++) {
      const prog = Math.max(0, Math.min(1, (i - 8) / 6));
      const kp = person(400, 10 + prog * 30);
      kp.right_wrist = { x: 250 + prog * 320, y: 400 - prog * 160, score: 0.9 }; kp.left_wrist = { x: 200 + prog * 200, y: 440 - prog * 60, score: 0.9 };
      kp.left_hip.x += prog * 50; kp.right_hip.x += prog * 50; kp.right_shoulder.x -= prog * 30; kp.left_shoulder.x += prog * 10;
      frames.push({ t, kp }); t += 1 / fps;
    }
  }
  return { frames, width: 600, height: 800, duration: t, fps };
}
/** Placeholder key frames: a dark card with the label. */
export function demoFrames(keys: { label: string; t: number }[]): { label: string; src: string }[] {
  return keys.map(k => {
    const c = document.createElement('canvas'); c.width = 540; c.height = 400;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0a0f20'; ctx.fillRect(0, 0, 540, 400);
    ctx.strokeStyle = '#5a88eb'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const pts: [number, number][] = [[270, 90], [270, 200], [230, 330], [310, 330], [220, 150], [320, 150]];
    ctx.beginPath(); ctx.moveTo(...pts[0]); ctx.lineTo(...pts[1]); ctx.moveTo(...pts[1]); ctx.lineTo(...pts[2]); ctx.moveTo(...pts[1]); ctx.lineTo(...pts[3]); ctx.moveTo(...pts[4]); ctx.lineTo(...pts[5]); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 22px Manrope, sans-serif'; ctx.fillText(`${k.label} · ${k.t.toFixed(2)} с`, 20, 36);
    return { label: k.label, src: c.toDataURL('image/jpeg', 0.7) };
  });
}
