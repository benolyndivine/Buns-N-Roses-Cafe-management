import { GARDEN_PLANTS, MAIN_ZONES, UPSTAIRS_ZONES, WORLD_H, WORLD_W } from './floorLayout';
import { CafeSimulation } from './simulation';
import { Customer, StaffMember, TableState } from './types';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Compute evening/night factor: 0 (bright daytime 11AM-4:30PM) → 1 (full cozy neon night 6:30PM+)
function getNightFactor(timeMinutes: number): number {
  const h = timeMinutes / 60;
  if (h <= 16.5) return 0;
  if (h >= 19) return 1;
  return (h - 16.5) / 2.5;
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

export function renderCafe(
  ctx: CanvasRenderingContext2D,
  sim: CafeSimulation,
  canvasW: number,
  canvasH: number
): { scale: number; offsetX: number; offsetY: number } {
  const night = getNightFactor(sim.timeMinutes);
  const t = sim.elapsed;

  // Outer backdrop matches real cafe courtyard garden night/day tone
  ctx.fillStyle = lerpColor([28, 34, 28], [14, 10, 14], night);
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Fit world nicely inside viewport with generous visibility
  const padX = canvasW < 640 ? 6 : 16;
  const padY = canvasW < 640 ? 48 : 54;
  const availW = canvasW - padX * 2;
  const availH = canvasH - padY * 2;
  const scale = Math.min(availW / WORLD_W, availH / WORLD_H);
  const offsetX = (canvasW - WORLD_W * scale) / 2;
  const offsetY = (canvasH - WORLD_H * scale) / 2 + 4;

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  if (sim.currentFloor === 'main') {
    drawMainFloor(ctx, sim, night, t);
  } else {
    drawUpstairsFloor(ctx, sim, night, t);
  }

  // Draw tables for current floor
  const floorTables = sim.tables.filter((tb) => tb.def.floor === sim.currentFloor);
  for (const tb of floorTables) {
    drawTable(ctx, tb, night, t, sim.currentFloor === 'main');
  }

  // Draw ready trays on Service counter (main floor)
  if (sim.currentFloor === 'main' && sim.readyTrays.length > 0) {
    sim.readyTrays.slice(0, 6).forEach((tray, idx) => {
      const tx = 355 + idx * 42;
      const ty = 576;
      const pulse = Math.sin(t * 6 + idx) * 2;
      ctx.save();
      ctx.translate(tx, ty + pulse);
      // Tray glow
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = tray.color;
      ctx.beginPath();
      ctx.ellipse(0, -1, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tray.label, 0, -15);
      ctx.restore();
    });
  }

  // Depth-sorted entities (customers, staff, owner Nikitha)
  type DrawEnt = { y: number; draw: () => void };
  const ents: DrawEnt[] = [];

  for (const c of sim.customers) {
    if (c.floor === sim.currentFloor) {
      ents.push({ y: c.y, draw: () => drawCustomer(ctx, c, t) });
    }
  }

  for (const s of sim.staff) {
    if (s.hired && s.floor === sim.currentFloor) {
      ents.push({ y: s.y, draw: () => drawStaff(ctx, s, t) });
    }
  }

  if (sim.owner.floor === sim.currentFloor) {
    ents.push({ y: sim.owner.y, draw: () => drawOwner(ctx, sim, t) });
  }

  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) e.draw();

  // Foreground garden canopy lights & neon shimmer (Image 3 & 4 vibe!)
  if (sim.currentFloor === 'main') {
    drawFairyLights(ctx, night, t);
  }

  // Ambient night tint overlay (gentle so everything stays crystal clear!)
  if (night > 0.05) {
    ctx.fillStyle = `rgba(18, 8, 22, ${night * 0.19})`;
    roundRect(ctx, 20, 20, WORLD_W - 40, WORLD_H - 40, 28);
    ctx.fill();

    // Warm golden pools on tables at night
    for (const tb of floorTables) {
      const grad = ctx.createRadialGradient(tb.def.x, tb.def.y, 4, tb.def.x, tb.def.y, 72);
      grad.addColorStop(0, `rgba(255, 190, 92, ${night * 0.28})`);
      grad.addColorStop(1, 'rgba(255, 190, 92, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(tb.def.x, tb.def.y, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic red-rose neon glow from real Buns N Roses photo (Image 3)!
    if (sim.currentFloor === 'main') {
      const sc = MAIN_ZONES.serviceCounter;
      const roseGlow = ctx.createRadialGradient(sc.x, sc.y, 12, sc.x, sc.y - 25, 220);
      roseGlow.addColorStop(0, `rgba(244, 63, 94, ${0.28 + night * 0.34})`);
      roseGlow.addColorStop(0.5, `rgba(225, 29, 72, ${0.08 + night * 0.16})`);
      roseGlow.addColorStop(1, 'rgba(225, 29, 72, 0)');
      ctx.fillStyle = roseGlow;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y - 10, 220, 0, Math.PI * 2);
      ctx.fill();

      // Cool blue under-counter glow accent (Image 3!)
      const cash = MAIN_ZONES.cashier;
      const blueGlow = ctx.createRadialGradient(cash.x, cash.y, 8, cash.x, cash.y - 20, 120);
      blueGlow.addColorStop(0, `rgba(56, 189, 248, ${0.15 + night * 0.28})`);
      blueGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = blueGlow;
      ctx.beginPath();
      ctx.arc(cash.x, cash.y - 10, 120, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Particles
  for (const p of sim.particles) {
    if (p.floor !== sim.currentFloor) continue;
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'heart') {
      ctx.font = `${Math.round(p.size * 2)}px serif`;
      ctx.textAlign = 'center';
      ctx.fillText('❤', p.x, p.y);
    } else if (p.kind === 'confetti') {
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.65);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating feedback text
  for (const f of sim.floatingTexts) {
    if (f.floor !== sim.currentFloor) continue;
    const alpha = Math.max(0, 1 - f.life / f.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${f.size ?? 14}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 10, 15, 0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  ctx.restore();
  return { scale, offsetX, offsetY };
}

function drawMainFloor(ctx: CanvasRenderingContext2D, sim: CafeSimulation, night: number, t: number) {
  // Base patio slab (warm concrete garden floor — soft rose-blush cream by day, cozy slate-umber by night)
  const floorGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  floorGrad.addColorStop(0, lerpColor([244, 236, 233], [52, 42, 46], night));
  floorGrad.addColorStop(1, lerpColor([236, 224, 221], [38, 30, 35], night));
  ctx.fillStyle = floorGrad;
  roundRect(ctx, 20, 20, WORLD_W - 40, WORLD_H - 40, 28);
  ctx.fill();

  // Subtle tile/concrete dot grid (matching Image 1 aesthetic)
  ctx.fillStyle = night > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(160,120,125,0.12)';
  for (let gx = 60; gx < WORLD_W - 40; gx += 40) {
    for (let gy = 60; gy < WORLD_H - 40; gy += 40) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Industrial metal canopy beam shadows (from Image 3!)
  ctx.strokeStyle = night > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(90,70,70,0.055)';
  ctx.lineWidth = 3;
  for (let bx = 180; bx < WORLD_W - 100; bx += 220) {
    ctx.beginPath();
    ctx.moveTo(bx, 24);
    ctx.lineTo(bx, WORLD_H - 24);
    ctx.stroke();
  }

  // Border hedge & railing
  ctx.strokeStyle = lerpColor([104, 134, 96], [42, 68, 44], night);
  ctx.lineWidth = 10;
  roundRect(ctx, 22, 22, WORLD_W - 44, WORLD_H - 44, 28);
  ctx.stroke();

  // Title branding painted softly on top patio wall — "BUNS N ROSES"
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = night > 0.5 ? 'rgba(251, 113, 133, 0.72)' : 'rgba(190, 52, 85, 0.42)';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('OUTDOOR GARDEN DINING', WORLD_W / 2, 54);
  ctx.fillStyle = night > 0.5 ? '#fb7185' : '#be3455';
  ctx.font = '700 28px "Cormorant Garamond", serif';
  if (night > 0.35) {
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 16;
  }
  ctx.fillText('BUNS N ROSES', WORLD_W / 2, 80);
  ctx.restore();

  // Entrance sign near top-right Waiting bench
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.75)';
  roundRect(ctx, 834, 48, 80, 26, 8);
  ctx.fill();
  ctx.fillStyle = night > 0.5 ? '#fde68a' : '#78350f';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTRANCE ↓', 874, 65);
  ctx.restore();

  // Waiting benches (left & right, exact match to Image 1)
  drawWaitingZone(ctx, MAIN_ZONES.waitingLeft.x, MAIN_ZONES.waitingLeft.y, MAIN_ZONES.waitingLeft.w, MAIN_ZONES.waitingLeft.h, night);
  drawWaitingZone(ctx, MAIN_ZONES.waitingRight.x, MAIN_ZONES.waitingRight.y, MAIN_ZONES.waitingRight.w, MAIN_ZONES.waitingRight.h, night);

  // Center Plants oval planter (Image 1!)
  const pl = MAIN_ZONES.plants;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? '#1b3a24' : '#ccebd1';
  ctx.strokeStyle = night > 0.5 ? '#34d399' : '#65a375';
  ctx.lineWidth = 2.5;
  roundRect(ctx, pl.x - pl.w / 2, pl.y - pl.h / 2, pl.w, pl.h, 21);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Lush swaying botanical plants around perimeter & center planter!
  for (const plant of GARDEN_PLANTS) {
    drawPlant(ctx, plant.x, plant.y, plant.r, plant.kind, night, t);
  }

  // Plants label badge
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(6, 78, 59, 0.9)' : 'rgba(255, 255, 255, 0.9)';
  roundRect(ctx, pl.x - 30, pl.y - 10, 60, 20, 10);
  ctx.fill();
  ctx.fillStyle = night > 0.5 ? '#6ee7b7' : '#166534';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌿 Plants', pl.x, pl.y);
  ctx.restore();

  // Round stairs to cafe (right side, Image 1!)
  const st = MAIN_ZONES.stairs;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(40,30,40,0.9)' : 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = sim.upstairsUnlocked ? '#f43f5e' : '#9ca3af';
  ctx.lineWidth = 2.5;
  roundRect(ctx, st.x - st.w / 2, st.y - st.h / 2, st.w, st.h, 14);
  ctx.fill();
  ctx.stroke();
  // Spiral stairs icon
  ctx.strokeStyle = sim.upstairsUnlocked ? '#fb7185' : '#94a3b8';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3.8; a += 0.25) {
    const r = 2 + a * 1.4;
    const sx = st.x + Math.cos(a) * r;
    const sy = st.y - 12 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  ctx.fillStyle = night > 0.5 ? '#fde2e8' : '#3f2e32';
  ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Round stairs', st.x, st.y + 15);
  ctx.fillStyle = sim.upstairsUnlocked ? '#f43f5e' : '#94a3b8';
  ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(sim.upstairsUnlocked ? 'to Upstairs ↑' : 'Locked (₹9k)', st.x, st.y + 27);
  ctx.restore();

  // Sakyaa Textiles landmark (adjacent shop from Image 1!)
  const sk = MAIN_ZONES.sakyaa;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(30,24,30,0.72)' : 'rgba(255,255,255,0.6)';
  ctx.strokeStyle = night > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(120,100,105,0.32)';
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.6;
  roundRect(ctx, sk.x - sk.w / 2, sk.y - sk.h / 2, sk.w, sk.h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = night > 0.5 ? 'rgba(255,255,255,0.55)' : '#52525b';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Sakyaa', sk.x, sk.y - 3);
  ctx.fillText('Textiles', sk.x, sk.y + 11);
  ctx.restore();

  // Hand wash / Restroom
  const rr = MAIN_ZONES.restroom;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? '#262028' : '#faf7f6';
  ctx.strokeStyle = night > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(150,130,130,0.3)';
  ctx.lineWidth = 1.8;
  roundRect(ctx, rr.x - rr.w / 2, rr.y - rr.h / 2, rr.w, rr.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night > 0.5 ? '#e5e7eb' : '#374151';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Hand wash / Restroom', rr.x, rr.y + 4);
  ctx.restore();

  // Waste Dustbin!
  drawDustbin(ctx, MAIN_ZONES.dustbin.x, MAIN_ZONES.dustbin.y, sim.owner.carryingWaste > 0, t);

  // Service Counter (NEON ROSE highlight matching Image 1 & Image 3 real photo!)
  const sc = MAIN_ZONES.serviceCounter;
  ctx.save();
  if (night > 0.25) {
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 22 * night;
  }
  ctx.fillStyle = night > 0.5 ? '#4c1424' : '#f8ced6';
  ctx.strokeStyle = night > 0.5 ? '#fb7185' : '#e17087';
  ctx.lineWidth = 2.5;
  roundRect(ctx, sc.x - sc.w / 2, sc.y - sc.h / 2, sc.w, sc.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner kitchen pass glow strip
  ctx.fillStyle = night > 0.5 ? '#f43f5e' : '#be123c';
  roundRect(ctx, sc.x - sc.w / 2 + 12, sc.y + sc.h / 2 - 9, sc.w - 24, 5, 3);
  ctx.fill();

  ctx.fillStyle = night > 0.5 ? '#ffe4e6' : '#9f1239';
  ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('☕ Service counter', sc.x, sc.y - 12);

  // Cooking progress indicator bar above service counter!
  const cookingOrders = sim.orders.filter((o) => o.status === 'cooking');
  if (cookingOrders.length > 0) {
    const first = cookingOrders[0];
    ctx.fillStyle = 'rgba(15,10,15,0.82)';
    roundRect(ctx, sc.x - 70, sc.y - 46, 140, 20, 10);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    roundRect(ctx, sc.x - 67, sc.y - 43, Math.max(8, 134 * first.cookProgress), 14, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `KOT #${first.assignedTableNumber} (${cookingOrders.length})`,
      sc.x,
      sc.y - 33
    );
  }
  ctx.restore();

  // Cashier Counter (BLUE highlight — Laptop POS & PineLabs!)
  const cash = MAIN_ZONES.cashier;
  const waitingCnt =
    sim.customers.filter((c) => c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay').length;
  ctx.save();
  if (waitingCnt > 0) {
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14 + Math.sin(t * 7) * 6;
  }
  ctx.fillStyle = night > 0.5 ? '#0c2a44' : '#cfe5ff';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.6;
  roundRect(ctx, cash.x - cash.w / 2, cash.y - cash.h / 2, cash.w, cash.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Tiny laptop & PineLabs visual props on the desk
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, cash.x - 32, cash.y - 22, 26, 16, 3);
  ctx.fill();
  ctx.fillStyle = '#60a5fa';
  ctx.fillRect(cash.x - 29, cash.y - 19, 20, 10);
  // PineLabs machine
  ctx.fillStyle = '#10b981';
  roundRect(ctx, cash.x + 12, cash.y - 21, 14, 18, 3);
  ctx.fill();
  ctx.fillStyle = '#d1fae5';
  ctx.fillRect(cash.x + 14, cash.y - 19, 10, 7);

  ctx.fillStyle = night > 0.5 ? '#e0f2fe' : '#0369a1';
  ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Cashier', cash.x, cash.y + 12);

  if (waitingCnt > 0) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(cash.x + cash.w / 2 - 6, cash.y - cash.h / 2 + 4, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(String(waitingCnt), cash.x + cash.w / 2 - 6, cash.y - cash.h / 2 + 8);
  }
  ctx.restore();

  // Store room
  const sr = MAIN_ZONES.storeRoom;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? '#262028' : '#faf7f6';
  ctx.strokeStyle = night > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(150,130,130,0.3)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, sr.x - sr.w / 2, sr.y - sr.h / 2, sr.w, sr.h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night > 0.5 ? '#d1d5db' : '#374151';
  ctx.font = '700 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Store room', sr.x, sr.y + 4);
  ctx.restore();
}

function drawUpstairsFloor(ctx: CanvasRenderingContext2D, sim: CafeSimulation, night: number, t: number) {
  const floorGrad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  floorGrad.addColorStop(0, lerpColor([249, 240, 241], [46, 32, 42], night));
  floorGrad.addColorStop(1, lerpColor([240, 232, 236], [32, 24, 34], night));
  ctx.fillStyle = floorGrad;
  roundRect(ctx, 20, 20, WORLD_W - 40, WORLD_H - 40, 28);
  ctx.fill();

  ctx.strokeStyle = lerpColor([225, 165, 180], [160, 72, 100], night);
  ctx.lineWidth = 8;
  roundRect(ctx, 22, 22, WORLD_W - 44, WORLD_H - 44, 28);
  ctx.stroke();

  // Header
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = night > 0.5 ? 'rgba(251,113,133,0.75)' : 'rgba(159,18,57,0.5)';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('UPSTAIRS CAFE & AC ROOM', WORLD_W / 2, 54);
  ctx.fillStyle = night > 0.5 ? '#fb7185' : '#be3455';
  ctx.font = '700 28px "Cormorant Garamond", serif';
  ctx.fillText('BUNS N ROSES', WORLD_W / 2, 80);
  ctx.restore();

  // Round stairs back down
  const st = UPSTAIRS_ZONES.stairs;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(40,30,40,0.9)' : 'rgba(255,255,255,0.94)';
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.4;
  roundRect(ctx, st.x - st.w / 2, st.y - st.h / 2, st.w, st.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3.8; a += 0.25) {
    const r = 2 + a * 1.4;
    const sx = st.x + Math.cos(a) * r;
    const sy = st.y - 10 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.stroke();
  ctx.fillStyle = night > 0.5 ? '#ffe4e6' : '#4a2b34';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Round stairs ↓', st.x, st.y + 24);
  ctx.restore();

  // AC ROOM dashed blue zone (Image 2!)
  const ac = UPSTAIRS_ZONES.acRoom;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(14, 116, 144, 0.22)' : 'rgba(219, 234, 254, 0.65)';
  ctx.strokeStyle = '#38bdf8';
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 2.2;
  roundRect(ctx, ac.x - ac.w / 2, ac.y - ac.h / 2, ac.w, ac.h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = night > 0.5 ? '#7dd3fc' : '#0284c7';
  ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('❄ AC ROOM', ac.x, ac.y - ac.h / 2 + 16);
  ctx.restore();

  // Coffee machine and area (Image 2!)
  const cf = UPSTAIRS_ZONES.coffeeArea;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? '#501829' : '#fad2dc';
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.2;
  roundRect(ctx, cf.x - cf.w / 2, cf.y - cf.h / 2, cf.w, cf.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night > 0.5 ? '#ffe4e6' : '#881337';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('☕ Coffee machine', cf.x, cf.y - 4);
  ctx.fillText('and area', cf.x, cf.y + 11);
  ctx.restore();

  // Cafe store room
  const sr = UPSTAIRS_ZONES.storeRoom;
  ctx.save();
  ctx.fillStyle = night > 0.5 ? '#262028' : '#faf7f6';
  ctx.strokeStyle = night > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(150,130,130,0.3)';
  roundRect(ctx, sr.x - sr.w / 2, sr.y - sr.h / 2, sr.w, sr.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = night > 0.5 ? '#d1d5db' : '#4b5563';
  ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Cafe store room', sr.x, sr.y + 4);
  ctx.restore();

  drawDustbin(ctx, UPSTAIRS_ZONES.dustbin.x, UPSTAIRS_ZONES.dustbin.y, sim.owner.carryingWaste > 0, t);

  // Subtle corner plants upstairs too
  drawPlant(ctx, 130, 110, 26, 'monstera', night, t);
  drawPlant(ctx, 880, 120, 28, 'palm', night, t);
  drawPlant(ctx, 135, 555, 24, 'fern', night, t);
}

function drawWaitingZone(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, night: number) {
  ctx.save();
  ctx.fillStyle = night > 0.5 ? 'rgba(40,34,42,0.72)' : 'rgba(255,255,255,0.78)';
  ctx.strokeStyle = night > 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(140,120,125,0.3)';
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 1.4;
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = night > 0.5 ? '#e5e7eb' : '#44403c';
  ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Waiting', x, y - 3);
  // 3 little bench dots
  ctx.fillStyle = night > 0.5 ? '#94a3b8' : '#78716c';
  for (let i = -1; i <= 1; i++) {
    roundRect(ctx, x + i * 16 - 5, y + 6, 10, 4, 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDustbin(ctx: CanvasRenderingContext2D, x: number, y: number, highlight: boolean, t: number) {
  ctx.save();
  if (highlight) {
    ctx.shadowColor = '#34d399';
    ctx.shadowBlur = 12 + Math.sin(t * 9) * 5;
  }
  ctx.fillStyle = highlight ? '#059669' : '#374151';
  roundRect(ctx, x - 16, y - 16, 32, 32, 9);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = highlight ? '#6ee7b7' : '#6b7280';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🗑', x, y - 1);
  ctx.fillText('BIN', x, y + 10);
  ctx.restore();
}

function drawPlant(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  kind: 'palm' | 'fern' | 'monstera' | 'bush',
  night: number,
  t: number
) {
  const sway = Math.sin(t * 1.4 + x * 0.05) * 0.04;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);

  // Soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(3, 5, r * 0.9, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  const leafDark = night > 0.5 ? '#14532d' : '#166534';
  const leafMid = night > 0.5 ? '#15803d' : '#228b4e';
  const leafLight = night > 0.5 ? '#22c55e' : '#4ade80';

  const count = kind === 'palm' ? 7 : kind === 'monstera' ? 5 : 6;
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 3 === 0 ? leafDark : i % 2 === 0 ? leafMid : leafLight;
    ctx.beginPath();
    if (kind === 'palm' || kind === 'fern') {
      ctx.ellipse(r * 0.48, 0, r * 0.56, r * 0.2, 0, 0, Math.PI * 2);
    } else {
      ctx.ellipse(r * 0.36, 0, r * 0.46, r * 0.34, 0, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#0f3f22';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTable(ctx: CanvasRenderingContext2D, tb: TableState, night: number, t: number, isMain: boolean) {
  const { def } = tb;
  ctx.save();
  ctx.translate(def.x, def.y);

  // Chairs (dark matte metal matching Image 3 & 4!)
  const chairCol = night > 0.5 ? '#1e1b20' : '#78716c';
  ctx.fillStyle = chairCol;
  if (def.shape === 'round') {
    roundRect(ctx, -def.w / 2 - 9, -11, 6, 22, 3);
    ctx.fill();
    roundRect(ctx, def.w / 2 + 3, -11, 6, 22, 3);
    ctx.fill();
    roundRect(ctx, -11, def.h / 2 + 3, 22, 6, 3);
    ctx.fill();
  } else if (def.shape === 'bar') {
    for (const cx of [-34, 0, 34]) {
      roundRect(ctx, cx - 10, def.h / 2 + 4, 20, 6, 3);
      ctx.fill();
    }
  } else if (def.w > def.h) {
    // seats top/bottom or left/right based on layout
    if (isMain && (def.id === 'm7' || def.id === 'm8' || def.id === 'm9')) {
      for (const cx of [-18, 18]) {
        roundRect(ctx, cx - 10, -def.h / 2 - 9, 20, 6, 3);
        ctx.fill();
        roundRect(ctx, cx - 10, def.h / 2 + 3, 20, 6, 3);
        ctx.fill();
      }
    } else if (def.seats === 2) {
      roundRect(ctx, -def.w / 2 - 9, -11, 6, 22, 3);
      ctx.fill();
      roundRect(ctx, def.w / 2 + 3, -11, 6, 22, 3);
      ctx.fill();
    } else {
      for (const cy of [-16, 16]) {
        roundRect(ctx, -def.w / 2 - 9, cy - 9, 6, 18, 3);
        ctx.fill();
        roundRect(ctx, def.w / 2 + 3, cy - 9, 6, 18, 3);
        ctx.fill();
      }
    }
  } else {
    // narrow vertical upstairs tables
    roundRect(ctx, def.w / 2 + 4, -18, 6, 16, 3);
    ctx.fill();
    roundRect(ctx, def.w / 2 + 4, 6, 6, 16, 3);
    ctx.fill();
  }

  // Table shadow
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  if (def.shape === 'round') {
    ctx.beginPath();
    ctx.arc(3, 5, def.w / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -def.w / 2 + 3, -def.h / 2 + 5, def.w, def.h, 14);
    ctx.fill();
  }

  // Table surface (clean crisp white-ivory by day matching Image 1, warm espresso wood by night matching Image 4!)
  const surfaceCol =
    tb.status === 'dirty'
      ? night > 0.5
        ? '#4b3629'
        : '#f5e1d4'
      : night > 0.5
      ? '#352b28'
      : '#ffffff';

  const strokeCol =
    tb.status === 'dirty'
      ? '#f59e0b'
      : tb.status === 'eating'
      ? '#34d399'
      : tb.status === 'waiting_food'
      ? '#fb7185'
      : tb.status === 'paying_after'
      ? '#38bdf8'
      : night > 0.5
      ? '#5b4b46'
      : '#e7dde0';

  ctx.fillStyle = surfaceCol;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = tb.status === 'empty' ? 2 : 3;
  if (def.shape === 'round') {
    ctx.beginPath();
    ctx.arc(0, 0, def.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    roundRect(ctx, -def.w / 2, -def.h / 2, def.w, def.h, 14);
    ctx.fill();
    ctx.stroke();
  }

  // Warm table cube lamp glow (Image 4!)
  if (night > 0.3) {
    ctx.fillStyle = '#fbbf24';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    roundRect(ctx, def.w / 2 - 14, -def.h / 2 + 6, 8, 8, 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Served dish visual on eating table
  if (tb.status === 'eating' && tb.servedDishColor) {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-8, 12, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tb.servedDishColor;
    ctx.beginPath();
    ctx.arc(-8, 12, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(10, 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(10, 12, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dirty crumbs & waste bag!
  if (tb.status === 'dirty') {
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.arc(-10, 12, 4, 0, Math.PI * 2);
    ctx.arc(6, 15, 3, 0, Math.PI * 2);
    ctx.arc(14, -10, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Little waste icon pulsing
    const pulse = Math.sin(t * 6) * 2;
    ctx.fillStyle = '#f59e0b';
    roundRect(ctx, -26, -def.h / 2 - 16 + pulse, 52, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WIPE 🧽', 0, -def.h / 2 - 5 + pulse);

    if (tb.cleanProgress > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      roundRect(ctx, -24, def.h / 2 - 2, 48, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = '#34d399';
      roundRect(ctx, -23, def.h / 2 - 1, 46 * tb.cleanProgress, 5, 2.5);
      ctx.fill();
    }
  }

  // Table Number Label — starts as "+ No." until assigned in Laptop POS!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (tb.assignedNumber !== null) {
    ctx.fillStyle = night > 0.5 ? '#ffe4e6' : '#9f1239';
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`#${tb.assignedNumber}`, 0, -2);
    if (def.defaultLabel) {
      ctx.fillStyle = night > 0.5 ? '#cbd5e1' : '#64748b';
      ctx.font = '700 8.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(def.defaultLabel, 0, 11);
    }
  } else if (def.defaultLabel) {
    ctx.fillStyle = night > 0.5 ? '#f8fafc' : '#1f2937';
    ctx.font = '800 11.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(def.defaultLabel, 0, -3);
    ctx.fillStyle = '#f43f5e';
    ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('+ No.', 0, 10);
  } else {
    ctx.fillStyle = night > 0.5 ? 'rgba(255,255,255,0.62)' : '#6b7280';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('+ No.', 0, 0);
  }

  ctx.restore();
}

function drawCharacterBase(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shirtColor: string,
  hairColor: string,
  skinColor: string,
  walkCycle: number,
  radius = 13
) {
  const bob = Math.abs(Math.sin(walkCycle)) * 2.5;
  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 9, radius * 0.9, radius * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = shirtColor;
  ctx.strokeStyle = 'rgba(15,10,15,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -bob, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(0, -6 - bob, radius * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = hairColor;
  ctx.beginPath();
  ctx.arc(0, -8 - bob, radius * 0.66, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCustomer(ctx: CanvasRenderingContext2D, c: Customer, t: number) {
  drawCharacterBase(ctx, c.x, c.y, c.shirtColor, c.hairColor, c.skinColor, c.walkCycle, 12);

  // VIP golden crown
  if (c.isVIP) {
    ctx.save();
    ctx.font = '12px serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', c.x, c.y - 24);
    ctx.restore();
  }

  // Patience bar when waiting
  if (c.state === 'waiting_at_counter' || c.state === 'waiting_to_pay' || c.state === 'waiting_food') {
    const pct = Math.max(0, c.patience / c.maxPatience);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    roundRect(ctx, c.x - 14, c.y - 31, 28, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = pct > 0.55 ? '#34d399' : pct > 0.25 ? '#fbbf24' : '#ef4444';
    roundRect(ctx, c.x - 13, c.y - 30, 26 * pct, 3, 1.5);
    ctx.fill();
    ctx.restore();
  }

  // Thought bubble icon
  let badge = '';
  let bg = '#fff';
  let fg = '#111';
  if (c.state === 'reading_menu') {
    badge = '📖';
    bg = '#fffbeb';
  } else if (c.state === 'waiting_at_counter' || c.state === 'walking_to_counter') {
    badge = 'ORDER';
    bg = '#f43f5e';
    fg = '#fff';
  } else if (c.state === 'waiting_to_pay' || c.state === 'walking_to_pay') {
    badge = '₹ BILL';
    bg = '#0284c7';
    fg = '#fff';
  } else if (c.state === 'eating') {
    badge = '😋';
    bg = '#ecfdf5';
  }

  if (badge) {
    const floatY = Math.sin(t * 5 + c.x) * 2;
    ctx.save();
    const w = badge.length > 2 ? 40 : 22;
    ctx.fillStyle = bg;
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 4;
    roundRect(ctx, c.x - w / 2, c.y - 52 + floatY, w, 17, 8);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = fg;
    ctx.font = badge.length > 2 ? '800 8.5px "Plus Jakarta Sans", sans-serif' : '11px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, c.x, c.y - 43.5 + floatY);
    ctx.restore();
  }
}

function drawStaff(ctx: CanvasRenderingContext2D, s: StaffMember, t: number) {
  drawCharacterBase(ctx, s.x, s.y, s.def.color, s.def.hairColor, '#e0ac69', s.walkCycle, 12.5);

  // Chef toque hat!
  if (
    s.def.role === 'master_chef' ||
    s.def.role === 'bakery_chef' ||
    s.def.role === 'assistant_chef'
  ) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(s.x, s.y - 20, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Carrying tray or waste bag
  if (s.carryingTray) {
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.ellipse(s.x + 12, s.y - 10, 10, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.carryingTray.color;
    ctx.beginPath();
    ctx.ellipse(s.x + 12, s.y - 11, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.carryingWaste) {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(s.x + 12, s.y - 6, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Name badge pill
  ctx.save();
  ctx.fillStyle = 'rgba(15,10,18,0.82)';
  roundRect(ctx, s.x - 24, s.y + 11, 48, 13, 6);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 8px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.def.name, s.x, s.y + 17.5);
  ctx.restore();
  void t;
}

function drawOwner(ctx: CanvasRenderingContext2D, sim: CafeSimulation, t: number) {
  const o = sim.owner;

  // Player selection ring (.io hero ring!)
  ctx.save();
  ctx.strokeStyle = `rgba(251, 113, 133, ${0.55 + Math.sin(t * 5) * 0.2})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(o.x, o.y + 8, 19, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  drawCharacterBase(ctx, o.x, o.y, '#be123c', '#1c1917', '#f1c27d', o.walkCycle, 14.5);

  // Stacked food trays in Nikitha's hands!
  o.carryingTrays.forEach((tr, i) => {
    const ty = o.y - 16 - i * 11;
    ctx.save();
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(o.x + 14, ty, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tr.color;
    ctx.beginPath();
    ctx.ellipse(o.x + 14, ty - 1, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tr.label, o.x + 14, ty - 10);
    ctx.restore();
  });

  // Waste bag indicator
  if (o.carryingWaste > 0) {
    ctx.save();
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(o.x - 15, o.y - 8, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '800 9px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🗑', o.x - 15, o.y - 5);
    ctx.restore();
  }

  // Owner Nikitha gold badge
  ctx.save();
  ctx.fillStyle = '#881337';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.5;
  roundRect(ctx, o.x - 28, o.y + 13, 56, 15, 7.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 8.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ Nikitha', o.x, o.y + 20.5);
  ctx.restore();
}

function drawFairyLights(ctx: CanvasRenderingContext2D, night: number, t: number) {
  const strands = [
    [60, 110, 960, 110],
    [60, 320, 960, 320],
  ];
  ctx.save();
  for (const [x1, y1, x2, y2] of strands) {
    ctx.strokeStyle = night > 0.5 ? 'rgba(255,230,190,0.2)' : 'rgba(120,90,90,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, y1 + 18, x2, y2);
    ctx.stroke();

    for (let i = 1; i < 10; i++) {
      const f = i / 10;
      const lx = x1 + (x2 - x1) * f;
      const ly = y1 + Math.sin(f * Math.PI) * 9;
      const twinkle = 0.7 + Math.sin(t * 3 + i * 1.4) * 0.3;
      ctx.fillStyle = `rgba(255, 224, 150, ${(0.28 + night * 0.7) * twinkle})`;
      if (night > 0.25) {
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 12 * twinkle;
      }
      ctx.beginPath();
      ctx.arc(lx, ly, 2.8 + night * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
