let state = {
    level: 1, room: 'hub', inv: [],
    flags: { power: false, gas: false, server: false, rover: false },
    fragments: { p1: null, p2: null, p3: null }
};

const worlds = {
    1: {
        hub: {
            name: "MAINTENANCE_HUB",
            desc: () => state.flags.power ? "Facility power NOMINAL. Vault Locked. Server Core West." : "Emergency lights only. Oxygen Scrubbers East. Bio-Lab North.",
            acts: () => [
                { l: "GO_SCRUBBERS", t: "move", d: "scrubbers" },
                { l: "GO_BIO_LAB", t: "move", d: "lab" },
                state.flags.power ? { l: "GO_SERVER", t: "move", d: "server" } : { l: "REPAIR_GRID", t: "use", req: "Power Cell" },
                state.flags.power ? { l: "ACCESS_VAULT", t: "game", g: "keypad" } : null
            ].filter(Boolean)
        },
        scrubbers: {
            name: "OXYGEN_SCRUBBERS",
            desc: () => "A heavy maintenance kit lies here. Fragment noted: '88'.",
            acts: () => [{ l: "TAKE_POWER_CELL", t: "item", i: "Power Cell", frag: ["p2", "88"] }, { l: "RETURN", t: "move", d: "hub" }]
        },
        lab: {
            name: "BIO-HAZARD_LAB",
            desc: () => state.flags.gas ? "Gas purged. Frag: '04'." : "Toxic gas leak detected.",
            acts: () => [{ l: "PURGE_GAS", t: "game", g: "reaction" }, { l: "RETURN", t: "move", d: "hub" }]
        },
        server: {
            name: "SERVER_CORE",
            desc: () => state.flags.server ? "Hacked. Frag: '2026'." : "Firewall active.",
            acts: () => [{ l: "HACK_MEMORY", t: "game", g: "memory" }, { l: "RETURN", t: "move", d: "hub" }]
        }
    },
    2: {
        hangar: {
            name: "EXTERIOR_HANGAR",
            desc: () => state.flags.rover ? "Rover Ready. Exit North." : "Outside air is thin. A Rover sits empty. Security Office East.",
            acts: () => [
                { l: "GO_OFFICE", t: "move", d: "office" },
                state.flags.rover ? { l: "DRIVE_AWAY", t: "win" } : { l: "INSTALL_FUSION_CORE", t: "use", req: "Fusion Core" }
            ].filter(Boolean)
        },
        office: {
            name: "SECURITY_OFFICE",
            desc: () => "Arcade terminals are flickering.",
            acts: () => [
                { l: "TERMINAL_SNAKE", t: "game", g: "snake" },
                { l: "TERMINAL_GALAGA", t: "game", g: "galaga" },
                { l: "RETURN", t: "move", d: "hangar" }
            ]
        }
    }
};

function render() {
    const r = worlds[state.level][state.room];
    document.getElementById('room-name').innerText = r.name;
    document.getElementById('room-desc').innerText = r.desc();
    const zone = document.getElementById('interaction-zone');
    zone.innerHTML = '';
    r.acts().forEach(a => {
        const b = document.createElement('button');
        b.className = 'btn'; b.innerText = `[ ${a.l} ]`;
        b.onclick = () => handle(a);
        zone.appendChild(b);
    });
}

function handle(a) {
    if (a.t === 'move') { state.room = a.d; render(); }
    else if (a.t === 'item') { 
        if(!state.inv.includes(a.i)) { 
            state.inv.push(a.i); log(`RECOVERED: ${a.i}`); 
            if(a.frag) { state.fragments[a.frag[0]] = a.frag[1]; updateHUD(); }
            updateInv(); 
        }
    }
    else if (a.t === 'use') {
        if(state.inv.includes(a.req)) { 
            if(a.req === "Power Cell") state.flags.power = true; 
            if(a.req === "Fusion Core") state.flags.rover = true;
            render(); log("SYSTEM_UPDATED");
        } else log("ERROR: MISSING COMPONENT", true);
    }
    else if (a.t === 'game') launchGame(a.g);
    else if (a.t === 'win') { document.body.innerHTML = "<h1>ESCAPE SUCCESSFUL</h1>"; }
}

let gameInterval;
function launchGame(g) {
    const m = document.getElementById('modal-overlay');
    const s = document.getElementById('arcade-screen');
    const d = document.getElementById('modal-desc');
    m.classList.remove('hidden');
    clearInterval(gameInterval);

    if (g === 'snake') {
        d.innerText = "USE ARROWS TO EAT 5 DATA-BITS";
        startSnake(() => { state.inv.push("Fusion Core"); updateInv(); m.classList.add('hidden'); log("CORE_ACQUIRED"); });
    } else if (g === 'galaga') {
        d.innerText = "ARROWS TO MOVE, SPACE TO SHOOT FIREWALLS";
        startGalaga(() => { state.flags.rover = true; m.classList.add('hidden'); log("ROVER_UNLOCKED"); render(); });
    } else if (g === 'keypad') {
        let code = prompt("ENTER OVERRIDE:");
        if (code === "04882026") {
            state.level = 2; state.room = 'hangar'; 
            document.body.classList.add('level-2');
            m.classList.add('hidden'); render(); log("PROTOCOL_EXODUS_INITIATED");
        } else { m.classList.add('hidden'); log("ACCESS_DENIED", true); }
    } else {
        // Level 1 logic
        if(g === 'reaction') {
            state.flags.gas = true; state.fragments.p1 = "04";
        } else if(g === 'memory') {
            state.flags.server = true; state.fragments.p3 = "2026";
        }
        updateHUD(); m.classList.add('hidden'); render(); log("TASK_COMPLETE");
    }
}

