import './ui/styles.css';
import { ITEM_DEFS, RECIPES, STRUCTURE_DEFS, StructureType } from './config/gameConfig';
import { GameEngine, HudSnapshot, MapSnapshot } from './game/GameEngine';
import { exportSaveToFile, importSaveFromFile, loadGame } from './systems/SaveSystem';

const app = document.getElementById('app')!;
app.innerHTML = `
  <div id="game-canvas"></div>

  <div id="lobby-overlay">
    <div class="lobby-card">
      <h1>ZCITY</h1>
      <p class="sub">末日生存建造連線 MVP — 2.5D Low-poly Three.js + P2P</p>
      <div class="lobby-actions">
        <button class="btn primary" id="btn-solo">單人開始探索</button>
        <button class="btn" id="btn-continue" style="display:none;">繼續上次存檔</button>
        <button class="btn" id="btn-host">建立 P2P 連線房間（最多 4 人）</button>
        <div class="join-row">
          <input id="input-room" maxlength="6" placeholder="輸入房號" />
          <button class="btn" id="btn-join">加入</button>
        </div>
        <div id="lobby-msg" style="font-size:0.82rem;color:#9aa7b4;min-height:18px;"></div>
      </div>
    </div>
  </div>

  <div id="hud">
    <div class="hud-top-left" id="hud-bars"></div>
    <div class="hud-top-right">
      <div class="status-pill" id="hud-world"></div>
      <button class="btn" id="btn-open-inv">背包 [I]</button>
      <button class="btn" id="btn-open-map">地圖 [M]</button>
      <button class="btn" id="btn-open-build">建造 [B]</button>
      <button class="btn" id="btn-open-settings">設定</button>
    </div>
    <div class="toast" id="hud-toast" style="display:none;"></div>
    <div class="hud-bottom-center">
      <div class="interact-prompt" id="hud-interact" style="display:none;"></div>
      <div class="build-bar" id="hud-build-bar" style="display:none;"></div>
      <div class="hint-bar">WASD 移動 · Shift 衝刺 · 左鍵 揮擊/放置 · F 手電筒 · 右鍵/空白鍵 瞬間強光 · E 互動 · M 地圖 · I 背包</div>
    </div>
  </div>

  <div id="map-modal">
    <div class="modal-header">
      <h3>小鎮地圖（按 M 關閉）</h3>
      <button class="btn" id="btn-close-map">關閉 [M]</button>
    </div>
    <canvas id="map-canvas" width="600" height="360"></canvas>
    <div class="map-legend">
      <span><i class="legend-dot" style="background:#4ea8de;"></i>自己</span>
      <span><i class="legend-dot" style="background:#f4a261;"></i>隊友</span>
      <span><i class="legend-dot" style="background:#69f0ae;"></i>安全基地範圍</span>
      <span><i class="legend-dot" style="background:#ff5252;"></i>廣播塔 / 感染者</span>
      <span><i class="legend-dot" style="background:#ffd54f;"></i>物資</span>
      <span><i class="legend-dot" style="background:#bcaaa4;"></i>防禦工事</span>
    </div>
  </div>

  <div id="inv-modal">
    <div class="modal-header">
      <h3 id="inv-title">背包</h3>
      <button class="btn" id="btn-close-inv">關閉 [I]</button>
    </div>
    <div class="inv-grid" id="inv-grid"></div>
    <h4 style="margin-bottom:8px;color:#cfd8dc;">合成台（基礎改造）</h4>
    <div id="recipe-list"></div>
  </div>

  <div id="settings-modal">
    <div class="modal-header">
      <h3>遊戲設定與測試工具</h3>
      <button class="btn" id="btn-close-settings">關閉</button>
    </div>
    <div id="settings-content">
      <div class="setting-grid">
        <label>白天時長（分鐘）</label>
        <input type="number" id="cfg-day-min" min="1" max="120" />
        <label>晚上時長（分鐘）</label>
        <input type="number" id="cfg-night-min" min="1" max="120" />
        <label>發電廠爆炸天數</label>
        <input type="number" id="cfg-plant-day" min="1" max="60" />
        <label>爆炸後斷電延遲（天）</label>
        <input type="number" id="cfg-blackout-delay" min="0" max="10" />
        <label>斷電後斷水延遲（天）</label>
        <input type="number" id="cfg-water-delay" min="0" max="10" />
      </div>
      <div class="btn-row">
        <button class="btn primary" id="btn-apply-cfg">套用設定</button>
        <button class="btn" id="btn-mute">音效：開</button>
      </div>
      <hr style="border-color:rgba(255,255,255,0.1);margin:14px 0;" />
      <div style="font-size:0.84rem;color:#9aa7b4;margin-bottom:6px;">時間與事件預覽（快速測試）</div>
      <div class="btn-row">
        <button class="btn" id="btn-time-day">切到白天</button>
        <button class="btn" id="btn-time-dawn">切到清晨迷霧</button>
        <button class="btn" id="btn-time-night">切到夜晚迷霧</button>
        <button class="btn danger" id="btn-trigger-exp">觸發電廠爆炸/斷電斷水</button>
        <button class="btn" id="btn-heal-debug">回滿狀態</button>
      </div>
      <hr style="border-color:rgba(255,255,255,0.1);margin:14px 0;" />
      <div style="font-size:0.84rem;color:#9aa7b4;margin-bottom:6px;">長期存檔</div>
      <div class="btn-row">
        <button class="btn" id="btn-save">立即存檔</button>
        <button class="btn" id="btn-export">匯出 JSON 備份</button>
        <label class="btn" style="display:inline-flex;align-items:center;">
          匯入備份
          <input type="file" id="input-import" accept=".json" style="display:none;" />
        </label>
      </div>
      <hr style="border-color:rgba(255,255,255,0.1);margin:14px 0;" />
      <div class="btn-row">
        <button class="btn danger" id="btn-leave-game" style="width:100%;">離開並結束遊戲（自動存檔並返回大廳）</button>
      </div>
    </div>
  </div>
`;

