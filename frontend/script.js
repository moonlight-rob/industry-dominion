const gameState = {
    currentUser: "Player_1",
    isAuthorized: false,
    activeLobby: null,
    playersInLobby: []
};

function switchScreen(screenId, clickedButton) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.add('hidden');
    });
    
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.remove('hidden');
    }

    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active-nav');
    });

    if (clickedButton) {
        clickedButton.classList.add('active-nav');
    }

    document.getElementById('nav-menu').classList.remove('open');
}

function toggleMobileMenu() {
    document.getElementById('nav-menu').classList.toggle('open');
}


document.addEventListener('DOMContentLoaded', () => {
    const loginBtn = document.querySelector('#auth-screen .btn-primary');
    const registerBtn = document.querySelector('#auth-screen .btn-success');

    if (loginBtn) {
        loginBtn.addEventListener('click', () => {
            const inputs = document.querySelectorAll('#auth-screen .auth-box:first-child input');
            const usernameInput = inputs[0].value.trim();
            
            if (usernameInput) {
                gameState.currentUser = usernameInput;
                gameState.isAuthorized = true;
                updateProfileUI();
                alert(`Добро пожаловать, ${gameState.currentUser}!`);
                switchScreen('profile-screen');
            } else {
                alert('Пожалуйста, введите логин для входа.');
            }
        });
    }

    if (registerBtn) {
        registerBtn.addEventListener('click', () => {
            const regInput = document.querySelector('#auth-screen .auth-box:last-child input[type="text"]');
            const usernameInput = regInput ? regInput.value.trim() : "";

            if (usernameInput) {
                gameState.currentUser = usernameInput;
                gameState.isAuthorized = true;
                updateProfileUI();
                alert(`Аккаунт ${gameState.currentUser} успешно создан!`);
                switchScreen('profile-screen');
            } else {
                alert('Пожалуйста, придумайте логин для регистрации.');
            }
        });
    }
    
    renderLobby();
});

function updateProfileUI() {
    const profileNameSpan = document.getElementById('username');
    if (profileNameSpan) {
        profileNameSpan.textContent = gameState.currentUser;
    }
    const hostLi = document.querySelector('.players-list .host');
    if (hostLi) {
        hostLi.innerHTML = `${gameState.currentUser} <span class="crown">👑</span>`;
    }
}


function generateLobbyCode() {
    return Math.floor(10000 + Math.random() * 90000).toString();
}

function renderLobby() {
    const activeLobbyBox = document.getElementById('active-lobby');
    const lobbySetup = document.querySelector('.lobby-setup');
    const currentLobbyIdSpan = document.getElementById('current-lobby-id');

    if (gameState.activeLobby) {
        if (activeLobbyBox) activeLobbyBox.style.display = 'block';
        if (lobbySetup) lobbySetup.style.display = 'none';
        if (currentLobbyIdSpan) currentLobbyIdSpan.textContent = gameState.activeLobby;
    } else {
        if (activeLobbyBox) activeLobbyBox.style.display = 'none';
        if (lobbySetup) lobbySetup.style.display = 'flex';
    }
}

function createLobby() {
    gameState.activeLobby = generateLobbyCode();
    gameState.playersInLobby = [gameState.currentUser, "Guest_452"];
    renderLobby();
    console.log(`Лобби #${gameState.activeLobby} успешно инициализировано.`);
}

function joinLobby() {
    const codeInput = document.getElementById('lobby-code');
    const code = codeInput ? codeInput.value.trim() : "";

    if (code.length >= 4) {
        gameState.activeLobby = code;
        gameState.playersInLobby = [gameState.currentUser, "Guest_452"];
        renderLobby();
        if (codeInput) codeInput.value = ""; 
    } else {
        alert('Пожалуйста, введите корректный код комнаты (минимум 4 знака).');
    }
}

function leaveLobby() {
    if (confirm('Вы уверены, что хотите покинуть текущую комнату лобби?')) {
        gameState.activeLobby = null;
        gameState.playersInLobby = [];
        renderLobby();
    }
}


function startBattle() {
    const startBtn = document.querySelector('.btn-start');
    if (!startBtn || startBtn.disabled) return;

    let countdown = 3;
    startBtn.disabled = true;
    startBtn.style.background = 'linear-gradient(180deg, #555 0%, #222 100%)';
    startBtn.style.borderColor = '#444';
    startBtn.style.boxShadow = 'none';
    
    startBtn.textContent = `⚙️ ЗАПУСК ЧЕРЕЗ ${countdown}...`;

    const timer = setInterval(() => {
        countdown--;
        if (countdown > 0) {
            startBtn.textContent = `⚙️ ЗАПУСК ЧЕРЕЗ ${countdown}...`;
        } else {
            clearInterval(timer);
            startBtn.textContent = "⚔️ БОЙ НАЧАТ!";
            startBtn.style.background = 'linear-gradient(180deg, #16a34a 0%, #15803d 100%)';
            startBtn.style.borderColor = '#4ade80';
            
            setTimeout(() => {
                alert('Перенаправление на игровое поле... Карты раздаются!');
                window.location.href = 'arena.html'; 
                
                startBtn.disabled = false;
                startBtn.textContent = "⚔️ НАЧАТЬ БОЙ";
                startBtn.style = ""; 
            }, 800);
        }
    }, 1000);
}

