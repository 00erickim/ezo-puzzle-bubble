// 캔버스와 그리기 도구를 준비합니다.
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplayElement = document.getElementById('score-display');
const rankingListElement = document.getElementById('ranking-list');
const timeDisplayElement = document.getElementById('time-display');

const nicknamePopup = document.getElementById('nickname-popup');
const playerNameInput = document.getElementById('playerNameInput');
const saveScoreButton = document.getElementById('saveScoreButton');
const bgm = document.getElementById('bgm');

const sfxPaths = {
    shoot: 'audio/bubble_shoot.mp3',
    pop: 'audio/bubble_pop.mp3',
    stick: 'audio/bubble_stick.mp3',
    levelClear: 'audio/level_clear.mp3',
    gameOver: 'audio/game_over.mp3'
};

function playSound(soundName, volume = 0.5) {
    const path = sfxPaths[soundName];
    if (!path) {
        console.warn(`Sound not found: ${soundName}`);
        return;
    }
    
    // ★ 중요: 효과음은 매번 새 객체로 만들어야 중첩 재생이 됩니다.
    const audio = new Audio(path);
    audio.volume = volume; // (기본 볼륨 50%)
    audio.play().catch(e => { /* (오류 무시) */ });
}

// ★★★ (추가) 화면 UI 요소들을 먼저 가져옵니다 ★★★
const canvasContainer = document.getElementById('canvas-container');
const rankingContainer = document.getElementById('ranking-container');
const scoreContainer = document.getElementById('score-container');
const startScreen = document.getElementById('start-screen'); // ★ 시작 화면 div

const levelStartAnimationContainer = document.getElementById('level-start-animation');
const levelNumberText = document.getElementById('level-number-text');
let isAnimatingLevelStart = false; // 애니메이션 재생 중인지 확인

// ★★★ (수정!) '게임 설정'을 '이미지 로딩'보다 *먼저* 정의합니다. ★★★

// --- 게임 설정 및 객체 정보 ---
const BUBBLE_DIAMETER = 86;
const bubbleSize = BUBBLE_DIAMETER; const bubbleRadius = bubbleSize / 2;
const shooterWidth = bubbleSize * 1.75; const shooterHeight = bubbleSize * 1.75;
const shooter = { img: null, width: shooterWidth, height: shooterHeight, x: 0, y: 0, angle: 0 };
let mouse = { x: 0, y: 0 }; 
const bubbles = []; 
const bubbleSpeed = bubbleSize * 0.08;
const HEX_VERTICAL_SPACING = 0.86;
const FADE_RATE = 0.005;

// ★★★ GRAVITY, BOUNCE_FACTOR 정의 ★★★
const GRAVITY = 0.05
const BOUNCE_FACTOR = -0.5;

// 버블 하강 & 시간 관련 변수
let gridOffsetY = 0; 
let gameTimer = 0;
const GAME_TIME_LIMIT = 120 * 1000; 
const gameOverLineY = canvas.height - shooterHeight * 0.8;
let highestOccupiedRow = -1;

// 격자 시스템 설정
const gridCols = Math.floor(canvas.width / bubbleSize) * 2;
const gridRows = 60; 
console.log(`Grid dimensions: ${gridRows} rows, ${gridCols} cols`);
const grid = []; for (let i = 0; i < gridRows; i++) { grid.push(new Array(gridCols).fill(null)); }

let currentLevelIndex = 0; // ★ 현재 스테이지 인덱스 (0 = 1단계)
let currentBubbleData = null; let nextBubbleData = null; let score = 0;
const MAX_RANKING_ENTRIES = 10;