const canvasRoot = document.getElementById('game-canvas')!;
const lobbyOverlay = document.getElementById('lobby-overlay')!;
const lobbyMsg = document.getElementById('lobby-msg')!;
const hud = document.getElementById('hud')!;
const hudBars = document.getElementById('hud-bars')!;
const hudWorld = document.getElementById('hud-world')!;
const hudToast = document.getElementById('hud-toast')!;
const hudInteract = document.getElementById('hud-interact')!;
const hudBuildBar = document.getElementById('hud-build-bar')!;
const invModal = document.getElementById('inv-modal')!;
const invTitle = document.getElementById('inv-title')!;
const invGrid = document.getElementById('inv-grid')!;
const recipeList = document.getElementById('recipe-list')!;
const mapModal = document.getElementById('map-modal')!;
const mapCanvas = document.getElementById('map-canvas') as HTMLCanvasElement;
const settingsModal = document.getElementById('settings-modal')!;

let latestHud: HudSnapshot | null = null;
const engine = new GameEngine(canvasRoot, (snap) => {
  latestHud = snap;
  renderHud(snap);
});

function renderBar(label: string, val: number, color: string): string {
  const pct = Math.max(0, Math.min(100, Math.round(val)));
  return `
    <div class="bar-row">
      <span>${label}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${color};"></div></div>
      <span style="text-align:right;">${pct}</span>
    </div>
  `;
}

