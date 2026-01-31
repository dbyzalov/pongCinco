// ===== Canvas Setup =====
const canvas = document.getElementById('pong-canvas');
const ctx = canvas.getContext('2d');

// Update controls text
document.addEventListener('DOMContentLoaded', () => {
    const controlsInfo = document.querySelector('.controls-info');
    if (controlsInfo) {
        controlsInfo.innerHTML = '<p>🎮 滑动手指移动球拍 • 点击屏幕开始/暂停</p>';
    }
});

// Set canvas dimensions
const setCanvasSize = () => {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    // Reposition objects to stay within new bounds
    if (typeof playerPaddle !== 'undefined') {
        playerPaddle.y = (canvas.height - playerPaddle.height) / 2;
        computerPaddle.x = canvas.width - 30 - PADDLE_WIDTH;
        computerPaddle.y = (canvas.height - computerPaddle.height) / 2;
        ball.reset();
    }
};
setCanvasSize();
window.addEventListener('resize', setCanvasSize);

// ===== Game Constants =====
const PADDLE_WIDTH = 12;
const PADDLE_HEIGHT = 100;
const BALL_SIZE = 12;
const PADDLE_SPEED = 8.0;
const INITIAL_BALL_SPEED = 6.0;
const MAX_BALL_SPEED = 16.0;
const WINNING_SCORE = 11;

// ===== Color Palette =====
const COLORS = {
    green: '#006847',
    red: '#CE1126',
    gold: '#FFD700',
    yellow: '#FFC700',
    turquoise: '#00D4AA',
    pink: '#FF69B4',
    orange: '#FF6B35',
    purple: '#9B59B6',
    white: '#FFFFFF'
};

let gameState = {
    running: false,
    paused: false,
    winner: null,
    fireworks: [],
    sparkles: [],
    celebrationMessage: null,
    scoreOverlay: null,
    scoreOverlayOpacity: 0,
    screenShake: 0
};

// ===== Paddle Class =====
class Paddle {
    constructor(x, isPlayer = false) {
        this.width = PADDLE_WIDTH;
        this.height = PADDLE_HEIGHT;
        this.x = x;
        this.y = (canvas.height - this.height) / 2;
        this.speed = PADDLE_SPEED;
        this.isPlayer = isPlayer;
        this.dy = 0;
        this.color = isPlayer ? COLORS.green : COLORS.red;
        this.trailParticles = [];
    }

    update() {
        // Move paddle
        this.y += this.dy;

        // Keep paddle within bounds
        if (this.y < 0) this.y = 0;
        if (this.y + this.height > canvas.height) {
            this.y = canvas.height - this.height;
        }

        // Add trail particles
        if (this.dy !== 0) {
            this.trailParticles.push({
                x: this.x + this.width / 2,
                y: this.y + this.height / 2,
                opacity: 0.6,
                color: this.color
            });
        }

        // Update trail particles
        this.trailParticles = this.trailParticles.filter(p => {
            p.opacity -= 0.02;
            return p.opacity > 0;
        });
    }

    draw() {
        // Draw trail
        this.trailParticles.forEach(particle => {
            ctx.save();
            ctx.globalAlpha = particle.opacity;
            ctx.fillStyle = particle.color;
            ctx.fillRect(particle.x - 5, particle.y - 5, 10, 10);
            ctx.restore();
        });

        // Draw paddle with gradient
        const gradient = ctx.createLinearGradient(this.x, 0, this.x + this.width, 0);
        gradient.addColorStop(0, this.color);
        gradient.addColorStop(1, this.isPlayer ? COLORS.turquoise : COLORS.orange);

        ctx.fillStyle = gradient;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.shadowBlur = 0;

        // Add stripe details
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(this.x + 3, this.y + 10, this.width - 6, 3);
        ctx.fillRect(this.x + 3, this.y + this.height - 13, this.width - 6, 3);
    }
}

