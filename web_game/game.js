const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const speedDisplay = document.getElementById('speedDisplay');
const scoreDisplay = document.getElementById('scoreDisplay');
const highscoreDisplay = document.getElementById('highscoreDisplay');
const upgradeBtn = document.getElementById('upgradeBtn');

// Telegram WebApp Initialization
let tg = null;
let highscore = 0;
let currentScore = 0;

if (window.Telegram && window.Telegram.WebApp) {
    tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();

    // Show upgrade button if in telegram
    upgradeBtn.style.display = 'block';

    // Load Highscore
    if (tg.isVersionAtLeast && tg.isVersionAtLeast("6.9")) {
        tg.CloudStorage.getItem('highscore', (err, value) => {
            if (!err && value) {
                highscore = parseInt(value, 10);
                highscoreDisplay.textContent = highscore;
            }
        });
    }
}

let saveTimeout = null;
function saveHighscore() {
    if (currentScore > highscore) {
        highscore = Math.floor(currentScore);
        highscoreDisplay.textContent = highscore;

        // Debounce cloud save to avoid spamming the API
        if (saveTimeout) {
            clearTimeout(saveTimeout);
        }

        saveTimeout = setTimeout(() => {
            if (tg && tg.isVersionAtLeast && tg.isVersionAtLeast("6.9")) {
                tg.CloudStorage.setItem('highscore', highscore.toString(), (err, success) => {
                    if (err) console.error("Error saving highscore", err);
                });
            }
        }, 1000);
    }
}

upgradeBtn.addEventListener('click', () => {
    if (car.isUpgraded) return;

    if (tg) {
        tg.showConfirm("Pay 10 Stars to upgrade to a faster car?", (confirmed) => {
            if (confirmed) {
                // Simulate successful purchase
                upgradeVehicle();
            }
        });
    } else {
        // Fallback for non-telegram env
        if (confirm("Pay 10 Stars to upgrade to a faster car?")) {
            upgradeVehicle();
        }
    }
});

function upgradeVehicle() {
    car.isUpgraded = true;
    car.sprite = 'car_blue_1.png';
    car.maxSpeed = 900;
    car.acceleration = 600;
    upgradeBtn.style.display = 'none';
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const spritesheets = {
    tiles: {},
    vehicles: {},
    objects: {}
};
const images = {};

let assetsLoaded = 0;
const totalAssets = 6; // 3 XMLs, 3 PNGs

function checkLoadComplete() {
    assetsLoaded++;
    if (assetsLoaded === totalAssets) {
        generateTrack();
        requestAnimationFrame(gameLoop);
    }
}

async function loadXML(url, type) {
    const response = await fetch(url);
    const text = await response.text();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, "text/xml");

    const subTextures = xmlDoc.getElementsByTagName('SubTexture');
    for (let i = 0; i < subTextures.length; i++) {
        const node = subTextures[i];
        spritesheets[type][node.getAttribute('name')] = {
            x: parseInt(node.getAttribute('x')),
            y: parseInt(node.getAttribute('y')),
            w: parseInt(node.getAttribute('width')),
            h: parseInt(node.getAttribute('height'))
        };
    }
    checkLoadComplete();
}

function loadImage(url, name) {
    const img = new Image();
    img.onload = () => {
        images[name] = img;
        checkLoadComplete();
    };
    img.src = url;
}

// Load assets
loadImage('Spritesheets/spritesheet_tiles.png', 'tiles');
loadImage('Spritesheets/spritesheet_vehicles.png', 'vehicles');
loadImage('Spritesheets/spritesheet_objects.png', 'objects');

loadXML('Spritesheets/spritesheet_tiles.xml', 'tiles');
loadXML('Spritesheets/spritesheet_vehicles.xml', 'vehicles');
loadXML('Spritesheets/spritesheet_objects.xml', 'objects');

// Game state
const car = {
    x: 400,
    y: 300,
    angle: 0,
    speed: 0,
    maxSpeed: 600,
    acceleration: 400,
    friction: 200,
    turnSpeed: 3,
    sprite: 'motorcycle_red.png',
    isUpgraded: false
};

