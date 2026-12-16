// ============================================================================
// 학교 층별 매핑 데이터 (B4 ~ 10F)
// ============================================================================
const FLOORS = [
  { name: '10F', level: 14, zone: '고층' },
  { name: '9F',  level: 13, zone: '고층' },
  { name: '8F',  level: 12, zone: '고층' },
  { name: '7F',  level: 11, zone: '저층' },
  { name: '6F',  level: 10, zone: '저층' },
  { name: '5F',  level: 9,  zone: '저층' },
  { name: '4F',  level: 8,  zone: '저층' },
  { name: '3F',  level: 7,  zone: '저층' },
  { name: '2F',  level: 6,  zone: '저층' },
  { name: '1F',  level: 5,  zone: '공통' },
  { name: 'B1',  level: 4,  zone: '공통' },
  { name: 'B2',  level: 3,  zone: '공통' },
  { name: 'B3',  level: 2,  zone: '공통' },
  { name: 'B4',  level: 1,  zone: '공통' }
];

const SECONDS_PER_FLOOR = 1.0;
const DOOR_STOP_TIME = 2.0;
const MAX_CAPACITY = 15;
const CONGESTION_THRESHOLD = 10;

let passengers = [];
let totalTime = 0;
let totalDistanceFloors = 0;
let timerInterval = null;
let isSimulating = false;
let selectedStartLevel = null;

let elevators = [
  { id: 1, level: 5, dir: 0, passengers: [], isMoving: false, isStopping: false, el: null, floorTxt: null, stateTxt: null, box: null },
  { id: 2, level: 5, dir: 0, passengers: [], isMoving: false, isStopping: false, el: null, floorTxt: null, stateTxt: null, box: null }
];

function initUI() {
  const building = document.getElementById('building');
  if (!building) return;

  const shafts = building.querySelector('.shafts-container');

  const oldFloors = building.querySelectorAll('.floor');
  oldFloors.forEach(el => el.remove());

  FLOORS.forEach(f => {
    const floorDiv = document.createElement('div');
    floorDiv.className = `floor ${f.level <= 4 ? 'basement' : ''}`;
    floorDiv.id = `floor-row-${f.level}`;
    floorDiv.onclick = () => handleFloorClick(f.level);
    floorDiv.innerHTML = `
      <div class="floor-info">
        <span class="floor-label">${f.name}</span>
        <span class="start-tag hidden" id="start-tag-${f.level}">출발</span>
      </div>
      <div class="floor-waiting" id="waiting-level-${f.level}"></div>
    `;
    building.insertBefore(floorDiv, shafts);
  });

  elevators[0].el = document.getElementById('el1');
  elevators[0].floorTxt = document.getElementById('el1Floor');
  elevators[0].stateTxt = document.getElementById('el1State');
  elevators[0].box = document.getElementById('el1Box');

  elevators[1].el = document.getElementById('el2');
  elevators[1].floorTxt = document.getElementById('el2Floor');
  elevators[1].stateTxt = document.getElementById('el2State');
  elevators[1].box = document.getElementById('el2Box');
}

