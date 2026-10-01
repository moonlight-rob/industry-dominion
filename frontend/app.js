const chars = 'ABCEFGJKMPQTUWXYZ23589';
let randomCode = '';
for (let i = 0; i < 5; i++) {
    randomCode += chars.charAt(Math.floor(Math.random() * chars.length));
}
document.getElementById('room-code').innerText = randomCode;

let isReady = false;
const btnReady = document.getElementById('btn-ready');
const myStatus = document.getElementById('my-status');

btnReady.addEventListener('click', () => {
    isReady = !isReady;

    if (isReady) {
        myStatus.innerText = 'ГОТОВ!';
        myStatus.classList.add('is-ready');
        btnReady.innerText = 'ОТМЕНИТЬ ГОТОВНОСТЬ';
    } else {
        myStatus.innerText = 'НЕ ГОТОВ!';
        myStatus.classList.remove('is-ready');
        btnReady.innerText = "ГОТОВ!";
    }
});