// ===== Ball Class =====
class Ball {
    constructor() {
        this.size = BALL_SIZE;
        this.reset();
        this.particles = [];
        this.speedIncrease = 0.25;
        this.image = new Image();
        this.image.src = 'sombrero_ball.png';
        this.imageLoaded = false;
        this.image.onload = () => { this.imageLoaded = true; };
    }

    reset() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;

        // Random angle between -45 and 45 degrees
        const angle = (Math.random() * 60 - 30) * Math.PI / 180;
        const direction = Math.random() < 0.5 ? 1 : -1;

        this.dx = Math.cos(angle) * INITIAL_BALL_SPEED * direction;
        this.dy = Math.sin(angle) * INITIAL_BALL_SPEED;

        this.color = COLORS.yellow;
    }

    update() {
        // Move ball
        this.x += this.dx;
        this.y += this.dy;

        // Add trail particles
        this.particles.push({
            x: this.x,
            y: this.y,
            opacity: 1,
            size: this.size
        });

        // Update particles
        this.particles = this.particles.filter(p => {
            p.opacity -= 0.05;
            return p.opacity > 0;
        });

        // Bounce off top and bottom with position correction
        if (this.y - this.size / 2 <= 0) {
            this.y = this.size / 2; // Correct position
            this.dy = Math.abs(this.dy); // Ensure it bounces down
            // Ensure minimum velocity
            if (Math.abs(this.dy) < 2) this.dy = this.dy > 0 ? 2 : -2;
            this.createBounceEffect();
            playSound('wall');
        } else if (this.y + this.size / 2 >= canvas.height) {
            this.y = canvas.height - this.size / 2; // Correct position
            this.dy = -Math.abs(this.dy); // Ensure it bounces up
            // Ensure minimum velocity
            if (Math.abs(this.dy) < 2) this.dy = this.dy > 0 ? 2 : -2;
            this.createBounceEffect();
            playSound('wall');
        }

        // Check for score (ball goes off left or right)
        if (this.x - this.size / 2 <= 0) {
            score.computer++;
            updateScore();
            createSparkles(canvas.width - 50, canvas.height / 2, 20);
            playSound('computerScore'); // Tragic music
            showScoreOverlay('loss');
            this.reset();
            checkWinner();
        } else if (this.x + this.size / 2 >= canvas.width) {
            score.player++;
            updateScore();
            createSparkles(50, canvas.height / 2, 20);
            // Create mini firework burst
            createFirework(50, canvas.height / 2);
            playSound('playerScore'); // Celebratory music
            showScoreOverlay('win');
            this.reset();
            checkWinner();
        }
    }

    draw() {
        // Draw trail
        this.particles.forEach(particle => {
            ctx.save();
            ctx.globalAlpha = particle.opacity * 0.5;
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(particle.x, particle.y, particle.size / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        });

        // Draw sombrero ball
        ctx.save();

        if (this.imageLoaded) {
            // Draw the sombrero character image
            const imgSize = this.size * 3;

            // Draw a circular background that matches the canvas gradient to blend better
            const bgGradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, imgSize / 2);
            bgGradient.addColorStop(0, 'rgba(15, 52, 96, 0.9)');
            bgGradient.addColorStop(1, 'rgba(15, 52, 96, 0)');
            ctx.fillStyle = bgGradient;
            ctx.beginPath();
            ctx.arc(this.x, this.y, imgSize / 2, 0, Math.PI * 2);
            ctx.fill();

            // Draw the image WITHOUT glow to prevent square artifact
            ctx.drawImage(this.image, this.x - imgSize / 2, this.y - imgSize / 2, imgSize, imgSize);
        } else {
            // Fallback to gradient ball while loading
            const gradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size);
            gradient.addColorStop(0, COLORS.white);
            gradient.addColorStop(0.5, this.color);
            gradient.addColorStop(1, COLORS.orange);
            ctx.fillStyle = gradient;
            ctx.shadowBlur = 20;
            ctx.shadowColor = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size / 2, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    checkCollision(paddle) {
        // Simple AABB collision detection
        if (this.x - this.size / 2 < paddle.x + paddle.width &&
            this.x + this.size / 2 > paddle.x &&
            this.y - this.size / 2 < paddle.y + paddle.height &&
            this.y + this.size / 2 > paddle.y) {

            // Calculate hit position (-1 to 1)
            const hitPos = ((this.y - paddle.y) / paddle.height) * 2 - 1;

            // Adjust angle based on where ball hits paddle
            const angle = hitPos * 45 * Math.PI / 180;
            const speed = Math.min(Math.sqrt(this.dx * this.dx + this.dy * this.dy) + this.speedIncrease, MAX_BALL_SPEED);

            this.dx = Math.cos(angle) * speed * (this.dx > 0 ? -1 : 1);
            this.dy = Math.sin(angle) * speed;

            // Ensure minimum velocity on both axes
            if (Math.abs(this.dx) < 2) this.dx = this.dx > 0 ? 2 : -2;
            if (Math.abs(this.dy) < 2) this.dy = this.dy > 0 ? 2 : -2;

            // Move ball outside of paddle to prevent stuck ball
            if (paddle.isPlayer) {
                this.x = paddle.x + paddle.width + this.size / 2;
            } else {
                this.x = paddle.x - this.size / 2;
            }

            this.createBounceEffect();
            createSparkles(this.x, this.y, 15);
            playSound('paddle');

            return true;
        }
        return false;
    }

    createBounceEffect() {
        // Create particle explosion effect
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 * i) / 8;
            this.particles.push({
                x: this.x + Math.cos(angle) * 10,
                y: this.y + Math.sin(angle) * 10,
                opacity: 1,
                size: this.size / 2
            });
        }
    }
}