function renderHud(s: HudSnapshot): void {
  const p = s.player;
  const infRow = p.infected
    ? `<div style="margin-top:4px;font-size:0.78rem;color:#ce93d8;">病毒感染：${Math.round(p.infectionProgress)}% ${p.infectionSuppressedTimer > 0 ? '(壓制中)' : ''}</div>`
    : '';
  const reviveRow = p.tempReviveTimer > 0
    ? `<div style="margin-top:4px;font-size:0.78rem;color:#ffab91;">臨時撐住：${Math.ceil(p.tempReviveTimer)} 秒後再倒地</div>`
    : '';
  const weaponName = p.equippedWeapon ? ITEM_DEFS[p.equippedWeapon].name : '徒手';
  const ammoCount = s.inventory.reduce((sum, sl) => (sl && sl.itemId === 'ammo' ? sum + sl.count : sum), 0);
  const ammoTag = p.equippedWeapon && ITEM_DEFS[p.equippedWeapon].ranged ? ` · 彈藥 ${ammoCount}` : '';
  const houseTag = s.activeHouse ? `<div style="margin-top:4px;font-size:0.76rem;color:#69f0ae;">📍 ${s.activeHouse}</div>` : '';

  hudBars.innerHTML =
    renderBar('生命', p.hp, '#ef5350') +
    renderBar('體力', p.stamina, '#66bb6a') +
    renderBar('飢餓', p.hunger, '#ffb74d') +
    renderBar('口渴', p.thirst, '#4fc3f7') +
    renderBar('電量', p.battery, '#ffee58') +
    `<div style="margin-top:6px;font-size:0.78rem;color:#cfd8dc;">武器：${weaponName}${ammoTag} · 燈：${p.flashlightOn ? '開' : '關'}</div>` +
    infRow +
    reviveRow +
    houseTag;

  const t = s.world.timeOfDay;
  const phase = t >= 0.5 ? '🌙 夜晚' : t < 0.1 ? '🌫 清晨' : '☀ 白天';
  const pwr = s.world.powerOut ? '<span style="color:#ff8a80;">斷電</span>' : '有電';
  const wtr = s.world.waterOut ? '<span style="color:#80d8ff;">斷水</span>' : '有水';
  const room = s.roomCode ? ` · 房號 ${s.roomCode}` : '';
  hudWorld.innerHTML = `第 ${s.world.day} 天 ${phase} · ${pwr}/${wtr} · 感染者 ${s.zombieCount} · ${s.connectedCount}人${room}`;

  if (s.toast) {
    hudToast.textContent = s.toast;
    hudToast.style.display = 'block';
  } else {
    hudToast.style.display = 'none';
  }

  if (s.interactPrompt) {
    hudInteract.textContent = s.interactPrompt;
    hudInteract.style.display = 'block';
  } else {
    hudInteract.style.display = 'none';
  }

  if (s.buildMode) {
    const types: StructureType[] = ['wood_wall', 'sandbag', 'barricade'];
    hudBuildBar.style.display = 'flex';
    hudBuildBar.innerHTML = types
      .map((tp, idx) => {
        const def = STRUCTURE_DEFS[tp];
        const active = s.selectedStructure === tp ? 'primary' : '';
        return `<button class="btn ${active}" data-st="${tp}">[${idx + 1}] ${def.name} (${ITEM_DEFS[def.costItem].name}×${def.costCount})</button>`;
      })
      .join('');
    hudBuildBar.querySelectorAll('button[data-st]').forEach((btn) => {
      btn.addEventListener('click', () => engine.selectStructure(btn.getAttribute('data-st') as StructureType));
    });
  } else {
    hudBuildBar.style.display = 'none';
  }

  if (invModal.classList.contains('open')) {
    renderInventory(s);
  }
  if (mapModal.classList.contains('open')) {
    renderMap(engine.getMapData());
  }
}

