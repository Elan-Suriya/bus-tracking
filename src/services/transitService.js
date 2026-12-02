import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  addDoc,
  query,
  orderBy,
  limit,
  writeBatch,
} from 'firebase/firestore';
import { ref, set as rtdbSet, onValue } from 'firebase/database';
import { db, rtdb, isFirebaseConfigured } from '../firebase/config';
import {
  INITIAL_BUSES,
  INITIAL_ROUTES,
  INITIAL_STOPS,
  INITIAL_BUS_LOCATIONS,
  INITIAL_TRIPS,
  INITIAL_PASSENGER_UPDATES,
} from './demoData';
import {
  calculateBearing,
  findNearestStop,
  interpolateLatLng,
} from '../utils/transitCalculations';
import { COUNTER_SOURCES, validatePassengerDelta } from './passengerCounterAdapter';

const DEMO_STORAGE_KEY = 'smart_city_bus_demo_state_v1';
const BROADCAST_CHANNEL_NAME = 'smart_city_bus_tracker_sync';

function cloneDeep(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function createDefaultDemoState() {
  return {
    buses: cloneDeep(INITIAL_BUSES),
    routes: cloneDeep(INITIAL_ROUTES),
    stops: cloneDeep(INITIAL_STOPS),
    busLocations: cloneDeep(INITIAL_BUS_LOCATIONS),
    trips: cloneDeep(INITIAL_TRIPS),
    passengerUpdates: cloneDeep(INITIAL_PASSENGER_UPDATES),
    simulationEnabled: true,
    lastUpdated: Date.now(),
  };
}

class TransitDataEngine {
  constructor() {
    this.listeners = new Set();
    this.state = this.loadDemoState();
    this.simTimer = null;
    this.channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(BROADCAST_CHANNEL_NAME)
        : null;
    this.firebaseUnsubscribers = [];
    this.firebaseMode = isFirebaseConfigured && Boolean(db);

    if (this.channel) {
      this.channel.onmessage = (event) => {
        if (event?.data?.type === 'STATE_SYNC' && event.data.payload) {
          this.state = event.data.payload;
          this.notifyListeners();
        }
      };
    }

    if (this.firebaseMode) {
      this.initFirebaseListeners();
    } else {
      this.startDemoSimulationLoop();
    }
  }

  loadDemoState() {
    try {
      const saved = localStorage.getItem(DEMO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.buses?.length && parsed?.routes?.length && parsed?.stops?.length) {
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return createDefaultDemoState();
  }

  persistDemoState(broadcast = true) {
    if (this.firebaseMode) return;
    try {
      this.state.lastUpdated = Date.now();
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(this.state));
      if (broadcast && this.channel) {
        this.channel.postMessage({ type: 'STATE_SYNC', payload: this.state });
      }
    } catch {
      // Storage quota fallback
    }
  }

  notifyListeners() {
    const snapshot = {
      ...this.state,
      mode: this.firebaseMode ? 'firebase' : 'demo',
    };
    this.listeners.forEach((cb) => cb(snapshot));
  }

  subscribe(callback) {
    this.listeners.add(callback);
    callback({
      ...this.state,
      mode: this.firebaseMode ? 'firebase' : 'demo',
    });
    return () => {
      this.listeners.delete(callback);
    };
  }

  initFirebaseListeners() {
    this.firebaseUnsubscribers.forEach((unsub) => unsub());
    this.firebaseUnsubscribers = [];

    const unsubBuses = onSnapshot(collection(db, 'buses'), (snap) => {
      if (!snap.empty) {
        this.state.buses = snap.docs.map((d) => ({ busId: d.id, ...d.data() }));
        this.notifyListeners();
      }
    });

    const unsubRoutes = onSnapshot(collection(db, 'routes'), (snap) => {
      if (!snap.empty) {
        this.state.routes = snap.docs.map((d) => ({ routeId: d.id, ...d.data() }));
        this.notifyListeners();
      }
    });

    const unsubStops = onSnapshot(collection(db, 'stops'), (snap) => {
      if (!snap.empty) {
        this.state.stops = snap.docs.map((d) => ({ stopId: d.id, ...d.data() }));
        this.notifyListeners();
      }
    });

    const unsubLocations = onSnapshot(collection(db, 'busLocations'), (snap) => {
      const nextLocs = { ...this.state.busLocations };
      snap.docs.forEach((d) => {
        nextLocs[d.id] = { busId: d.id, ...d.data() };
      });
      this.state.busLocations = nextLocs;
      this.notifyListeners();
    });

    const unsubTrips = onSnapshot(
      query(collection(db, 'trips'), orderBy('startTime', 'desc'), limit(40)),
      (snap) => {
        this.state.trips = snap.docs.map((d) => ({ tripId: d.id, ...d.data() }));
        this.notifyListeners();
      }
    );

    const unsubUpdates = onSnapshot(
      query(collection(db, 'passengerUpdates'), orderBy('timestamp', 'desc'), limit(50)),
      (snap) => {
        this.state.passengerUpdates = snap.docs.map((d) => ({
          updateId: d.id,
          ...d.data(),
        }));
        this.notifyListeners();
      }
    );

    this.firebaseUnsubscribers.push(
      unsubBuses,
      unsubRoutes,
      unsubStops,
      unsubLocations,
      unsubTrips,
      unsubUpdates
    );

    if (rtdb) {
      const unsubRtdbLocs = onValue(ref(rtdb, 'liveLocations'), (snap) => {
        const val = snap.val();
        if (val) {
          this.state.busLocations = { ...this.state.busLocations, ...val };
          this.notifyListeners();
        }
      });
      const unsubRtdbCounts = onValue(ref(rtdb, 'liveCounts'), (snap) => {
        const val = snap.val();
        if (val) {
          this.state.buses = this.state.buses.map((b) =>
            val[b.busId]
              ? { ...b, currentPassengers: val[b.busId].currentPassengers }
              : b
          );
          this.notifyListeners();
        }
      });
      this.firebaseUnsubscribers.push(unsubRtdbLocs, unsubRtdbCounts);
    }
  }

  startDemoSimulationLoop() {
    if (this.simTimer) clearInterval(this.simTimer);
    this.simTimer = setInterval(() => {
      if (!this.state.simulationEnabled) return;
      this.stepSimulation();
    }, 2200);
  }

  setSimulationEnabled(enabled) {
    this.state.simulationEnabled = Boolean(enabled);
    this.persistDemoState();
    this.notifyListeners();
  }

  resetDemoData() {
    this.state = createDefaultDemoState();
    this.persistDemoState();
    this.notifyListeners();
  }

  stepSimulation() {
    const stopsMap = Object.fromEntries(this.state.stops.map((s) => [s.stopId, s]));
    const routesMap = Object.fromEntries(this.state.routes.map((r) => [r.routeId, r]));
    let changed = false;

    const updatedLocations = { ...this.state.busLocations };

    this.state.buses.forEach((bus) => {
      if (bus.status !== 'active') return;
      const loc = updatedLocations[bus.busId];
      // Strictly separate simulated buses from live driver GPS buses
      if (!loc || loc.source === 'DRIVER_GPS' || loc.isSimulated === false) return;

      const route = routesMap[bus.routeId];
      if (!route || !route.stops || route.stops.length < 2) return;

      const stopIds = route.stops;
      let direction = loc.direction === -1 ? -1 : 1;
      let segIdx = typeof loc.segmentIndex === 'number' ? loc.segmentIndex : 0;
      let progress =
        typeof loc.segmentProgress === 'number' ? loc.segmentProgress + 0.14 : 0.14;

      if (progress >= 1) {
        progress = 0;
        if (direction === 1) {
          if (segIdx + 1 < stopIds.length - 1) {
            segIdx += 1;
          } else {
            direction = -1;
            segIdx = stopIds.length - 1;
          }
        } else {
          if (segIdx - 1 > 0) {
            segIdx -= 1;
          } else {
            direction = 1;
            segIdx = 0;
          }
        }
      }

      const fromStopId = stopIds[segIdx];
      const toStopId =
        direction === 1
          ? stopIds[Math.min(stopIds.length - 1, segIdx + 1)]
          : stopIds[Math.max(0, segIdx - 1)];

      const fromStop = stopsMap[fromStopId];
      const toStop = stopsMap[toStopId];
      if (!fromStop || !toStop) return;

      const coords = interpolateLatLng(fromStop, toStop, progress);
      const heading = calculateBearing(
        fromStop.latitude,
        fromStop.longitude,
        toStop.latitude,
        toStop.longitude
      );

      updatedLocations[bus.busId] = {
        ...loc,
        busId: bus.busId,
        latitude: Number(coords.latitude.toFixed(6)),
        longitude: Number(coords.longitude.toFixed(6)),
        currentStop: fromStopId,
        nextStop: toStopId,
        segmentIndex: segIdx,
        segmentProgress: Number(progress.toFixed(2)),
        direction,
        speedKmh: 22 + ((bus.busId.charCodeAt(bus.busId.length - 1) + Math.floor(progress * 10)) % 11),
        heading: Math.round(heading),
        source: 'DEMO_SIMULATION',
        isSimulated: true,
        timestamp: Date.now(),
      };
      changed = true;
    });

    if (changed) {
      this.state.busLocations = updatedLocations;
      this.persistDemoState(false);
      this.notifyListeners();
    }
  }

  async updatePassengerCount({
    busId,
    delta,
    stopId = null,
    updatedBy = 'Conductor',
    source = COUNTER_SOURCES.MANUAL_CONDUCTOR,
  }) {
    const bus = this.state.buses.find((b) => b.busId === busId);
    if (!bus) {
      return { ok: false, error: 'Selected bus not found.' };
    }

    const validation = validatePassengerDelta(bus.currentPassengers, bus.capacity, delta);
    if (!validation.allowed) {
      return { ok: false, error: validation.reason };
    }

    const loc = this.state.busLocations[busId];
    const resolvedStopId = stopId || loc?.currentStop || null;
    const stopObj = this.state.stops.find((s) => s.stopId === resolvedStopId);

    const updateRecord = {
      updateId: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      busId,
      busNumber: bus.busNumber,
      passengerChange: delta,
      currentCount: validation.nextCount,
      stopId: resolvedStopId,
      stopName: stopObj?.name || 'En Route',
      source,
      updatedBy,
      timestamp: Date.now(),
    };

    if (this.firebaseMode) {
      await updateDoc(doc(db, 'buses', busId), {
        currentPassengers: validation.nextCount,
      });
      await addDoc(collection(db, 'passengerUpdates'), updateRecord);
      if (rtdb) {
        await rtdbSet(ref(rtdb, `liveCounts/${busId}`), {
          currentPassengers: validation.nextCount,
          updatedAt: Date.now(),
        });
      }
    } else {
      this.state.buses = this.state.buses.map((b) =>
        b.busId === busId ? { ...b, currentPassengers: validation.nextCount } : b
      );
      this.state.passengerUpdates = [updateRecord, ...this.state.passengerUpdates].slice(0, 80);

      // Update active trip peak if applicable
      this.state.trips = this.state.trips.map((t) =>
        t.busId === busId && t.status === 'active'
          ? {
              ...t,
              peakPassengers: Math.max(t.peakPassengers || 0, validation.nextCount),
            }
          : t
      );

      this.persistDemoState();
      this.notifyListeners();
    }

    return { ok: true, newCount: validation.nextCount, updateRecord };
  }

  async pushBusLocation({
    busId,
    latitude,
    longitude,
    speedKmh = 26,
    heading = 0,
    currentStopId = null,
    source = 'DRIVER_GPS',
  }) {
    const bus = this.state.buses.find((b) => b.busId === busId);
    const route = this.state.routes.find((r) => r.routeId === bus?.routeId);
    const routeStops = (route?.stops || [])
      .map((id) => this.state.stops.find((s) => s.stopId === id))
      .filter(Boolean);

    let resolvedCurrentStop = currentStopId;
    let resolvedNextStop = this.state.busLocations[busId]?.nextStop || null;

    if (!resolvedCurrentStop && routeStops.length) {
      const nearest = findNearestStop(latitude, longitude, routeStops);
      if (nearest.stop) {
        resolvedCurrentStop = nearest.stop.stopId;
        const idx = routeStops.findIndex((s) => s.stopId === nearest.stop.stopId);
        resolvedNextStop =
          routeStops[Math.min(routeStops.length - 1, idx + 1)]?.stopId ||
          nearest.stop.stopId;
      }
    }

    const payload = {
      ...(this.state.busLocations[busId] || {}),
      busId,
      latitude,
      longitude,
      speedKmh: Math.round(speedKmh || 24),
      heading: Math.round(heading || 0),
      currentStop: resolvedCurrentStop,
      nextStop: resolvedNextStop,
      source,
      isSimulated: source === 'DEMO_SIMULATION',
      timestamp: Date.now(),
    };

    if (this.firebaseMode) {
      await setDoc(doc(db, 'busLocations', busId), payload, { merge: true });
      if (rtdb) {
        await rtdbSet(ref(rtdb, `liveLocations/${busId}`), payload);
      }
    } else {
      this.state.busLocations = {
        ...this.state.busLocations,
        [busId]: payload,
      };
      this.persistDemoState();
      this.notifyListeners();
    }

    return payload;
  }

  async advanceBusStop(busId) {
    const bus = this.state.buses.find((b) => b.busId === busId);
    const route = this.state.routes.find((r) => r.routeId === bus?.routeId);
    const loc = this.state.busLocations[busId];
    if (!bus || !route || !route.stops?.length) return null;

    const currentIdx = Math.max(
      0,
      route.stops.findIndex((id) => id === (loc?.currentStop || route.stops[0]))
    );
    const nextIdx = (currentIdx + 1) % route.stops.length;
    const afterNextIdx = (nextIdx + 1) % route.stops.length;
    const stopObj = this.state.stops.find((s) => s.stopId === route.stops[nextIdx]);
    if (!stopObj) return null;

    const updatedLoc = {
      ...(loc || {}),
      busId,
      latitude: stopObj.latitude,
      longitude: stopObj.longitude,
      currentStop: route.stops[nextIdx],
      nextStop: route.stops[afterNextIdx],
      segmentIndex: nextIdx,
      segmentProgress: 0,
      timestamp: Date.now(),
    };

    if (this.firebaseMode) {
      await setDoc(doc(db, 'busLocations', busId), updatedLoc, { merge: true });
    } else {
      this.state.busLocations = {
        ...this.state.busLocations,
        [busId]: updatedLoc,
      };
      this.persistDemoState();
      this.notifyListeners();
    }
    return stopObj;
  }

  async startBusTrip({ busId, driverId, driverName, useRealGps = true }) {
    const bus = this.state.buses.find((b) => b.busId === busId);
    if (!bus) return { ok: false, error: 'Bus not found' };

    const newTrip = {
      tripId: `trip-${Date.now()}`,
      busId,
      busNumber: bus.busNumber,
      routeId: bus.routeId,
      driverId,
      driverName: driverName || bus.driverName,
      startTime: Date.now(),
      endTime: null,
      status: 'active',
      peakPassengers: bus.currentPassengers || 0,
    };

    const existingLoc = this.state.busLocations[busId];
    const source = useRealGps ? 'DRIVER_GPS' : 'DEMO_SIMULATION';

    if (this.firebaseMode) {
      await updateDoc(doc(db, 'buses', busId), {
        status: 'active',
        isSimulated: !useRealGps,
      });
      await setDoc(doc(db, 'trips', newTrip.tripId), newTrip);
      if (existingLoc) {
        await setDoc(
          doc(db, 'busLocations', busId),
          {
            ...existingLoc,
            source,
            isSimulated: !useRealGps,
            timestamp: Date.now(),
          },
          { merge: true }
        );
      }
    } else {
      this.state.buses = this.state.buses.map((b) =>
        b.busId === busId
          ? { ...b, status: 'active', isSimulated: !useRealGps }
          : b
      );
      this.state.trips = [
        newTrip,
        ...this.state.trips.map((t) =>
          t.busId === busId && t.status === 'active'
            ? { ...t, status: 'completed', endTime: Date.now() }
            : t
        ),
      ];
      if (existingLoc) {
        this.state.busLocations = {
          ...this.state.busLocations,
          [busId]: {
            ...existingLoc,
            source,
            isSimulated: !useRealGps,
            timestamp: Date.now(),
          },
        };
      }
      this.persistDemoState();
      this.notifyListeners();
    }

    return { ok: true, trip: newTrip };
  }

  async endBusTrip({ busId, tripId = null }) {
    const activeTrip =
      this.state.trips.find((t) => (tripId ? t.tripId === tripId : t.busId === busId && t.status === 'active'));

    if (this.firebaseMode) {
      await updateDoc(doc(db, 'buses', busId), { status: 'inactive' });
      if (activeTrip) {
        await updateDoc(doc(db, 'trips', activeTrip.tripId), {
          status: 'completed',
          endTime: Date.now(),
        });
      }
    } else {
      this.state.buses = this.state.buses.map((b) =>
        b.busId === busId ? { ...b, status: 'inactive' } : b
      );
      if (activeTrip) {
        this.state.trips = this.state.trips.map((t) =>
          t.tripId === activeTrip.tripId
            ? { ...t, status: 'completed', endTime: Date.now() }
            : t
        );
      }
      this.persistDemoState();
      this.notifyListeners();
    }

    return { ok: true };
  }

  // ---------------- ADMIN CRUD ----------------
  async saveBus(busPayload) {
    const isNew = !busPayload.busId;
    const busId = busPayload.busId || `bus-${Date.now()}`;
    const record = {
      busId,
      busNumber: busPayload.busNumber.trim().toUpperCase(),
      routeId: busPayload.routeId,
      capacity: Math.max(10, Number(busPayload.capacity) || 50),
      currentPassengers: Math.min(
        Math.max(10, Number(busPayload.capacity) || 50),
        Math.max(0, Number(busPayload.currentPassengers) || 0)
      ),
      status: busPayload.status || 'active',
      driverId: busPayload.driverId || `driver-${Date.now().toString().slice(-3)}`,
      driverName: busPayload.driverName || 'Assigned Driver',
      conductorName: busPayload.conductorName || 'Assigned Conductor',
      vehicleType: busPayload.vehicleType || 'City Express',
      isSimulated: busPayload.isSimulated ?? true,
    };

    const route = this.state.routes.find((r) => r.routeId === record.routeId);
    const firstStopId = route?.stops?.[0] || this.state.stops[0]?.stopId;
    const secondStopId = route?.stops?.[1] || firstStopId;
    const firstStop = this.state.stops.find((s) => s.stopId === firstStopId);

    if (this.firebaseMode) {
      await setDoc(doc(db, 'buses', busId), record, { merge: true });
      if (isNew && firstStop) {
        await setDoc(doc(db, 'busLocations', busId), {
          busId,
          latitude: firstStop.latitude,
          longitude: firstStop.longitude,
          currentStop: firstStopId,
          nextStop: secondStopId,
          segmentIndex: 0,
          segmentProgress: 0,
          direction: 1,
          speedKmh: 24,
          heading: 45,
          source: 'DEMO_SIMULATION',
          isSimulated: true,
          timestamp: Date.now(),
        });
      }
    } else {
      if (isNew) {
        this.state.buses = [...this.state.buses, record];
        if (firstStop) {
          this.state.busLocations = {
            ...this.state.busLocations,
            [busId]: {
              busId,
              latitude: firstStop.latitude,
              longitude: firstStop.longitude,
              currentStop: firstStopId,
              nextStop: secondStopId,
              segmentIndex: 0,
              segmentProgress: 0,
              direction: 1,
              speedKmh: 24,
              heading: 45,
              source: 'DEMO_SIMULATION',
              isSimulated: true,
              timestamp: Date.now(),
            },
          };
        }
      } else {
        this.state.buses = this.state.buses.map((b) =>
          b.busId === busId ? { ...b, ...record } : b
        );
      }
      this.persistDemoState();
      this.notifyListeners();
    }

    return record;
  }

  async deleteBus(busId) {
    if (this.firebaseMode) {
      await deleteDoc(doc(db, 'buses', busId));
      await deleteDoc(doc(db, 'busLocations', busId));
    } else {
      this.state.buses = this.state.buses.filter((b) => b.busId !== busId);
      const nextLocs = { ...this.state.busLocations };
      delete nextLocs[busId];
      this.state.busLocations = nextLocs;
      this.persistDemoState();
      this.notifyListeners();
    }
  }

  async saveRoute(routePayload) {
    const isNew = !routePayload.routeId;
    const routeId = routePayload.routeId || `route-${Date.now()}`;
    const record = {
      routeId,
      routeCode: routePayload.routeCode || routePayload.routeName.split(' ')[0] || '404',
      routeName: routePayload.routeName.trim(),
      startingPoint: routePayload.startingPoint.trim(),
      destination: routePayload.destination.trim(),
      color: routePayload.color || '#2563eb',
      stops: routePayload.stops || [],
      frequencyMins: Number(routePayload.frequencyMins) || 15,
      estimatedDurationMins: Number(routePayload.estimatedDurationMins) || 30,
    };

    if (this.firebaseMode) {
      await setDoc(doc(db, 'routes', routeId), record, { merge: true });
    } else {
      this.state.routes = isNew
        ? [...this.state.routes, record]
        : this.state.routes.map((r) => (r.routeId === routeId ? record : r));
      this.persistDemoState();
      this.notifyListeners();
    }
    return record;
  }

  async deleteRoute(routeId) {
    if (this.firebaseMode) {
      await deleteDoc(doc(db, 'routes', routeId));
    } else {
      this.state.routes = this.state.routes.filter((r) => r.routeId !== routeId);
      this.persistDemoState();
      this.notifyListeners();
    }
  }

  async saveStop(stopPayload) {
    const isNew = !stopPayload.stopId;
    const stopId = stopPayload.stopId || `stop-${Date.now()}`;
    const record = {
      stopId,
      name: stopPayload.name.trim(),
      landmark: stopPayload.landmark?.trim() || 'City Bus Stop',
      latitude: Number(stopPayload.latitude),
      longitude: Number(stopPayload.longitude),
      zone: stopPayload.zone?.trim() || 'Central',
    };

    if (this.firebaseMode) {
      await setDoc(doc(db, 'stops', stopId), record, { merge: true });
    } else {
      this.state.stops = isNew
        ? [...this.state.stops, record]
        : this.state.stops.map((s) => (s.stopId === stopId ? record : s));
      this.persistDemoState();
      this.notifyListeners();
    }
    return record;
  }

  async deleteStop(stopId) {
    if (this.firebaseMode) {
      await deleteDoc(doc(db, 'stops', stopId));
    } else {
      this.state.stops = this.state.stops.filter((s) => s.stopId !== stopId);
      this.state.routes = this.state.routes.map((r) => ({
        ...r,
        stops: r.stops.filter((id) => id !== stopId),
      }));
      this.persistDemoState();
      this.notifyListeners();
    }
  }

  async seedFirebaseSampleData() {
    if (!this.firebaseMode || !db) {
      throw new Error('Firebase is not configured. Add credentials to .env first.');
    }
    const batch = writeBatch(db);
    INITIAL_STOPS.forEach((stop) => {
      batch.set(doc(db, 'stops', stop.stopId), stop);
    });
    INITIAL_ROUTES.forEach((route) => {
      batch.set(doc(db, 'routes', route.routeId), route);
    });
    INITIAL_BUSES.forEach((bus) => {
      batch.set(doc(db, 'buses', bus.busId), bus);
    });
    Object.values(INITIAL_BUS_LOCATIONS).forEach((loc) => {
      batch.set(doc(db, 'busLocations', loc.busId), loc);
    });
    INITIAL_TRIPS.forEach((trip) => {
      batch.set(doc(db, 'trips', trip.tripId), trip);
    });
    INITIAL_PASSENGER_UPDATES.forEach((upd) => {
      batch.set(doc(db, 'passengerUpdates', upd.updateId), upd);
    });
    await batch.commit();
  }
}

export const transitService = new TransitDataEngine();
