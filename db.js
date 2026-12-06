
(function () {
  'use strict';

  const DB_NAME = 'dayflow_database';
  const DB_VERSION = 2;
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

      request.onupgradeneeded = event => {
        const db = request.result;
        const transaction = request.transaction;
        let store;

        if (!db.objectStoreNames.contains(STORE_NAME)) {
          store = db.createObjectStore(STORE_NAME, {
            keyPath: 'id',
            autoIncrement: true
          });
        } else {
          store = transaction.objectStore(STORE_NAME);
        }

        if (!store.indexNames.contains('createdAt')) {
          store.createIndex('createdAt', 'createdAt');
        }

        const cursorRequest = store.openCursor();

        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;

          if (!cursor) return;

          const meal = cursor.value;

          if (!meal.category) meal.category = 'Ostatní';
          if (typeof meal.note !== 'string') meal.note = '';
          if (!meal.consumedAt) {
            meal.consumedAt = meal.createdAt || new Date().toISOString();
          }

          cursor.update(meal);
          cursor.continue();
        };
      };

      request.onsuccess = () => {
        const db = request.result;

        db.onversionchange = () => {
          db.close();
          databasePromise = null;
        };

        resolve(db);
      };

      request.onerror = () => {
        databasePromise = null;
        reject(request.error);
      };

      request.onblocked = () => {
        databasePromise = null;
        reject(
          new Error(
            'Databáze je blokována jiným otevřeným oknem. Zavři ostatní karty DAYFLOW a zkus to znovu.'
          )
        );
      };
    });

    return databasePromise;
  }

  function validateMeal(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Neplatná data jídla.');
    }

    const name = String(data.name || '').trim();
    const category = String(data.category || '').trim();
    const note = String(data.note || '').trim();
    const consumedAt = String(data.consumedAt || '');

    const allowedCategories = [
      'Snídaně',
      'Svačina',
      'Oběd',
      'Večeře',
      'Ostatní'
    ];

    if (!name || name.length > 200) {
      throw new Error('Název musí mít 1 až 200 znaků.');
    }

    if (!allowedCategories.includes(category)) {
      throw new Error('Vyber platnou kategorii jídla.');
    }

    if (note.length > 1000) {
      throw new Error('Poznámka může mít maximálně 1000 znaků.');
    }

    const date = new Date(consumedAt);

    if (!consumedAt || Number.isNaN(date.getTime())) {
      throw new Error('Zadej platné datum a čas.');
    }

    return {
      name,
      category,
      note,
      consumedAt: date.toISOString()
    };
  }

  async function addMeal(data) {
    const cleanData = validateMeal(data);
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      const record = {
        ...cleanData,
        createdAt: new Date().toISOString()
      };

      const request = store.add(record);

      request.onsuccess = () => {
        record.id = request.result;
      };

      transaction.oncomplete = () => resolve(record.id);
      transaction.onerror = () => reject(
        transaction.error || new Error('Uložení se nezdařilo.')
      );
      transaction.onabort = () => reject(
        transaction.error || new Error('Uložení bylo přerušeno.')
      );
    });
  }

  async function updateMeal(id, data) {
    const numericId = Number(id);

    if (!Number.isSafeInteger(numericId) || numericId < 1) {
      throw new Error('Neplatné ID záznamu.');
    }

    const cleanData = validateMeal(data);
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(numericId);

      request.onsuccess = () => {
        const existing = request.result;

        if (!existing) {
          transaction.abort();
          return;
        }

        store.put({
          ...existing,
          ...cleanData,
          id: numericId
        });
      };

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(
        transaction.error || new Error('Úprava se nezdařila.')
      );
      transaction.onabort = () => reject(
        transaction.error || new Error('Záznam nebyl nalezen nebo úprava selhala.')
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

        records.sort((a, b) => {
          return new Date(b.consumedAt || b.createdAt) -
                 new Date(a.consumedAt || a.createdAt);
        });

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

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(
        transaction.error || new Error('Mazání se nezdařilo.')
      );
      transaction.onabort = () => reject(
        transaction.error || new Error('Mazání bylo přerušeno.')
      );
    });
  }

  window.DayflowDB = Object.freeze({
    open: openDatabase,
    addMeal,
    updateMeal,
    getMeals,
    deleteMeal
  });
})();
