// Navigation Menu Toggle
const menuToggle = document.createElement('button');
menuToggle.innerText = '☰ Menu';
menuToggle.classList.add('menu-toggle');
document.body.prepend(menuToggle);

const navMenu = document.querySelector('.navmenu');
menuToggle.addEventListener('click', () => {
    navMenu.classList.toggle('active');
});

// Image Slider (Basic)
let currentIndex = 0;
const images = document.querySelectorAll('.car-image');

function changeImage() {
    images.forEach(img => img.style.display = 'none');
    images[currentIndex].style.display = 'block';
    currentIndex = (currentIndex + 1) % images.length;
}
setInterval(changeImage, 3000);

// Price Conversion (USD to PKR)
const exchangeRate = 280; // Example rate
const prices = document.querySelectorAll('.details p strong');
const toggleCurrency = document.createElement('button');
toggleCurrency.innerText = 'Toggle Currency';
toggleCurrency.classList.add('currency-toggle');
document.body.prepend(toggleCurrency);

let inUSD = false;
toggleCurrency.addEventListener('click', () => {
    inUSD = !inUSD;
    prices.forEach(price => {
        let value = parseInt(price.innerText.replace(/\D/g, ''));
        price.innerText = `Starting From: ${inUSD ? '$' + (value / exchangeRate).toFixed(2) : 'RS: ' + value.toLocaleString()} /-`;
    });
});

// Search and Filter Functionality
const searchInput = document.createElement('input');
searchInput.setAttribute('type', 'text');
searchInput.setAttribute('placeholder', 'Search Vehicles...');
document.body.prepend(searchInput);

searchInput.addEventListener('input', () => {
    const filter = searchInput.value.toLowerCase();
    document.querySelectorAll('.card').forEach(card => {
        const title = card.querySelector('h3').innerText.toLowerCase();
        card.style.display = title.includes(filter) ? 'block' : 'none';
    });
});

// Social Media Icon Click Alerts
document.querySelectorAll('footer i').forEach(icon => {
    icon.style.cursor = 'pointer';
    icon.addEventListener('click', () => {
        alert(`Redirecting to ${icon.classList[1].replace('bi-', '')}`);
    });
});

// Dark Mode Toggle
const darkModeToggle = document.createElement('button');
darkModeToggle.innerText = 'Toggle Dark Mode';
darkModeToggle.classList.add('dark-mode-toggle');
document.body.prepend(darkModeToggle);

darkModeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
});

// Animate Car Cards
const carCards = document.querySelectorAll('.card');
carCards.forEach((card, index) => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(20px)';
    setTimeout(() => {
        card.style.transition = 'opacity 0.5s ease-out, transform 0.5s ease-out';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
    }, index * 200);
});

// Back to Top Button
const backToTop = document.createElement('button');
backToTop.innerText = '↑ Top';
backToTop.classList.add('back-to-top');
document.body.appendChild(backToTop);

window.addEventListener('scroll', () => {
    if (window.scrollY > 300) {
        backToTop.style.display = 'block';
    } else {
        backToTop.style.display = 'none';
    }
});

backToTop.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});