// ===== Game Objects =====
const playerPaddle = new Paddle(30, true);
const computerPaddle = new Paddle(canvas.width - 30 - PADDLE_WIDTH, false);
const ball = new Ball();

const score = {
    player: 0,
    computer: 0
};

// ===== AI Logic =====
function updateComputerPaddle() {
    const paddleCenter = computerPaddle.y + computerPaddle.height / 2;
    const ballY = ball.y;

    // AI difficulty - only move if ball is moving towards computer
    if (ball.dx > 0) {
        // Add some randomness to make AI not perfect
        const aiError = (Math.random() - 0.5) * 20;
        const targetY = ballY + aiError;

        if (paddleCenter < targetY - 10) {
            computerPaddle.dy = computerPaddle.speed * 0.85; // Slightly slower than player
        } else if (paddleCenter > targetY + 10) {
            computerPaddle.dy = -computerPaddle.speed * 0.85;
        } else {
            computerPaddle.dy = 0;
        }
    } else {
        // Return to center when ball is not coming
        const centerY = canvas.height / 2;
        if (paddleCenter < centerY - 5) {
            computerPaddle.dy = computerPaddle.speed * 0.3;
        } else if (paddleCenter > centerY + 5) {
            computerPaddle.dy = -computerPaddle.speed * 0.3;
        } else {
            computerPaddle.dy = 0;
        }
    }
}

// ===== Input Handling =====
const keys = {};

// Touch state
let touchY = null;

// Use canvas for touch events to avoid scrolling issues
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleY = canvas.height / rect.height;
    touchY = (touch.clientY - rect.top) * scaleY;

    // Handle game start/pause on tap
    if (!gameState.running && !gameState.winner) {
        startGame();
    } else if (gameState.winner) {
        resetGame();
        startGame();
    } else if (gameState.running) {
        // Simple tap logic for pause - if the tap is anywhere but the touchY move logic would handle it
        // We'll use a simple threshold or just trigger on start
    }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleY = canvas.height / rect.height;
    touchY = (touch.clientY - rect.top) * scaleY;

    // Move paddle directly based on touch
    playerPaddle.y = touchY - playerPaddle.height / 2;
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    touchY = null;
}, { passive: false });

