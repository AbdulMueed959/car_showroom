# Smart Showroom Hub

A complete, commercial-grade automobile showroom management platform. Built with a Node.js/Express backend, SQLite database, and a vanilla HTML/CSS/JS frontend.

## Features

- **Public Marketplace**: Browse cars and parts from verified showrooms across the country.
- **Advanced Filtering**: Filter cars by brand, model, year, price, body type, condition, transmission, and city.
- **Car Comparison**: Compare specs of up to 3 cars side-by-side.
- **WhatsApp Integration**: Direct messaging to showroom owners via WhatsApp links for leads.
- **Showroom Dashboard**: Dedicated portal for owners to manage car listings, view test drive requests, handle leads, and view analytics.
- **Admin Panel**: Global management of users, showrooms, listings, and platform statistics.
- **Secure Authentication**: JWT-based auth via cookies, role-based access control (Customer, Owner, Admin).
- **Responsive Design**: Mobile-first, custom CSS-variable driven luxury dark theme without external frameworks like Bootstrap.

## Prerequisites

- Node.js (v18+ recommended)
- npm

## Installation & Setup

1. **Clone or Extract the Repository:**
   Navigate into the project root directory.

2. **Install Dependencies:**
   ```bash
   npm install
   ```

3. **Environment Setup:**
   Copy the example env file and update if needed:
   ```bash
   cp .env.example .env
   ```

4. **Initialize Database & Run Development Server:**
   The database will automatically initialize and seed sample data on the first run.
   ```bash
   npm run dev
   ```

5. **Access the Application:**
   Open your browser and navigate to `http://localhost:3000`.

## Default Seed Credentials

Upon first initialization, the following users are created:

- **Admin Account**: 
  - Email: `admin@showroomhub.com`
  - Password: `Admin@123`

- **Sample Showroom Owners**:
  - Email: `owner1@smartshowroom.com` / Password: `Owner@123`
  - Email: `owner2@eliteautos.com` / Password: `Owner@123`

## Folder Structure Explanation

- `/database/` - Contains the `init.js` script responsible for schema creation and initial seeding.
- `/middleware/` - Contains authentication middleware (`auth.js`) for protecting API routes.
- `/public/` - The entire frontend vanilla SPA. Includes HTML files, `/css/style.css`, and `/js/main.js`.
- `/routes/` - Express API route handlers for auth, cars, parts, dashboard, admin, leads, testdrives, and more.
- `/uploads/` - Local storage directory for uploaded car and part images (generated automatically).
- `server.js` - Main application entry point that configures Express, security, limits, and static serving.

## License
Proprietary / Closed Source.
