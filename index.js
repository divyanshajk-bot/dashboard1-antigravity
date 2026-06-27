// Raipur-Bhilai Truck Dust Mitigation Dashboard Engine

document.addEventListener('DOMContentLoaded', () => {
  // --- STATE ---
  const state = {
    activeTab: 'problem', // 'problem' or 'solution'
    activeMapTab: 'cg',   // 'cg' (State Map) or 'corridor' (Demographics)
    
    // Sliders
    fleetSize: 500,
    tripDistance: 80,
    averageSpeed: 50,
    cargoType: 'coal', // 'coal', 'ore', 'ash'
    
    // Page 2 Toggles
    epdmOn: true,
    aeroOn: true,
    mistOn: true,
    
    // Constants
    fuelCostPerLiter: 95, // INR
    cargoCostPerTon: {
      coal: 5000,
      ore: 7500,
      ash: 1200
    },
    baseSpillage: {
      coal: 0.8, // kg/km per truck
      ore: 1.1,
      ash: 1.4
    }
  };

  // --- DOM ELEMENTS ---
  const tabProblem = document.getElementById('tab-btn-problem');
  const tabSolution = document.getElementById('tab-btn-solution');
  const pageProblem = document.getElementById('page-problem');
  const pageSolution = document.getElementById('page-solution');
  
  const mapTabCg = document.getElementById('map-tab-cg');
  const mapTabCorridor = document.getElementById('map-tab-corridor');
  const cgMapWrapper = document.getElementById('cg-map-wrapper');
  const corridorMapWrapper = document.getElementById('corridor-map-wrapper');
  
  const popover = document.getElementById('map-popover');
  const popoverTitle = document.getElementById('popover-title');
  const popoverAqi = document.getElementById('popover-aqi');
  const popoverTraffic = document.getElementById('popover-traffic');
  const popoverRisk = document.getElementById('popover-risk');
  const popoverStatus = document.getElementById('popover-status');
  
  // Sliders & Inputs
  const sliderFleet = document.getElementById('slider-fleet');
  const sliderDistance = document.getElementById('slider-distance');
  const sliderSpeed = document.getElementById('slider-speed');
  
  const valDisplayFleet = document.getElementById('val-fleet');
  const valDisplayDistance = document.getElementById('val-distance');
  const valDisplaySpeed = document.getElementById('val-speed');
  
  const btnCargoCoal = document.getElementById('btn-cargo-coal');
  const btnCargoOre = document.getElementById('btn-cargo-ore');
  const btnCargoAsh = document.getElementById('btn-cargo-ash');
  
  // Toggles Page 2
  const toggleEpdm = document.getElementById('toggle-epdm');
  const toggleAero = document.getElementById('toggle-aero');
  const toggleMist = document.getElementById('toggle-mist');
  
  // Simulation Canvas
  const canvas = document.getElementById('sim-canvas');
  const ctx = canvas.getContext('2d');
  
  // --- TAB NAVIGATION ---
  function switchTab(tabId) {
    state.activeTab = tabId;
    if (tabId === 'problem') {
      tabProblem.classList.add('active');
      tabSolution.classList.remove('active');
      pageProblem.classList.add('active');
      pageSolution.classList.remove('active');
    } else {
      tabProblem.classList.remove('active');
      tabSolution.classList.add('active');
      pageProblem.classList.remove('active');
      pageSolution.classList.add('active');
      // Resize canvas to fit properly upon transition
      resizeCanvas();
    }
  }

  tabProblem.addEventListener('click', () => switchTab('problem'));
  tabSolution.addEventListener('click', () => switchTab('solution'));

  // --- MAP NAVIGATION ---
  function switchMapTab(mapId) {
    state.activeMapTab = mapId;
    if (mapId === 'cg') {
      mapTabCg.classList.add('active');
      mapTabCorridor.classList.remove('active');
      cgMapWrapper.style.display = 'flex';
      corridorMapWrapper.style.display = 'none';
    } else {
      mapTabCg.classList.remove('active');
      mapTabCorridor.classList.add('active');
      cgMapWrapper.style.display = 'none';
      corridorMapWrapper.style.display = 'flex';
    }
    hidePopover();
  }

  mapTabCg.addEventListener('click', () => switchMapTab('cg'));
  mapTabCorridor.addEventListener('click', () => switchMapTab('corridor'));

  // --- MAP INTERACTIVITY ---
  const mapData = {
    // Chhattisgarh Map Hotspots
    'cg-raipur': { name: 'Raipur District', aqi: '325', traffic: '12,500 HCVs/day', risk: 'Severe (PM10 Core)', status: 'Active Spillage' },
    'cg-durg': { name: 'Durg / Bhilai', aqi: '298', traffic: '9,800 HCVs/day', risk: 'High (Slag & Coal Dust)', status: 'Active Spillage' },
    'cg-bilaspur': { name: 'Bilaspur Corridor', aqi: '215', traffic: '6,200 HCVs/day', risk: 'Moderate-High (Coal Transport)', status: 'Monitored' },
    'cg-korba': { name: 'Korba Power Hub', aqi: '360', traffic: '14,000 HCVs/day', risk: 'Extreme (Fly Ash & Coal)', status: 'Critical Spillage' },
    // Corridor Pain Nodes
    'node-bhanpuri': { name: 'Bhanpuri Junction', aqi: '345', traffic: '11,000 trucks/day', risk: 'High (Ring Road Entry)', status: 'Critical' },
    'node-urla': { name: 'Urla Industrial Area', aqi: '390', traffic: '9,500 trucks/day', risk: 'Extreme (Sponge Iron & Slag)', status: 'Critical' },
    'node-tatibandh': { name: 'Tatibandh Bypass', aqi: '380', traffic: '12,000 trucks/day', risk: 'Extreme (Bottleneck Spillage)', status: 'Critical' },
    'node-kumhari': { name: 'Kumhari Toll Corridor', aqi: '275', traffic: '8,500 trucks/day', risk: 'High (Transit Dispersion)', status: 'Unresolved' },
    'node-bhilai': { name: 'Bhilai Steel Corridor', aqi: '310', traffic: '9,200 trucks/day', risk: 'Severe (BSP Heavy Slag)', status: 'Critical' }
  };

  function showPopover(elementId, event) {
    const data = mapData[elementId];
    if (!data) return;
    
    popoverTitle.textContent = data.name;
    popoverAqi.textContent = data.aqi;
    popoverTraffic.textContent = data.traffic;
    popoverRisk.textContent = data.risk;
    popoverStatus.textContent = data.status;
    
    // Style status color
    if (data.status === 'Critical' || data.status === 'Critical Spillage') {
      popoverStatus.style.color = 'var(--color-red)';
    } else if (data.status === 'Monitored') {
      popoverStatus.style.color = 'var(--color-green)';
    } else {
      popoverStatus.style.color = 'var(--color-orange)';
    }
    
    // Position popover relative to wrapper
    const wrapper = state.activeMapTab === 'cg' ? cgMapWrapper : corridorMapWrapper;
    const wrapperRect = wrapper.getBoundingClientRect();
    
    popover.classList.add('active');
  }

  function hidePopover() {
    popover.classList.remove('active');
  }

  // Bind map clicks
  document.querySelectorAll('.cg-map-point, .corridor-node').forEach(elem => {
    elem.addEventListener('click', (e) => {
      e.stopPropagation();
      showPopover(elem.id, e);
    });
  });

  document.addEventListener('click', () => hidePopover());

  // --- INPUT CONTROLS BINDING ---
  sliderFleet.addEventListener('input', (e) => {
    state.fleetSize = parseInt(e.target.value);
    valDisplayFleet.textContent = state.fleetSize.toLocaleString();
    calculateImpact();
  });

  sliderDistance.addEventListener('input', (e) => {
    state.tripDistance = parseInt(e.target.value);
    valDisplayDistance.textContent = state.tripDistance + ' km';
    calculateImpact();
  });

  sliderSpeed.addEventListener('input', (e) => {
    state.averageSpeed = parseInt(e.target.value);
    valDisplaySpeed.textContent = state.averageSpeed + ' km/h';
    calculateImpact();
  });

  function selectCargo(type) {
    state.cargoType = type;
    [btnCargoCoal, btnCargoOre, btnCargoAsh].forEach(btn => btn.classList.remove('active'));
    
    if (type === 'coal') btnCargoCoal.classList.add('active');
    if (type === 'ore') btnCargoOre.classList.add('active');
    if (type === 'ash') btnCargoAsh.classList.add('active');
    
    calculateImpact();
  }

  btnCargoCoal.addEventListener('click', () => selectCargo('coal'));
  btnCargoOre.addEventListener('click', () => selectCargo('ore'));
  btnCargoAsh.addEventListener('click', () => selectCargo('ash'));

  // Page 2 Toggles
  toggleEpdm.addEventListener('change', (e) => {
    state.epdmOn = e.target.checked;
    calculateImpact();
  });

  toggleAero.addEventListener('change', (e) => {
    state.aeroOn = e.target.checked;
    calculateImpact();
  });

  toggleMist.addEventListener('change', (e) => {
    state.mistOn = e.target.checked;
    calculateImpact();
  });

  // --- CALCULATION ENGINE ---
  function calculateImpact() {
    // 1. Spillage & Dust Coefficients
    const baseCargoRate = state.baseSpillage[state.cargoType];
    // Blow-off scales with speed (aerodynamic forces are quadratic, but spillage scaling modeled linearly above 30km/h for simplicity)
    const speedFactor = 1 + Math.max(0, state.averageSpeed - 30) / 45;
    const rawSpillageRate = baseCargoRate * speedFactor; // kg/km per truck
    
    // Tire re-entrained road dust (kg/km per truck)
    const roadDustRate = 0.25 * Math.pow(state.averageSpeed / 45, 1.8);
    
    // Total baseline dust generated per km
    const baseRatePerKm = rawSpillageRate + roadDustRate;
    
    // 2. Apply Mitigations
    // EPDM Seals reduce cargo spillage by 95%
    const mitigatedSpillageRate = rawSpillageRate * (state.epdmOn ? 0.04 : 1.0);
    // Aerodynamic plates reduce road dust re-entrainment by 60%
    const mitigatedRoadDustRate = roadDustRate * (state.aeroOn ? 0.40 : 1.0);
    // Electrostatic misting captures 75% of escaping particulate matter in the wake
    const wakeMistingCaptureRatio = state.mistOn ? 0.25 : 1.0;
    
    const finalMitigatedRatePerKm = (mitigatedSpillageRate + mitigatedRoadDustRate) * wakeMistingCaptureRatio;
    
    // 3. Overall Totals
    const totalDailyDistance = state.fleetSize * state.tripDistance;
    
    // Dust per day (Tons)
    const baseDustPerDay = (totalDailyDistance * baseRatePerKm) / 1000;
    const mitigatedDustPerDay = (totalDailyDistance * finalMitigatedRatePerKm) / 1000;
    const dustSavedPerDay = baseDustPerDay - mitigatedDustPerDay;
    const dustSavedPerYear = dustSavedPerDay * 365;
    
    // 4. AQI & PM10 modeling along highway corridor
    // PM10 concentration baseline modeled as directly proportional to spillage
    // 1 ton of dust/day over 35km corridor yields roughly ~80 ug/m3 PM10 spike
    const basePM10Spike = baseDustPerDay * 42; 
    const mitigatedPM10Spike = mitigatedDustPerDay * 42;
    
    const basePM10Total = 75 + basePM10Spike; // 75 ug/m3 background PM10
    const mitigatedPM10Total = 75 + mitigatedPM10Spike;
    
    // Convert PM10 to AQI (CPCB India breakpoints: 0-50, 50-100, 100-250, 250-350, 350-430)
    function pm10ToAqi(pm10) {
      if (pm10 <= 50) return Math.round(pm10);
      if (pm10 <= 100) return Math.round(50 + (pm10 - 50) * (50 / 50));
      if (pm10 <= 250) return Math.round(100 + (pm10 - 100) * (100 / 150));
      if (pm10 <= 350) return Math.round(200 + (pm10 - 250) * (100 / 100));
      if (pm10 <= 430) return Math.round(300 + (pm10 - 350) * (100 / 80));
      return Math.round(400 + (pm10 - 430) * (100 / 100));
    }
    
    const baseAqi = pm10ToAqi(basePM10Total);
    const mitigatedAqi = pm10ToAqi(mitigatedPM10Total);
    
    // Visibility modeling (in meters)
    // Koschmieder's formula approximation: Visibility = 1000 * 120 / PM10
    const baseVisibility = Math.round(Math.max(40, 1000 * 15 / basePM10Total));
    const mitigatedVisibility = Math.round(Math.min(600, 1000 * 15 / mitigatedPM10Total));
    
    // 5. Fuel & Financial Savings
    // Aero plates reduce aerodynamic drag, yielding ~3.2% fuel savings
    const fuelConsumptionPerKm = 0.35; // Liters/km average for multi-axle truck
    const dailyFuelBase = totalDailyDistance * fuelConsumptionPerKm;
    const dailyFuelSaved = state.aeroOn ? (dailyFuelBase * 0.032) : 0;
    const annualFuelSaved = dailyFuelSaved * 365;
    const annualFuelSavingsVal = annualFuelSaved * state.fuelCostPerLiter;
    
    // Value of prevented cargo loss
    const cargoLossSavedTons = (rawSpillageRate - mitigatedSpillageRate) * totalDailyDistance * 365 / 1000;
    const annualCargoSavingsVal = cargoLossSavedTons * state.cargoCostPerTon[state.cargoType];
    
    const totalAnnualSavings = annualFuelSavingsVal + annualCargoSavingsVal;
    
    // Carbon offset: 2.68 kg CO2 per liter of diesel
    const co2OffsetTons = (annualFuelSaved * 2.68) / 1000;
    
    // 6. Retrofit Cost & ROI
    const retrofitCostPerTruck = (state.epdmOn ? 8000 : 0) + (state.aeroOn ? 10000 : 0) + (state.mistOn ? 22000 : 0);
    const totalCapitalInvestment = retrofitCostPerTruck * state.fleetSize;
    
    let paybackMonths = 0;
    if (totalAnnualSavings > 0 && totalCapitalInvestment > 0) {
      paybackMonths = (totalCapitalInvestment / totalAnnualSavings) * 12;
    }
    
    // --- UPDATE UI ELEMENTS ---
    
    // Page 1 Statistics (Existing/Problem)
    const p1DailySpill = document.getElementById('p1-daily-spill');
    const p1AqiAvg = document.getElementById('p1-aqi-avg');
    const p1Pm10Spike = document.getElementById('p1-pm10-spike');
    const p1Visibility = document.getElementById('p1-visibility');
    
    if (p1DailySpill) p1DailySpill.textContent = baseDustPerDay.toFixed(1) + ' t';
    if (p1AqiAvg) p1AqiAvg.textContent = baseAqi;
    if (p1Pm10Spike) p1Pm10Spike.textContent = Math.round(basePM10Total) + ' µg';
    if (p1Visibility) p1Visibility.textContent = baseVisibility + 'm';
    
    // Page 2 Comparative Dashboard
    // Spillage Rate
    const compSpillOld = document.getElementById('comp-spill-old');
    const compSpillNew = document.getElementById('comp-spill-new');
    const compSpillDelta = document.getElementById('comp-spill-delta');
    
    if (compSpillOld) compSpillOld.textContent = baseDustPerDay.toFixed(1) + ' t';
    if (compSpillNew) compSpillNew.textContent = mitigatedDustPerDay.toFixed(2) + ' t';
    if (compSpillDelta) {
      const spillRed = ((baseDustPerDay - mitigatedDustPerDay) / baseDustPerDay * 100) || 0;
      compSpillDelta.textContent = `-${spillRed.toFixed(0)}%`;
    }
    
    // PM10 Card
    const compPmOld = document.getElementById('comp-pm-old');
    const compPmNew = document.getElementById('comp-pm-new');
    const compPmDelta = document.getElementById('comp-pm-delta');
    
    if (compPmOld) compPmOld.textContent = Math.round(basePM10Total) + ' µg';
    if (compPmNew) compPmNew.textContent = Math.round(mitigatedPM10Total) + ' µg';
    if (compPmDelta) {
      const pmRed = ((basePM10Total - mitigatedPM10Total) / basePM10Total * 100) || 0;
      compPmDelta.textContent = `-${pmRed.toFixed(0)}%`;
    }
    
    // AQI Card
    const compAqiOld = document.getElementById('comp-aqi-old');
    const compAqiNew = document.getElementById('comp-aqi-new');
    const compAqiDelta = document.getElementById('comp-aqi-delta');
    
    if (compAqiOld) compAqiOld.textContent = baseAqi;
    if (compAqiNew) compAqiNew.textContent = mitigatedAqi;
    if (compAqiDelta) {
      const aqiRed = baseAqi - mitigatedAqi;
      compAqiDelta.textContent = `-${aqiRed} AQI`;
    }
    
    // Visibility Card
    const compVisOld = document.getElementById('comp-vis-old');
    const compVisNew = document.getElementById('comp-vis-new');
    const compVisDelta = document.getElementById('comp-vis-delta');
    
    if (compVisOld) compVisOld.textContent = baseVisibility + 'm';
    if (compVisNew) compVisNew.textContent = mitigatedVisibility + 'm';
    if (compVisDelta) {
      const visInc = (((mitigatedVisibility - baseVisibility) / baseVisibility * 100) || 0).toFixed(0);
      compVisDelta.textContent = `+${visInc}%`;
    }
    
    // Economic Calculations
    const statCapEx = document.getElementById('stat-capex');
    const statSavings = document.getElementById('stat-savings');
    const statPayback = document.getElementById('stat-payback');
    const statCo2 = document.getElementById('stat-co2');
    
    if (statCapEx) statCapEx.textContent = '₹' + Math.round(totalCapitalInvestment / 100000).toLocaleString('en-IN') + ' Lakhs';
    if (statSavings) statSavings.textContent = '₹' + Math.round(totalAnnualSavings / 100000).toLocaleString('en-IN') + ' L/yr';
    if (statPayback) {
      if (paybackMonths === 0 || isNaN(paybackMonths) || !isFinite(paybackMonths)) {
        statPayback.textContent = 'N/A';
      } else {
        statPayback.textContent = paybackMonths.toFixed(1) + ' mos';
      }
    }
    if (statCo2) statCo2.textContent = Math.round(co2OffsetTons) + ' t/yr';
    
    // General meta indicator
    const headerIndicator = document.getElementById('header-indicator');
    const headerIndicatorText = document.getElementById('header-indicator-text');
    if (headerIndicator) {
      const overallReduction = ((baseDustPerDay - mitigatedDustPerDay) / baseDustPerDay * 100) || 0;
      if (overallReduction >= 75) {
        headerIndicator.className = 'status-indicator resolved';
        headerIndicatorText.textContent = `OPTIMIZED: -${overallReduction.toFixed(0)}% DUST`;
      } else {
        headerIndicator.className = 'status-indicator';
        headerIndicatorText.textContent = 'HAZARDOUS AIR';
      }
    }
  }

  // --- VEHICLE FLOW SIMULATION (CANVAS) ---
  let animationId = null;
  const particles = [];
  const windLines = [];
  
  // Custom vehicle drawing specs
  const truck = {
    x: 100,
    y: 110,
    width: 260,
    height: 90
  };

  // Initialize wind flow lines
  for (let i = 0; i < 25; i++) {
    windLines.push({
      x: Math.random() * 600,
      y: Math.random() * 260,
      speed: 6 + Math.random() * 4,
      length: 20 + Math.random() * 40
    });
  }

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width || 600;
    canvas.height = 260; // Fixed inner height
  }
  
  window.addEventListener('resize', () => {
    if (state.activeTab === 'solution') {
      resizeCanvas();
    }
  });

  class Particle {
    constructor(x, y, type) {
      this.x = x;
      this.y = y;
      this.type = type; // 'cargo' (escaping from bed) or 'wake' (kicked from road/rear wheels)
      this.vx = (Math.random() - 0.5) * 1;
      this.vy = (Math.random() - 0.5) * 1;
      
      // Speed multiplier
      const speedScale = state.averageSpeed / 50;
      this.vx -= (4 + Math.random() * 3) * speedScale; // Blow backward
      
      this.size = 1.5 + Math.random() * 2.5;
      this.alpha = 1;
      this.life = 0.95 + Math.random() * 0.05;
      
      // Electrostatic charging status
      this.charged = false;
      this.settling = false;
    }

    update() {
      // Flow logic based on Aerodynamic wake
      const speedScale = state.averageSpeed / 50;
      
      // If particles reach the rear of the truck (x > truck.x + truck.width)
      const rearX = truck.x + truck.width;
      if (this.x > rearX) {
        if (state.aeroOn) {
          // Mitigated wake: air flow is directed inward and downward, smooth velocity profile
          // Direct particles slightly downward and smooth flow, keeping them low
          this.vy += 0.04;
          this.vx -= 0.1 * speedScale;
        } else {
          // Unmitigated wake: low-pressure vortex sucking particles up and churning them
          // Create turbulent eddies behind the tailgate
          const dx = this.x - rearX;
          if (dx < 120) {
            // Churning vortex circle motion
            this.vy += Math.sin((this.x + Date.now()/100) * 0.05) * 0.25 * speedScale;
            this.vy -= 0.08 * speedScale; // Lift upward due to suction vortex
          }
        }
        
        // Active Misting captures particles in the wake zone
        if (state.mistOn && !this.settling && this.x > rearX && this.x < rearX + 160 && this.y > truck.y + 40) {
          if (Math.random() < 0.4) {
            this.settling = true; // Agglomerated by mist
            this.charged = true;
          }
        }
      }
      
      // If captured by electrostatic mist, drag downward quickly (settling)
      if (this.settling) {
        this.vy += 0.25; // Drag down
        this.vx *= 0.95; // Drag slowdown
      }
      
      this.x += this.vx;
      this.y += this.vy;
      this.alpha -= 0.007; // Fade out
    }

    draw() {
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.alpha);
      
      if (this.settling) {
        ctx.fillStyle = 'rgba(0, 255, 157, 0.85)'; // Agglomerated particles show green glow
        ctx.shadowColor = 'rgba(0, 255, 157, 0.5)';
        ctx.shadowBlur = 4;
      } else if (this.type === 'cargo') {
        // Cargo particles costed by type
        if (state.cargoType === 'coal') ctx.fillStyle = '#1c2230'; // Dark coal
        else if (state.cargoType === 'ore') ctx.fillStyle = '#9b4a3c'; // Rust ore
        else ctx.fillStyle = '#b0c2de'; // Light fly ash
      } else {
        ctx.fillStyle = 'rgba(255, 140, 0, 0.7)'; // Road dust re-entrainment
      }
      
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Active mist particles visualizer
  const mistParticles = [];
  class Mist {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.vx = -(1 + Math.random() * 2);
      this.vy = (Math.random() - 0.2) * 1.5;
      this.size = 1.5 + Math.random() * 3;
      this.alpha = 0.7;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.alpha -= 0.02;
    }
    draw() {
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.alpha);
      ctx.fillStyle = 'rgba(0, 240, 255, 0.45)'; // Light cyan mist
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function animate() {
    if (state.activeTab !== 'solution') {
      animationId = requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const speedScale = state.averageSpeed / 50;

    // --- DRAW BACKGROUND ROAD ---
    ctx.fillStyle = '#060d1f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Road surface line
    ctx.strokeStyle = 'var(--border-color)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, truck.y + truck.height + 5);
    ctx.lineTo(canvas.width, truck.y + truck.height + 5);
    ctx.stroke();

    // --- DRAW WIND LINES ---
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
    ctx.lineWidth = 1;
    windLines.forEach(line => {
      ctx.beginPath();
      ctx.moveTo(line.x, line.y);
      ctx.lineTo(line.x + line.length, line.y);
      ctx.stroke();
      
      line.x -= line.speed * speedScale;
      if (line.x + line.length < 0) {
        line.x = canvas.width;
        line.y = Math.random() * 240;
      }
    });

    // --- GENERATE PARTICLES ---
    // Particle emission frequency scales with speed
    const emissionChance = 0.3 * speedScale;
    
    // Cargo bed dust (EPDM seal controls tailgate spillage, but open tarps leak)
    if (Math.random() < emissionChance) {
      // EPDM seal decreases cargo outflow at tailgate joints by 95%
      const spillLimit = state.epdmOn ? 0.03 : 0.6;
      if (Math.random() < spillLimit) {
        // Particles emerge from tailgate gap (truck rear-bottom)
        particles.push(new Particle(truck.x + truck.width - 5, truck.y + truck.height - 25, 'cargo'));
      }
      
      // Top cargo blow-off (uncovered sections)
      if (Math.random() < 0.25) {
        particles.push(new Particle(truck.x + 80 + Math.random()*120, truck.y + 10, 'cargo'));
      }
    }
    
    // Road dust kicked up by rear tires
    if (Math.random() < (0.4 * speedScale)) {
      // Aerodynamic modifications reduce re-entrainment drag/vortex
      const roadLimit = state.aeroOn ? 0.4 : 1.0;
      if (Math.random() < roadLimit) {
        // Emit from rear wheel contact zone
        particles.push(new Particle(truck.x + truck.width - 70, truck.y + truck.height - 5, 'road'));
      }
    }

    // Generate electrostatic water mist particles
    if (state.mistOn && Math.random() < 0.8) {
      // Mist spray bar under the tailgate
      mistParticles.push(new Mist(truck.x + truck.width - 2, truck.y + truck.height - 15));
      mistParticles.push(new Mist(truck.x + truck.width - 5, truck.y + truck.height - 25));
    }

    // --- UPDATE & DRAW PARTICLES ---
    for (let i = particles.length - 1; i >= 0; i--) {
      particles[i].update();
      if (particles[i].alpha <= 0 || particles[i].x < 0 || particles[i].y > canvas.height) {
        particles.splice(i, 1);
      } else {
        particles[i].draw();
      }
    }

    for (let i = mistParticles.length - 1; i >= 0; i--) {
      mistParticles[i].update();
      if (mistParticles[i].alpha <= 0 || mistParticles[i].x < 0) {
        mistParticles.splice(i, 1);
      } else {
        mistParticles[i].draw();
      }
    }

    // --- DRAW TRUCK (Vector) ---
    ctx.save();
    
    // Wheels shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.ellipse(truck.x + 50, truck.y + truck.height - 5, 22, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(truck.x + 190, truck.y + truck.height - 5, 35, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wheels
    ctx.fillStyle = '#0b1220';
    ctx.strokeStyle = '#1e335a';
    ctx.lineWidth = 3;
    
    // Front wheel
    ctx.beginPath();
    ctx.arc(truck.x + 50, truck.y + truck.height - 5, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Inner hub
    ctx.fillStyle = '#3a5482';
    ctx.beginPath();
    ctx.arc(truck.x + 50, truck.y + truck.height - 5, 6, 0, Math.PI * 2);
    ctx.fill();
    
    // Rear wheels (Tandem)
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.arc(truck.x + 175, truck.y + truck.height - 5, 15, 0, Math.PI * 2);
    ctx.arc(truck.x + 208, truck.y + truck.height - 5, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Rear hubs
    ctx.fillStyle = '#3a5482';
    ctx.beginPath();
    ctx.arc(truck.x + 175, truck.y + truck.height - 5, 6, 0, Math.PI * 2);
    ctx.arc(truck.x + 208, truck.y + truck.height - 5, 6, 0, Math.PI * 2);
    ctx.fill();

    // Truck Cabin (Right side moving left, but drawing static heading left)
    // Wait, the truck is facing left?
    // In our canvas, particles fly to the right, which means wind is blowing left-to-right.
    // So the truck is parked facing left, into the wind.
    // Let's draw cabin on the LEFT (x: truck.x to truck.x + 70) and bed on the RIGHT (x: truck.x + 70 to truck.x + truck.width)
    
    // Chassis Frame (Dark steel blue)
    ctx.fillStyle = '#102146';
    ctx.fillRect(truck.x + 40, truck.y + truck.height - 20, truck.width - 60, 8);
    
    // Cabin (Heavy Duty Dumper Cabin)
    ctx.fillStyle = '#1e488d'; // Industrial Blue
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 1.5;
    
    ctx.beginPath();
    ctx.moveTo(truck.x + 10, truck.y + truck.height - 18);
    ctx.lineTo(truck.x + 75, truck.y + truck.height - 18);
    ctx.lineTo(truck.x + 75, truck.y + truck.height - 75);
    ctx.lineTo(truck.x + 35, truck.y + truck.height - 75);
    // Windshield slant
    ctx.lineTo(truck.x + 15, truck.y + truck.height - 50);
    ctx.lineTo(truck.x + 10, truck.y + truck.height - 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    
    // Cabin Window
    ctx.fillStyle = '#060d1f';
    ctx.beginPath();
    ctx.moveTo(truck.x + 38, truck.y + truck.height - 70);
    ctx.lineTo(truck.x + 70, truck.y + truck.height - 70);
    ctx.lineTo(truck.x + 70, truck.y + truck.height - 48);
    ctx.lineTo(truck.x + 26, truck.y + truck.height - 48);
    ctx.closePath();
    ctx.fill();
    
    // Cargo Tipper Bed (Golden metallic / steel colored dumper)
    ctx.fillStyle = '#2b3f66';
    ctx.beginPath();
    ctx.moveTo(truck.x + 80, truck.y + truck.height - 22);
    ctx.lineTo(truck.x + truck.width - 8, truck.y + truck.height - 22); // Bed bottom
    ctx.lineTo(truck.x + truck.width - 5, truck.y + 12); // Tailgate
    ctx.lineTo(truck.x + 80, truck.y + 12); // Bed top
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draw Cargo Pile inside bed (coal, ore, ash)
    ctx.save();
    // Clip cargo to bed interior
    ctx.beginPath();
    ctx.moveTo(truck.x + 82, truck.y + truck.height - 24);
    ctx.lineTo(truck.x + truck.width - 10, truck.y + truck.height - 24);
    ctx.lineTo(truck.x + truck.width - 8, truck.y + 14);
    ctx.lineTo(truck.x + 82, truck.y + 14);
    ctx.closePath();
    ctx.clip();

    // Cargo color
    if (state.cargoType === 'coal') ctx.fillStyle = '#111520';
    else if (state.cargoType === 'ore') ctx.fillStyle = '#7a3125';
    else ctx.fillStyle = '#9fb3d0';

    ctx.beginPath();
    ctx.ellipse(truck.x + 160, truck.y + 35, 90, 45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    
    // Dumper Ribs/Stiffeners (Vertical supports on dumper side)
    ctx.fillStyle = '#1d2c4c';
    for (let r = truck.x + 105; r < truck.x + truck.width - 15; r += 28) {
      ctx.fillRect(r, truck.y + 16, 5, truck.height - 42);
    }
    
    // Tailgate seal indicator line (Red if unsealed, Green if EPDM sealed)
    ctx.strokeStyle = state.epdmOn ? 'var(--color-green)' : 'var(--color-red)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(truck.x + truck.width - 7, truck.y + 18);
    ctx.lineTo(truck.x + truck.width - 5, truck.y + truck.height - 22);
    ctx.stroke();

    // Aerodynamic fairing plate at the rear (active visual indication)
    if (state.aeroOn) {
      ctx.save();
      ctx.strokeStyle = 'var(--color-cyan)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = 'var(--color-cyan)';
      ctx.shadowBlur = 4;
      
      // Slanted flow directors at top-rear and bottom-rear
      ctx.beginPath();
      // Top plate
      ctx.moveTo(truck.x + truck.width - 8, truck.y + 12);
      ctx.lineTo(truck.x + truck.width + 12, truck.y + 20);
      // Bottom plate
      ctx.moveTo(truck.x + truck.width - 6, truck.y + truck.height - 22);
      ctx.lineTo(truck.x + truck.width + 10, truck.y + truck.height - 32);
      ctx.stroke();
      ctx.restore();
    }

    // Active electrostatic misting bar indicator (small nozzles spraying cyan glow)
    if (state.mistOn) {
      ctx.fillStyle = 'var(--color-cyan)';
      ctx.beginPath();
      ctx.arc(truck.x + truck.width - 4, truck.y + truck.height - 18, 3, 0, Math.PI * 2);
      ctx.fill();
      
      // Spray cone indicator (very faint translucent blue cone)
      const grad = ctx.createLinearGradient(truck.x + truck.width - 4, truck.y + truck.height - 18, truck.x + truck.width - 45, truck.y + truck.height + 15);
      grad.addColorStop(0, 'rgba(0, 240, 255, 0.45)');
      grad.addColorStop(1, 'rgba(0, 240, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(truck.x + truck.width - 4, truck.y + truck.height - 18);
      ctx.lineTo(truck.x + truck.width - 35, truck.y + truck.height + 10);
      ctx.lineTo(truck.x + truck.width - 50, truck.y + truck.height - 5);
      ctx.closePath();
      ctx.fill();
    }
    
    ctx.restore();

    animationId = requestAnimationFrame(animate);
  }

  // --- INITIALIZATION ---
  selectCargo('coal'); // Default selection & initial calculation
  animate();           // Start vehicle simulation
});