const keys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false
};

window.addEventListener('keydown', e => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = true;
});
window.addEventListener('keyup', e => {
    if (keys.hasOwnProperty(e.key)) keys[e.key] = false;
});

// Touch controls for mobile
window.addEventListener('touchstart', e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.clientX < window.innerWidth / 2) {
            keys.ArrowLeft = true;
        } else {
            keys.ArrowRight = true;
        }
        keys.ArrowUp = true; // Auto accelerate on touch
    }
});

window.addEventListener('touchend', e => {
    for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (touch.clientX < window.innerWidth / 2) {
            keys.ArrowLeft = false;
        } else {
            keys.ArrowRight = false;
        }
    }
    if (e.touches.length === 0) {
        keys.ArrowUp = false;
    }
});

const tileSize = 128;
const trackWidth = 20;
const camera = { x: 0, y: 0 };

function generateTrack() {
    // Generate track dynamically in draw() instead of statically
}

let lastTime = performance.now();

function update(dt) {
    if (keys.ArrowUp) {
        car.speed += car.acceleration * dt;
    } else if (keys.ArrowDown) {
        car.speed -= car.acceleration * dt;
    } else {
        if (car.speed > 0) {
            car.speed = Math.max(0, car.speed - car.friction * dt);
        } else if (car.speed < 0) {
            car.speed = Math.min(0, car.speed + car.friction * dt);
        }
    }

    if (car.speed > car.maxSpeed) car.speed = car.maxSpeed;
    if (car.speed < -car.maxSpeed / 2) car.speed = -car.maxSpeed / 2;

    // Direction always goes to the top (angle is 0)
    car.angle = 0;

    // Steering only moves left and right on the X axis, constrained to the road
    if (car.speed !== 0) {
        const turnDir = car.speed > 0 ? 1 : -1;
        // Turn speed now dictates horizontal translation speed rather than angle
        const sidewaysSpeed = 400 * dt;
        if (keys.ArrowLeft) car.x -= sidewaysSpeed;
        if (keys.ArrowRight) car.x += sidewaysSpeed;
    }

    // Move forward (decrease Y)
    car.y -= car.speed * dt;

    // Update score based on distance travelled up (negative Y)
    currentScore = Math.max(0, Math.floor((300 - car.y) / 10));
    scoreDisplay.textContent = currentScore;
    saveHighscore();

    camera.x = car.x - canvas.width / 2;
    camera.y = car.y - canvas.height / 2;

    speedDisplay.textContent = Math.floor(Math.abs(car.speed));
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    // Draw endless track
    // Calculate visible range based on camera y
    const startY = Math.floor(camera.y / tileSize);
    const endY = startY + Math.ceil(canvas.height / tileSize) + 1;

    for (let y = startY; y < endY; y++) {
        for (let x = 0; x < trackWidth; x++) {
            let tileName = 'land_grass01.png';
            if (x >= 4 && x <= 14) {
                tileName = 'road_asphalt01.png';
            }
            const tileData = spritesheets.tiles[tileName];
            if (tileData && images.tiles) {
                ctx.drawImage(
                    images.tiles,
                    tileData.x, tileData.y, tileData.w, tileData.h,
                    x * tileSize, y * tileSize, tileSize, tileSize
                );
            }
        }
    }

    // Draw car
    const carData = spritesheets.vehicles[car.sprite];
    if (carData && images.vehicles) {
        ctx.save();
        ctx.translate(car.x, car.y);
        ctx.rotate(car.angle);
        ctx.drawImage(
            images.vehicles,
            carData.x, carData.y, carData.w, carData.h,
            -carData.w / 2, -carData.h / 2, carData.w, carData.h
        );
        ctx.restore();
    }

    ctx.restore();
}

function gameLoop(time) {
    const dt = (time - lastTime) / 1000;
    lastTime = time;

    // cap dt to prevent huge jumps if tab was inactive
    update(Math.min(dt, 0.1));
    draw();

    requestAnimationFrame(gameLoop);
}
