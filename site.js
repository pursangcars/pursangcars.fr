// PURSANG CARS — petits effets du site (reflets du verre, apparitions) et liste des véhicules.
//
// Les véhicules sont lus en direct dans la base de l'application (Supabase) : seuls les véhicules
// VISIBLES dans l'app sont affichés, dans le même ordre et avec les mêmes prix. La clé ci-dessous
// est la clé PUBLIQUE de l'app (« publishable ») : elle ne donne accès qu'à ce que tout visiteur
// peut voir (les verrous de la base le garantissent).

(() => {
  const SUPABASE_URL = 'https://euzkjukcvawrobxpmxdk.supabase.co';
  const PUBLIC_KEY = 'sb_publishable__c8XkwAOsgw7cJgK0tnnXQ_zq2f3W93';
  const WHATSAPP = 'https://wa.me/33744964698';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------------------------------
  // 1. Reflet du verre qui suit la souris (ordinateur uniquement)
  // ---------------------------------------------------------------------------------------
  if (!reduceMotion && window.matchMedia('(hover: hover)').matches) {
    document.addEventListener(
      'pointermove',
      (event) => {
        const glass = event.target instanceof Element ? event.target.closest('.glass') : null;
        if (!glass) return;
        const box = glass.getBoundingClientRect();
        glass.style.setProperty('--mx', `${event.clientX - box.left}px`);
        glass.style.setProperty('--my', `${event.clientY - box.top}px`);
      },
      { passive: true }
    );
  }

  // ---------------------------------------------------------------------------------------
  // 2. Barre du haut un peu plus sombre quand on descend
  // ---------------------------------------------------------------------------------------
  const header = document.querySelector('.site-header');
  const onScroll = () => header && header.classList.toggle('scrolled', window.scrollY > 24);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Menu sur téléphone et tablette : le bouton ouvre / ferme la liste des pages.
  const toggle = document.querySelector('.menu-toggle');
  if (header && toggle) {
    const setOpen = (open) => {
      header.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    };
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('open')));
    document.addEventListener('keydown', (event) => event.key === 'Escape' && setOpen(false));
    header.querySelectorAll('.mobile-menu a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
  }

  // ---------------------------------------------------------------------------------------
  // 3. Apparition douce des blocs au défilement
  // ---------------------------------------------------------------------------------------
  const observer =
    'IntersectionObserver' in window && !reduceMotion
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
              }
            });
          },
          { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
        )
      : null;
  const reveal = (element) => (observer ? observer.observe(element) : element.classList.add('visible'));
  document.querySelectorAll('.reveal').forEach(reveal);

  // ---------------------------------------------------------------------------------------
  // 4. Formulaire de devis (page devis.html) : envoyé par e-mail à l'agence
  // ---------------------------------------------------------------------------------------
  const form = document.getElementById('devis-form');
  if (form) {
    const status = document.getElementById('devis-status');
    const submit = form.querySelector('.form-submit');
    const openedAt = Date.now();

    // Service choisi depuis une page (ex. devis.html?service=chauffeur).
    const wanted = new URLSearchParams(window.location.search).get('service');
    if (wanted && form.service.querySelector(`option[value="${CSS.escape(wanted)}"]`)) {
      form.service.value = wanted;
    }

    const setStatus = (text, kind) => {
      status.textContent = text;
      status.className = `form-status ${kind || ''}`;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const required = ['nom', 'email', 'message'];
      let firstInvalid = null;
      required.forEach((name) => {
        const input = form.elements[name];
        const empty = !input.value.trim();
        const badEmail = name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
        const invalid = empty || badEmail;
        input.closest('.field').classList.toggle('invalid', invalid);
        if (invalid && !firstInvalid) firstInvalid = input;
      });
      if (firstInvalid) {
        setStatus('Merci de remplir votre nom, un e-mail valide et votre message.', 'error');
        firstInvalid.focus();
        return;
      }

      const data = Object.fromEntries(new FormData(form).entries());
      data.depuis = Date.now() - openedAt;
      submit.disabled = true;
      setStatus('Envoi en cours…');
      try {
        const response = await fetch(`${SUPABASE_URL}/functions/v1/demande-devis`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        const answer = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(answer.error || 'Envoi impossible');
        form.reset();
        if (wanted) form.service.value = wanted;
        setStatus('Merci ! Votre demande est bien envoyée. Nous vous répondons au plus vite.', 'ok');
      } catch (problem) {
        setStatus(
          `${problem.message || 'Envoi impossible'}. Vous pouvez aussi nous écrire sur WhatsApp au 07 44 96 46 98.`,
          'error'
        );
      } finally {
        submit.disabled = false;
      }
    });
  }

  // ---------------------------------------------------------------------------------------
  // 5. Véhicules (accueil et page Location)
  // ---------------------------------------------------------------------------------------
  const list = document.getElementById('vehicles-list');
  if (!list) return;
  // Sur l'accueil, on n'en montre que quelques-uns (data-limit).
  const limit = Number(list.dataset.limit) || 0;

  // Même règle que les cartes de l'app : la première formule proposée qui a un prix.
  const FORMULAS = [
    ['day', '/jour'],
    ['weekend', '/week-end'],
    ['week', '/semaine'],
    ['month', '/mois'],
  ];

  const columns = [
    'id',
    'name',
    'category',
    'horsepower',
    'photos',
    'card_photo',
    'min_age',
    ...FORMULAS.flatMap(([key]) => [`price_${key}`, `offers_${key}`]),
  ].join(',');

  const carIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>';

  const euros = (value) => {
    const amount = Number(value);
    return Number.isInteger(amount) ? `${amount} €` : `${amount.toFixed(2).replace('.', ',')} €`;
  };

  // La photo de la carte (choisie dans l'admin), sinon la 1re photo de la fiche.
  const firstPhoto = (vehicle) => vehicle.card_photo || (Array.isArray(vehicle.photos) && vehicle.photos[0]) || null;

  function priceOf(vehicle) {
    for (const [key, unit] of FORMULAS) {
      const amount = vehicle[`price_${key}`];
      if (vehicle[`offers_${key}`] && amount !== null && amount !== undefined) return { amount, unit };
    }
    return null;
  }

  function fillPrice(element, vehicle) {
    const found = priceOf(vehicle);
    element.textContent = '';
    if (found) {
      element.append(euros(found.amount));
      const unit = document.createElement('small');
      unit.textContent = ` ${found.unit}`;
      element.append(unit);
      element.classList.remove('on-request');
    } else {
      element.textContent = 'Prix sur demande';
      element.classList.add('on-request');
    }
  }

  function card(vehicle) {
    const article = document.createElement('article');
    article.className = 'glass vehicle reveal';

    const photo = document.createElement('div');
    photo.className = 'vehicle-photo';
    const src = firstPhoto(vehicle);
    if (src) {
      const img = document.createElement('img');
      img.src = src;
      img.alt = vehicle.name;
      img.loading = 'lazy';
      photo.append(img);
    } else {
      photo.innerHTML = carIcon;
    }

    const body = document.createElement('div');
    body.className = 'vehicle-body';

    const name = document.createElement('h3');
    name.className = 'vehicle-name';
    name.textContent = vehicle.name;

    const meta = document.createElement('p');
    meta.className = 'vehicle-meta';
    meta.textContent = [
      vehicle.category,
      vehicle.horsepower ? `${vehicle.horsepower} ch` : null,
      vehicle.min_age ? `dès ${vehicle.min_age} ans` : null,
    ]
      .filter(Boolean)
      .join(' · ');

    const foot = document.createElement('div');
    foot.className = 'vehicle-foot';
    const price = document.createElement('p');
    price.className = 'vehicle-price';
    fillPrice(price, vehicle);
    const cta = document.createElement('a');
    cta.className = 'vehicle-cta';
    cta.href = `${WHATSAPP}?text=${encodeURIComponent(`Bonjour, je souhaite réserver : ${vehicle.name}`)}`;
    cta.target = '_blank';
    cta.rel = 'noopener';
    cta.textContent = 'Réserver';
    foot.append(price, cta);

    body.append(name, meta, foot);
    article.append(photo, body);
    return article;
  }

  // Véhicule « à la une » : le premier qui a une photo.
  function showFeatured(vehicles) {
    const featured = document.getElementById('featured');
    const star = vehicles.find(firstPhoto);
    if (!featured || !star) return;
    const photo = featured.querySelector('.featured-photo');
    const img = document.createElement('img');
    img.src = firstPhoto(star);
    img.alt = star.name;
    photo.innerHTML = '';
    photo.append(img);
    featured.querySelector('.featured-name').textContent = star.name;
    fillPrice(featured.querySelector('.featured-price'), star);
    featured.setAttribute('aria-label', `${star.name}, voir nos véhicules`);
  }

  function showMessage(text) {
    list.innerHTML = '';
    const message = document.createElement('p');
    message.className = 'vehicles-note';
    message.style.gridColumn = '1 / -1';
    message.textContent = text;
    list.append(message);
  }

  const url =
    `${SUPABASE_URL}/rest/v1/vehicles?select=${columns}` +
    '&hidden=eq.false&order=position.asc.nullslast,created_at.asc';

  fetch(url, { headers: { apikey: PUBLIC_KEY } })
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((vehicles) => {
      if (!Array.isArray(vehicles) || vehicles.length === 0) {
        showMessage('Nos véhicules arrivent très bientôt. Contactez-nous pour connaître les disponibilités.');
        return;
      }
      list.innerHTML = '';
      (limit ? vehicles.slice(0, limit) : vehicles).forEach((vehicle) => {
        const element = card(vehicle);
        list.append(element);
        reveal(element);
      });
      showFeatured(vehicles);
    })
    .catch(() => {
      showMessage('Les véhicules n’ont pas pu être chargés. Contactez-nous sur WhatsApp pour connaître les disponibilités.');
    });
})();