// ★★★ (수정!) 'allLevels' 지도책을 *먼저* 정의합니다 ★★★
const allLevels = [
    // Level 1 (Index 0)
    {
        map: [
            ['B', 'B', 'G', 'W', '_', 'R', 'R', 'Y', 'Y'],
            ['_', 'B', 'B', 'W', 'G', 'R', 'R', 'Y', '_'],
            ['P', 'P', 'B', 'B', '_', 'G', 'K', 'R', 'R'],
            ['_', 'P', 'P', 'B', 'B', 'G', 'G', 'K', '_'],
            ['Y', 'Y', 'P', 'P', '_', 'W', 'W', 'G', 'G']
        ],
        background: 'images/background.png' // 1단계 배경
    },
    // Level 2 (Index 1)
    {
        map: [
            ['R', 'R', '_', '_', '_', '_', '_', 'B', 'B'],
            ['_', 'R', 'R', '_', '_', '_', 'B', 'B', '_'],
            ['R', 'R', '_', '_', '_', '_', '_', 'B', 'B'],
            ['_', 'R', 'R', 'R', 'R', 'R', 'R', 'B', '_'],
            ['Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y']
        ],
        background: 'images/background2.png' // 2단계 배경
    },
    // (Level 3 ~ 10 맵 정의)
    // Level 3 (Index 2)
    {
        map: [
            ['G', 'G', '_', 'B', 'B', '_', 'R', 'R', '_'],
            ['_', 'G', 'G', '_', 'B', 'B', '_', 'R', 'R'],
            ['G', 'G', '_', 'B', 'B', '_', 'R', 'R', '_'],
            ['_', 'G', 'G', '_', 'B', 'B', '_', 'R', 'R'],
            ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P']
        ],
        background: 'images/background3.png' // 3단계 배경
    },
    // Level 4 (Index 3)
    {
        map: [
            ['K', 'W', 'K', 'W', 'K', 'W', 'K', 'W', 'K'],
            ['_', 'K', 'W', 'K', 'W', 'K', 'W', 'K', '_'],
            ['B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B'],
            ['_', '_', '_', '_', '_', '_', '_', '_', '_'],
            ['_', '_', '_', '_', '_', '_', '_', '_', '_'],
            ['R', '_', 'R', '_', 'Y', '_', 'Y', '_', 'G']
        ],
        background: 'images/background.png' // 4단계 (배경 재사용)
    },
    // Level 5 (Index 4)
    {
        map: [
            ['R', 'B', 'R', 'B', 'R', 'B', 'R', 'B', 'R'],
            ['_', 'G', 'Y', 'G', 'Y', 'G', 'Y', 'G', 'Y'],
            ['R', 'B', 'R', 'B', 'R', 'B', 'R', 'B', 'R'],
            ['_', 'G', 'Y', 'G', 'Y', 'G', 'Y', 'G', 'Y'],
            ['R', 'B', 'R', 'B', 'R', 'B', 'R', 'B', 'R'],
            ['_', 'G', 'Y', 'G', 'Y', 'G', 'Y', 'G', 'Y']
        ],
        background: 'images/background2.png' // 5단계 (배경 재사용)
    },
    // Level 6 (Index 5)
    {
        map: [
            ['Y', 'Y', 'Y', '_', '_', '_', 'Y', 'Y', 'Y'],
            ['_', 'Y', 'Y', 'Y', '_', 'Y', 'Y', 'Y', '_'],
            ['Y', 'Y', 'K', 'Y', '_', 'Y', 'K', 'Y', 'Y'],
            ['_', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', '_'],
            ['Y', 'Y', 'K', 'Y', 'Y', 'Y', 'K', 'Y', 'Y'],
            ['_', 'Y', 'Y', 'K', 'K', 'K', 'Y', 'Y', '_']
        ],
        background: 'images/background3.png'
    },
    // Level 7 (Index 6)
    {
        map: [
            ['R', 'R', '_', 'B', 'B', '_', 'G', 'G', '_'],
            ['_', 'R', 'R', '_', 'B', 'B', '_', 'G', 'G'],
            ['_', '_', '_', '_', '_', '_', '_', '_', '_'],
            ['Y', 'Y', '_', 'P', 'P', '_', 'W', 'W', '_'],
            ['_', 'Y', 'Y', '_', 'P', 'P', '_', 'W', 'W'],
        ],
        background: 'images/background.png'
    },
    // Level 8 (Index 7)
    {
        map: [
            ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
            ['_', 'P', 'G', 'G', 'G', 'G', 'G', 'P', '_'],
            ['P', 'G', 'G', '_', '_', '_', 'G', 'G', 'P'],
            ['_', 'G', 'G', '_', '_', '_', '_', 'G', 'G'],
            ['P', 'G', 'G', '_', '_', '_', 'G', 'G', 'P']
        ],
        background: 'images/background2.png'
    },
    // Level 9 (Index 8)
    {
        map: [
            ['R', 'R', 'R', 'R', 'R', 'R', 'R', 'R', 'R'],
            ['_', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B'],
            ['G', 'G', 'G', 'G', 'G', 'G', 'G', 'G', 'G'],
            ['_', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y', 'Y']
        ],
        background: 'images/background3.png'
    },
    // Level 10 (Index 9)
    {
        map: [
            ['R', 'B', 'G', 'Y', 'P', 'K', 'W', 'R', 'B'],
            ['_', 'R', 'B', 'G', 'Y', 'P', 'K', 'W', '_'],
            ['W', 'R', 'B', 'G', 'Y', 'P', 'K', 'W', 'R'],
            ['_', 'W', 'R', 'B', '_', 'Y', 'P', 'K', '_'],
            ['K', 'W', 'R', '_', '_', '_', 'Y', 'P', 'K']
        ],
        background: 'images/background.png'
    }
];
// ★★★ (여기까지 '게임 설정'과 '맵'이 먼저 정의되었습니다) ★★★


// --- 이미지 로딩 관리 ---
let imagesToLoad = 0, imagesLoaded = 0;
let gameStarted = false; // ★ (수정!) 'Click to Start'를 위해 false로 초기화
let isGameOver = false;  // 게임 오버 상태
let isGameWon = false;   // ★ (추가!) 게임 승리 상태
let animationFrameId = null; // 게임 루프 ID
let lastTimestamp = 0; // 시간 계산용

function allImagesLoaded() {
    updateRankingDisplay(); 
    startGameLogic(true); // ★ 게임 로직/루프를 여기서 시작
}
function onImageLoad() { imagesLoaded++; if (imagesLoaded === imagesToLoad) allImagesLoaded(); }

// --- 이미지 준비 ---
const shooterImage = new Image(); shooterImage.src = 'images/shooter.png'; imagesToLoad++; shooterImage.onload = onImageLoad;
shooter.img = shooterImage; // ★ shooter 객체에 이미지를 연결

const bubbleImages = {}; const bubbleColors = ['red', 'green', 'blue', 'yellow', 'purple', 'black', 'white'];
bubbleColors.forEach(color => { /* ... */ const img = new Image(); img.src = `images/bubble_${color}.png`; bubbleImages[color] = img; imagesToLoad++; img.onload = onImageLoad; });
const frozenBubbleImage = new Image(); frozenBubbleImage.src = 'images/bubble_frozen.png'; imagesToLoad++; frozenBubbleImage.onload = onImageLoad;

// ★ (추가) 스테이지 배경 이미지들
const levelBackgroundPaths = [
    'images/background.png',
    'images/background2.png', 
    'images/background3.png'
];
const levelBackgroundImages = []; 
levelBackgroundPaths.forEach(path => {
    const img = new Image();
    img.src = path;
    imagesToLoad++;
    img.onload = onImageLoad;
    levelBackgroundImages.push(img); 
});
// ★ (추가) '게임오버' 및 '승리' '시작' 배경 이미지
const startScreenImage = new Image(); startScreenImage.src = 'images/start_screen.png'; imagesToLoad++; startScreenImage.onload = onImageLoad;
const gameOverScreenImage = new Image(); gameOverScreenImage.src = 'images/game_over_screen.png'; imagesToLoad++; gameOverScreenImage.onload = onImageLoad;
const winScreenImage = new Image(); winScreenImage.src = 'images/you_win.png'; imagesToLoad++; winScreenImage.onload = onImageLoad;


// --- 이벤트 리스너 ---

// ★ (추가!) 시작 화면 클릭 리스너
startScreen.addEventListener('click', async () => {
    if (gameStarted || isGameOver || isGameWon || isAnimatingLevelStart) return;
    if (bgm && bgm.paused) {
        bgm.playbackRate = 1.0;
        bgm.play().catch(e => console.error("BGM 재생 실패:", e));
    }
    console.log("Start screen clicked, starting game...");
    gameStarted = true; // ★ 게임 시작!
    setScreen('game'); // ★ 게임 UI 보이기
    await showLevelStartAnimation(currentLevelIndex + 1);
    gameStarted = true; // ★ 게임 시작!
    
});



// ★ (수정!) 캔버스 클릭 리스너
canvas.addEventListener('click', e => {
    if (isGameOver || isGameWon) {
        // ★ (추가!) 애니메이션 중일 때 재시작 방지
        if (isAnimatingLevelStart) return; 
        
        console.log("Restarting game from Level 1...");
        
        if (bgm && bgm.paused) {
            bgm.currentTime = 0; // (선택) 음악을 처음부터 다시
            bgm.play().catch(e => console.error("BGM 재생 실패:", e));
        }
        
        currentLevelIndex = 0; 
        startGameLogic(false); 
        return;
    }
    
    if (!gameStarted) { // 게임이 시작되지 않았으면 아무것도 하지 않음
        return;
    }

    // ★ (수정!) 애니메이션 중일 때 발사 방지
    if (gameStarted && !isGameOver && !isGameWon && !isAnimatingLevelStart) { // ★ isAnimatingLevelStart 추가
        if (bubbles.some(b => b.moving || b.isFalling) || !currentBubbleData) return;
        
        if (!currentBubbleData || !currentBubbleData.img || !currentBubbleData.color) {
            console.error("currentBubbleData is invalid:", currentBubbleData);
            prepareBubbles(); return;
        }

        console.log("Shooting bubble...");

        playSound('shoot', 0.5); // (볼륨 50%)

        const shootingBubble = {
            x: shooter.x + shooter.width / 2, y: shooter.y + shooter.height / 2, 
            img: currentBubbleData.img, color: currentBubbleData.color,
            speedX: Math.cos(shooter.angle - Math.PI / 2) * bubbleSpeed,
            speedY: Math.sin(shooter.angle - Math.PI / 2) * bubbleSpeed,
            moving: true, isFalling: false, scale: 1, alpha: 1
        };
        bubbles.push(shootingBubble);
        prepareBubbles();
    }
});
// (mousemove 리스너는 동일)
canvas.addEventListener('mousemove', e => {
    let rect = canvas.getBoundingClientRect(); mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top;
    let targetY = mouse.y; if (targetY > shooter.y + shooterHeight / 2 - 10) { targetY = shooter.y + shooterHeight / 2 - 10; }
    shooter.angle = Math.atan2(targetY - (shooter.y + shooter.height / 2), mouse.x - (shooter.x + shooter.width / 2)) + Math.PI / 2;
    const minAngle = -1.4; const maxAngle = 1.4; shooter.angle = Math.max(minAngle, Math.min(shooter.angle, maxAngle));
});


// ★★★ (추가) 화면 모드를 변경하는 함수 ★★★
// ★★★ (기존 setScreen 함수를 이걸로 교체!) ★★★
// ★★★ (기존 setScreen 함수를 이걸로 교체!) ★★★
function setScreen(mode) {
    // 모든 UI 요소를 일단 숨깁니다.
    canvasContainer.style.display = 'none';
    rankingContainer.style.display = 'none';
    scoreContainer.style.display = 'none';
    if (startScreen) startScreen.style.display = 'none'; 
    if (nicknamePopup) nicknamePopup.classList.add('screen-hidden'); // ★ 팝업도 숨기기

    // body 배경을 기본으로 초기화
    document.body.style.backgroundImage = "url('images/background.png')"; 
    document.body.style.backgroundSize = "cover";

    if (mode === 'game') {
        canvasContainer.style.display = 'flex'; 
        rankingContainer.style.display = 'flex';
        scoreContainer.style.display = 'flex';
        
        // (게임 배경은 startGameLogic에서 레벨별로 설정함)
        const currentLevel = allLevels[currentLevelIndex];
        document.body.style.backgroundImage = `url('${currentLevel.background}')`;

    } else if (mode === 'gameover') {
        // '게임오버' 모드: UI 숨기고 게임오버 배경 표시
        document.body.style.backgroundImage = "url('images/game_over_screen.png')"; 
        document.body.style.backgroundSize = "cover";
    
    } else if (mode === 'start') {
        // '시작' 모드: 시작 화면만 보이기
        if (startScreen) startScreen.style.display = 'flex';
        
        // ★ (핵심!) '시작' 모드일 때 body 배경을 start_screen.png로 변경
        document.body.style.backgroundImage = "url('images/start_screen.png')";
        document.body.style.backgroundSize = "cover";

    } else if (mode === 'win') {
        // '승리' 모드
        document.body.style.backgroundImage = "url('images/you_win.png')";
        document.body.style.backgroundSize = "cover";
    }
}

// ★★★ (새로 추가) 레벨 시작 애니메이션을 보여주는 함수 ★★★
function showLevelStartAnimation(levelNumber) {
    // Promise를 반환해서, .then() 이나 await로 "끝날 때까지" 기다릴 수 있게 함
    return new Promise(resolve => {
        isAnimatingLevelStart = true; // 1. 애니메이션 시작
        
        // 2. 숫자 텍스트 설정
        levelNumberText.textContent = `${levelNumber}`; 
        
        // 3. CSS 클래스를 조작해 애니메이션 실행
        levelStartAnimationContainer.classList.remove('screen-hidden');
        levelStartAnimationContainer.classList.add('show'); 

        // 4. 2초 뒤 (CSS 애니메이션 시간과 동일하게)
        setTimeout(() => {
            levelStartAnimationContainer.classList.remove('show');
            levelStartAnimationContainer.classList.add('screen-hidden');
            isAnimatingLevelStart = false; // 5. 애니메이션 끝
            resolve(); // 6. "끝났다"고 알려줌 (Promise 완료)
        }, 2000); // 2초 (style.css의 2s와 동일)
    });
}

// ★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★
function showNicknamePopup() {
    if (nicknamePopup) {
        nicknamePopup.classList.remove('screen-hidden'); // 팝업 보이기
        playerNameInput.focus(); // 닉네임 입력창에 자동 포커스
    }
}

function hideNicknamePopup() {
    if (nicknamePopup) {
        nicknamePopup.classList.add('screen-hidden'); // 팝업 숨기기
    }
}

// 'Save' 버튼 클릭 이벤트 리스너
saveScoreButton.addEventListener('click', () => {
    const playerName = playerNameInput.value.trim(); // 공백 제거
    
    // 닉네임을 입력했는지 확인 (안 했으면 "Player"로 저장)
    saveScore(playerName || "Player", score);
    
    hideNicknamePopup(); // 팝업 숨기기
    //setScreen('gameover'); // ★ 닉네임 저장 후 '게임 오버 배경' 표시
    
    playerNameInput.value = ""; // 입력창 비우기
    location.reload();
});
// ★★★ (추가 끝) ★★★

// --- 게임 시작/종료 함수 ---
// ★★★ (수정!) 'Click to Start' 로직으로 복구 + 배경 변경 ★★★
function startGameLogic(isInitialLoad = false) {
    console.log("startGameLogic called, isInitialLoad:", isInitialLoad);
    isGameOver = false;
    isGameWon = false; // ★ 승리 상태 리셋

    if (!isInitialLoad && currentLevelIndex === 0) {
        score = 0;
    }
    addScore(0); 
    gameTimer = 0;
    lastTimestamp = performance.now();
    bubbles.length = 0;
    for (let i = 0; i < gridRows; i++) grid[i].fill(null);
    highestOccupiedRow = -1;

    shooter.x = (canvas.width / 2) - (shooter.width / 2);
    shooter.y = canvas.height - shooter.height - 20;

    if (currentLevelIndex >= allLevels.length) {
        gameWon(); // ★ 10단계 다 깼으면 '승리' 함수 호출
    } else {
        // (다음 레벨 배경 설정 - 게임 시작 시 덮어써짐)
        const currentLevel = allLevels[currentLevelIndex];
        document.body.style.backgroundImage = `url('${currentLevel.background}')`;
    }

    createInitialBubbles(); 

    // ★ (수정!) createInitialBubbles가 gameWon을 호출했을 수 있으므로 확인
    if (isGameWon) {
        setScreen('win'); // ★ 승리 화면 표시
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        gameLoop(performance.now()); // 승리 화면을 그리도록 gameLoop 1회 실행
        return; 
    }

    gridOffsetY = 0;

    prepareBubbles(); 
    updateRankingDisplay();
    updateTimerDisplay(); 

    if (!isInitialLoad) {
        gameStarted = true; // ★ '재시작' 또는 '다음 레벨' 시
        setScreen('game'); // ★ 게임 화면 표시
    } else {
        gameStarted = false; // ★ '최초 로드' 시
        setScreen('start'); // ★ 시작 화면 표시
    }

    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    // ★ (수정!) 최초 로드 시에는 gameLoop를 바로 시작하지 않음 (클릭 리스너가 시작)
    if (!isInitialLoad) {
        gameLoop(lastTimestamp);
    } else {
        // 최초 로드 시에도 루프는 돌되, '시작 대기' 상태로 둡니다.
        gameLoop(lastTimestamp);
    }
}

function gameOver() { 
    isGameOver = true; 
    gameStarted = false; 
    console.log("GAME OVER! Final Score:", score); 
    //saveScore("Player", score); 
    //setScreen('gameover'); // ★ (추가!) 게임 오버 시 '전체 화면' 표시\
    if (bgm) {
        bgm.playbackRate = 0.7; // (이 숫자를 0.5 등으로 조절 가능)
    }

    setScreen('gameover');
    showNicknamePopup();
}

// ★ (추가!) 게임 승리 함수
function gameWon() {
    isGameWon = true;
    gameStarted = false;
    console.log("YOU WIN! Final Score:", score);
    saveScore("Winner", score); 
    setScreen('win'); // ★ (추가!) 게임 승리 시 '전체 화면' 표시
}

// --- 메시지 표시 함수 ---
// ★★★ (수정) 캔버스에 그리는 함수들은 이제 사용하지 않습니다 (CSS가 처리) ★★★
function displayStartMessage() {
    // (setScreen('start')가 처리)
}
function displayGameOverMessage() {
    // (setScreen('gameover')가 처리)
}
function displayGameWonMessage() {
    // (setScreen('win')가 처리)
}
// ★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★★


// --- 게임 핵심 로직 ---
// (AS-IS 100% 랜덤 버전)
function prepareBubbles() { /* 오류 방지 강화 */
    currentBubbleData = nextBubbleData;
    const availableColors = getPresentColors();
    let randomColor;
    if (availableColors.length > 0) { randomColor = availableColors[Math.floor(Math.random() * availableColors.length)]; } else { randomColor = bubbleColors[Math.floor(Math.random() * bubbleColors.length)]; }
    if (randomColor && bubbleImages[randomColor]) { nextBubbleData = { img: bubbleImages[randomColor], color: randomColor }; } else { console.error("Failed to get next bubble color, defaulting."); nextBubbleData = { img: bubbleImages[bubbleColors[0]], color: bubbleColors[0] }; }
    if (!currentBubbleData) {
        const availableColorsNow = getPresentColors(); let randomColorNow;
        if (availableColorsNow.length > 0) { randomColorNow = availableColorsNow[Math.floor(Math.random() * availableColorsNow.length)]; } else { randomColorNow = bubbleColors[Math.floor(Math.random() * bubbleColors.length)]; }
        if (randomColorNow && bubbleImages[randomColorNow]) { currentBubbleData = { img: bubbleImages[randomColorNow], color: randomColorNow }; } else { console.error("Failed to get current bubble color, defaulting."); currentBubbleData = { img: bubbleImages[bubbleColors[0]], color: bubbleColors[0] }; }
    }
}
function getPresentColors() { /* ... */ const presentColors = new Set(); bubbles.forEach(b => { if (b && !b.moving && !b.isFalling && typeof b.row === 'number' && b.color !== 'frozen') { presentColors.add(b.color); } }); return Array.from(presentColors); }


// ★★★ (교체) '지도책'을 읽도록 수정 ★★★
function createInitialBubbles() {
    
    // (레벨 인덱스 검사는 startGameLogic에서 이미 했음)
    // ★ (버그 수정!) gameWon 상태가 아닐 때만 맵을 로드
    if (isGameWon) return; 
    
    const currentMap = allLevels[currentLevelIndex].map;
    console.log(`Loading level ${currentLevelIndex + 1}...`);

    for (let r = 0; r < currentMap.length; r++) {
        const rowMap = currentMap[r]; 
        const isEvenRow = r % 2 === 0;

        for (let c_index = 0; c_index < rowMap.length; c_index++) {
            const bubbleCode = rowMap[c_index]; 
            if (bubbleCode === '_') { continue; }

            let color;
            switch (bubbleCode) {
                case 'B': color = 'blue'; break;
                case 'G': color = 'green'; break;
                case 'R': color = 'red'; break;
                case 'Y': color = 'yellow'; break;
                case 'P': color = 'purple'; break;
                case 'K': color = 'black'; break;
                case 'W': color = 'white'; break;
                default: continue; 
            }
            
            const col = isEvenRow ? (c_index * 2) : (c_index * 2) + 1;
            let x, y;
            y = r * (bubbleSize * HEX_VERTICAL_SPACING) + bubbleRadius; // 논리 Y
            if (isEvenRow) { x = col / 2 * bubbleSize + bubbleRadius; } 
            else { x = (col - 1) / 2 * bubbleSize + bubbleSize; }

            if (x - bubbleRadius < 0 || x + bubbleRadius > canvas.width) continue;

            const newBubble = {
                x: x, y: y,
                img: bubbleImages[color], color: color,
                speedX: 0, speedY: 0,
                moving: false, row: r, col: col,
                isFalling: false, scale: 1, alpha: 1
            };
            
            bubbles.push(newBubble); 
            if (r < gridRows && col < gridCols) {
                grid[r][col] = newBubble; 
            }
        }
    }
    highestOccupiedRow = currentMap.length - 1;
}

// ★ (addNewRow 함수는 삭제된 상태 유지) ★


// ★ (새로 추가) 레벨 클리어 확인 함수
function checkLevelClear() {
    for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (b && !b.moving && !b.isFalling && typeof b.row === 'number') {
            return false; // 아직 격자에 버블이 남아있음
        }
    }
    return true; 
}


// ★★★ (수정!) '승리' 로직이 추가된 gameLoop (버그 수정) ★★★
function gameLoop(timestamp) {
    if (!timestamp) timestamp = performance.now();
    const deltaTime = timestamp - (lastTimestamp || timestamp);
    lastTimestamp = timestamp;

    ctx.clearRect(0, 0, canvas.width, canvas.height); // 캔버스는 항상 비움

    if (isGameWon) {
        // (CSS가 '승리' 배경을 표시 중)
        // (캔버스에 그릴 내용 없음)
    } else if (isGameOver) {
        // (CSS가 '게임 오버' 배경을 표시 중)
    } else if (!gameStarted) {
        // (CSS가 '시작' 배경을 표시 중)
    } else {
        // --- 게임 진행 중 ---
        // (CSS가 '게임' UI를 표시 중)
        
        // 캔버스에 그리기
        drawBubbles();
        drawShooter();
        drawNextBubble();

        // 로직 업데이트
        if (deltaTime > 0) {
            gameTimer += deltaTime; 
        }
        updateBubbles();
        updateTimerDisplay();

        // ★ (새로 추가) 레벨 클리어 확인
        if (checkLevelClear()) {
            console.log(`Level ${currentLevelIndex + 1} CLEARED!`);

            playSound('levelClear', 0.6); // (볼륨 60%)

            currentLevelIndex++; // 다음 레벨로!
            addScore(1000); // 레벨 클리어 보너스
            
            gameStarted = false; // ★ 로직 일시 정지
            cancelAnimationFrame(animationFrameId); // ★ 현재 루프 정지
            
            if (currentLevelIndex >= allLevels.length) {
                gameWon(); // 승리 처리
                animationFrameId = requestAnimationFrame(gameLoop); // 승리 화면을 그리도록 루프 재시작
                return; // 루프 종료
            }
            
            showLevelStartAnimation(currentLevelIndex + 1).then(() => {
                // startGameLogic(false)가 다음 레벨을 로드하고,
                // gameStarted=true로 설정하며, gameLoop를 *다시 시작*시킵니다.
                startGameLogic(false); 
            });

            
            return; // ★ 현재 루프 중단 (새 루프가 시작됨)
        }
        
        if (checkGameOver()) {
            gameOver();
            return; // ★ 현재 루프 중단 (gameOver가 setScreen 호출)
        }
    }
    
    // ★ 루프를 계속합니다. (승리/오버/시작 화면에서도 클릭 이벤트를 받아야 하므로)
    animationFrameId = requestAnimationFrame(gameLoop);
}
// ★★★ (수정 끝) ★★★


// ★★★ (오류 수정!) 'b'를 'bubble'로 수정 ★★★
function checkGameOver() { /* ... */ if (gameTimer >= GAME_TIME_LIMIT) { console.log("Time's up!"); return true; } for (let i = 0; i < bubbles.length; i++) { const bubble = bubbles[i]; 
    if (bubble && !bubble.moving && !bubble.isFalling && typeof bubble.row === 'number') { 
        const bubbleBottomY = bubble.y + gridOffsetY + bubbleRadius; if (bubbleBottomY >= gameOverLineY) { return true; } } } return false; }

// ★★★ updateBubbles (변경 없음) ★★★
function updateBubbles() {
    for (let i = bubbles.length - 1; i >= 0; i--) {
        const bubble = bubbles[i];
        if (!bubble) continue;

        if (bubble.isFalling) { // y는 '화면 Y'
            bubble.speedY += GRAVITY; bubble.x += bubble.speedX; bubble.y += bubble.speedY;
            bubble.scale -= FADE_RATE; bubble.alpha -= FADE_RATE;
            const currentScreenY = bubble.y;
            if (currentScreenY + bubbleRadius * bubble.scale > canvas.height) { /* ... 바닥 충돌 ... */ bubble.y = canvas.height - bubbleRadius * bubble.scale; bubble.speedY *= BOUNCE_FACTOR; if (Math.abs(bubble.speedY) < 1) { bubble.speedY = 0; bubble.speedX *= 0.8;} }
            if (bubble.x - bubbleRadius * bubble.scale < 0 || bubble.x + bubbleRadius * bubble.scale > canvas.width) { /* ... 좌우 벽 충돌 ... */ bubble.speedX *= BOUNCE_FACTOR * 0.5; bubble.x = Math.max(bubbleRadius * bubble.scale, Math.min(bubble.x, canvas.width - bubbleRadius * bubble.scale)); }
            if (bubble.scale <= 0 || bubble.alpha <= 0 || (currentScreenY > canvas.height + bubbleSize && bubble.speedY === 0)) { bubbles.splice(i, 1); }
        } 
        else if (bubble.moving) { // y는 '화면 Y'
            bubble.x += bubble.speedX;
            bubble.y += bubble.speedY; 
            
            const currentScreenY = bubble.y; // ★ '화면 Y' 입니다. (gridOffsetY 더하지 않음)
            
            if (bubble.x - bubbleRadius < 0 || bubble.x + bubbleRadius > canvas.width) { /* ... 좌우 벽 충돌 ... */ bubble.speedX *= -1; bubble.x = Math.max(bubbleRadius, Math.min(bubble.x, canvas.width - bubbleRadius)); }
            
            if (currentScreenY - bubbleRadius <= gridOffsetY + bubbleRadius) { // ★ 천장 충돌
                bubble.y = bubbleRadius + gridOffsetY; // ★ 화면 Y를 천장에 맞게 고정
                handleCollision(bubble); // ★ bubble.y는 현재 *화면 Y*
                continue; 
            }
            
            // ★ 이웃 충돌
            const neighbors = getNeighbors(bubble); // ★ bubble (화면 Y) 전달
            for (const otherBubble of neighbors) {
                if (!otherBubble) continue;
                const otherScreenY = otherBubble.y + gridOffsetY; // other.y는 '논리 Y'
                const dx = bubble.x - otherBubble.x; 
                const dy = currentScreenY - otherScreenY; // '화면 Y' vs '화면 Y'
                if (Math.sqrt(dx * dx + dy * dy) < bubbleSize) { 
                    handleCollision(bubble, otherBubble); // ★ bubble(화면 Y) 전달
                    break; 
                } 
            } 
        } 
    } 
}

// ★★★ handleCollision (변경 없음) ★★★
function handleCollision(bubble, hitBubble = null) {
    bubble.moving = false; 
    
    if (hitBubble) {
        snapToNearestEmptySlot(bubble, hitBubble, gridOffsetY);
    } else {
        snapToGrid(bubble, gridOffsetY); 
    }
    
    if (bubble.row >= 0 && bubble.row < gridRows && bubble.col >= 0 && bubble.col < gridCols) {
        if (grid[bubble.row]?.[bubble.col] && grid[bubble.row][bubble.col] !== bubble) { 
            console.warn("Collision Error: Grid occupied at:", bubble.row, bubble.col); 
            const index = bubbles.indexOf(bubble); 
            if (index > -1) bubbles.splice(index, 1); 
            return; 
        }
        
        grid[bubble.row][bubble.col] = bubble; 
        const matches = findMatches(bubble);
        if (matches.length >= 3) { 
            playSound('pop', 0.5); // (볼륨 50%)
            addScore(matches.length * 10);
            if (matches.every(b => b && typeof b.row !== 'undefined' && typeof b.col !== 'undefined')) { popBubbles(matches); checkFloatingBubbles(); } 
            else { console.error("Invalid bubble in matches:", matches); }
        }
    } else { 
        console.warn("Bubble snapped outside grid:", bubble.row, bubble.col);
        const index = bubbles.indexOf(bubble); if (index > -1) bubbles.splice(index, 1);
    }
}

// (이하 popBubbles, checkFloatingBubbles, findConnected, getGridNeighbors, findMatches, getNeighbors, snapToGrid는 모두 변경 없음)
function popBubbles(bubblesToPop) { /* ... */ bubblesToPop.forEach(bubble => { if (!bubble || bubble.isFalling) return; if (typeof bubble.row === 'number' && typeof bubble.col === 'number' && grid[bubble.row]?.[bubble.col] === bubble) { grid[bubble.row][bubble.col] = null; } bubble.y = bubble.y + gridOffsetY; bubble.isFalling = true; bubble.moving = false; bubble.row = undefined; bubble.col = undefined; bubble.speedX = Math.random() * 4 - 2; bubble.speedY = -2; bubble.img = frozenBubbleImage; bubble.color = 'frozen'; }); }
function checkFloatingBubbles() { /* ... */ const allAttachedBubbles = bubbles.filter(b => b && !b.moving && !b.isFalling && typeof b.row === 'number'); const connectedToCeiling = new Set(); for (let col = 0; col < gridCols; col++) { if (grid[0]?.[col]) { findConnected(grid[0][col], connectedToCeiling); } } const floating = allAttachedBubbles.filter(bubble => !connectedToCeiling.has(bubble)); if (floating.length > 0) { addScore(floating.length * 50); popBubbles(floating); } }
function findConnected(startBubble, connectedSet) { /* ... */ const toCheck = [startBubble]; while(toCheck.length > 0) { const current = toCheck.pop(); if(!current || connectedSet.has(current)) continue; connectedSet.add(current); getGridNeighbors(current).forEach(neighbor => toCheck.push(neighbor)); } }
function getGridNeighbors(bubble) { /* ... */ const neighbors = []; if (!bubble || typeof bubble.row !== 'number' || typeof bubble.col !== 'number') return neighbors; const neighborCoords = [ [0, -2], [0, 2], [-1, -1], [-1, 1], [1, -1], [1, 1] ]; neighborCoords.forEach(([dRow, dColOffset]) => { const neighborRow = bubble.row + dRow; let neighborCol; if (dRow === 0) { neighborCol = bubble.col + dColOffset; } else { neighborCol = bubble.col + dColOffset; } if (neighborRow >= 0 && neighborRow < gridRows && neighborCol >= 0 && neighborCol < gridCols && grid[neighborRow]?.[neighborCol]) { neighbors.push(grid[neighborRow][neighborCol]); } }); return neighbors; }
function findMatches(startBubble) { /* ... */ const toCheck = [startBubble], checked = new Set(), matches = []; while (toCheck.length > 0) { const current = toCheck.pop(); if (!current || checked.has(current)) continue; checked.add(current); if (current.color === startBubble.color && !current.isFalling) { matches.push(current); getGridNeighbors(current).forEach(neighbor => {if(neighbor && !neighbor.isFalling) toCheck.push(neighbor);}); } } return matches; }
function getNeighbors(bubble) { /* ... */ const neighbors = []; if (!bubble) return neighbors; const bubbleScreenY = bubble.y; for (let i = 0; i < bubbles.length; i++) { const otherBubble = bubbles[i]; if (otherBubble && !otherBubble.moving && !otherBubble.isFalling && typeof otherBubble.row === 'number') { const otherScreenY = otherBubble.y + gridOffsetY; if (Math.abs(bubble.x - otherBubble.x) < bubbleSize * 1.5 && Math.abs(bubbleScreenY - otherScreenY) < bubbleSize * 1.5) { neighbors.push(otherBubble); } } } return neighbors; }
function snapToGrid(bubble, currentOffsetY = 0) { /* ... */ const currentScreenY = bubble.y; const logicalY = currentScreenY - currentOffsetY; let row = Math.round((logicalY - bubbleRadius) / (bubbleSize * HEX_VERTICAL_SPACING)); row = Math.max(0, Math.min(row, gridRows - 1)); let col; const isEvenRow = row % 2 === 0; if (isEvenRow) { col = Math.round((bubble.x - bubbleRadius) / bubbleSize) * 2; } else { col = Math.round((bubble.x - bubbleSize) / bubbleSize) * 2 + 1; } col = Math.max(isEvenRow ? 0 : 1, Math.min(col, gridCols - (isEvenRow ? 1 : 1))); let targetX, targetY_noOffset; targetY_noOffset = row * (bubbleSize * HEX_VERTICAL_SPACING) + bubbleRadius; if (isEvenRow) { targetX = col / 2 * bubbleSize + bubbleRadius; } else { targetX = (col - 1) / 2 * bubbleSize + bubbleSize; } targetX = Math.max(bubbleRadius, Math.min(targetX, canvas.width - bubbleRadius)); bubble.x = targetX; bubble.y = targetY_noOffset; bubble.row = row; bubble.col = col; }

// ★★★ (오류 수정!) 'col'을 'neighborCol'로 수정 ★★★
function snapToNearestEmptySlot(bubble, hitBubble, currentOffsetY) { 
    if (!hitBubble) { snapToGrid(bubble, currentOffsetY); return; } 
    let bestSlot = null; let minDist = Infinity; 
    const neighborCoords = [ [0, -2], [0, 2], [-1, -1], [-1, 1], [1, -1], [1, 1] ]; 
    neighborCoords.forEach(([dRow, dColOffset]) => { 
        const neighborRow = hitBubble.row + dRow; 
        let neighborCol; 
        if (dRow === 0) { neighborCol = hitBubble.col + dColOffset; } 
        else { neighborCol = hitBubble.col + dColOffset; } 
        if (neighborRow >= 0 && neighborRow < gridRows && 
            neighborCol >= 0 && neighborCol < gridCols && 
            !grid[neighborRow]?.[neighborCol]) { 
            const isEvenRow = neighborRow % 2 === 0; 
            
            // ★★★ (오류 수정!) 'col'을 'neighborCol'로 수정 ★★★
            if ( (isEvenRow && neighborCol % 2 === 0) || (!isEvenRow && neighborCol % 2 !== 0) ) { 
                let x, logicalY; 
                logicalY = neighborRow * (bubbleSize * HEX_VERTICAL_SPACING) + bubbleRadius; 
                if (isEvenRow) { x = neighborCol / 2 * bubbleSize + bubbleRadius; } // 'neighborCol' 사용
                else { x = (neighborCol - 1) / 2 * bubbleSize + bubbleSize; } // 'neighborCol' 사용
                
                const screenY = logicalY + currentOffsetY; 
                const dist = Math.sqrt(Math.pow(bubble.x - x, 2) + Math.pow(bubble.y - screenY, 2)); 
                if (dist < minDist) { 
                    minDist = dist; 
                    bestSlot = { row: neighborRow, col: neighborCol, x: x, y: logicalY }; 
                } 
            } 
        } 
    }); 
    if (bestSlot) { 
        bubble.x = bestSlot.x; 
        bubble.y = bestSlot.y; 
        bubble.row = bestSlot.row; 
        bubble.col = bestSlot.col; 
    } else { 
        snapToGrid(bubble, currentOffsetY); 
    } 
}


// --- 점수 및 랭킹 함수 ---
function addScore(points) { 
    if (isGameOver || isGameWon) return; // ★ isGameWon 추가
    score += points; 
    if (scoreDisplayElement) scoreDisplayElement.textContent = score; 
}
function saveScore(playerName, scoreValue) {
     /* ... */ if (!scoreValue || scoreValue <= 0) return; 
     let rankings = []; 
     try { 
        const storedRankings = localStorage.getItem('bubbleShooterRanking'); 
        if (storedRankings) { rankings = JSON.parse(storedRankings); } 
    } catch (e) { console.error("Error loading rankings:", e); rankings = []; } 

    const entryName = playerName
    
    rankings.push({ name: entryName, score: scoreValue }); 
    rankings.sort((a, b) => b.score - a.score); 
    if (rankings.length > MAX_RANKING_ENTRIES) { 
        rankings = rankings.slice(0, MAX_RANKING_ENTRIES); 
    } 
    try { 
        localStorage.setItem('bubbleShooterRanking', JSON.stringify(rankings)); 
        updateRankingDisplay(); 
    } catch (e) { console.error("Error saving rankings:", e); } }
function updateRankingDisplay() { /* ... */ if (!rankingListElement) return; let rankings = []; try { const storedRankings = localStorage.getItem('bubbleShooterRanking'); if (storedRankings) { rankings = JSON.parse(storedRankings); } } catch (e) { console.error("Error loading rankings for display:", e); rankings = []; } rankingListElement.innerHTML = ''; if (rankings.length === 0) { rankingListElement.innerHTML = '<li>No scores yet!</li>'; } else { rankings.forEach((entry, index) => { const listItem = document.createElement('li'); listItem.textContent = `${entry.name || 'Player'} - `; const scoreSpan = document.createElement('span'); scoreSpan.textContent = entry.score; listItem.appendChild(scoreSpan); rankingListElement.appendChild(listItem); }); } }
function updateTimerDisplay() { /* ... */ if (!timeDisplayElement) return; const remainingTimeMs = Math.max(0, GAME_TIME_LIMIT - gameTimer); const remainingSecondsTotal = Math.floor(remainingTimeMs / 1000); const minutes = Math.floor(remainingSecondsTotal / 60); const seconds = remainingSecondsTotal % 60; timeDisplayElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`; }

// --- 그리기 함수들 ---
function drawBubbles() { /* ... */ bubbles.forEach(bubble => { if (bubble) { ctx.save(); ctx.globalAlpha = bubble.alpha; const drawSize = bubbleSize * bubble.scale; const drawRadius = drawSize / 2; 
    const drawY = bubble.isFalling ? bubble.y : bubble.y + gridOffsetY; 
    if (bubble.img?.complete && bubble.img.naturalHeight !== 0) { ctx.drawImage(bubble.img, bubble.x - drawRadius, drawY - drawRadius, drawSize, drawSize); } else { ctx.fillStyle = bubble.color || 'grey'; ctx.beginPath(); ctx.arc(bubble.x, drawY, drawRadius, 0, Math.PI * 2); ctx.fill(); } ctx.restore(); } }); }
function drawShooter() { /* ... */ ctx.save(); ctx.translate(shooter.x + shooter.width / 2, shooter.y + shooter.height / 2); ctx.rotate(shooter.angle); ctx.drawImage(shooter.img, -shooter.width / 2, -shooter.height / 2, shooter.width, shooter.height); if (currentBubbleData) { ctx.drawImage(currentBubbleData.img, -bubbleRadius, -bubbleRadius - (shooterHeight * 0.1), bubbleSize, bubbleSize); } ctx.restore(); }
function drawNextBubble() { /* ... */ if (nextBubbleData) { ctx.drawImage(nextBubbleData.img, shooter.x - bubbleSize * 1.2, shooter.y + shooter.height / 3, bubbleSize * 0.8, bubbleSize * 0.8); } }

// ★ drawScore 함수는 삭제되었습니다

// 초기 랭킹 표시
updateRankingDisplay();