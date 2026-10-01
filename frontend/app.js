document.addEventListener('DOMContentLoaded', () => {
    
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomCode = '';
    for (let i = 0; i < 5; i++) {
        randomCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const roomCodeElement = document.getElementById('room-code');
    if (roomCodeElement) {
        roomCodeElement.innerText = randomCode;
    }

    let isReady = false;
    const btnReady = document.getElementById('btn-ready');
    const myStatus = document.getElementById('my-status');

    if (btnReady && myStatus) {
        btnReady.addEventListener('click', () => {
            isReady = !isReady;

            if (isReady) {
                myStatus.innerText = 'ГОТОВ!';
                myStatus.classList.add('is-ready');
                btnReady.innerText = 'Отмена';
            } else {
                myStatus.innerText = 'НЕ ГОТОВ!';
                myStatus.classList.remove('is-ready');
                btnReady.innerText = 'Готов!';
            }
        });
    }
});
