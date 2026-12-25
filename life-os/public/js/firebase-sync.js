/**
 * Firebase Auth + Cloud Firestore Real-Time Sync Adapter
 * Uses official Firebase Modular Web SDK v11 via gstatic ESM CDN (zero build step).
 */

import { STATIC_FIREBASE_CONFIG } from './firebase-config.js';
import { COLLECTIONS } from './store.js';
import { showToast } from './utils.js';

const CONFIG_STORAGE_KEY = 'life_os_firebase_config_v1';
const FB_VERSION = '11.6.1';

export class FirebaseSyncEngine {
  constructor(store, onStatusChange) {
    this.store = store;
    this.onStatusChange = onStatusChange;
    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.user = null;
    this.unsubscribers = [];
    this.status = 'local'; // 'local' | 'ready' | 'syncing' | 'synced' | 'error'
    this.statusText = 'Local Only';
    this.lastError = '';
  }

  getSavedConfig() {
    if (STATIC_FIREBASE_CONFIG && STATIC_FIREBASE_CONFIG.apiKey && STATIC_FIREBASE_CONFIG.projectId) {
      return STATIC_FIREBASE_CONFIG;
    }
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!raw) return null;
      const cfg = JSON.parse(raw);
      return cfg && cfg.apiKey && cfg.projectId ? cfg : null;
    } catch {
      return null;
    }
  }

  saveRuntimeConfig(configObj) {
    if (!configObj || !configObj.apiKey || !configObj.projectId) {
      throw new Error('Firebase config must include at least apiKey and projectId.');
    }
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(configObj));
  }

  clearRuntimeConfig() {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
    this.teardownListeners();
    this.user = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.setStatus('local', 'Local Only');
  }

  setStatus(status, text, error = '') {
    this.status = status;
    this.statusText = text;
    this.lastError = error;
    if (this.onStatusChange) {
      this.onStatusChange({
        status: this.status,
        text: this.statusText,
        user: this.user,
        error: this.lastError
      });
    }
  }

  async loadSDK() {
    if (this.sdk) return this.sdk;
    const [appMod, authMod, fsMod] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${FB_VERSION}/firebase-firestore.js`)
    ]);
    this.sdk = { appMod, authMod, fsMod };
    return this.sdk;
  }

  async init(explicitConfig = null) {
    const config = explicitConfig || this.getSavedConfig();
    if (!config) {
      this.setStatus('local', 'Local Only');
      return false;
    }

    try {
      this.setStatus('syncing', 'Connecting...');
      const { appMod, authMod, fsMod } = await this.loadSDK();

      const existing = appMod.getApps();
      this.app = existing.length ? existing[0] : appMod.initializeApp(config);
      this.auth = authMod.getAuth(this.app);
      this.db = fsMod.getFirestore(this.app);

      authMod.onAuthStateChanged(this.auth, async (user) => {
        this.user = user;
        this.teardownListeners();
        if (user) {
          this.setStatus('syncing', 'Syncing...');
          await this.attachRealtimeSync(user);
        } else {
          this.setStatus('ready', 'Sign in to Sync');
        }
      });

      return true;
    } catch (err) {
      console.error('Firebase init failed:', err);
      this.setStatus('error', 'Sync Error', err.message || 'Could not initialize Firebase');
      return false;
    }
  }

  async signInWithGoogle() {
    if (!this.auth) await this.init();
    if (!this.auth) throw new Error('Save your Firebase Web Config first.');
    const { authMod } = this.sdk;
    const provider = new authMod.GoogleAuthProvider();
    const res = await authMod.signInWithPopup(this.auth, provider);
    showToast(`Signed in as ${res.user.displayName || res.user.email}`);
    return res.user;
  }

  async signInEmail(email, password, isSignUp = false) {
    if (!this.auth) await this.init();
    if (!this.auth) throw new Error('Save your Firebase Web Config first.');
    const { authMod } = this.sdk;
    const fn = isSignUp
      ? authMod.createUserWithEmailAndPassword
      : authMod.signInWithEmailAndPassword;
    const res = await fn(this.auth, email, password);
    showToast(isSignUp ? 'Account created & syncing!' : 'Signed in & syncing!');
    return res.user;
  }

  async signOutUser() {
    if (!this.auth || !this.sdk) return;
    this.teardownListeners();
    await this.sdk.authMod.signOut(this.auth);
    this.user = null;
    this.setStatus('ready', 'Signed Out');
    showToast('Signed out — local copy preserved');
  }

  teardownListeners() {
    for (const unsub of this.unsubscribers) {
      try { unsub(); } catch {}
    }
    this.unsubscribers = [];
  }

  async attachRealtimeSync(user) {
    const { fsMod } = this.sdk;
    const uid = user.uid;

    try {
      // Check if cloud profile exists; if first-time login, seed cloud from local workspace
      const profileRef = fsMod.doc(this.db, 'users', uid);
      const profileSnap = await fsMod.getDoc(profileRef);
      if (!profileSnap.exists()) {
        await this.pushFullState(this.store.state);
      }

      // Listen to profile changes
      const unsubProfile = fsMod.onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            this.store.updateProfile(snap.data(), { fromRemote: true });
          }
          this.setStatus('synced', 'Cloud Synced');
        },
        (err) => {
          console.error('Profile sync error:', err);
          this.setStatus('error', 'Sync Error', err.message);
        }
      );
      this.unsubscribers.push(unsubProfile);

      // Listen to every workspace subcollection in real time
      for (const colName of COLLECTIONS) {
        const colRef = fsMod.collection(this.db, 'users', uid, colName);
        const unsub = fsMod.onSnapshot(
          colRef,
          (snapshot) => {
            const docs = [];
            snapshot.forEach((docSnap) => {
              docs.push({ id: docSnap.id, ...docSnap.data() });
            });
            this.store.applyRemoteCollection(colName, docs);
            this.setStatus('synced', 'Cloud Synced');
          },
          (err) => {
            console.error(`Collection ${colName} sync error:`, err);
            this.setStatus('error', 'Sync Error', err.message);
          }
        );
        this.unsubscribers.push(unsub);
      }
    } catch (err) {
      console.error('Realtime sync attach failed:', err);
      this.setStatus('error', 'Sync Error', err.message);
    }
  }

  sanitizeForFirestore(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  async pushProfile(profile) {
    if (!this.db || !this.user || !this.sdk) return;
    try {
      const { fsMod } = this.sdk;
      const payload = {
        displayName: String(profile.displayName || 'User').slice(0, 100),
        theme: ['light', 'dark', 'system'].includes(profile.theme) ? profile.theme : 'light',
        weightUnit: ['kg', 'lbs'].includes(profile.weightUnit) ? profile.weightUnit : 'kg',
        heightCm: Number(profile.heightCm) >= 50 && Number(profile.heightCm) <= 300 ? Number(profile.heightCm) : 175,
        updatedAt: Date.now()
      };
      await fsMod.setDoc(fsMod.doc(this.db, 'users', this.user.uid), payload, { merge: true });
    } catch (err) {
      console.error('pushProfile failed:', err);
      this.setStatus('error', 'Sync Error', err.message);
    }
  }

  async pushDoc(collectionName, item) {
    if (!this.db || !this.user || !this.sdk) return;
    try {
      this.setStatus('syncing', 'Saving...');
      const { fsMod } = this.sdk;
      const clean = this.sanitizeForFirestore(item);
      await fsMod.setDoc(
        fsMod.doc(this.db, 'users', this.user.uid, collectionName, clean.id),
        clean,
        { merge: true }
      );
      this.setStatus('synced', 'Cloud Synced');
    } catch (err) {
      console.error(`pushDoc(${collectionName}) failed:`, err);
      this.setStatus('error', 'Sync Error', err.message);
    }
  }

  async deleteDoc(collectionName, id) {
    if (!this.db || !this.user || !this.sdk) return;
    try {
      const { fsMod } = this.sdk;
      await fsMod.deleteDoc(fsMod.doc(this.db, 'users', this.user.uid, collectionName, id));
    } catch (err) {
      console.error(`deleteDoc(${collectionName}) failed:`, err);
      this.setStatus('error', 'Sync Error', err.message);
    }
  }

  async pushFullState(state) {
    if (!this.db || !this.user || !this.sdk) return;
    this.setStatus('syncing', 'Uploading...');
    await this.pushProfile(state.profile);
    for (const colName of COLLECTIONS) {
      for (const item of state[colName] || []) {
        await this.pushDoc(colName, item);
      }
    }
    this.setStatus('synced', 'Cloud Synced');
  }
}
