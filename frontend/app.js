document.addEventListener('DOMContentLoaded', () => {

    const chars = 'ACDFJKLNPSTVWXYZ345689';
    let randomCode = '';
    for (let i = 0; i < 5; i++) {
        randomCode += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    const roomCodeElement = document.getElementById('room-code');
    if (roomCodeElement) {
        roomCodeElement.innerText = randomCode;
    }

    let isP1Ready = false;
    let isP2Ready = true;
    let countdownTimer = null;
    let timeLeft = 10;

    const btnReady = document.getElementById('btn-ready');
    const myStatus = document.getElementById('my-status');
    const footerText = document.querySelector('.footer span');

    function checkAllReady() {
        if (isP1Ready && isP2Ready) {
            if (!countdownTimer) {
                timeLeft = 10;
                updateFooterCountdown();

                countdownTimer = setInterval(() => {
                    timeLeft--;
                    updateFooterCountdown();

                    if (timeLeft <= 0) {
                        clearInterval(countdownTimer);
                        window.location.href = 'game.html';
                    }
                }, 1000);
            }
        } else {
            if (countdownTimer) {
                clearInterval(countdownTimer);
                countdownTimer = null;
                footerText.innerText = 'Ждём всех игроков для старта';
            }
        }
    }

    function updateFooterCountdown() {
        if (footerText) {
            footerText.innerText = `Игра начнётся через: ${timeLeft} сек...`;
        }
    }

    if (btnReady && myStatus) {
        btnReady.addEventListener('click', () => {
            isP1Ready = !isP1Ready;

            if (isP1Ready) {
                myStatus.innerText = 'ГОТОВ!';
                myStatus.classList.add('is-ready');
                btnReady.innerText = 'Отмена';
            } else {
                myStatus.innerText = 'НЕ ГОТОВ!';
                myStatus.classList.remove('is-ready');
                btnReady.innerText = 'Готов!';
            }

            checkAllReady();
        });
    }
});