function renderMap(m: MapSnapshot): void {
  const ctx = mapCanvas.getContext('2d');
  if (!ctx) return;
  const W = mapCanvas.width;
  const H = mapCanvas.height;

  // World coordinate bounds covering town edge -> town center & stations
  const minX = -28;
  const maxX = 76;
  const minZ = -34;
  const maxZ = 34;
  const toX = (x: number) => ((x - minX) / (maxX - minX)) * W;
  const toY = (z: number) => ((z - minZ) / (maxZ - minZ)) * H;
  const scaleX = W / (maxX - minX);

  // Background
  ctx.fillStyle = '#2d3b2b';
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let gx = Math.ceil(minX / 10) * 10; gx <= maxX; gx += 10) {
    ctx.beginPath();
    ctx.moveTo(toX(gx), 0);
    ctx.lineTo(toX(gx), H);
    ctx.stroke();
  }
  for (let gz = Math.ceil(minZ / 10) * 10; gz <= maxZ; gz += 10) {
    ctx.beginPath();
    ctx.moveTo(0, toY(gz));
    ctx.lineTo(W, toY(gz));
    ctx.stroke();
  }

  // Main road & cross road
  ctx.fillStyle = '#3b4147';
  ctx.fillRect(toX(-52), toY(-5), 140 * scaleX, 10 * (H / (maxZ - minZ)));
  ctx.fillRect(toX(37), toY(-40), 10 * scaleX, 80 * (H / (maxZ - minZ)));

  // Town center plaza
  ctx.fillStyle = '#565e66';
  ctx.fillRect(toX(30), toY(-12), 24 * scaleX, 24 * (H / (maxZ - minZ)));

  // Road dashes
  ctx.strokeStyle = 'rgba(217,201,142,0.55)';
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(0, toY(0));
  ctx.lineTo(W, toY(0));
  ctx.stroke();
  ctx.setLineDash([]);

  // Safe house build zone
  ctx.beginPath();
  ctx.arc(toX(m.buildZone.cx), toY(m.buildZone.cz), m.buildZone.radius * scaleX, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(105,240,174,0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(105,240,174,0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Houses
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  for (const h of m.houses) {
    const x1 = toX(h.minX);
    const y1 = toY(h.minZ);
    const bw = toX(h.maxX) - x1;
    const bh = toY(h.maxZ) - y1;
    ctx.fillStyle = '#6d5e52';
    ctx.fillRect(x1, y1, bw, bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x1, y1, bw, bh);
    ctx.fillStyle = '#eef3f7';
    ctx.fillText(h.name, x1 + bw / 2, y1 - 5);
  }

  // Built structures
  ctx.fillStyle = '#d7ccc8';
  for (const s of m.structures) {
    ctx.fillRect(toX(s.x) - 3, toY(s.z) - 3, 6, 6);
  }

  // Unpicked loot
  ctx.fillStyle = '#ffd54f';
  for (const l of m.loot) {
    ctx.beginPath();
    ctx.arc(toX(l.x), toY(l.z), 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Broadcast radio tower
  const rx = toX(m.radioPos.x);
  const ry = toY(m.radioPos.z);
  ctx.beginPath();
  ctx.arc(rx, ry, 7, 0, Math.PI * 2);
  ctx.fillStyle = m.broadcastHeard ? '#69f0ae' : '#ff5252';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(m.broadcastHeard ? '廣播塔（已收聽）' : '市中心廣播塔', rx, ry - 11);

  // Nearby zombies
  for (const z of m.zombies) {
    ctx.beginPath();
    ctx.arc(toX(z.x), toY(z.z), z.isRunner ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = z.isRunner ? '#ff3d00' : '#ef5350';
    ctx.fill();
  }

  // Helper to draw directional player marker
  const drawPlayer = (x: number, z: number, angle: number, color: string, label: string) => {
    const px = toX(x);
    const py = toY(z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-angle + Math.PI);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, px, py + 16);
  };

  // Remote teammates
  for (const rp of m.remotePlayers) {
    drawPlayer(rp.x, rp.z, rp.angle, rp.downed ? '#ff5252' : '#f4a261', rp.name);
  }

  // Local player
  drawPlayer(m.player.x, m.player.z, m.player.angle, '#4ea8de', '你');

  // Town edge -> center label
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'left';
  ctx.fillText('← 小鎮邊緣', 10, H - 10);
  ctx.textAlign = 'right';
  ctx.fillText('市中心廣場 →', W - 10, H - 10);
}

function renderInventory(s: HudSnapshot): void {
  invTitle.textContent = `背包（${s.inventory.filter(Boolean).length}/${s.maxSlots} 格）`;
  invGrid.innerHTML = '';
  for (let i = 0; i < s.maxSlots; i++) {
    const slot = s.inventory[i];
    const div = document.createElement('div');
    if (!slot) {
      div.className = 'inv-slot empty';
      div.textContent = '空';
    } else {
      const def = ITEM_DEFS[slot.itemId];
      div.className = 'inv-slot';
      div.innerHTML = `<strong style="color:${def.color};">${def.name}</strong><span>×${slot.count}</span>`;
      div.title = `${def.description}（點擊使用/裝備）`;
      div.addEventListener('click', () => engine.useInventorySlot(i));
    }
    invGrid.appendChild(div);
  }

  recipeList.innerHTML = '';
  for (const r of RECIPES) {
    const row = document.createElement('div');
    row.className = 'recipe-row';
    const inputs = r.inputs.map((inp) => `${ITEM_DEFS[inp.itemId].name}×${inp.count}`).join(' + ');
    row.innerHTML = `<div><strong>${r.name}</strong><div style="font-size:0.76rem;color:#9aa7b4;">需要：${inputs}</div></div>`;
    const btn = document.createElement('button');
    btn.className = 'btn';
    btn.textContent = '合成';
    btn.addEventListener('click', () => engine.craftRecipe(r.id));
    row.appendChild(btn);
    recipeList.appendChild(row);
  }
}

function enterGame(): void {
  lobbyOverlay.style.display = 'none';
  hud.classList.add('visible');
  engine.start();
}

function toggleInv(): void {
  invModal.classList.toggle('open');
  mapModal.classList.remove('open');
  settingsModal.classList.remove('open');
  engine.setPaused(invModal.classList.contains('open') || settingsModal.classList.contains('open') || mapModal.classList.contains('open'));
  if (invModal.classList.contains('open') && latestHud) renderInventory(latestHud);
}

function toggleMap(): void {
  const open = mapModal.classList.toggle('open');
  invModal.classList.remove('open');
  settingsModal.classList.remove('open');
  engine.setPaused(open);
  if (open) renderMap(engine.getMapData());
}

function toggleSettings(): void {
  const open = settingsModal.classList.toggle('open');
  invModal.classList.remove('open');
  mapModal.classList.remove('open');
  engine.setPaused(open);
  if (open) {
    (document.getElementById('cfg-day-min') as HTMLInputElement).value = String(engine.config.dayDurationMinutes);
    (document.getElementById('cfg-night-min') as HTMLInputElement).value = String(engine.config.nightDurationMinutes);
    (document.getElementById('cfg-plant-day') as HTMLInputElement).value = String(engine.config.powerPlantExplosionDay);
    (document.getElementById('cfg-blackout-delay') as HTMLInputElement).value = String(engine.config.blackoutDelayDays);
    (document.getElementById('cfg-water-delay') as HTMLInputElement).value = String(engine.config.waterCutDelayDays);
  }
}

// Check existing save on load
loadGame().then((save) => {
  if (save) {
    const btnCont = document.getElementById('btn-continue')!;
    btnCont.style.display = 'block';
    btnCont.textContent = `繼續存檔（第 ${save.world.day} 天）`;
    btnCont.addEventListener('click', async () => {
      await engine.tryLoadSave(save);
      engine.network.startSolo();
      enterGame();
    });
  }
});

// Lobby buttons
document.getElementById('btn-solo')!.addEventListener('click', () => {
  engine.network.startSolo();
  enterGame();
});

document.getElementById('btn-host')!.addEventListener('click', async () => {
  lobbyMsg.textContent = '建立 P2P 房號中...';
  try {
    const code = await engine.network.hostRoom();
    engine.player.id = engine.network.localId;
    lobbyMsg.textContent = `房號已建立：${code}`;
    enterGame();
    engine.showToast(`P2P 房間已建立！分享房號給朋友：${code}`, 6);
  } catch {
    lobbyMsg.textContent = '建立連線失敗，請檢查網路或先使用單人模式。';
  }
});

document.getElementById('btn-join')!.addEventListener('click', async () => {
  const code = (document.getElementById('input-room') as HTMLInputElement).value.trim();
  if (!code) {
    lobbyMsg.textContent = '請輸入房號';
    return;
  }
  lobbyMsg.textContent = `連線至 ${code}...`;
  try {
    await engine.network.joinRoom(code);
    engine.player.id = engine.network.localId;
    enterGame();
  } catch {
    lobbyMsg.textContent = '找不到該房間或連線逾時。';
  }
});

// Top-right controls
document.getElementById('btn-open-inv')!.addEventListener('click', toggleInv);
document.getElementById('btn-close-inv')!.addEventListener('click', toggleInv);
document.getElementById('btn-open-map')!.addEventListener('click', toggleMap);
document.getElementById('btn-close-map')!.addEventListener('click', toggleMap);
document.getElementById('btn-open-build')!.addEventListener('click', () => engine.toggleBuildMode());
document.getElementById('btn-open-settings')!.addEventListener('click', toggleSettings);
document.getElementById('btn-close-settings')!.addEventListener('click', toggleSettings);

document.getElementById('btn-leave-game')!.addEventListener('click', async () => {
  settingsModal.classList.remove('open');
  invModal.classList.remove('open');
  mapModal.classList.remove('open');
  await engine.leaveGame(true);
  hud.classList.remove('visible');
  lobbyOverlay.style.display = 'flex';
  lobbyMsg.textContent = '已離開並自動儲存進度';
  const save = await loadGame();
  if (save) {
    const btnCont = document.getElementById('btn-continue')!;
    btnCont.style.display = 'block';
    btnCont.textContent = `繼續存檔（第 ${save.world.day} 天）`;
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyI' || e.code === 'Tab') {
    e.preventDefault();
    if (hud.classList.contains('visible')) toggleInv();
  } else if (e.code === 'KeyM') {
    if (hud.classList.contains('visible')) toggleMap();
  } else if (e.code === 'Escape') {
    if (invModal.classList.contains('open')) toggleInv();
    else if (mapModal.classList.contains('open')) toggleMap();
    else if (settingsModal.classList.contains('open')) toggleSettings();
  }
});

// Settings actions
document.getElementById('btn-apply-cfg')!.addEventListener('click', () => {
  engine.config.dayDurationMinutes = Math.max(1, Number((document.getElementById('cfg-day-min') as HTMLInputElement).value) || 30);
  engine.config.nightDurationMinutes = Math.max(1, Number((document.getElementById('cfg-night-min') as HTMLInputElement).value) || 30);
  engine.config.powerPlantExplosionDay = Math.max(1, Number((document.getElementById('cfg-plant-day') as HTMLInputElement).value) || 15);
  engine.config.blackoutDelayDays = Math.max(0, Number((document.getElementById('cfg-blackout-delay') as HTMLInputElement).value) || 1);
  engine.config.waterCutDelayDays = Math.max(0, Number((document.getElementById('cfg-water-delay') as HTMLInputElement).value) || 3);
  engine.showToast('已更新遊戲設定參數');
});

document.getElementById('btn-mute')!.addEventListener('click', (e) => {
  const muted = engine.toggleMute();
  (e.currentTarget as HTMLButtonElement).textContent = muted ? '音效：關' : '音效：開';
});

document.getElementById('btn-time-day')!.addEventListener('click', () => engine.setTimePreset('day'));
document.getElementById('btn-time-dawn')!.addEventListener('click', () => engine.setTimePreset('dawn'));
document.getElementById('btn-time-night')!.addEventListener('click', () => engine.setTimePreset('night'));
document.getElementById('btn-trigger-exp')!.addEventListener('click', () => engine.triggerExplosionPreview());
document.getElementById('btn-heal-debug')!.addEventListener('click', () => engine.reviveSelfDebug());

document.getElementById('btn-save')!.addEventListener('click', () => engine.saveCurrentGame());
document.getElementById('btn-export')!.addEventListener('click', () => {
  exportSaveToFile(engine.getSaveSnapshot());
  engine.showToast('已匯出 JSON 存檔備份');
});
document.getElementById('input-import')!.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const data = await importSaveFromFile(file);
    await engine.tryLoadSave(data);
  } catch {
    engine.showToast('匯入存檔失敗：檔案格式錯誤');
  }
});