// Also support clicking for desktop/tablet touch simulation
canvas.addEventListener('mousedown', (e) => {
    if (!gameState.running && !gameState.winner) {
        startGame();
    } else if (gameState.winner) {
        resetGame();
        startGame();
    } else if (gameState.running) {
        togglePause();
    }
});

window.addEventListener('keydown', (e) => {
    keys[e.key] = true;

    // Prevent default scrolling for arrow keys
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
    }

    if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (!gameState.running && !gameState.winner) {
            startGame();
        } else if (gameState.winner) {
            resetGame();
            startGame(); // Auto-start after reset
        }
    }

    // Pause functionality
    if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (gameState.running) {
            togglePause();
        }
    }
});

window.addEventListener('keyup', (e) => {
    // Prevent default for arrow keys on keyup too
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
    }
    keys[e.key] = false;
});

function updatePlayerPaddle() {
    // Only use keyboard if touch is not active
    if (touchY === null) {
        if (keys['ArrowUp']) {
            playerPaddle.dy = -playerPaddle.speed;
        } else if (keys['ArrowDown']) {
            playerPaddle.dy = playerPaddle.speed;
        } else {
            playerPaddle.dy = 0;
        }
    } else {
        // Paddle position is updated directly in touchmove
        playerPaddle.dy = 0;
    }
}

// ===== Score Management =====
function updateScore() {
    document.getElementById('player-score').textContent = score.player;
    document.getElementById('computer-score').textContent = score.computer;
}

function checkWinner() {
    if (score.player >= WINNING_SCORE) {
        gameState.winner = 'player';
        gameState.celebrationMessage = '¡VICTORIA! 🎊';
        // Create multiple fireworks
        for (let i = 0; i < 5; i++) {
            setTimeout(() => {
                const x = Math.random() * canvas.width;
                const y = Math.random() * canvas.height * 0.7;
                createFirework(x, y);
            }, i * 200);
        }
        endGame('你赢了！🎉🎉🎉');
    } else if (score.computer >= WINNING_SCORE) {
        gameState.winner = 'computer';
        gameState.celebrationMessage = 'Game Over';
        endGame('电脑赢了 😔');
    }
}

// ===== Game Control =====
function togglePause() {
    gameState.paused = !gameState.paused;
    if (gameState.paused) {
        document.getElementById('game-status').innerHTML =
            '<p>⏸️ 已暂停</p><p>点击屏幕继续</p>';
    } else {
        document.getElementById('game-status').innerHTML = '<p>游戏进行中！🎮</p>';
    }
}

function startGame() {
    gameState.running = true;
    gameState.paused = false;
    gameState.winner = null;
    document.getElementById('game-status').innerHTML = '<p>游戏进行中！🎮</p>';
}

function endGame(message) {
    gameState.running = false;
    document.getElementById('game-status').innerHTML =
        `<p>${message}</p><p>点击屏幕重新开始</p>`;
}

function resetGame() {
    score.player = 0;
    score.computer = 0;
    updateScore();
    gameState.winner = null;
    gameState.running = false;
    gameState.paused = false;
    gameState.fireworks = [];
    gameState.sparkles = [];
    gameState.celebrationMessage = null;
    ball.reset();
    playerPaddle.y = (canvas.height - playerPaddle.height) / 2;
    playerPaddle.dy = 0;
    computerPaddle.y = (canvas.height - computerPaddle.height) / 2;
    computerPaddle.dy = 0;
    document.getElementById('game-status').innerHTML =
        '<p>点击屏幕开始</p>';
}

