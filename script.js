document.addEventListener("DOMContentLoaded", function () {
    // Responsive Navigation Menu
    const navToggle = document.createElement("button");
    navToggle.innerHTML = "&#9776;"; // Hamburger menu icon
    navToggle.classList.add("nav-toggle");
    document.querySelector("header").prepend(navToggle);
    
    const navMenu = document.querySelector(".navmenu");
    navToggle.addEventListener("click", function () {
        navMenu.classList.toggle("active");
    });
    
    // Car Filtering Feature (Example: Filter by Price Range)
    const cars = document.querySelectorAll(".card");
    const filterButton = document.createElement("button");
    filterButton.textContent = "Show Affordable Cars (Below RS 10M)";
    filterButton.classList.add("filter-btn");
    document.body.insertBefore(filterButton, document.querySelector(".container"));
    
    filterButton.addEventListener("click", function () {
        cars.forEach(car => {
            const priceText = car.querySelector(".details p strong").nextSibling.nodeValue.trim();
            const price = parseInt(priceText.replace(/[^0-9]/g, ""), 10);
            if (price && price >= 10000000) {
                car.style.display = "none";
            } else {
                car.style.display = "block";
            }
        });
    });
    
    // Add to Cart Feature (Basic)
    const carCards = document.querySelectorAll(".card");
    carCards.forEach(card => {
        const addButton = document.createElement("button");
        addButton.textContent = "Add to Wishlist";
        addButton.classList.add("add-to-cart");
        card.appendChild(addButton);
        
        addButton.addEventListener("click", function () {
            alert(`${card.querySelector("h3").textContent} added to your wishlist!`);
        });
    });
});