function startSnake(cb) {
    const ctx = document.getElementById('arcade-screen').getContext('2d');
    let s = [{x:10, y:10}], f = {x:5, y:5}, d = {x:1, y:0}, sc = 0;
    gameInterval = setInterval(() => {
        let h = {x: s[0].x + d.x, y: s[0].y + d.y};
        if(h.x<0||h.x>19||h.y<0||h.y>14) h = {x: (h.x+20)%20, y: (h.y+15)%15};
        s.unshift(h);
        if(h.x === f.x && h.y === f.y) { sc++; f = {x:Math.floor(Math.random()*19), y:Math.floor(Math.random()*14)}; }
        else s.pop();
        if(sc>=5) { clearInterval(gameInterval); cb(); }
        ctx.fillStyle = "black"; ctx.fillRect(0,0,400,300);
        ctx.fillStyle = "lime"; s.forEach(p => ctx.fillRect(p.x*20, p.y*20, 18, 18));
        ctx.fillStyle = "red"; ctx.fillRect(f.x*20, f.y*20, 18, 18);
    }, 100);
    window.onkeydown = e => {
        if(e.key === "ArrowUp" && d.y !== 1) d = {x:0, y:-1};
        if(e.key === "ArrowDown" && d.y !== -1) d = {x:0, y:1};
        if(e.key === "ArrowLeft" && d.x !== 1) d = {x:-1, y:0};
        if(e.key === "ArrowRight" && d.x !== -1) d = {x:1, y:0};
    };
}

function startGalaga(cb) {
    const canvas = document.getElementById('arcade-screen');
    const ctx = canvas.getContext('2d');
    
    // Game State
    let px = 180;
    let bullets = [];
    let enemies = [
        {x: 50, y: 30, d: 1}, {x: 120, y: 30, d: 1}, 
        {x: 190, y: 30, d: 1}, {x: 260, y: 30, d: 1}, {x: 330, y: 30, d: 1}
    ];
    let keys = {}; // Track multiple key presses

    // Keyboard Listeners
    const downHandler = (e) => { keys[e.key] = true; if(e.key === " ") e.preventDefault(); };
    const upHandler = (e) => { keys[e.key] = false; };
    window.addEventListener("keydown", downHandler);
    window.addEventListener("keyup", upHandler);

    gameInterval = setInterval(() => {
        // 1. Clear Canvas
        ctx.fillStyle = "black";
        ctx.fillRect(0, 0, 400, 300);

        // 2. Handle Player Movement
        if (keys["ArrowLeft"] && px > 0) px -= 5;
        if (keys["ArrowRight"] && px < 360) px += 5;
        if (keys[" "]) {
            // Fire limit: only 3 bullets on screen at once
            if (bullets.length < 3 && (!bullets.length || bullets[bullets.length-1].y < 230)) {
                bullets.push({x: px + 18, y: 260});
            }
        }

        // 3. Update & Draw Bullets
        ctx.fillStyle = "white";
        for (let i = bullets.length - 1; i >= 0; i--) {
            bullets[i].y -= 7;
            ctx.fillRect(bullets[i].x, bullets[i].y, 4, 10);

            // Hit Detection
            enemies.forEach((en, ei) => {
                if (bullets[i] && 
                    bullets[i].x > en.x && bullets[i].x < en.x + 30 &&
                    bullets[i].y > en.y && bullets[i].y < en.y + 20) {
                    enemies.splice(ei, 1);
                    bullets.splice(i, 1);
                }
            });

            // Remove off-screen bullets
            if (bullets[i] && bullets[i].y < 0) bullets.splice(i, 1);
        }

        // 4. Update & Draw Enemies (They Move!)
        ctx.fillStyle = "red";
        enemies.forEach(en => {
            en.x += en.d * 2;
            if (en.x > 370 || en.x < 0) en.d *= -1; // Bounce
            
            // Draw "Alien" shape
            ctx.fillRect(en.x, en.y, 30, 20);
            ctx.fillRect(en.x + 10, en.y + 20, 10, 5); // Little alien foot
        });

        // 5. Draw Player (Tank)
        ctx.fillStyle = varColor('--neon');
        ctx.fillRect(px, 270, 40, 15);
        ctx.fillRect(px + 15, 260, 10, 10);

        // 6. Win Condition
        if (enemies.length === 0) {
            clearInterval(gameInterval);
            window.removeEventListener("keydown", downHandler);
            window.removeEventListener("keyup", upHandler);
            cb();
        }
    }, 1000 / 60); // Locked 60fps
}

// Helper to get CSS neon color dynamically
function varColor(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
}

function log(m, e=false) {
    const d = document.createElement('div'); if(e) d.style.color = "var(--alert)";
    d.innerText = `> ${m}`; document.getElementById('logs').prepend(d);
}
function updateInv() { document.getElementById('inv-list').innerHTML = state.inv.map(i => `<li>>> ${i}</li>`).join(''); }
function updateHUD() {
    if(state.fragments.p1) { document.getElementById('frag-1').innerText = state.fragments.p1; document.getElementById('frag-1').classList.add('unlocked'); }
    if(state.fragments.p2) { document.getElementById('frag-2').innerText = state.fragments.p2; document.getElementById('frag-2').classList.add('unlocked'); }
    if(state.fragments.p3) { document.getElementById('frag-3').innerText = state.fragments.p3; document.getElementById('frag-3').classList.add('unlocked'); }
}

render();