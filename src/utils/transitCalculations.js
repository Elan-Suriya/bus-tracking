const EARTH_RADIUS_KM = 6371;

const toRadians = (deg) => (deg * Math.PI) / 180;

/**
 * Haversine distance in kilometers between two GPS points.
 */
export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return 0;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function formatDistance(distanceKm) {
  if (distanceKm < 1) {
    return `${Math.max(10, Math.round(distanceKm * 1000))} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

export function estimateEtaMinutes(distanceKm, speedKmh = 26) {
  if (distanceKm <= 0.12) return 0;
  const safeSpeed = Math.max(12, speedKmh || 26);
  return Math.max(1, Math.round((distanceKm / safeSpeed) * 60));
}

export function formatEtaLabel(etaMinutes) {
  if (etaMinutes <= 0) return 'Arriving now';
  if (etaMinutes === 1) return '1 min';
  return `${etaMinutes} mins`;
}

/**
 * Crowd status specification:
 * - 0–40%: LOW CROWD (Green)
 * - 41–75%: MODERATE CROWD (Yellow)
 * - 76–100%: HIGH CROWD (Red)
 */
export function getCrowdStatus(currentPassengers = 0, capacity = 50) {
  const safeCapacity = Math.max(1, Number(capacity) || 50);
  const safeCurrent = Math.min(safeCapacity, Math.max(0, Number(currentPassengers) || 0));
  const percentage = Math.round((safeCurrent / safeCapacity) * 100);
  const availableSeats = Math.max(0, safeCapacity - safeCurrent);

  if (percentage <= 40) {
    return {
      level: 'low',
      label: 'LOW CROWD',
      shortLabel: 'Low Crowd',
      percentage,
      availableSeats,
      colorHex: '#10b981',
      badgeClass:
        'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      barClass: 'bg-emerald-500',
      textClass: 'text-emerald-600 dark:text-emerald-400',
    };
  }

  if (percentage <= 75) {
    return {
      level: 'moderate',
      label: 'MODERATE CROWD',
      shortLabel: 'Moderate',
      percentage,
      availableSeats,
      colorHex: '#f59e0b',
      badgeClass:
        'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
      barClass: 'bg-amber-500',
      textClass: 'text-amber-600 dark:text-amber-400',
    };
  }

  return {
    level: 'high',
    label: 'HIGH CROWD',
    shortLabel: 'High Crowd',
    percentage,
    availableSeats,
    colorHex: '#ef4444',
    badgeClass:
      'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
    barClass: 'bg-rose-500',
    textClass: 'text-rose-600 dark:text-rose-400',
  };
}

export function findNearestStop(latitude, longitude, stops = []) {
  if (!stops.length) return { stop: null, distanceKm: 0 };
  let nearest = stops[0];
  let minDistance = calculateDistanceKm(
    latitude,
    longitude,
    nearest.latitude,
    nearest.longitude
  );

  for (let i = 1; i < stops.length; i += 1) {
    const candidate = stops[i];
    const dist = calculateDistanceKm(
      latitude,
      longitude,
      candidate.latitude,
      candidate.longitude
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearest = candidate;
    }
  }

  return { stop: nearest, distanceKm: minDistance };
}

/**
 * Given a bus location and its route, computes current stop, next stop,
 * and up to next 3 upcoming stops with live distance & ETA.
 */
export function getBusStopProgress(location, route, stopsMap) {
  if (!route || !route.stops?.length) {
    return {
      currentStop: null,
      nextStop: null,
      upcomingStops: [],
      orderedStops: [],
      destinationStop: null,
    };
  }

  const direction = location?.direction === -1 ? -1 : 1;
  const rawStops = route.stops.map((id) => stopsMap[id]).filter(Boolean);
  const orderedStops = direction === 1 ? rawStops : [...rawStops].reverse();

  if (!orderedStops.length) {
    return {
      currentStop: null,
      nextStop: null,
      upcomingStops: [],
      orderedStops: [],
      destinationStop: null,
    };
  }

  let currentIdx = 0;
  if (location?.currentStop) {
    const foundIdx = orderedStops.findIndex((s) => s.stopId === location.currentStop);
    if (foundIdx >= 0) currentIdx = foundIdx;
  } else if (location?.latitude && location?.longitude) {
    const nearest = findNearestStop(location.latitude, location.longitude, orderedStops);
    if (nearest.stop) {
      currentIdx = orderedStops.findIndex((s) => s.stopId === nearest.stop.stopId);
    }
  }

  let nextIdx = Math.min(orderedStops.length - 1, currentIdx + 1);
  if (location?.nextStop) {
    const foundNext = orderedStops.findIndex((s) => s.stopId === location.nextStop);
    if (foundNext >= 0) nextIdx = foundNext;
  }

  const speed = location?.speedKmh || 25;
  const lat = location?.latitude ?? orderedStops[currentIdx].latitude;
  const lng = location?.longitude ?? orderedStops[currentIdx].longitude;

  let cumulativeKm = 0;
  const upcomingStops = [];

  for (let i = nextIdx; i < orderedStops.length && upcomingStops.length < 3; i += 1) {
    const stop = orderedStops[i];
    if (i === nextIdx) {
      cumulativeKm += calculateDistanceKm(lat, lng, stop.latitude, stop.longitude);
    } else {
      const prev = orderedStops[i - 1];
      cumulativeKm += calculateDistanceKm(
        prev.latitude,
        prev.longitude,
        stop.latitude,
        stop.longitude
      );
    }

    upcomingStops.push({
      ...stop,
      distanceKm: cumulativeKm,
      distanceLabel: formatDistance(cumulativeKm),
      etaMinutes: estimateEtaMinutes(cumulativeKm, speed),
      etaLabel: formatEtaLabel(estimateEtaMinutes(cumulativeKm, speed)),
      isNext: i === nextIdx,
    });
  }

  return {
    currentStop: orderedStops[currentIdx] || null,
    nextStop: upcomingStops[0] || orderedStops[nextIdx] || null,
    upcomingStops,
    orderedStops,
    destinationStop: orderedStops[orderedStops.length - 1] || null,
  };
}

export function interpolateLatLng(start, end, t) {
  const clamped = Math.max(0, Math.min(1, t));
  return {
    latitude: start.latitude + (end.latitude - start.latitude) * clamped,
    longitude: start.longitude + (end.longitude - start.longitude) * clamped,
  };
}

export function calculateBearing(lat1, lng1, lat2, lng2) {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dLambda = toRadians(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const theta = Math.atan2(y, x);
  return ((theta * 180) / Math.PI + 360) % 360;
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}
