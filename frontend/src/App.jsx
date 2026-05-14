import { useState, useEffect, useRef } from 'react';
import './App.css'; 

// --- GAME JUICE: Audio Synthesizer ---
let audioCtx;
const playSound = (type, isMuted) => {
  if (isMuted) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  const now = audioCtx.currentTime;
  if (type === 'click') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'crit') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.2);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === 'buy') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.setValueAtTime(800, now + 0.1);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === 'overdrive') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 1.0);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.linearRampToValueAtTime(0, now + 1.5);
    osc.start(now);
    osc.stop(now + 1.5);
  }
};

function App() {
  const [view, setView] = useState('landing');
  const [authMode, setAuthMode] = useState('login');
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Core Game State
  const [score, setScore] = useState(0);
  const [prestigeLevel, setPrestigeLevel] = useState(0);
  
  // Click Upgrades
  const [overclock, setOverclock] = useState(1);
  const [plasmaFingers, setPlasmaFingers] = useState(0);
  const [critChance, setCritChance] = useState(0);

  // Auto Upgrades
  const [autoPulse, setAutoPulse] = useState(0);
  const [cpuCores, setCpuCores] = useState(0);
  const [aiSubroutines, setAiSubroutines] = useState(0);
  const [dysonSwarm, setDysonSwarm] = useState(0);
  
  // Active Skill: Overdrive
  const [overdriveActive, setOverdriveActive] = useState(false);
  const [overdriveCooldown, setOverdriveCooldown] = useState(0);
  
  // UI State
  const [clickEffects, setClickEffects] = useState([]);
  const [autoEffects, setAutoEffects] = useState([]);
  const [isShaking, setIsShaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [activeTab, setActiveTab] = useState('click'); 
  const [saveStatus, setSaveStatus] = useState('System Ready');
  const [offlineData, setOfflineData] = useState(null);

  // --- MATH & COSTS ---
  const globalMultiplier = 1 + (prestigeLevel * 0.5);
  
  // Click Costs
  const overclockCost = Math.floor(500 * Math.pow(1.5, overclock - 1));
  const plasmaFingersCost = Math.floor(10000 * Math.pow(1.6, plasmaFingers));
  const critChanceCost = Math.floor(5000 * Math.pow(1.8, critChance));

  // Auto Costs
  const autoPulseCost = Math.floor(100 * Math.pow(1.15, autoPulse));
  const cpuCoreCost = Math.floor(2500 * Math.pow(1.2, cpuCores));
  const aiSubroutinesCost = Math.floor(25000 * Math.pow(1.3, aiSubroutines));
  const dysonSwarmCost = Math.floor(500000 * Math.pow(1.4, dysonSwarm));
  
  const prestigeCost = Math.floor(1000000 * Math.pow(5, prestigeLevel));

  // Calculate Power
  const activeClickPower = (overclock + (plasmaFingers * 25)) * globalMultiplier;
  const baseAutoPower = (autoPulse + (cpuCores * 10) + (aiSubroutines * 150) + (dysonSwarm * 2500));
  const activeAutoPower = baseAutoPower * globalMultiplier * (overdriveActive ? 3 : 1);

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('Loading...');
    const endpoint = authMode === 'login' ? '/api/login' : '/api/register';
    
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      
      setUser(data.user);
      setScore(parseInt(data.user.score));
      setOverclock(data.user.overclock);
      setPlasmaFingers(data.user.plasma_fingers || 0);
      setCritChance(data.user.crit_chance || 0);
      setAutoPulse(data.user.auto_pulse);
      setCpuCores(data.user.cpu_cores || 0);
      setAiSubroutines(data.user.ai_subroutines || 0);
      setDysonSwarm(data.user.dyson_swarm || 0);
      setPrestigeLevel(data.user.prestige_level || 0);

      // Offline Progress (Now triggers if offline > 10 seconds for testing!)
      if (data.user.last_saved) {
        const lastSavedTime = new Date(data.user.last_saved + 'Z').getTime();
        const secondsOffline = Math.floor((Date.now() - lastSavedTime) / 1000);
        
        const loadedAutoPower = (data.user.auto_pulse + ((data.user.cpu_cores||0) * 10) + ((data.user.ai_subroutines||0) * 150) + ((data.user.dyson_swarm||0) * 2500));
        const loadedMult = 1 + ((data.user.prestige_level||0) * 0.5);
        const actualOfflineAuto = loadedAutoPower * loadedMult;

        if (secondsOffline > 10 && actualOfflineAuto > 0) {
          const gained = secondsOffline * actualOfflineAuto;
          setScore(prev => prev + gained);
          setOfflineData({ time: secondsOffline, gained: gained });
        }
      }

      setAuthError('');
      setView('game');
      fetchLeaderboard();
    } catch (err) {
      setAuthError(err.message === "Failed to fetch" ? "Cannot connect to server." : err.message);
    }
  };

  const logout = () => {
    handleSave();
    setUser(null);
    setView('landing');
    setUsername('');
    setPassword('');
  };

  const fetchLeaderboard = async () => {
    try {
      const res = await fetch('/api/leaderboard');
      setLeaderboard(await res.json());
    } catch (err) { console.error(err); }
  };

  // Main Game Loop (Auto-Ticks and Cooldowns)
  useEffect(() => {
    if (view !== 'game') return;
    const interval = setInterval(() => {
      if (activeAutoPower > 0) {
        setScore(prev => prev + activeAutoPower);
        
        // Render up to 3 visual ticks so it doesn't crash the browser
        const tickCount = Math.min(3, Math.ceil(activeAutoPower / 100));
        for(let i=0; i<tickCount; i++) {
            const newAutoEffect = { 
              id: Date.now() + Math.random(), 
              val: activeAutoPower / tickCount,
              offsetX: (Math.random() - 0.5) * 400, 
              offsetY: (Math.random() - 0.5) * 300 
            };
            setAutoEffects(prev => [...prev, newAutoEffect]);
        }
        setTimeout(() => setAutoEffects([]), 1200);
      }
      setOverdriveCooldown(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [view, activeAutoPower, overdriveActive]);

  const stateRef = useRef({ score, autoPulse, overclock, cpuCores, critChance, prestigeLevel, plasmaFingers, aiSubroutines, dysonSwarm, user });
  useEffect(() => { stateRef.current = { score, autoPulse, overclock, cpuCores, critChance, prestigeLevel, plasmaFingers, aiSubroutines, dysonSwarm, user }; }, [score, autoPulse, overclock, cpuCores, critChance, prestigeLevel, plasmaFingers, aiSubroutines, dysonSwarm, user]);

  // Auto-Save Loop
  useEffect(() => {
    if (view !== 'game') return;
    const saveInterval = setInterval(handleSave, 10000);
    return () => clearInterval(saveInterval);
  }, [view]);

  const handleSave = async () => {
    const current = stateRef.current;
    if (!current.user) return;
    setSaveStatus('Saving...');
    try {
      await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: current.user.id,
          score: current.score,
          auto_pulse: current.autoPulse,
          overclock: current.overclock,
          cpu_cores: current.cpuCores,
          crit_chance: current.critChance,
          prestige_level: current.prestigeLevel,
          plasma_fingers: current.plasmaFingers,
          ai_subroutines: current.aiSubroutines,
          dyson_swarm: current.dysonSwarm
        })
      });
      setSaveStatus('Auto-Saved.');
      fetchLeaderboard();
    } catch (err) {
      setSaveStatus('Save Failed!');
    }
    setTimeout(() => setSaveStatus('System Ready'), 2000);
  };

  const handlePulse = (e) => {
    const overdriveMult = overdriveActive ? 10 : 1;
    let gained = activeClickPower * overdriveMult;
    let isCrit = false;
    
    if (Math.random() * 100 < critChance) {
      gained *= 5;
      isCrit = true;
      playSound('crit', isMuted);
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 200);
    } else {
      playSound('click', isMuted);
    }
    
    setScore(prev => prev + gained);
    
    // Create random offset for click effects so they don't pile up perfectly
    const offset = (Math.random() - 0.5) * 40;
    const newEffect = { id: Date.now(), x: e.clientX + offset, y: e.clientY + offset, value: gained, isCrit };
    setClickEffects(prev => [...prev, newEffect]);
    setTimeout(() => setClickEffects(prev => prev.filter(effect => effect.id !== newEffect.id)), 800);
  };

  const activateOverdrive = () => {
    if (overdriveCooldown > 0) return;
    playSound('overdrive', isMuted);
    setOverdriveActive(true);
    setOverdriveCooldown(60); 
    setTimeout(() => setOverdriveActive(false), 10000);
  };
  
  const buyUpgrade = (cost, setFunction) => {
    if (score >= cost) {
      setScore(prev => prev - cost);
      setFunction(prev => prev + 1);
      playSound('buy', isMuted);
    }
  };

  const handlePrestige = () => {
    if (score >= prestigeCost) {
      if(window.confirm("WARNING: This wipes points and upgrades, but grants a permanent multiplier. Proceed?")) {
        setScore(0); setAutoPulse(0); setOverclock(1); setCpuCores(0); setCritChance(0);
        setPlasmaFingers(0); setAiSubroutines(0); setDysonSwarm(0);
        setPrestigeLevel(prev => prev + 1);
        setOverdriveActive(false); setOverdriveCooldown(0);
      }
    }
  };

  const formatTime = (seconds) => {
    if (seconds < 60) return `${seconds}s`;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}m ${s}s`;
  };

  const UpgradeButton = ({ name, desc, cost, level, action }) => {
    const canAfford = score >= cost;
    return (
      <button 
        onClick={action} disabled={!canAfford}
        className={`w-full p-3 border rounded text-left flex justify-between items-center transition group ${canAfford ? 'bg-gray-900 border-gray-700 hover:border-cyan-500 cursor-pointer' : 'bg-gray-800 border-gray-800 opacity-50 cursor-not-allowed'}`}
      >
        <div>
          <div className={`font-bold ${canAfford ? 'text-gray-300 group-hover:text-white' : 'text-gray-500'}`}>{name}</div>
          <div className="text-xs text-gray-500">Lvl {level} <span className="text-cyan-600">({desc})</span></div>
        </div>
        <span className={`${canAfford ? 'text-cyan-400 bg-cyan-900/30' : 'text-red-400 bg-red-900/30'} font-mono px-2 py-1 rounded text-sm`}>
          {cost.toLocaleString()}
        </span>
      </button>
    );
  };

  if (view === 'landing') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-[#111827]">
        <div className="text-center mb-10">
          <h1 className="text-6xl font-black text-cyan-400 drop-shadow-[0_0_20px_rgba(0,229,255,0.5)] mb-4">NEON SYNTH</h1>
          <p className="text-gray-400 text-xl tracking-widest">GLOBAL MAINFRAME CLICKER</p>
        </div>
        <form onSubmit={handleAuth} className="bg-gray-800 p-8 rounded-xl border border-gray-700 shadow-2xl w-full max-w-md">
          <h2 className="text-2xl font-bold text-white mb-6 text-center">{authMode === 'login' ? 'System Login' : 'Register Node'}</h2>
          {authError && <div className="bg-red-900/50 border border-red-500 text-red-200 p-3 rounded mb-4 text-sm">{authError}</div>}
          <div className="space-y-4">
            <div>
              <label className="block text-gray-400 text-sm mb-1">Username</label>
              <input type="text" required value={username} onChange={e => setUsername(e.target.value)} className="w-full bg-gray-900 border border-gray-600 rounded p-3 text-white focus:outline-none focus:border-cyan-400 transition" />
            </div>
            <div>
              <label className="block text-gray-400 text-sm mb-1">Password</label>
              <input type="password" required value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-gray-900 border border-gray-600 rounded p-3 text-white focus:outline-none focus:border-cyan-400 transition" />
            </div>
            <button type="submit" className="w-full py-3 bg-cyan-600 text-white font-bold rounded hover:bg-cyan-500 transition shadow-[0_0_15px_rgba(0,229,255,0.3)]">
              {authMode === 'login' ? 'ENTER MAINFRAME' : 'INITIALIZE ACCOUNT'}
            </button>
          </div>
          <div className="mt-6 text-center text-sm text-gray-500">
            {authMode === 'login' ? "Don't have access? " : "Already registered? "}
            <span className="text-cyan-400 cursor-pointer hover:underline" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'Create Node' : 'Login Here'}</span>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className={`min-h-screen flex flex-col items-center p-4 md:p-8 relative transition-colors duration-500 ${isShaking ? 'animate-shake' : ''} ${overdriveActive ? 'bg-[#2e0927]' : 'bg-[#111827]'}`}>
      
      {offlineData && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
          <div className="bg-gray-800 border-2 border-cyan-500 rounded-xl p-8 w-full max-w-lg shadow-[0_0_50px_rgba(0,229,255,0.4)] text-center animate-float">
            <h2 className="text-3xl font-black text-white mb-2">SYSTEM RECONNECTED</h2>
            <p className="text-gray-400 mb-6">Mainframe was active while you were offline.</p>
            <div className="bg-gray-900 p-4 rounded-lg mb-6 inline-block border border-gray-700">
              <div className="text-sm text-gray-500 uppercase tracking-widest mb-1">Time Elapsed</div>
              <div className="text-2xl text-white font-mono">{formatTime(offlineData.time)}</div>
            </div>
            <div>
              <div className="text-sm text-gray-500 uppercase tracking-widest mb-1">Power Generated</div>
              <div className="text-5xl font-black text-cyan-400 drop-shadow-[0_0_15px_rgba(0,229,255,0.8)]">
                +{Math.floor(offlineData.gained).toLocaleString()}
              </div>
            </div>
            <button onClick={() => setOfflineData(null)} className="mt-8 w-full py-4 bg-cyan-600 text-white font-bold tracking-widest rounded hover:bg-cyan-500 transition shadow-[0_0_15px_rgba(0,229,255,0.4)]">
              RESUME OPERATIONS
            </button>
          </div>
        </div>
      )}

      {clickEffects.map(effect => (
        <div key={effect.id}
          className={`absolute font-bold text-2xl animate-float pointer-events-none ${effect.isCrit ? 'text-yellow-400 scale-150 drop-shadow-[0_0_10px_rgba(255,215,0,0.8)]' : overdriveActive ? 'text-fuchsia-300' : 'text-cyan-300'}`}
          style={{ left: effect.x - 10, top: effect.y - 20, zIndex: 50 }}>
          {effect.isCrit ? 'CRIT!' : `+${Math.floor(effect.value)}`}
        </div>
      ))}

      {/* FIXED HEADER: Mute and Leaderboard are explicitly placed here */}
      <header className="w-full max-w-6xl flex justify-between items-center border-b border-gray-700 pb-4 mb-8">
        <div>
          <h1 className={`text-3xl font-bold ${overdriveActive ? 'text-fuchsia-400 drop-shadow-[0_0_10px_rgba(232,121,249,0.8)]' : 'text-cyan-400'}`}>Neon Synth</h1>
          <div className="text-xs text-gray-400 mt-1 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${saveStatus === 'System Ready' ? 'bg-cyan-500' : saveStatus === 'Auto-Saved.' ? 'bg-green-500' : 'bg-yellow-500 animate-pulse'}`}></span>
            {saveStatus}
          </div>
        </div>
        
        <div className="flex items-center gap-3 md:gap-4 text-sm">
          {/* HEADER BUTTON 1: LEADERBOARD */}
          <button onClick={() => setShowLeaderboard(true)} className="px-3 py-1.5 md:px-4 bg-gray-800 text-cyan-400 border border-gray-600 rounded hover:bg-gray-700 transition font-bold shadow-lg">
            🏆 RANKINGS
          </button>
          {/* HEADER BUTTON 2: MUTE TOGGLE */}
          <button onClick={() => setIsMuted(!isMuted)} className="px-2 py-1.5 md:px-3 bg-gray-800 text-gray-300 border border-gray-600 rounded hover:bg-gray-700 transition">
            {isMuted ? '🔇 Muted' : '🔊 Sound'}
          </button>
          
          <span className="hidden md:inline text-gray-400 border-l border-gray-700 pl-4">Node: <span className="text-white font-bold">{user?.username}</span></span>
          <button onClick={logout} className="px-3 py-1 border border-red-500/50 text-red-400 rounded hover:bg-red-900/30 transition">Logout</button>
        </div>
      </header>

      <main className="flex flex-col md:flex-row gap-10 items-start w-full max-w-6xl justify-between flex-grow">
        
        {/* Clicker Area */}
        <div className="flex flex-col items-center flex-grow pt-4 relative">
          
          {/* FIXED AUTO TICKS: Absolute positioning over the orb */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0">
            {autoEffects.map(effect => (
              <div key={effect.id}
                className={`absolute font-black text-2xl animate-float-auto ${overdriveActive ? 'text-fuchsia-400 drop-shadow-[0_0_8px_rgba(232,121,249,0.8)]' : 'text-cyan-500 drop-shadow-[0_0_8px_rgba(0,229,255,0.6)]'}`}
                style={{ transform: `translate(${effect.offsetX}px, ${effect.offsetY}px)` }}>
                +{Math.floor(effect.val).toLocaleString()}
              </div>
            ))}
          </div>

          {prestigeLevel > 0 && (
            <div className="mb-4 text-yellow-400 font-bold tracking-widest uppercase text-sm border border-yellow-500/50 bg-yellow-900/20 px-4 py-1 rounded-full shadow-[0_0_10px_rgba(255,215,0,0.3)] z-10">
              Generation {prestigeLevel} (+{(prestigeLevel * 50)}% Power)
            </div>
          )}

          <div className={`text-6xl md:text-8xl font-black mb-2 transition-colors z-10 ${overdriveActive ? 'text-fuchsia-300 drop-shadow-[0_0_25px_rgba(232,121,249,0.8)]' : 'text-cyan-300 drop-shadow-[0_0_20px_rgba(0,229,255,0.6)]'}`}>
            {Math.floor(score).toLocaleString()}
          </div>
          <div className="text-gray-300 mb-8 font-mono bg-gray-900/80 px-6 py-2 rounded-full border border-gray-700 flex gap-4 text-sm z-10 backdrop-blur-sm">
            <span>Click: <span className={overdriveActive ? "text-fuchsia-400 font-bold" : "text-white font-bold"}>{(activeClickPower * (overdriveActive ? 10 : 1)).toLocaleString()}</span></span>
            <span>|</span>
            <span>Auto: <span className="text-white font-bold">{activeAutoPower.toLocaleString()}/s</span></span>
            <span>|</span>
            <span>Crit: <span className="text-yellow-400 font-bold">{critChance}%</span></span>
          </div>
          
          <button 
            onClick={handlePulse}
            className={`w-64 h-64 md:w-80 md:h-80 border-[6px] rounded-full hover:scale-105 active:scale-95 transition-all duration-75 flex items-center justify-center text-4xl md:text-5xl font-black tracking-widest cursor-pointer select-none z-10 
            ${overdriveActive 
              ? 'bg-fuchsia-900 border-fuchsia-400 text-fuchsia-100 shadow-[0_0_80px_rgba(232,121,249,0.6)] hover:shadow-[0_0_120px_rgba(232,121,249,0.9)] animate-pulse' 
              : 'bg-cyan-900 border-cyan-400 text-cyan-100 shadow-[0_0_60px_rgba(0,229,255,0.3)] hover:shadow-[0_0_100px_rgba(0,229,255,0.6)] hover:bg-cyan-800'}`}
          >
            {overdriveActive ? 'OVERDRIVE' : 'PULSE'}
          </button>

          <div className="mt-12 w-full max-w-xs z-10">
             <button 
                onClick={activateOverdrive} disabled={overdriveCooldown > 0 || overdriveActive}
                className={`w-full py-3 rounded font-black tracking-widest transition-all ${
                  overdriveActive 
                  ? 'bg-fuchsia-500 text-white border-2 border-fuchsia-300 shadow-[0_0_20px_rgba(232,121,249,1)]' 
                  : overdriveCooldown > 0 
                    ? 'bg-gray-800 text-gray-600 border border-gray-700 cursor-not-allowed'
                    : 'bg-indigo-700 hover:bg-indigo-600 text-indigo-100 border-2 border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.5)] cursor-pointer'
                }`}
             >
                {overdriveActive ? '!!! ACTIVE !!!' : overdriveCooldown > 0 ? `COOLDOWN (${formatTime(overdriveCooldown)})` : 'ACTIVATE OVERDRIVE'}
             </button>
             <div className="text-center text-xs text-gray-500 mt-2">10x Click Power + Visually speeds up Auto.</div>
          </div>
        </div>

        {/* FIXED DIVIDED UPGRADES PANEL */}
        <div className="bg-gray-800 p-1 rounded-xl border border-gray-700 w-full max-w-md shadow-2xl z-10">
          <div className="flex border-b border-gray-700 mb-4 p-2 gap-2">
            <button onClick={() => setActiveTab('click')} className={`flex-1 py-2 text-center text-sm font-bold rounded transition ${activeTab === 'click' ? 'bg-cyan-900/50 text-cyan-300' : 'text-gray-500 hover:text-gray-300'}`}>CLICK POWER</button>
            <button onClick={() => setActiveTab('auto')} className={`flex-1 py-2 text-center text-sm font-bold rounded transition ${activeTab === 'auto' ? 'bg-cyan-900/50 text-cyan-300' : 'text-gray-500 hover:text-gray-300'}`}>AUTO SYSTEMS</button>
          </div>

          <div className="p-4 h-[500px] overflow-y-auto flex flex-col">
            {activeTab === 'click' ? (
              <div className="space-y-3">
                <UpgradeButton name="Overclock" desc="+1 base power" cost={overclockCost} level={overclock} action={() => buyUpgrade(overclockCost, setOverclock)} />
                <UpgradeButton name="Plasma Fingers" desc="+25 base power" cost={plasmaFingersCost} level={plasmaFingers} action={() => buyUpgrade(plasmaFingersCost, setPlasmaFingers)} />
                <UpgradeButton name="Quantum Crit" desc="+1% chance for 5x hit" cost={critChanceCost} level={critChance} action={() => buyUpgrade(critChanceCost, setCritChance)} />
              </div>
            ) : (
              <div className="space-y-3">
                <UpgradeButton name="Auto-Pulse" desc="+1 auto/s" cost={autoPulseCost} level={autoPulse} action={() => buyUpgrade(autoPulseCost, setAutoPulse)} />
                <UpgradeButton name="CPU Cores" desc="+10 auto/s" cost={cpuCoreCost} level={cpuCores} action={() => buyUpgrade(cpuCoreCost, setCpuCores)} />
                <UpgradeButton name="AI Subroutines" desc="+150 auto/s" cost={aiSubroutinesCost} level={aiSubroutines} action={() => buyUpgrade(aiSubroutinesCost, setAiSubroutines)} />
                <UpgradeButton name="Dyson Swarm" desc="+2,500 auto/s" cost={dysonSwarmCost} level={dysonSwarm} action={() => buyUpgrade(dysonSwarmCost, setDysonSwarm)} />
              </div>
            )}
            
            <div className="mt-auto pt-8">
              <button onClick={handlePrestige} disabled={score < prestigeCost} className={`w-full p-4 border rounded font-black tracking-widest uppercase transition ${score >= prestigeCost ? 'bg-purple-900 border-purple-500 text-purple-200 hover:bg-purple-800 shadow-[0_0_15px_rgba(168,85,247,0.5)] cursor-pointer' : 'bg-gray-900 border-gray-800 text-gray-600 opacity-50 cursor-not-allowed'}`}>
                SYSTEM REBOOT
                <div className="text-xs font-normal font-mono mt-1 text-purple-300/50">Cost: {prestigeCost.toLocaleString()} pts</div>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* HEADER TRIGGERED LEADERBOARD MODAL */}
      {showLeaderboard && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[200] p-4 backdrop-blur-sm">
          <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-cyan-400">Global Rankings</h2>
              <button onClick={() => setShowLeaderboard(false)} className="text-gray-400 hover:text-white text-3xl leading-none">&times;</button>
            </div>
            <div className="space-y-2">
              {leaderboard.map((p, index) => (
                <div key={index} className={`flex justify-between items-center p-3 rounded border ${p.username === user?.username ? 'bg-cyan-900/30 border-cyan-500/50' : 'bg-gray-900/50 border-gray-800'}`}>
                  <span className="text-gray-400 font-mono text-sm">#{index + 1} <span className={index === 0 ? "text-yellow-400 font-bold" : p.username === user?.username ? "text-cyan-300 font-bold" : "text-gray-200"}>{p.username}</span> {p.prestige_level > 0 && <span className="text-purple-400 ml-1">★{p.prestige_level}</span>}</span>
                  <span className="text-cyan-400 font-mono text-sm">{parseInt(p.score).toLocaleString()}</span>
                </div>
              ))}
            </div>
            <button onClick={() => setShowLeaderboard(false)} className="w-full mt-6 py-3 bg-gray-700 text-white rounded hover:bg-gray-600 transition font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;