// ===== Sound Effects (Festive & Exciting!) =====
const audioContext = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
    const now = audioContext.currentTime;

    switch (type) {
        case 'paddle':
            // Exciting ascending chord
            playTone(400, now, 0.08, 0.3);
            playTone(500, now + 0.02, 0.08, 0.2);
            playTone(600, now + 0.04, 0.08, 0.15);
            break;

        case 'wall':
            // Bouncy boing sound
            const wallOsc = audioContext.createOscillator();
            const wallGain = audioContext.createGain();
            wallOsc.connect(wallGain);
            wallGain.connect(audioContext.destination);

            wallOsc.frequency.setValueAtTime(600, now);
            wallOsc.frequency.exponentialRampToValueAtTime(200, now + 0.15);
            wallGain.gain.setValueAtTime(0.3, now);
            wallGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

            wallOsc.start(now);
            wallOsc.stop(now + 0.15);
            break;

        case 'playerScore':
            // Celebratory mariachi-style ascending melody
            const happyMelody = [
                { freq: 523, time: 0, duration: 0.12 },      // C5
                { freq: 659, time: 0.12, duration: 0.12 },   // E5
                { freq: 784, time: 0.24, duration: 0.12 },   // G5
                { freq: 1047, time: 0.36, duration: 0.2 },   // C6
                { freq: 880, time: 0.56, duration: 0.1 },    // A5
                { freq: 1047, time: 0.66, duration: 0.3 }    // C6 (held)
            ];

            happyMelody.forEach(note => {
                playTone(note.freq, now + note.time, note.duration, 0.3);
            });
            break;

        case 'computerScore':
            // Tragic descending melody (like sad trombone)
            const sadMelody = [
                { freq: 659, time: 0, duration: 0.25 },      // E5
                { freq: 587, time: 0.25, duration: 0.25 },   // D5
                { freq: 523, time: 0.5, duration: 0.25 },    // C5
                { freq: 392, time: 0.75, duration: 0.5 }     // G4 (long and sad)
            ];

            sadMelody.forEach(note => {
                playTone(note.freq, now + note.time, note.duration, 0.25, 'triangle'); // Triangle wave sounds sadder
            });
            break;
    }
}

function playTone(frequency, startTime, duration, volume = 0.2, waveType = 'sine') {
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();

    osc.connect(gain);
    gain.connect(audioContext.destination);

    osc.frequency.value = frequency;
    osc.type = waveType;

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.01, startTime + duration);

    osc.start(startTime);
    osc.stop(startTime + duration);
}

// ===== Fireworks System =====
class Firework {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.particles = [];
        const colors = [COLORS.red, COLORS.green, COLORS.yellow, COLORS.pink, COLORS.turquoise, COLORS.orange, COLORS.purple];
        const particleCount = 30 + Math.random() * 20;

        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const velocity = 2 + Math.random() * 3;
            this.particles.push({
                x: x,
                y: y,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: 2 + Math.random() * 3,
                opacity: 1,
                decay: 0.015 + Math.random() * 0.01
            });
        }
    }

    update() {
        let allDead = true;
        this.particles.forEach(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.1; // Gravity
            p.opacity -= p.decay;
            if (p.opacity > 0) allDead = false;
        });
        return !allDead;
    }

    draw() {
        this.particles.forEach(p => {
            if (p.opacity > 0) {
                ctx.save();
                ctx.globalAlpha = p.opacity;
                ctx.fillStyle = p.color;
                ctx.shadowBlur = 10;
                ctx.shadowColor = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        });
    }
}

function createFirework(x, y) {
    gameState.fireworks.push(new Firework(x, y));
}

function updateFireworks() {
    gameState.fireworks = gameState.fireworks.filter(fw => fw.update());
}

function drawFireworks() {
    gameState.fireworks.forEach(fw => fw.draw());
}

// ===== Sparkle Effects =====
function createSparkles(x, y, count = 10) {
    const colors = [COLORS.yellow, COLORS.gold, COLORS.pink, COLORS.turquoise];
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 1 + Math.random() * 2;
        gameState.sparkles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * velocity,
            vy: Math.sin(angle) * velocity,
            color: colors[Math.floor(Math.random() * colors.length)],
            size: 2 + Math.random() * 2,
            opacity: 1,
            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.3
        });
    }
}

