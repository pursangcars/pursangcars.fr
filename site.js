// PURSANG CARS — effets du site (menu plein écran, apparitions) et liste des véhicules.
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
  // 1. Haut de page sans barre : en descendant, le logo s'efface et il reste 2 petits boutons noirs
  // ---------------------------------------------------------------------------------------
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const onScroll = () => header && header.classList.toggle('compact', window.scrollY > 60);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Menu plein écran : les 2 barres l'ouvrent et deviennent une croix.
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('menu');
  if (header && toggle && menu) {
    const behind = document.querySelectorAll('main, .site-footer, .skip-link');
    const setOpen = (open) => {
      header.classList.toggle('open', open);
      root.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      menu.inert = !open;
      // Pendant que le menu est ouvert, la page derrière ne reçoit plus le clavier.
      behind.forEach((element) => {
        element.inert = open;
      });
      if (open) menu.scrollTop = 0;
    };
    toggle.addEventListener('click', () => setOpen(!header.classList.contains('open')));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && header.classList.contains('open')) {
        setOpen(false);
        toggle.focus();
      }
    });
    menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
  }

  // ---------------------------------------------------------------------------------------
  // 2. Apparition des blocs au défilement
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
  // Les cartes d'une même grille apparaissent l'une après l'autre (petit décalage).
  const reveal = (element) => {
    const parent = element.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter((child) => child.classList.contains('reveal'));
      const index = siblings.indexOf(element);
      if (index > 0) element.style.setProperty('--d', `${(index % 4) * 90}ms`);
    }
    if (observer) observer.observe(element);
    else element.classList.add('visible');
  };
  document.querySelectorAll('.reveal').forEach(reveal);

  // Photos fixes du haut de page (ex. Tournage) : elles s'ouvrent en grand une fois chargées.
  document.querySelectorAll('.hero-photo > img').forEach((img) => {
    const figure = img.parentElement;
    const open = () => {
      figure.classList.add('loaded');
      window.setTimeout(() => figure.classList.add('settled'), reduceMotion ? 0 : 2000);
    };
    if (img.complete && img.naturalWidth) open();
    else img.addEventListener('load', open);
    img.addEventListener('error', () => figure.classList.add('loaded'));
  });

  // Mosaïque à photos fixes (ex. Tournage) : chaque case s'ouvre quand sa photo est chargée.
  document.querySelectorAll('.tile > img').forEach((img) => {
    const tile = img.parentElement;
    const open = () => tile.classList.add('loaded');
    if (img.complete && img.naturalWidth) open();
    else img.addEventListener('load', open);
    img.addEventListener('error', open);
  });

  // Petites photos en éventail (Location › Avec chauffeur) : un clic les écarte en 3 photos côte à côte,
  // un 2e clic les regroupe.
  document.querySelectorAll('.deck').forEach((deck) => {
    deck.addEventListener('click', () => {
      const open = deck.classList.toggle('open');
      deck.setAttribute('aria-expanded', String(open));
    });
  });

  // Cartes à retourner (Conciergerie) : texte devant, photo derrière.
  document.querySelectorAll('.flip').forEach((card) => {
    card.addEventListener('click', () => {
      const flipped = card.classList.toggle('flipped');
      card.setAttribute('aria-pressed', String(flipped));
    });
  });

  // ---------------------------------------------------------------------------------------
  // 3. Questions fréquentes : la réponse s'ouvre et se ferme en douceur
  // ---------------------------------------------------------------------------------------
  document.querySelectorAll('.faq-item').forEach((item) => {
    const summary = item.querySelector('summary');
    const answer = item.querySelector('.faq-answer');
    if (!summary || !answer || reduceMotion || !answer.animate) return;
    summary.addEventListener('click', (event) => {
      event.preventDefault();
      if (item.open) {
        const closing = answer.animate([{ height: `${answer.offsetHeight}px`, opacity: 1 }, { height: '0px', opacity: 0 }], {
          duration: 260,
          easing: 'cubic-bezier(.4,0,.2,1)',
        });
        item.classList.remove('opening');
        closing.onfinish = () => {
          item.open = false;
        };
      } else {
        item.open = true;
        item.classList.add('opening');
        answer.animate([{ height: '0px', opacity: 0 }, { height: `${answer.offsetHeight}px`, opacity: 1 }], {
          duration: 320,
          easing: 'cubic-bezier(.2,.7,.2,1)',
        });
      }
    });
  });

  // ---------------------------------------------------------------------------------------
  // 4. Formulaire de devis (page devis.html) : envoyé par e-mail à l'agence
  // ---------------------------------------------------------------------------------------
  const form = document.getElementById('devis-form');
  if (form) {
    const status = document.getElementById('devis-status');
    const submit = form.querySelector('.form-submit');
    const openedAt = Date.now();

    // Service choisi depuis une page (ex. devis.html?service=conciergerie).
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
  // 5. Véhicules (accueil, page Location, fiche d'un véhicule)
  // ---------------------------------------------------------------------------------------
  const list = document.getElementById('vehicles-list');
  const sheet = document.getElementById('vehicle-sheet');
  // Grande photo en haut de l'accueil (et de certaines pages) : une photo de la flotte, sans carte.
  const heroPhotos = document.querySelectorAll('[data-fleet-photo]');
  // Mosaïque de l'accueil : plusieurs photos de la flotte, de tailles différentes.
  const mosaics = document.querySelectorAll('[data-fleet-mosaic]');
  // Petites photos (ex. le choix « Sans chauffeur ») : data-fleet-thumb = rang de la photo.
  const fleetThumbs = document.querySelectorAll('[data-fleet-thumb]');
  if (!list && !sheet && !heroPhotos.length && !mosaics.length && !fleetThumbs.length) return;

  // Fiche ouverte : vehicule.html?id=…
  const sheetId = new URLSearchParams(window.location.search).get('id');

  // Les formules, comme dans l'app : [clé, unité courte (cartes), prix affiché par défaut, nom, précision]
  const FORMULAS = [
    ['day', '/J', true, 'Jour', ''],
    ['week', '/SEM', true, 'Semaine', '(Lun-Ven)'],
    // « Week‑end » avec un trait d'union insécable : le mot ne se coupe pas en deux sur téléphone.
    ['weekend', '/WE', true, 'Week\u2011end', '(48H)'],
    ['weekend24', '/WE', false, 'Week\u2011end', '(24H)'],
    ['weekend72', '/WE', false, 'Week\u2011end', '(72H)'],
    ['month', '/MOIS', true, 'Mois', ''],
    ['extra_day', '/J', false, 'Jour en plus', ''],
  ];
  // Prix des cartes : la formule la plus courte (comme l'app).
  const CARD_ORDER = ['day', 'weekend24', 'weekend', 'weekend72', 'week', 'month', 'extra_day'];
  const KM_KEYS = ['day', 'week', 'weekend', 'month'];

  const baseColumns = ['id', 'name', 'category', 'horsepower', 'photos', 'card_photo', 'min_age'];
  const priceColumns = FORMULAS.flatMap(([key]) => [`price_${key}`, `offers_${key}`]);
  const extraColumns = [
    'gearbox',
    'fuel',
    'seats',
    'deposit',
    'min_license_years',
    'week_mode',
    ...FORMULAS.map(([key]) => `shown_${key}`),
    ...KM_KEYS.map((key) => `km_${key}`),
  ];

  const carIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>';

  // « 1 500 € », comme dans l'app.
  const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const euros = (value) => `${number.format(Number(value))} €`;

  // Petite aide : crée un élément avec sa classe et son texte (jamais de HTML venant de la base).
  const el = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = text;
    return element;
  };

  const sheetUrl = (vehicle) => `vehicule.html?id=${encodeURIComponent(vehicle.id)}`;
  const whatsappFor = (vehicle) =>
    `${WHATSAPP}?text=${encodeURIComponent(`Bonjour, je souhaite réserver : ${vehicle.name}. Mes dates : `)}`;

  // La photo de la carte (choisie dans l'admin), sinon la 1re photo de la fiche.
  const firstPhoto = (vehicle) => vehicle.card_photo || (Array.isArray(vehicle.photos) && vehicle.photos[0]) || null;

  const offered = (vehicle, key) => Boolean(vehicle[`offers_${key}`]);
  const shown = (vehicle, key, byDefault) => vehicle[`shown_${key}`] ?? byDefault;
  const priceIsShown = (vehicle, [key, , byDefault]) =>
    offered(vehicle, key) && shown(vehicle, key, byDefault) && vehicle[`price_${key}`] !== null && vehicle[`price_${key}`] !== undefined;

  function priceOf(vehicle) {
    for (const key of CARD_ORDER) {
      const formula = FORMULAS.find(([k]) => k === key);
      if (priceIsShown(vehicle, formula)) return { amount: vehicle[`price_${key}`], unit: formula[1] };
    }
    return null;
  }

  function fillPrice(element, vehicle) {
    const found = priceOf(vehicle);
    element.textContent = '';
    if (found) {
      element.append(euros(found.amount));
      element.append(el('small', '', ` ${found.unit}`));
      element.classList.remove('on-request');
    } else {
      element.textContent = 'Prix selon vos dates';
      element.classList.add('on-request');
    }
  }

  function card(vehicle) {
    // Toute la carte ouvre la fiche du véhicule (comme dans l'app).
    const link = el('a', 'vehicle reveal');
    link.href = sheetUrl(vehicle);
    link.setAttribute('aria-label', `${vehicle.name} : voir la fiche`);

    const photo = el('div', 'vehicle-photo');
    const src = firstPhoto(vehicle);
    if (src) {
      const img = el('img');
      img.src = src;
      img.alt = '';
      img.loading = 'lazy';
      photo.append(img);
    } else {
      photo.innerHTML = carIcon;
    }

    const body = el('div', 'vehicle-body');
    const text = el('div');
    text.append(el('h3', 'vehicle-name', vehicle.name));
    const details = [
      vehicle.horsepower ? `${vehicle.horsepower} ch` : vehicle.category,
      vehicle.min_age ? `dès ${vehicle.min_age} ans` : null,
    ].filter(Boolean);
    if (details.length) text.append(el('p', 'vehicle-meta', details.join(' · ')));
    const price = el('p', 'vehicle-price');
    fillPrice(price, vehicle);
    body.append(text, price);

    // « Réserver → » : la flèche avance au survol.
    const pill = el('span', 'pill', 'Réserver');
    pill.append(el('span', 'pill-arrow', '→'));
    link.append(photo, pill, body);
    return link;
  }

  // Photos du haut de page : data-fleet-photo="0" = la 1re voiture qui a une photo, "1" = la 2e…
  // La photo s'ouvre en grand quand elle est chargée (classe « loaded »), puis zoome lentement.
  function showHeroPhotos(vehicles) {
    const withPhoto = vehicles.filter(firstPhoto);
    heroPhotos.forEach((figure) => {
      const holder = figure.closest('.hero, .page-hero');
      const vehicle = withPhoto[Number(figure.dataset.fleetPhoto) || 0] || withPhoto[0];
      if (!vehicle) {
        if (holder) holder.classList.add('no-photo');
        return;
      }
      const img = el('img');
      img.alt = `${vehicle.name}, une voiture de la flotte PURSANG CARS`;
      img.decoding = 'async';
      img.fetchPriority = 'high';
      img.addEventListener('load', () => {
        figure.classList.add('loaded');
        window.setTimeout(() => figure.classList.add('settled'), reduceMotion ? 0 : 2000);
      });
      img.addEventListener('error', () => holder && holder.classList.add('no-photo'));
      img.src = firstPhoto(vehicle);
      figure.append(img);
    });
  }

  // Mosaïque : chaque case reçoit une photo (data-photo = rang de la photo : 0 = 1re voiture…) ;
  // s'il y a moins de photos que de cases, elles reviennent dans l'ordre.
  function showMosaics(vehicles) {
    const photos = [];
    vehicles.forEach((vehicle) => {
      const src = firstPhoto(vehicle);
      if (src) photos.push({ src, name: vehicle.name });
    });
    vehicles.forEach((vehicle) => {
      (Array.isArray(vehicle.photos) ? vehicle.photos : []).forEach((src) => {
        if (src && !photos.some((photo) => photo.src === src)) photos.push({ src, name: vehicle.name });
      });
    });
    mosaics.forEach((mosaic) => {
      const holder = mosaic.closest('.hero, .page-hero');
      if (!photos.length) {
        if (holder) holder.classList.add('no-photo');
        return;
      }
      const tiles = Array.from(mosaic.querySelectorAll('.tile'));
      let waiting = tiles.length;
      const done = () => {
        waiting -= 1;
        // Toutes les cases ouvertes : le zoom au survol devient rapide.
        if (waiting === 0) window.setTimeout(() => mosaic.classList.add('settled'), reduceMotion ? 0 : 2200);
      };
      tiles.forEach((tile, index) => {
        const rank = tile.dataset.photo !== undefined ? Number(tile.dataset.photo) : index;
        const photo = photos[rank % photos.length];
        const img = el('img');
        img.alt = photo.name;
        img.decoding = 'async';
        img.addEventListener('load', () => {
          tile.classList.add('loaded');
          done();
        });
        img.addEventListener('error', () => {
          tile.classList.add('loaded');
          done();
        });
        img.src = photo.src;
        tile.append(img);
      });
    });
  }

  function showFleetThumbs(vehicles) {
    const withPhoto = vehicles.filter(firstPhoto);
    fleetThumbs.forEach((holder) => {
      const vehicle = withPhoto[Number(holder.dataset.fleetThumb) || 0] || withPhoto[0];
      if (!vehicle) return;
      const img = el('img');
      img.alt = '';
      img.src = firstPhoto(vehicle);
      holder.append(img);
    });
  }

  function hideHeroPhotos() {
    [...heroPhotos, ...mosaics].forEach((figure) => {
      const holder = figure.closest('.hero, .page-hero');
      if (holder) holder.classList.add('no-photo');
    });
  }

  function showListMessage(text) {
    if (!list) return;
    list.innerHTML = '';
    const message = el('p', 'vehicles-note', text);
    message.style.gridColumn = '1 / -1';
    list.append(message);
  }

  // « 21 ans et 2 ans de permis minimum », comme dans l'app.
  function driverRule(vehicle) {
    const years = Number(vehicle.min_license_years) || 0;
    const license = years > 0 ? `${years} ${years > 1 ? 'ans' : 'an'} de permis` : null;
    if (vehicle.min_age && license) return `${vehicle.min_age} ans et ${license} minimum`;
    if (vehicle.min_age) return `${vehicle.min_age} ans minimum`;
    if (license) return `${license} minimum`;
    return null;
  }

  // Galerie de la fiche : les photos glissent, petits points en bas, flèches sur ordinateur.
  function gallery(vehicle) {
    const box = el('div', 'sheet-gallery');
    const photos = (Array.isArray(vehicle.photos) && vehicle.photos.length ? vehicle.photos : [firstPhoto(vehicle)]).filter(Boolean);
    if (!photos.length) {
      box.classList.add('no-photo');
      box.innerHTML = carIcon;
      return box;
    }
    const track = el('div', 'gallery-track');
    track.setAttribute('aria-label', `Photos de ${vehicle.name}`);
    photos.forEach((src, index) => {
      const img = el('img');
      img.src = src;
      img.alt = `${vehicle.name}, photo ${index + 1} sur ${photos.length}`;
      if (index > 0) img.loading = 'lazy';
      track.append(img);
    });
    box.append(track);
    if (photos.length > 1) {
      const dots = el('div', 'gallery-dots');
      const go = (index) => track.scrollTo({ left: index * track.clientWidth, behavior: reduceMotion ? 'auto' : 'smooth' });
      photos.forEach((_, index) => {
        const dot = el('button', index === 0 ? 'dot-btn active' : 'dot-btn');
        dot.type = 'button';
        dot.setAttribute('aria-label', `Photo ${index + 1}`);
        dot.addEventListener('click', () => go(index));
        dots.append(dot);
      });
      const current = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      track.addEventListener(
        'scroll',
        () => {
          const index = current();
          dots.querySelectorAll('.dot-btn').forEach((dot, i) => dot.classList.toggle('active', i === index));
        },
        { passive: true }
      );
      const arrow = (direction, label, path) => {
        const button = el('button', `gallery-arrow ${direction}`);
        button.type = 'button';
        button.setAttribute('aria-label', label);
        button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
        button.addEventListener('click', () => {
          const next = current() + (direction === 'next' ? 1 : -1);
          go((next + photos.length) % photos.length);
        });
        return button;
      };
      box.append(arrow('prev', 'Photo précédente', 'M15 18l-6-6 6-6'), arrow('next', 'Photo suivante', 'M9 18l6-6-6-6'), dots);
    }
    return box;
  }

  function showSheet(vehicle) {
    sheet.innerHTML = '';
    document.title = `${vehicle.name} en location — PURSANG CARS`;

    const info = el('div', 'glass sheet-info');
    if (vehicle.category) info.append(el('p', 'eyebrow', vehicle.category));
    info.append(el('h1', 'sheet-name', vehicle.name));
    const sub = [vehicle.horsepower ? `${vehicle.horsepower} ch` : null, vehicle.gearbox].filter(Boolean);
    if (sub.length) info.append(el('p', 'sheet-sub', sub.join(' · ')));

    // Tarifs : seulement les prix affichés (réglage de l'admin).
    info.append(el('h2', 'sheet-title', 'Tarifs'));
    const formulas = FORMULAS.filter((formula) => priceIsShown(vehicle, formula));
    if (formulas.length) {
      const tiles = el('div', 'price-tiles');
      formulas.forEach(([key, , , label, hint]) => {
        const tile = el('div', 'price-tile');
        const head = el('p', 'price-label', label);
        const precision = key === 'week' && vehicle.week_mode === 'seven_days' ? '(7 jours)' : hint;
        if (precision) head.append(el('span', 'price-hint', ` ${precision}`));
        tile.append(head, el('p', 'price-value', euros(vehicle[`price_${key}`])));
        const km = KM_KEYS.includes(key) ? vehicle[`km_${key}`] : null;
        if (km !== null && km !== undefined) tile.append(el('p', 'price-km', `${number.format(Number(km))} km inclus`));
        tiles.append(tile);
      });
      info.append(tiles);
    } else {
      info.append(el('p', 'sheet-muted', 'Le prix dépend de vos dates : demandez-le-nous sur WhatsApp.'));
    }

    if (vehicle.deposit !== null && vehicle.deposit !== undefined) {
      const deposit = el('p', 'sheet-deposit', 'Caution : ');
      deposit.append(el('strong', '', euros(vehicle.deposit)));
      deposit.append(el('span', 'sheet-deposit-note', ' (empreinte bancaire au retrait)'));
      info.append(deposit);
    }
    const rule = driverRule(vehicle);
    if (rule) {
      const driver = el('p', 'sheet-driver', 'Conducteur : ');
      driver.append(el('strong', '', rule));
      info.append(driver);
    }

    // Caractéristiques en petites cases.
    const specs = [
      ['Puissance', vehicle.horsepower ? `${vehicle.horsepower} ch` : null],
      ['Boîte', vehicle.gearbox],
      ['Places', vehicle.seats],
      ['Carburant', vehicle.fuel],
    ].filter(([, value]) => value !== null && value !== undefined && value !== '');
    if (specs.length) {
      info.append(el('h2', 'sheet-title', 'Caractéristiques'));
      const grid = el('div', 'spec-tiles');
      specs.forEach(([label, value]) => {
        const tile = el('div', 'spec-tile');
        tile.append(el('p', 'spec-label', label), el('p', 'spec-value', String(value)));
        grid.append(tile);
      });
      info.append(grid);
    }

    const buttons = el('div', 'buttons sheet-buttons');
    const book = el('a', 'button button-primary', 'Réserver sur WhatsApp');
    book.href = whatsappFor(vehicle);
    book.target = '_blank';
    book.rel = 'noopener';
    const quote = el('a', 'button button-glass', 'Demander un devis');
    quote.href = 'devis.html?service=location';
    buttons.append(book, quote);
    info.append(buttons);
    info.append(el('p', 'sheet-muted', 'Retrait à Lisses (91), le matin de 9 h à 12 h ou le soir de 17 h à 20 h.'));

    sheet.append(gallery(vehicle), info);
  }

  function showSheetMessage(text) {
    if (!sheet) return;
    sheet.innerHTML = '';
    const box = el('div', 'glass sheet-message');
    box.append(el('h1', 'sheet-name', 'Véhicule introuvable'), el('p', 'sheet-muted', text));
    const back = el('a', 'button button-primary', 'Voir tous les véhicules');
    back.href = 'location.html';
    box.append(back);
    sheet.append(box);
  }

  const urlFor = (columns) =>
    `${SUPABASE_URL}/rest/v1/vehicles?select=${columns.join(',')}` +
    '&hidden=eq.false&order=position.asc.nullslast,created_at.asc';

  const load = (columns) =>
    fetch(urlFor(columns), { headers: { apikey: PUBLIC_KEY } }).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });

  // Avec tous les réglages ; sans les plus récents si la base ne les a pas encore.
  load([...baseColumns, ...priceColumns, ...extraColumns])
    .catch(() => load([...baseColumns, ...priceColumns]))
    .then((vehicles) => {
      if (!Array.isArray(vehicles) || vehicles.length === 0) {
        hideHeroPhotos();
        showListMessage('Nos véhicules arrivent très bientôt. Contactez-nous pour connaître les disponibilités.');
        showSheetMessage('Ce véhicule n’est plus disponible.');
        return;
      }
      if (sheet) {
        const vehicle = vehicles.find((item) => item.id === sheetId);
        if (vehicle) showSheet(vehicle);
        else showSheetMessage('Ce véhicule n’est plus disponible, ou le lien est incomplet.');
      }
      if (list) {
        const limit = Number(list.dataset.limit) || 0;
        const others = list.dataset.exclude ? vehicles.filter((item) => item.id !== sheetId) : vehicles;
        list.innerHTML = '';
        (limit ? others.slice(0, limit) : others).forEach((vehicle) => {
          const element = card(vehicle);
          list.append(element);
          reveal(element);
        });
      }
      showHeroPhotos(vehicles);
      showMosaics(vehicles);
      showFleetThumbs(vehicles);
    })
    .catch(() => {
      hideHeroPhotos();
      showListMessage('Les véhicules n’ont pas pu être chargés. Contactez-nous sur WhatsApp pour connaître les disponibilités.');
      showSheetMessage('La connexion a échoué. Réessayez dans un instant, ou écrivez-nous sur WhatsApp.');
    });
})();
