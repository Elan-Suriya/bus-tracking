import { useCallback, useEffect, useRef, useState } from 'react';

export function useDriverGps({ onPositionUpdate }) {
  const [gpsStatus, setGpsStatus] = useState('idle'); // idle | requesting | active | denied | unavailable | error
  const [errorMessage, setErrorMessage] = useState('');
  const [lastCoords, setLastCoords] = useState(null);
  const watchIdRef = useRef(null);
  const onUpdateRef = useRef(onPositionUpdate);

  useEffect(() => {
    onUpdateRef.current = onPositionUpdate;
  }, [onPositionUpdate]);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsStatus('idle');
  }, []);

  const startTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unavailable');
      setErrorMessage('Browser geolocation is not supported on this device. Switch to Demo Simulation Mode.');
      return false;
    }

    setGpsStatus('requesting');
    setErrorMessage('');

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy, speed, heading } = position.coords;
        const speedKmh =
          typeof speed === 'number' && !Number.isNaN(speed)
            ? Math.max(0, Math.round(speed * 3.6))
            : 25;
        const coords = {
          latitude,
          longitude,
          accuracy: Math.round(accuracy || 15),
          speedKmh,
          heading: typeof heading === 'number' && !Number.isNaN(heading) ? Math.round(heading) : 0,
          timestamp: position.timestamp || Date.now(),
        };
        setLastCoords(coords);
        setGpsStatus('active');
        setErrorMessage('');
        onUpdateRef.current?.(coords);
      },
      (err) => {
        if (err.code === 1) {
          setGpsStatus('denied');
          setErrorMessage('Location permission denied. Enable GPS access or use Demo GPS Simulation.');
        } else if (err.code === 2) {
          setGpsStatus('unavailable');
          setErrorMessage('GPS signal unavailable right now. Use Demo GPS Simulation for testing.');
        } else {
          setGpsStatus('error');
          setErrorMessage(err.message || 'Unable to acquire GPS fix.');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 10000,
      }
    );

    return true;
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    gpsStatus,
    errorMessage,
    lastCoords,
    startTracking,
    stopTracking,
  };
}