function updateSparkles() {
    gameState.sparkles = gameState.sparkles.filter(s => {
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.98;
        s.vy *= 0.98;
        s.rotation += s.rotationSpeed;
        s.opacity -= 0.02;
        return s.opacity > 0;
    });
}

function drawSparkles() {
    gameState.sparkles.forEach(s => {
        ctx.save();
        ctx.globalAlpha = s.opacity;
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);

        // Draw star shape
        ctx.fillStyle = s.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = s.color;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const angle = (i * 4 * Math.PI) / 5;
            const radius = i % 2 === 0 ? s.size : s.size / 2;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    });
}

// ===== Draw Functions =====
function drawCenterLine() {
    // Rainbow animated center line
    const time = Date.now() / 1000;
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    const hue1 = (time * 50) % 360;
    const hue2 = (time * 50 + 120) % 360;
    const hue3 = (time * 50 + 240) % 360;

    gradient.addColorStop(0, `hsla(${hue1}, 80%, 60%, 0.5)`);
    gradient.addColorStop(0.5, `hsla(${hue2}, 80%, 60%, 0.5)`);
    gradient.addColorStop(1, `hsla(${hue3}, 80%, 60%, 0.5)`);

    ctx.strokeStyle = gradient;
    ctx.lineWidth = 4;
    ctx.shadowBlur = 15;
    ctx.shadowColor = `hsla(${hue1}, 80%, 60%, 0.8)`;
    ctx.setLineDash([15, 15]);
    ctx.lineDashOffset = -(time * 30) % 30;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
}