// ============================================================================
// 사용 설명서 모달 제어
// ============================================================================
function openManualModal() {
  const modal = document.getElementById('manualModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }
}

function closeManualModal() {
  const modal = document.getElementById('manualModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

function handleModalBackdropClick(event) {
  if (event.target.id === 'manualModal') {
    closeManualModal();
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeManualModal();
    cancelFloorSelection();
  }
});

// ============================================================================
// 인원 프리셋 및 실시간 2-클릭 승객 추가
// ============================================================================
function setPassengerPreset(num) {
  const input = document.getElementById('passengerCount');
  if (input) input.value = num;
  syncPresetButtons();
}

function syncPresetButtons() {
  const val = parseInt(document.getElementById('passengerCount').value);
  const buttons = document.querySelectorAll('.preset-btn');
  buttons.forEach(btn => {
    const btnVal = parseInt(btn.innerText);
    btn.classList.toggle('active', btnVal === val);
  });
}

function handleFloorClick(level) {
  const floorObj = FLOORS.find(f => f.level === level);
  if (!floorObj) return;

  if (selectedStartLevel === null) {
    selectedStartLevel = level;
    updateFloorSelectionUI();
    return;
  }

  if (selectedStartLevel === level) {
    cancelFloorSelection();
    return;
  }

  const startFloorObj = FLOORS.find(f => f.level === selectedStartLevel);
  let count = parseInt(document.getElementById('passengerCount').value) || 1;
  count = Math.max(1, Math.min(MAX_CAPACITY, count));

  addPassengerGroup(selectedStartLevel, level, count);

  selectedStartLevel = null;
  updateFloorSelectionUI(`✅ <strong>${startFloorObj.name} → ${floorObj.name}</strong> (${count}명) 추가됨! 다음 출발 층을 클릭하세요.`);
}

function cancelFloorSelection() {
  selectedStartLevel = null;
  updateFloorSelectionUI();
}

function updateFloorSelectionUI(customMessage = null) {
  FLOORS.forEach(f => {
    const row = document.getElementById(`floor-row-${f.level}`);
    const tag = document.getElementById(`start-tag-${f.level}`);
    if (row && tag) {
      const isSelected = f.level === selectedStartLevel;
      row.classList.toggle('selected-start', isSelected);
      tag.classList.toggle('hidden', !isSelected);
    }
  });

  const guideBox = document.getElementById('clickGuideBox');
  const guideText = document.getElementById('clickGuideText');
  const cancelBtn = document.getElementById('cancelFloorSelectBtn');
  if (!guideBox || !guideText || !cancelBtn) return;

  if (selectedStartLevel !== null) {
    const startObj = FLOORS.find(f => f.level === selectedStartLevel);
    guideBox.classList.add('selecting-dest');
    guideText.innerHTML = `📍 출발: <strong>${startObj.name}</strong> → <strong>목적 층</strong>을 클릭하세요.`;
    cancelBtn.classList.remove('hidden');
  } else {
    guideBox.classList.remove('selecting-dest');
    guideText.innerHTML = customMessage || `👆 우측 건물에서 <strong>출발 층</strong>을 클릭하세요.`;
    cancelBtn.classList.add('hidden');
  }
}

// ============================================================================
// 승객 생성 및 배차 최적화 로직
// ============================================================================
function addPassengerGroup(startLvl, destLvl, pCount) {
  if (!startLvl || !destLvl || startLvl === destLvl) return;

  const destObj = FLOORS.find(f => f.level === destLvl);
  const dir = destLvl > startLvl ? 1 : -1;

  for (let i = 0; i < pCount; i++) {
    const p = {
      id: 'p_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      startLevel: startLvl,
      destLevel: destLvl,
      destName: destObj.name,
      dir,
      status: 'WAITING',
      assignedEl: null,
      domEl: null
    };
    passengers.push(p);
    renderPassengerDot(p);
  }

  optimizeSystemDispatch();
  updateMetrics();
}

function generateCongestion() {
  addPassengerGroup(5, 14, 4);
  addPassengerGroup(5, 12, 3);
  addPassengerGroup(5, 8, 4);
  addPassengerGroup(5, 6, 3);
  
  startSimulation();
}

function renderPassengerDot(p) {
  const container = document.getElementById(`waiting-level-${p.startLevel}`);
  if (!container) return;
  const dot = document.createElement('div');
  dot.className = `p-dot`;
  dot.id = p.id;
  dot.innerText = p.destName.replace('F','').replace('B','');
  container.appendChild(dot);
  p.domEl = dot;
}

function updateMetrics() {
  const activeCount = passengers.filter(p => p.status !== 'COMPLETED').length;
  document.getElementById('activeCount').innerText = `${activeCount}명`;
  document.getElementById('totalDistance').innerText = `${totalDistanceFloors}층`;
  
  const statusBadge = document.getElementById('systemStatus');
  if (activeCount >= CONGESTION_THRESHOLD) {
    statusBadge.className = 'status-badge status-congested';
    statusBadge.innerText = '상태: 혼잡 (동적 Zoning 모드)';
  } else {
    statusBadge.className = 'status-badge status-normal';
    statusBadge.innerText = '상태: 일반 운행';
  }
  
  passengers.forEach(p => {
    if (p.domEl && p.status === 'WAITING') {
      p.domEl.classList.remove('el1-assigned', 'el2-assigned');
      if (p.assignedEl === 1) p.domEl.classList.add('el1-assigned');
      if (p.assignedEl === 2) p.domEl.classList.add('el2-assigned');
    }
  });
}

function optimizeSystemDispatch() {
  const activeCount = passengers.filter(p => p.status !== 'COMPLETED').length;
  const isCongested = activeCount >= CONGESTION_THRESHOLD;

  const waitingPassengers = passengers.filter(p => p.status === 'WAITING');

  waitingPassengers.forEach(p => {
    const cost1 = evaluateCostFunction(elevators[0], p, isCongested);
    const cost2 = evaluateCostFunction(elevators[1], p, isCongested);

    p.assignedEl = (cost1 <= cost2) ? 1 : 2;
  });

  updateMetrics();
}

function evaluateCostFunction(ev, p, isCongested) {
  let cost = 0;

  if (isCongested) {
    const isHighFloorDest = p.destLevel >= 12;
    const isHighFloorStart = p.startLevel >= 12;
    
    if (ev.id === 1 && (isHighFloorDest || isHighFloorStart)) cost += 5000;
    if (ev.id === 2 && ((!isHighFloorDest && p.destLevel > 5) || (!isHighFloorStart && p.startLevel > 5))) cost += 5000;
  }

  let distanceToStart = Math.abs(ev.level - p.startLevel);
  cost += distanceToStart * SECONDS_PER_FLOOR;

  const plannedStops = new Set();
  ev.passengers.forEach(req => plannedStops.add(req.destLevel));
  passengers.filter(req => req.status === 'WAITING' && req.assignedEl === ev.id).forEach(req => plannedStops.add(req.startLevel));
  
  if (!plannedStops.has(p.startLevel)) cost += DOOR_STOP_TIME * ev.passengers.length * 1.5;
  if (!plannedStops.has(p.destLevel)) cost += DOOR_STOP_TIME * (ev.passengers.length + 1) * 1.5;

  if (plannedStops.has(p.destLevel)) cost -= 15;

  if (ev.dir !== 0 && ((ev.dir === 1 && p.startLevel < ev.level) || (ev.dir === -1 && p.startLevel > ev.level))) {
    cost += 80; 
  }

  const assignedCount = passengers.filter(req => req.status === 'WAITING' && req.assignedEl === ev.id).length;
  if (ev.passengers.length + assignedCount >= MAX_CAPACITY) cost += 10000;

  if (ev.passengers.length === 0) cost -= 10;

  return cost;
}

function startSimulation() {
  if (isSimulating || passengers.filter(p => p.status !== 'COMPLETED').length === 0) return;
  isSimulating = true;

  timerInterval = setInterval(() => {
    totalTime += 0.5;
    document.getElementById('totalTime').innerText = `${totalTime.toFixed(1)}초`;
    runElevatorLoop();
  }, 500);
}

function runElevatorLoop() {
  const hasEmptyElevator = elevators.some(ev => ev.passengers.length === 0);
  if (hasEmptyElevator) {
    optimizeSystemDispatch();
  }

  const activePassengers = passengers.filter(p => p.status !== 'COMPLETED');
  if (activePassengers.length === 0) {
    clearInterval(timerInterval);
    isSimulating = false;
    return;
  }

  elevators.forEach(ev => {
    if (ev.isMoving || ev.isStopping) return;

    const canDisembark = ev.passengers.some(p => p.destLevel === ev.level);
    const waitingHere = passengers.filter(p => 
      p.status === 'WAITING' && 
      p.startLevel === ev.level && 
      p.assignedEl === ev.id &&
      (ev.dir === 0 || p.dir === ev.dir)
    );

    if (canDisembark || (waitingHere.length > 0 && ev.passengers.length < MAX_CAPACITY)) {
      stopAndProcess(ev);
      return;
    }

    let nextTarget = findNextTargetLevel(ev);
    if (nextTarget !== null && nextTarget !== ev.level) {
      moveToLevel(ev, nextTarget);
    } else {
      ev.dir = 0;
    }
  });
}

function stopAndProcess(ev) {
  ev.isStopping = true;
  ev.stateTxt.innerText = `승하차`;

  setTimeout(() => {
    const exiting = ev.passengers.filter(p => p.destLevel === ev.level);
    exiting.forEach(p => {
      p.status = 'COMPLETED';
      if (p.domEl) p.domEl.remove();
    });
    ev.passengers = ev.passengers.filter(p => p.destLevel !== ev.level);

    let availableSpace = MAX_CAPACITY - ev.passengers.length;
    let candidates = passengers.filter(p => p.status === 'WAITING' && p.startLevel === ev.level && p.assignedEl === ev.id);

    if (ev.passengers.length > 0) {
      candidates = candidates.filter(p => p.dir === ev.dir);
    } else if (candidates.length > 0) {
      ev.dir = candidates[0].dir;
      candidates = candidates.filter(p => p.dir === ev.dir);
    }

    const boarding = candidates.slice(0, availableSpace);
    boarding.forEach(p => {
      p.status = 'ONBOARD';
      ev.passengers.push(p);

      if (p.domEl) {
        p.domEl.classList.add('in-car');
        ev.box.appendChild(p.domEl);
      }
    });

    if (ev.passengers.length === 0 && passengers.filter(p => p.status === 'WAITING' && p.assignedEl === ev.id).length === 0) {
      ev.dir = 0;
    }
    
    updateMetrics();

    setTimeout(() => {
      ev.isStopping = false;
      ev.stateTxt.innerText = ev.dir === 1 ? '▲ 상행' : (ev.dir === -1 ? '▼ 하행' : '대기');
    }, 300);

  }, DOOR_STOP_TIME * 1000);
}

function moveToLevel(ev, targetLevel) {
  ev.isMoving = true;
  const distance = Math.abs(targetLevel - ev.level);
  const moveTimeSec = distance * SECONDS_PER_FLOOR;

  totalDistanceFloors += distance;
  ev.dir = targetLevel > ev.level ? 1 : -1;
  ev.stateTxt.innerText = `${ev.dir > 0 ? '▲' : '▼'} 이동중`;

  ev.el.style.transitionDuration = `${moveTimeSec}s`;
  ev.el.style.bottom = `${((targetLevel - 1) / 14) * 100}%`;

  setTimeout(() => {
    ev.level = targetLevel;
    const currentFloorObj = FLOORS.find(f => f.level === targetLevel);
    ev.floorTxt.innerText = currentFloorObj.name;
    ev.isMoving = false;
    ev.stateTxt.innerText = '대기';
    updateMetrics();
  }, moveTimeSec * 1000);
}

function findNextTargetLevel(ev) {
  let targets = [];
  ev.passengers.forEach(p => targets.push(p.destLevel));
  passengers.filter(p => p.status === 'WAITING' && p.assignedEl === ev.id)
            .forEach(p => targets.push(p.startLevel));

  if (targets.length === 0) return null;

  if (ev.dir === 1) {
    let above = targets.filter(l => l > ev.level);
    return above.length > 0 ? Math.min(...above) : Math.max(...targets);
  } else if (ev.dir === -1) {
    let below = targets.filter(l => l < ev.level);
    return below.length > 0 ? Math.max(...below) : Math.min(...targets);
  } else {
    return targets.reduce((prev, curr) => Math.abs(curr - ev.level) < Math.abs(prev - ev.level) ? curr : prev);
  }
}

function resetSimulator() {
  clearInterval(timerInterval);
  isSimulating = false;
  passengers = [];
  totalTime = 0;
  totalDistanceFloors = 0;
  selectedStartLevel = null;

  document.getElementById('totalTime').innerText = '0.0초';
  document.getElementById('totalDistance').innerText = '0층';
  updateFloorSelectionUI();
  updateMetrics();

  FLOORS.forEach(f => {
    const el = document.getElementById(`waiting-level-${f.level}`);
    if (el) el.innerHTML = '';
  });

  elevators.forEach(ev => {
    ev.level = 5;
    ev.dir = 0;
    ev.passengers = [];
    ev.isMoving = false;
    ev.isStopping = false;
    if (ev.box) ev.box.innerHTML = '';
    if (ev.el) {
      ev.el.style.transitionDuration = '0.5s';
      ev.el.style.bottom = `${((5 - 1) / 14) * 100}%`;
    }
    if (ev.floorTxt) ev.floorTxt.innerText = '1F';
    if (ev.stateTxt) ev.stateTxt.innerText = '대기';
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initUI);
} else {
  initUI();
}
