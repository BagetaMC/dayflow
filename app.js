(function () {
  'use strict';

  const main = document.querySelector('main');
  const navButtons = document.querySelectorAll('.nav-item');

  let currentPage = 'home';
  let databaseReady = false;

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
      hour: '2-digit',
      minute: '2-digit'
    });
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
      </section>
    `;
  }

  async function showFood() {
    main.innerHTML = `
      <section class="page-intro">
        <p class="eyebrow">TVÉ KAŽDODENNÍ ZÁZNAMY</p>
        <h1 class="page-heading">Jídelní deník</h1>
        <p>Zapisuj si jídla bez hodnocení a zbytečného tlaku.</p>
      </section>

      <section class="panel">
        <h3>Co sis dal?</h3>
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
          <button class="primary-button" type="submit">
            + Uložit záznam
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
            <div class="meal-date">${escapeHTML(formatDate(meal.createdAt))}</div>
          </div>
          <button
            class="delete-button"
            type="button"
            data-delete="${Number(meal.id)}"
          >
            Smazat
          </button>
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
    const validPages = ['home', 'food', 'recipes', 'movement'];

    if (!validPages.includes(page)) return;

    currentPage = page;
    setActiveNavigation(page);

    if (page === 'home') showHome();
    if (page === 'food') await showFood();
    if (page === 'recipes') showRecipes();
    if (page === 'movement') showMovement();

    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  main.addEventListener('click', async event => {
    const pageButton = event.target.closest('[data-page]');

    if (pageButton) {
      navigate(pageButton.dataset.page);
      return;
    }

    const deleteButton = event.target.closest('[data-delete]');

    if (deleteButton) {
      const id = Number(deleteButton.dataset.delete);

      if (!Number.isSafeInteger(id) || id < 1) return;

      deleteButton.disabled = true;

      try {
        await window.DayflowDB.deleteMeal(id);
        await refreshMeals();
      } catch (error) {
        alert('Záznam se nepodařilo smazat.');
        deleteButton.disabled = false;
      }
    }
  });

  main.addEventListener('submit', async event => {
    if (event.target.id !== 'meal-form') return;

    event.preventDefault();

    const input = event.target.querySelector('#meal-name');
    const button = event.target.querySelector('button[type="submit"]');
    const name = input.value.trim();

    if (!name || name.length > 200) return;

    button.disabled = true;

    try {
      await window.DayflowDB.addMeal(name);
      input.value = '';
      await refreshMeals();
    } catch (error) {
      alert('Jídlo se nepodařilo uložit: ' + error.message);
    } finally {
      button.disabled = false;
    }
  });

  async function startApp() {
  if ('serviceWorker' in navigator &&
      location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js')
      .catch(error => console.error(
        'Offline režim se nepodařilo aktivovat:', error
      ));
  }

  try { 
    
      await window.DayflowDB.open();
      databaseReady = true;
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
