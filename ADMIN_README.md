# Smart Showroom Hub — Admin Panel Guide

## Admin Login Credentials
- **Email:** admin@showroomhub.com
- **Password:** Admin@123
- **URL:** http://localhost:3000/admin.html

## How to Run (Ubuntu)

```bash
# 1. Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# 2. Go into the project folder
cd "showroom website"

# 3. Install dependencies
npm install

# 4. Start the server
npm start

# 5. Open browser
# http://localhost:3000
```

---

## Admin Panel Features

### Overview
- Live stats: Users, Showrooms, Cars, Parts, Leads, Test Drives, Reviews
- Pending actions counter (test drives pending, reviews pending)
- Quick navigation to each section

### Analytics
- Cars by Brand (bar chart)
- Cars by City (bar chart)
- Leads by Source (bar chart)
- Top viewed cars
- Recent lead activity feed

### Users Management
- View ALL users (customers, owners, admins)
- Filter by role
- Search by name/email
- Suspend / Activate accounts
- Delete users

### Showrooms Management
- View all showroom owners with full details
- See total cars and leads per showroom
- Verify / Unverify showrooms (shows verified badge)
- Suspend / Activate showrooms
- View full detail modal (address, phone, WhatsApp, rating)

### Car Listings
- View all cars across all showrooms
- Filter: All / Available / Sold / Featured
- Search by car name, brand, showroom, owner
- Toggle featured status
- View full car detail modal
- Delete listings
- Direct link to car listing page

### Parts Inventory
- View all parts from all showrooms
- Filter and search
- See owner, showroom, price, quantity, condition

### Leads
- View ALL customer inquiries platform-wide
- See customer contact details
- See which car they inquired about
- Lead stage tracking (New → Contacted → Negotiating → Closed)

### Test Drives
- View all booking requests
- Filter by status (Pending / Approved / Completed / Rejected)
- Approve or Reject pending requests
- Mark approved drives as completed
- View full booking detail modal

### Reviews
- View all reviews
- Filter: Pending / Approved
- Approve or unapprove reviews
- Delete reviews

---

## Default Test Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@showroomhub.com | Admin@123 |
| Owner 1 | owner1@smartshowroom.com | Owner@123 |
| Owner 2 | owner2@eliteautos.com | Owner@123 |