function drawConfetti() {
    if (!gameState.winner) return;

    const time = Date.now() / 1000;
    const colors = [COLORS.red, COLORS.green, COLORS.yellow, COLORS.pink, COLORS.turquoise, COLORS.orange, COLORS.purple];

    for (let i = 0; i < 80; i++) {
        const x = (Math.sin(time * 0.8 + i * 0.5) * 0.5 + 0.5) * canvas.width;
        const y = ((time * 80 + i * 15) % (canvas.height + 50));
        const color = colors[i % colors.length];
        const size = 4 + (i % 3) * 2;
        const rotation = time * 2 + i;

        ctx.save();
        ctx.globalAlpha = 0.9;
        ctx.translate(x, y);
        ctx.rotate(rotation);

        // Different shapes
        const shape = i % 4;
        ctx.fillStyle = color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = color;

        if (shape === 0) {
            // Rectangle
            ctx.fillRect(-size, -size, size * 2, size * 2);
        } else if (shape === 1) {
            // Circle
            ctx.beginPath();
            ctx.arc(0, 0, size, 0, Math.PI * 2);
            ctx.fill();
        } else if (shape === 2) {
            // Triangle
            ctx.beginPath();
            ctx.moveTo(0, -size);
            ctx.lineTo(size, size);
            ctx.lineTo(-size, size);
            ctx.closePath();
            ctx.fill();
        } else {
            // Star
            ctx.beginPath();
            for (let j = 0; j < 5; j++) {
                const angle = (j * 4 * Math.PI) / 5;
                const radius = j % 2 === 0 ? size : size / 2;
                const px = Math.cos(angle) * radius;
                const py = Math.sin(angle) * radius;
                if (j === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }

    // Draw celebration message
    if (gameState.celebrationMessage) {
        const alpha = Math.sin(time * 3) * 0.3 + 0.7;
        const scale = Math.sin(time * 2) * 0.1 + 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.scale(scale, scale);

        ctx.font = 'bold 48px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-display');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Create gradient text
        const textGradient = ctx.createLinearGradient(-100, 0, 100, 0);
        textGradient.addColorStop(0, COLORS.yellow);
        textGradient.addColorStop(0.5, COLORS.pink);
        textGradient.addColorStop(1, COLORS.turquoise);

        ctx.fillStyle = textGradient;
        ctx.shadowBlur = 20;
        ctx.shadowColor = COLORS.gold;
        ctx.fillText(gameState.celebrationMessage, 0, 0);

        ctx.restore();
    }
}

// ===== Score Overlay System =====
function showScoreOverlay(type) {
    gameState.scoreOverlay = type;
    gameState.scoreOverlayOpacity = 1;
    gameState.screenShake = type === 'loss' ? 10 : 15;

    // Fade out over 1.5 seconds
    const fadeInterval = setInterval(() => {
        gameState.scoreOverlayOpacity -= 0.02;
        gameState.screenShake *= 0.9;
        if (gameState.scoreOverlayOpacity <= 0) {
            gameState.scoreOverlay = null;
            gameState.screenShake = 0;
            clearInterval(fadeInterval);
        }
    }, 30);
}

function drawScoreOverlay() {
    if (!gameState.scoreOverlay || gameState.scoreOverlayOpacity <= 0) return;

    ctx.save();
    ctx.globalAlpha = gameState.scoreOverlayOpacity;

    if (gameState.scoreOverlay === 'loss') {
        // Sad overlay - crying face and blue tint
        ctx.fillStyle = 'rgba(30, 30, 80, 0.4)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Large crying emoji
        ctx.font = 'bold 120px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#4169E1';
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#4169E1';
        ctx.fillText('😢', canvas.width / 2, canvas.height / 2);

        // Sad text
        ctx.font = 'bold 40px Montserrat, sans-serif';
        ctx.fillStyle = '#87CEEB';
        ctx.fillText('¡Ay no!', canvas.width / 2, canvas.height / 2 + 80);

    } else if (gameState.scoreOverlay === 'win') {
        // Happy overlay - party emojis and bright colors
        ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Large party emoji
        ctx.font = 'bold 120px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFD700';
        ctx.shadowBlur = 30;
        ctx.shadowColor = '#FFD700';
        ctx.fillText('🎉', canvas.width / 2, canvas.height / 2);

        // Happy text
        ctx.font = 'bold 40px Montserrat, sans-serif';
        const gradient = ctx.createLinearGradient(canvas.width / 2 - 100, 0, canvas.width / 2 + 100, 0);
        gradient.addColorStop(0, '#FF69B4');
        gradient.addColorStop(0.5, '#FFD700');
        gradient.addColorStop(1, '#00D4AA');
        ctx.fillStyle = gradient;
        ctx.fillText('¡Órale!', canvas.width / 2, canvas.height / 2 + 80);
    }

    ctx.restore();
}

// ===== Main Game Loop =====
function gameLoop() {
    // Apply screen shake effect
    ctx.save();
    if (gameState.screenShake > 0) {
        const shakeX = (Math.random() - 0.5) * gameState.screenShake;
        const shakeY = (Math.random() - 0.5) * gameState.screenShake;
        ctx.translate(shakeX, shakeY);
    }

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw center line
    drawCenterLine();

    if (gameState.running && !gameState.paused) {
        // Update game objects
        updatePlayerPaddle();
        updateComputerPaddle();

        playerPaddle.update();
        computerPaddle.update();
        ball.update();

        // Check collisions
        ball.checkCollision(playerPaddle);
        ball.checkCollision(computerPaddle);
    }

    // Update and draw effects
    updateSparkles();
    updateFireworks();

    // Draw game objects
    playerPaddle.draw();
    computerPaddle.draw();
    ball.draw();

    // Draw effects
    drawSparkles();
    drawFireworks();

    // Draw confetti if there's a winner
    drawConfetti();

    // Draw score overlay on top of everything
    drawScoreOverlay();

    ctx.restore();

    requestAnimationFrame(gameLoop);
}

// ===== Initialize Game =====
updateScore();
gameLoop();
