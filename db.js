(function () {
  'use strict';

  const DB_NAME = 'dayflow_database';
  const DB_VERSION = 1;
  const STORE_NAME = 'meals';

  let databasePromise = null;

  function openDatabase() {
    if (!('indexedDB' in window)) {
      return Promise.reject(
        new Error('Tento prohlížeč nepodporuje IndexedDB.')
      );
    }

    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, {
            keyPath: 'id',
            autoIncrement: true
          });

          store.createIndex('createdAt', 'createdAt');
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        databasePromise = null;
        reject(request.error);
      };

      request.onblocked = () => {
        reject(new Error('Databáze je blokována jiným otevřeným oknem.'));
      };
    });

    return databasePromise;
  }

  async function addMeal(name) {
    if (typeof name !== 'string') {
      throw new Error('Neplatný název jídla.');
    }

    const cleanName = name.trim();

    if (!cleanName || cleanName.length > 200) {
      throw new Error('Název musí mít 1 až 200 znaků.');
    }

    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      const record = {
        name: cleanName,
        createdAt: new Date().toISOString()
      };

      const request = store.add(record);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      transaction.onabort = () => reject(
        transaction.error || new Error('Uložení se nezdařilo.')
      );
    });
  }

  async function getMeals() {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).getAll();

      request.onsuccess = () => {
        const records = request.result || [];

        records.sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt)
        );

        resolve(records);
      };

      request.onerror = () => reject(request.error);
    });
  }

  async function deleteMeal(id) {
    const numericId = Number(id);

    if (!Number.isSafeInteger(numericId) || numericId < 1) {
      throw new Error('Neplatné ID záznamu.');
    }

    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const request = transaction.objectStore(STORE_NAME).delete(numericId);

      request.onsuccess = () => resolve(true);
      request.onerror = () => reject(request.error);
      transaction.onabort = () => reject(
        transaction.error || new Error('Mazání se nezdařilo.')
      );
    });
  }

  window.DayflowDB = Object.freeze({
    open: openDatabase,
    addMeal,
    getMeals,
    deleteMeal
  });
})();
