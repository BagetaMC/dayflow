
(function () {
  'use strict';

  const main = document.querySelector('main');
  const navButtons = document.querySelectorAll('.nav-item');

  let currentPage = 'home';
  let editingMealId = null;

  const categories = [
    'Snídaně',
    'Svačina',
    'Oběd',
    'Večeře',
    'Ostatní'
  ];

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    })[character]);
  }

  function formatDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Neznámé datum';

    return date.toLocaleString('cs-CZ', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function toLocalDateTime(value) {
    const date = value ? new Date(value) : new Date();

    if (Number.isNaN(date.getTime())) {
      return toLocalDateTime(new Date().toISOString());
    }

    const offset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - offset)
      .toISOString()
      .slice(0, 16);
  }

  function setActiveNavigation(page) {
    navButtons.forEach(button => {
      button.classList.toggle(
        'active',
        button.dataset.page === page
      );
    });
  }

  function showHome() {
    main.innerHTML = `
      <section class="welcome">
        <p class="eyebrow">TVŮJ OSOBNÍ PRŮVODCE</p>
        <h1>Tvůj den.<br><span>Tvým tempem.</span></h1>
        <p class="welcome-text">
          Udělej si prostor pro malé každodenní návyky.
        </p>
      </section>

      <section class="daily-card">
        <div>
          <p class="eyebrow">DNEŠNÍ PŘEHLED</p>
          <h2>Jak se dnes máš?</h2>
        </div>
        <div class="daily-icon">✳</div>
        <p class="muted">Začni jedním malým krokem.</p>
      </section>

      <section class="features">
        <h2>Tvůj prostor</h2>

        <button class="feature-card" data-page="food">
          <span class="feature-icon">◒</span>
          <span>
            <strong>Jídelní deník</strong>
            <small>Zaznamenej si, co sis dal</small>
          </span>
          <span class="arrow">→</span>
        </button>

        <button class="feature-card" data-page="recipes">
          <span class="feature-icon">⌁</span>
          <span>
            <strong>Recepty</strong>
            <small>Inspirace pro tvoje jídla</small>
          </span>
          <span class="arrow">→</span>
        </button>

        <button class="feature-card" data-page="movement">
          <span class="feature-icon">↗</span>
          <span>
            <strong>Pohyb</strong>
            <small>Najdi aktivitu podle nálady</small>
          </span>
          <span class="arrow">→</span>
        </button>

        <button class="feature-card" data-page="data">
          <span class="feature-icon">⇄</span>
          <span>
            <strong>Správa dat</strong>
            <small>Zálohování a obnovení</small>
          </span>
          <span class="arrow">→</span>
        </button>
      </section>
    `;
  }

  async function showFood() {
    editingMealId = null;

    main.innerHTML = `
      <section class="page-intro">
        <p class="eyebrow">TVÉ KAŽDODENNÍ ZÁZNAMY</p>
        <h1 class="page-heading">Jídelní deník</h1>
        <p>Zapisuj si jídla bez hodnocení a zbytečného tlaku.</p>
      </section>

      <section class="panel">
        <h3 id="meal-form-heading">Co sis dal?</h3>

        <form id="meal-form">
          <label class="field-label" for="meal-name">
            Název jídla
          </label>

          <input
            class="text-input"
            id="meal-name"
            name="meal"
            type="text"
            maxlength="200"
            placeholder="Například: Těstoviny s rajčaty"
            autocomplete="off"
            required
          >

          <label class="field-label" for="meal-category">
            Kategorie
          </label>

          <select
            class="text-input"
            id="meal-category"
            name="category"
            required
          >
            ${categories.map(category => `
              <option value="${category}">${category}</option>
            `).join('')}
          </select>

          <label class="field-label" for="meal-date">
            Datum a čas
          </label>

          <input
            class="text-input"
            id="meal-date"
            name="date"
            type="datetime-local"
            required
          >

          <label class="field-label" for="meal-note">
            Poznámka (nepovinná)
          </label>

          <textarea
            class="text-input"
            id="meal-note"
            name="note"
            maxlength="1000"
            rows="3"
            placeholder="Například: domácí recept..."
          ></textarea>

          <button class="primary-button" id="meal-submit" type="submit">
            + Uložit záznam
          </button>

          <button
            class="secondary-button"
            id="meal-cancel"
            type="button"
            hidden
          >
            Zrušit úpravu
          </button>
        </form>
      </section>

      <div class="section-row">
        <h3>Tvoje záznamy</h3>
        <span class="count" id="meal-count">Načítám...</span>
      </div>

      <div id="meal-list">
        <div class="empty-state">
          <p>Načítám záznamy...</p>
        </div>
      </div>

      <p class="footer-note">
        Tvoje záznamy jsou uložené v tomto zařízení.
      </p>
    `;

    document.querySelector('#meal-date').value =
      toLocalDateTime(new Date().toISOString());

    await refreshMeals();
  }

  async function refreshMeals() {
    const list = document.querySelector('#meal-list');
    const count = document.querySelector('#meal-count');

    if (!list || !count) return;

    try {
      const meals = await window.DayflowDB.getMeals();

      if (!document.querySelector('#meal-list')) return;

      count.textContent = `${meals.length} záznamů`;

      if (meals.length === 0) {
        list.innerHTML = `
          <div class="empty-state">
            <strong>Zatím tu nic není</strong>
            <p>První jídlo můžeš přidat pomocí formuláře výše.</p>
          </div>
        `;
        return;
      }

      list.innerHTML = meals.map(meal => `
        <article class="meal-item">
          <div class="meal-details">
            <div class="meal-name">${escapeHTML(meal.name)}</div>

            <div class="meal-date">
              ${escapeHTML(meal.category || 'Ostatní')}
              ·
              ${escapeHTML(formatDate(meal.consumedAt || meal.createdAt))}
            </div>

            ${meal.note ? `
              <p class="meal-note">${escapeHTML(meal.note)}</p>
            ` : ''}
          </div>

          <div class="meal-actions">
            <button
              class="edit-button"
              type="button"
              data-edit="${Number(meal.id)}"
            >
              Upravit
            </button>

            <button
              class="delete-button"
              type="button"
              data-delete="${Number(meal.id)}"
            >
              Smazat
            </button>
          </div>
        </article>
      `).join('');
    } catch (error) {
      list.innerHTML = `
        <div class="empty-state">
          <strong>Databáze není dostupná</strong>
          <p>${escapeHTML(error.message)}</p>
        </div>
      `;
      count.textContent = 'Chyba';
    }
  }

  async function editMeal(id) {
    const meals = await window.DayflowDB.getMeals();
    const meal = meals.find(item => item.id === id);

    if (!meal) {
      alert('Tento záznam už neexistuje.');
      return;
    }

    editingMealId = id;

    document.querySelector('#meal-name').value = meal.name;
    document.querySelector('#meal-category').value =
      categories.includes(meal.category) ? meal.category : 'Ostatní';

    document.querySelector('#meal-date').value =
      toLocalDateTime(meal.consumedAt || meal.createdAt);

    document.querySelector('#meal-note').value = meal.note || '';

    document.querySelector('#meal-form-heading').textContent =
      'Upravit záznam';

    document.querySelector('#meal-submit').textContent =
      'Uložit změny';

    document.querySelector('#meal-cancel').hidden = false;

    document.querySelector('#meal-form').scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });

    document.querySelector('#meal-name').focus();
  }

  function cancelMealEdit() {
    editingMealId = null;

    const form = document.querySelector('#meal-form');
    if (!form) return;

    form.reset();

    document.querySelector('#meal-date').value =
      toLocalDateTime(new Date().toISOString());

    document.querySelector('#meal-form-heading').textContent =
      'Co sis dal?';

    document.querySelector('#meal-submit').textContent =
      '+ Uložit záznam';

    document.querySelector('#meal-cancel').hidden = true;
  }

  function showData() {
    main.innerHTML = `
      <section class="page-intro">
        <p class="eyebrow">TVOJE DATA</p>
        <h1 class="page-heading">Správa dat</h1>
        <p>Vytvoř si zálohu nebo obnov záznamy ze souboru.</p>
      </section>

      <section class="panel">
        <h3>Export zálohy</h3>
        <p class="muted">
          Stáhne všechny tvoje záznamy do souboru JSON.
        </p>

        <button
          class="primary-button"
          id="export-backup"
          type="button"
        >
          ↓ Exportovat zálohu
        </button>
      </section>

      <section class="panel">
        <h3>Import zálohy</h3>
        <p class="muted">
          Vyber dříve vytvořenou zálohu DAYFLOW.
          Importovaná data se sloučí s tvými současnými záznamy.
        </p>

        <label class="field-label" for="backup-file">
          Soubor zálohy
        </label>

        <input
          class="text-input"
          id="backup-file"
          type="file"
          accept=".json,application/json"
        >

        <button
          class="primary-button"
          id="import-backup"
          type="button"
        >
          ↑ Obnovit ze zálohy
        </button>
      </section>

      <div id="backup-status" aria-live="polite"></div>

      <div class="notice">
        Import nemaže současné záznamy. Duplicitní jídla
        se přeskočí a ostatní se přidají.
      </div>
    `;
  }

  async function exportBackup() {
    const button = document.querySelector('#export-backup');

    button.disabled = true;

    try {
      const json = await window.DayflowDB.exportBackup();

      const blob = new Blob([json], {
        type: 'application/json;charset=utf-8'
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      const date = new Date().toISOString().slice(0, 10);

      link.href = url;
      link.download = `dayflow-zaloha-${date}.json`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      // URL nerušíme okamžitě, aby měl prohlížeč čas
      // zahájit stahování souboru.
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 60000);

      showBackupStatus(
        'Záloha byla připravena ke stažení.',
        'success'
      );
    } catch (error) {
      showBackupStatus(
        'Export se nezdařil: ' + error.message,
        'error'
      );
    } finally {
      button.disabled = false;
    }
  }

  async function importBackup() {
    const fileInput = document.querySelector('#backup-file');
    const button = document.querySelector('#import-backup');

    const file = fileInput.files[0];

    if (!file) {
      showBackupStatus('Nejdříve vyber soubor zálohy.', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showBackupStatus('Soubor je příliš velký. Maximum je 5 MB.', 'error');
      return;
    }

    if (
      !file.name.toLowerCase().endsWith('.json') &&
      file.type !== 'application/json'
    ) {
      showBackupStatus('Vyber soubor JSON.', 'error');
      return;
    }

    const confirmed = confirm(
      'Chceš sloučit tuto zálohu se současnými záznamy? ' +
      'Stávající záznamy zůstanou zachovány.'
    );

    if (!confirmed) return;

    button.disabled = true;

    try {
      const json = await file.text();
      const result = await window.DayflowDB.importBackup(json);

      showBackupStatus(
        `Hotovo! Přidáno: ${result.imported}. ` +
        `Přeskočeno jako duplicita: ${result.skipped}.`,
        'success'
      );

      fileInput.value = '';
    } catch (error) {
      showBackupStatus(
        'Import se nezdařil: ' + error.message,
        'error'
      );
    } finally {
      button.disabled = false;
    }
  }

  function showBackupStatus(message, type) {
    const status = document.querySelector('#backup-status');

    if (!status) return;

    status.innerHTML = `
      <div class="notice ${type === 'success' ? 'backup-success' : 'backup-error'}">
        ${escapeHTML(message)}
      </div>
    `;
  }

  function showRecipes() {
    main.innerHTML = `
      <section class="page-intro">
        <p class="eyebrow">INSPIRACE DO KUCHYNĚ</p>
        <h1 class="page-heading">Recepty</h1>
        <p>Jednoduché nápady na jídla z běžných surovin.</p>
      </section>

      <div class="notice">
        Tato část zatím funguje jako ukázka. Později přidáme
        vlastní recepty, suroviny a AI návrhy.
      </div>

      <article class="recipe-card">
        <h3>🥣 Ovesná kaše</h3>
        <p>Ovesné vločky, mléko nebo rostlinný nápoj a ovoce.</p>
      </article>

      <article class="recipe-card">
        <h3>🍅 Těstoviny s rajčaty</h3>
        <p>Těstoviny, rajčata, bylinky a trochu sýra.</p>
      </article>

      <article class="recipe-card">
        <h3>🥪 Zeleninový sendvič</h3>
        <p>Pečivo, zelenina, sýr a oblíbená pomazánka.</p>
      </article>
    `;
  }

  function showMovement() {
    main.innerHTML = `
      <section class="page-intro">
        <p class="eyebrow">MALÉ KROKY</p>
        <h1 class="page-heading">Pohyb</h1>
        <p>Vyber si aktivitu podle toho, jak se právě cítíš.</p>
      </section>

      <div class="notice">
        Pohyb nemusí být výkon. Klidně si vyber odpočinek.
      </div>

      <article class="activity-card">
        <h3>🚶 Krátká procházka</h3>
        <p>Projdi se venku nebo se jen na chvíli protáhni na čerstvém vzduchu.</p>
      </article>

      <article class="activity-card">
        <h3>🧘 Jemné protažení</h3>
        <p>Uvolni se několika pohodlnými pohyby bez spěchu.</p>
      </article>

      <article class="activity-card">
        <h3>🌿 Klidná pauza</h3>
        <p>Odpočiň si, napij se a dopřej si chvíli bez obrazovky.</p>
      </article>
    `;
  }

  async function navigate(page) {
    const validPages = [
      'home',
      'food',
      'recipes',
      'movement',
      'data'
    ];

    if (!validPages.includes(page)) return;

    currentPage = page;
    setActiveNavigation(page);

    if (page === 'home') showHome();
    if (page === 'food') await showFood();
    if (page === 'recipes') showRecipes();
    if (page === 'movement') showMovement();
    if (page === 'data') showData();

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  main.addEventListener('click', async event => {
    const pageButton = event.target.closest('[data-page]');

    if (pageButton) {
      navigate(pageButton.dataset.page);
      return;
    }

    if (event.target.closest('#export-backup')) {
      await exportBackup();
      return;
    }

    if (event.target.closest('#import-backup')) {
      await importBackup();
      return;
    }

    const editButton = event.target.closest('[data-edit]');

    if (editButton) {
      const id = Number(editButton.dataset.edit);

      if (!Number.isSafeInteger(id) || id < 1) return;

      editButton.disabled = true;

      try {
        await editMeal(id);
      } catch {
        alert('Záznam se nepodařilo načíst.');
      } finally {
        editButton.disabled = false;
      }

      return;
    }

    if (event.target.closest('#meal-cancel')) {
      cancelMealEdit();
      return;
    }

    const deleteButton = event.target.closest('[data-delete]');

    if (deleteButton) {
      const id = Number(deleteButton.dataset.delete);

      if (!Number.isSafeInteger(id) || id < 1) return;

      if (!confirm('Opravdu chceš tento záznam smazat?')) return;

      deleteButton.disabled = true;

      try {
        await window.DayflowDB.deleteMeal(id);
        await refreshMeals();
      } catch {
        alert('Záznam se nepodařilo smazat.');
        deleteButton.disabled = false;
      }
    }
  });

  main.addEventListener('submit', async event => {
    if (event.target.id !== 'meal-form') return;

    event.preventDefault();

    const form = event.target;

    const data = {
      name: form.querySelector('#meal-name').value.trim(),
      category: form.querySelector('#meal-category').value,
      consumedAt: form.querySelector('#meal-date').value,
      note: form.querySelector('#meal-note').value.trim()
    };

    if (!data.name || !data.consumedAt) return;

    const button = form.querySelector('#meal-submit');
    button.disabled = true;

    try {
      if (editingMealId !== null) {
        await window.DayflowDB.updateMeal(editingMealId, data);
      } else {
        await window.DayflowDB.addMeal(data);
      }

      cancelMealEdit();
      await refreshMeals();
    } catch (error) {
      alert('Záznam se nepodařilo uložit: ' + error.message);
    } finally {
      button.disabled = false;
    }
  });

  async function startApp() {
    if (
      'serviceWorker' in navigator &&
      location.protocol === 'https:'
    ) {
      navigator.serviceWorker.register('./sw.js')
        .catch(error => console.error(
          'Offline režim se nepodařilo aktivovat:', error
        ));
    }

    try {
      await window.DayflowDB.open();
      await navigate('home');
    } catch (error) {
      main.innerHTML = `
        <div class="empty-state">
          <strong>DAYFLOW se nepodařilo spustit</strong>
          <p>${escapeHTML(error.message)}</p>
        </div>
      `;
    }
  }

  navButtons.forEach(button => {
    button.addEventListener('click', () => {
      navigate(button.dataset.page);
    });
  });

  startApp();
})();
