
(function () {
  'use strict';

  const DB_NAME = 'dayflow_database';
  const DB_VERSION = 2;
  const STORE_NAME = 'meals';

  const BACKUP_FORMAT = 'DAYFLOW_BACKUP';
  const BACKUP_VERSION = 1;
  const MAX_BACKUP_SIZE = 5 * 1024 * 1024;
  const MAX_MEALS = 5000;

  const ALLOWED_CATEGORIES = [
    'Snídaně',
    'Svačina',
    'Oběd',
    'Večeře',
    'Ostatní'
  ];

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
            meal.consumedAt =
              meal.createdAt || new Date().toISOString();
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
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Neplatná data jídla.');
    }

    if (
      typeof data.name !== 'string' ||
      typeof data.category !== 'string' ||
      typeof data.note !== 'string' ||
      typeof data.consumedAt !== 'string'
    ) {
      throw new Error('Záznam obsahuje neplatné údaje.');
    }

    const name = data.name.trim();
    const category = data.category.trim();
    const note = data.note.trim();
    const consumedAt = data.consumedAt;

    if (!name || name.length > 200) {
      throw new Error('Název musí mít 1 až 200 znaků.');
    }

    if (!ALLOWED_CATEGORIES.includes(category)) {
      throw new Error('Vyber platnou kategorii jídla.');
    }

    if (note.length > 1000) {
      throw new Error('Poznámka může mít maximálně 1000 znaků.');
    }

    const date = new Date(consumedAt);

    if (
      !consumedAt ||
      Number.isNaN(date.getTime())
    ) {
      throw new Error('Zadej platné datum a čas.');
    }

    return {
      name,
      category,
      note,
      consumedAt: date.toISOString()
    };
  }

  function validTimestamp(value) {
    if (typeof value !== 'string') return false;

    const date = new Date(value);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString() === value
    );
  }

  function mealFingerprint(meal) {
    return JSON.stringify([
      meal.name.trim().toLocaleLowerCase('cs'),
      meal.category,
      meal.note.trim(),
      meal.consumedAt
    ]);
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
        transaction.error ||
        new Error('Záznam nebyl nalezen nebo úprava selhala.')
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
      transaction.objectStore(STORE_NAME).delete(numericId);

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(
        transaction.error || new Error('Mazání se nezdařilo.')
      );
      transaction.onabort = () => reject(
        transaction.error || new Error('Mazání bylo přerušeno.')
      );
    });
  }

  async function exportBackup() {
    const meals = await getMeals();

    const backup = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      meals: meals.map(meal => ({
        name: meal.name,
        category: meal.category || 'Ostatní',
        note: meal.note || '',
        consumedAt: meal.consumedAt || meal.createdAt,
        createdAt: meal.createdAt
      }))
    };

    return JSON.stringify(backup, null, 2);
  }

  async function importBackup(jsonText) {
    if (typeof jsonText !== 'string') {
      throw new Error('Soubor zálohy nemá platný formát.');
    }

    // Kontrola skutečné velikosti v UTF-8 bajtech.
    let backupSize;

    try {
      backupSize = new TextEncoder().encode(jsonText).byteLength;
    } catch {
      throw new Error('Velikost zálohy se nepodařilo ověřit.');
    }

    if (backupSize > MAX_BACKUP_SIZE) {
      throw new Error('Záloha je příliš velká. Maximum je 5 MB.');
    }

    let backup;

    try {
      backup = JSON.parse(jsonText);
    } catch {
      throw new Error('Soubor neobsahuje platný JSON.');
    }

    if (
      !backup ||
      typeof backup !== 'object' ||
      Array.isArray(backup) ||
      backup.format !== BACKUP_FORMAT ||
      backup.version !== BACKUP_VERSION ||
      !Array.isArray(backup.meals)
    ) {
      throw new Error('Toto není platná záloha DAYFLOW.');
    }

    if (!validTimestamp(backup.exportedAt)) {
      throw new Error('Záloha obsahuje neplatné datum vytvoření.');
    }

    if (backup.meals.length > MAX_MEALS) {
      throw new Error('Záloha obsahuje příliš mnoho záznamů.');
    }

    const importedMeals = backup.meals.map(meal => {
      const clean = validateMeal(meal);

      if (!validTimestamp(meal.createdAt)) {
        throw new Error('Záznam obsahuje neplatné datum vytvoření.');
      }

      return {
        ...clean,
        createdAt: meal.createdAt
      };
    });

    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const getAllRequest = store.getAll();

      let imported = 0;
      let skipped = 0;

      getAllRequest.onsuccess = () => {
        const existingMeals = getAllRequest.result || [];

        const fingerprints = new Set(
          existingMeals.map(meal => {
            try {
              return mealFingerprint({
                name: meal.name || '',
                category: meal.category || 'Ostatní',
                note: meal.note || '',
                consumedAt: meal.consumedAt || meal.createdAt
              });
            } catch {
              return '';
            }
          })
        );

        for (const meal of importedMeals) {
          const fingerprint = mealFingerprint(meal);

          if (fingerprints.has(fingerprint)) {
            skipped++;
            continue;
          }

          fingerprints.add(fingerprint);

          store.add({
            name: meal.name,
            category: meal.category,
            note: meal.note,
            consumedAt: meal.consumedAt,
            createdAt: meal.createdAt
          });

          imported++;
        }
      };

      transaction.oncomplete = () => {
        resolve({
          imported,
          skipped
        });
      };

      transaction.onerror = () => reject(
        transaction.error ||
        new Error('Import se nezdařil.')
      );

      transaction.onabort = () => reject(
        transaction.error ||
        new Error('Import byl přerušen. Databáze nebyla změněna.')
      );
    });
  }

  window.DayflowDB = Object.freeze({
    open: openDatabase,
    addMeal,
    updateMeal,
    getMeals,
    deleteMeal,
    exportBackup,
    importBackup
  });
})();
