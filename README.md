# SMART CITY BUS TRACKER

A real-time public transportation tracking and passenger crowd monitoring web application built for small cities in India (**Kaveripuram Demo Transit Network**).

Passengers can see where every bus is located, its ETA and distance to their stop, current onboard passenger count, available seats, crowd level, and upcoming stops — updated in real time without page refreshes.

---

## Features

- **Passenger Dashboard**
  - Live bus tracking on **Google Maps** (with automatic **Demo Simulation Vector Map** fallback before API keys are configured)
  - Search by **bus number**, **route**, **starting location**, **destination**, or **nearby stop**
  - Select **boarding stop** and **destination stop** with live **ETA**, **distance**, and **next 3 upcoming stops**
  - Live **Passenger Count**, **Max Capacity**, **Available Seats**, animated progress bar, and **Crowd Status** (`LOW CROWD` 0–40%, `MODERATE CROWD` 41–75%, `HIGH CROWD` 76–100%)
  - **Favourite Routes**, **Arrival Notifications** (alerts within 3 minutes), **Dark Mode**, and mobile-first responsive navigation
- **Passenger Count Management**
  - Dedicated conductor/operator module with **`PASSENGER BOARDED (+1)`** and **`PASSENGER EXITED (-1)`** controls
  - Prevents counts below `0` or above maximum bus capacity
  - Logs every update with `busId`, `stopId`, and `timestamp`
  - Includes a hardware-ready adapter (`src/services/passengerCounterAdapter.js`) designed for future **IR door-beam sensors**, **IoT gateways**, or **edge camera counting**
- **Driver / Conductor Dashboard**
  - Role-protected console to **Start Trip**, **End Trip**, **Share Live Location** (`navigator.geolocation` GPS with permission/error handling), or toggle **Demo Simulation Mode**
  - Live GPS telemetry readout, route stop sequence, and embedded onboard passenger counter
- **Admin Dashboard**
  - Add, edit, and delete **Buses** (with capacity & driver/conductor assignments)
  - Create and manage **Routes** and **Bus Stops**
  - Monitor live fleet locations, active/completed trips, route occupancy analytics, and seed Firestore sample data
- **Sample Demo Data (Zero-Config Ready)**
  - **5 sample buses**, **3 routes**, and **10 bus stops** for the fictional small Indian city of **Kaveripuram**
  - Real-time cross-tab synchronization via `BroadcastChannel` + `localStorage` in Demo Mode

---

## Project Structure

```text
src/
  assets/         # App SVG icons and visual assets
  components/     # LiveMap, BusCard, PassengerCountPanel, CrowdIndicators, Navigation, AuthModal
  dashboards/     # PassengerDashboard, DriverDashboard, AdminDashboard
  firebase/       # Firebase SDK initialization & env-driven config
  hooks/          # useTransitData, useAuth, useDriverGps, useFavoritesAndAlerts, useTheme
  pages/          # LiveMapPage, PassengerCountPage, TripHistoryPage, ProfilePage
  services/       # transitService, authService, demoData, passengerCounterAdapter
  styles/         # Tailwind CSS & custom animations
  utils/          # Haversine distance, ETA, crowd status, bearing & stop progress helpers
firestore.rules   # Role-based Firestore security rules
database.rules.json # Firebase Realtime Database rules
```

---

## Installation & Running Locally

### Prerequisites
- **Node.js** v18+ (verified with Node v22.14.0)
- **npm** v9+

### Setup

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default: `http://localhost:5173`).

> The application works immediately in **Demo Simulation Mode** without configuring any `.env` keys!

---

## Environment Variables Setup (`.env`)

Copy `.env.example` to `.env` in the project root and populate your keys:

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://your_project_id-default-rtdb.asia-southeast1.firebasedatabase.app
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id

VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
VITE_FORCE_DEMO_MODE=false
```

Never commit `.env` to version control.

---

## Firebase Setup

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** → **Email/Password** provider.
3. Create a **Cloud Firestore** database and deploy `firestore.rules`.
4. Create a **Realtime Database** instance and deploy `database.rules.json`.
5. Add a Web App in Project Settings and copy the config values into `.env`.
6. Create your user accounts in Firebase Auth and add corresponding documents in `users/{uid}` with `role: "admin" | "driver" | "conductor" | "passenger"`.
7. Sign in as Admin in the app and click **Seed Firestore Data** in the Admin Dashboard to populate the 5 sample buses, 3 routes, and 10 stops into Firestore.

### Firestore Collections Schema
- `users`: `{ userId, name, email, role }`
- `buses`: `{ busId, busNumber, routeId, capacity, currentPassengers, status, driverId, driverName, conductorName }`
- `routes`: `{ routeId, routeName, startingPoint, destination, stops[] }`
- `stops`: `{ stopId, name, landmark, latitude, longitude, zone }`
- `busLocations`: `{ busId, latitude, longitude, timestamp, currentStop, nextStop, source, isSimulated }`
- `trips`: `{ tripId, busId, driverId, startTime, endTime, status, peakPassengers }`
- `passengerUpdates`: `{ updateId, busId, passengerChange, currentCount, stopId, timestamp, source }`

---

## Google Maps API Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Enable:
   - **Maps JavaScript API**
   - **Directions API**
3. Create an API Key restricted to your HTTP referrer (e.g., `http://localhost:5173/*`).
4. Set `VITE_GOOGLE_MAPS_API_KEY` in `.env`.

When `VITE_GOOGLE_MAPS_API_KEY` is omitted or left as placeholder, the app automatically displays the interactive **Demo Vector Transit Map** clearly labeled **`DEMO SIMULATION MODE`**.

---

## Demo Login Credentials

In Demo Mode you can either use the **One-Click Role Switch** buttons in the Sign-In modal or log in with:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Passenger** | `passenger@smartbus.in` | `Demo@123` |
| **Driver** | `driver@smartbus.in` | `Demo@123` |
| **Conductor** | `conductor@smartbus.in` | `Demo@123` |
| **Admin** | `admin@smartbus.in` | `Admin@123` |
