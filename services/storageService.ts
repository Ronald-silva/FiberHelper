
import { ServiceOrder } from '../types';

const DB_NAME = 'FiberHelperDB';
const DB_VERSION = 1;
const STORE_NAME = 'orders';

// Singleton promise to ensure only one initialization happens and everyone waits for it
let dbPromise: Promise<IDBDatabase> | null = null;

export const storageService = {
  /**
   * Returns a promise that resolves to the IDBDatabase instance.
   * Ensures that the database is opened, upgraded (if necessary), and stores are created.
   */
  async getDB(): Promise<IDBDatabase> {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event: any) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        
        // Safety check: if the store is still missing after success, something is wrong with versioning
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          console.error(`Store "${STORE_NAME}" not found in database.`);
          db.close();
          dbPromise = null;
          reject(new Error("Database initialization failed: Object store not found."));
          return;
        }

        resolve(db);
      };

      request.onerror = () => {
        console.error("IndexedDB initialization error:", request.error);
        dbPromise = null; // Reset promise so next attempt can try again
        reject(request.error);
      };
    });

    return dbPromise;
  },

  /**
   * Explicitly triggers initialization.
   */
  async init(): Promise<void> {
    try {
      await this.getDB();
      console.log("FiberHelper Storage: Ready.");
    } catch (err) {
      console.error("FiberHelper Storage: Initialization failed", err);
    }
  },

  /**
   * Saves or updates a service order.
   */
  async saveOrder(order: ServiceOrder): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.put(order);
        
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      } catch (err) {
        reject(err);
      }
    });
  },

  /**
   * Deletes a service order by its internal ID.
   */
  async deleteOrder(id: string): Promise<void> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction(STORE_NAME, 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.delete(id);
        
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      } catch (err) {
        reject(err);
      }
    });
  },

  /**
   * Retrieves all service orders from storage.
   */
  async getAllOrders(): Promise<ServiceOrder[]> {
    const db = await this.getDB();
    return new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();
        
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      } catch (err) {
        reject(err);
      }
    });
  },
};
