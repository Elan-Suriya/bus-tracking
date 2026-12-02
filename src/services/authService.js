import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase/config';
import { DEMO_USERS } from './demoData';

const AUTH_STORAGE_KEY = 'smart_city_bus_auth_user_v1';

class AuthService {
  constructor() {
    this.listeners = new Set();
    this.currentUser = this.loadDemoSession();
    this.firebaseMode = isFirebaseConfigured && Boolean(auth);

    if (this.firebaseMode) {
      onAuthStateChanged(auth, async (fbUser) => {
        if (!fbUser) {
          this.currentUser = null;
          this.notify();
          return;
        }
        try {
          const snap = await getDoc(doc(db, 'users', fbUser.uid));
          const profile = snap.exists() ? snap.data() : {};
          this.currentUser = {
            userId: fbUser.uid,
            email: fbUser.email,
            name: profile.name || fbUser.email?.split('@')[0] || 'User',
            role: profile.role || 'passenger',
            assignedBusId: profile.assignedBusId || null,
            phone: profile.phone || '',
          };
        } catch {
          this.currentUser = {
            userId: fbUser.uid,
            email: fbUser.email,
            name: fbUser.email?.split('@')[0] || 'User',
            role: 'passenger',
          };
        }
        this.notify();
      });
    }
  }

  loadDemoSession() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    // Default passenger session so the app is immediately usable
    return {
      userId: DEMO_USERS[0].userId,
      name: DEMO_USERS[0].name,
      email: DEMO_USERS[0].email,
      role: DEMO_USERS[0].role,
      phone: DEMO_USERS[0].phone,
      homeStopId: DEMO_USERS[0].homeStopId,
    };
  }

  persistDemoSession(user) {
    try {
      if (user) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }

  notify() {
    this.listeners.forEach((cb) => cb(this.currentUser));
  }

  subscribe(callback) {
    this.listeners.add(callback);
    callback(this.currentUser);
    return () => this.listeners.delete(callback);
  }

  async login(email, password) {
    const cleanEmail = email.trim().toLowerCase();
    if (this.firebaseMode) {
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const snap = await getDoc(doc(db, 'users', cred.user.uid));
      const profile = snap.exists() ? snap.data() : {};
      const userObj = {
        userId: cred.user.uid,
        email: cred.user.email,
        name: profile.name || cleanEmail.split('@')[0],
        role: profile.role || 'passenger',
        assignedBusId: profile.assignedBusId || null,
      };
      this.currentUser = userObj;
      this.notify();
      return userObj;
    }

    const found = DEMO_USERS.find(
      (u) => u.email.toLowerCase() === cleanEmail && u.password === password
    );
    if (!found) {
      throw new Error('Invalid demo email or password. Try the quick-login buttons below.');
    }
    const { password: _pwd, ...safeUser } = found;
    this.currentUser = safeUser;
    this.persistDemoSession(safeUser);
    this.notify();
    return safeUser;
  }

  async register({ name, email, password, role = 'passenger' }) {
    const cleanEmail = email.trim().toLowerCase();
    if (this.firebaseMode) {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const profile = {
        userId: cred.user.uid,
        name: name.trim(),
        email: cleanEmail,
        role: 'passenger', // Enforce safe default role in Firebase Auth
      };
      await setDoc(doc(db, 'users', cred.user.uid), profile);
      this.currentUser = profile;
      this.notify();
      return profile;
    }

    const newUser = {
      userId: `user-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      role,
    };
    this.currentUser = newUser;
    this.persistDemoSession(newUser);
    this.notify();
    return newUser;
  }

  loginAsDemoRole(role) {
    const match = DEMO_USERS.find((u) => u.role === role) || DEMO_USERS[0];
    const { password: _pwd, ...safeUser } = match;
    this.currentUser = safeUser;
    this.persistDemoSession(safeUser);
    this.notify();
    return safeUser;
  }

  async logout() {
    if (this.firebaseMode) {
      await firebaseSignOut(auth);
    }
    this.currentUser = null;
    this.persistDemoSession(null);
    this.notify();
  }
}

export const authService = new AuthService();
