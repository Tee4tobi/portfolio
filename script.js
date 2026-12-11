const esc = (v) => String(v || '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

// Scroll animations: things fade and rise into place as they come on screen
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const revealer = !calm && 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
        const el = entry.target;
        revealer.unobserve(el);
        el.style.transitionDelay = `${i * 90}ms`;
        el.classList.add('in-view');
        // Tidy up afterwards so hover and tap effects behave normally
        setTimeout(() => {
          el.classList.remove('reveal', 'in-view');
          el.style.transitionDelay = '';
        }, 900 + i * 90);
      });
    }, { rootMargin: '0px 0px -5% 0px' })
  : null;

function reveal(selector) {
  if (!revealer) return;
  document.querySelectorAll(selector).forEach((el) => {
    el.classList.add('reveal');
    revealer.observe(el);
  });
}

reveal('.hero-banner > *, .archive-header, .letters > .archive-title-row, .dossier-card');

// The headline drifts back and fades as you scroll past it
const hero = document.querySelector('.hero-headline');
if (hero && !calm) {
  window.addEventListener('scroll', () => {
    const progress = Math.min(window.scrollY / 320, 1);
    hero.style.opacity = progress ? String(1 - progress * 0.75) : '';
    hero.style.scale = progress ? String(1 - progress * 0.08) : '';
  }, { passive: true });
}

function cleanData(raw) {
  let phone = String(raw.whatsapp || '').replace(/\D/g, '');
  if (phone.startsWith('0')) phone = '234' + phone.slice(1);

  const works = (raw.works || [])
    .filter((w) => w && w.title)
    .map((w, idx) => ({
      index: idx + 1,
      slug: 'folder-' + (idx + 1) + '-' + String(w.title).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      details: String(w.details || '').split(/\n+/).map((p) => esc(p.trim())).filter(Boolean),
      tools: String(w.tools || '').split(',').map((t) => esc(t.trim())).filter(Boolean),
      year: esc(w.year),
      category: w.category === 'flyer' ? 'flyer' : 'website',
      title: esc(w.title),
      desc: esc(w.desc),
      url: /^https?:\/\//i.test(w.url || '') ? esc(w.url) : (w.url ? 'https://' + esc(w.url) : ''),
      image: esc(String(w.image || '').replace(/^\//, ''))
    }));

  return {
    contact: {
      email: String(raw.email || '').trim(),
      whatsapp: phone,
      phone: String(raw.phone || '').replace(/[^\d+]/g, ''),
      snapchat: String(raw.snapchat || '').trim().replace(/^@/, ''),
      instagram: String(raw.instagram || '').trim().replace(/^@/, ''),
      github: String(raw.github || '').trim().replace(/^@/, '')
    },
    works,
    testimonials: (raw.testimonials || [])
      .filter((t) => t && t.quote && t.name)
      .map((t) => ({ quote: esc(t.quote), name: esc(t.name), business: esc(t.business) }))
  };
}

function initPortfolio({ contact, works, testimonials }) {
  // Full-size flyer modal
  document.addEventListener('click', (e) => {
    const zoomBtn = e.target.closest('.zoom-flyer-btn');
    if (!zoomBtn) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'flyer-lightbox';
    dialog.innerHTML = `
      <img alt="Full size picture" />
      <form method="dialog"><button class="pill-btn active" style="width:100%; justify-content:center;">Close Preview</button></form>
    `;
    dialog.querySelector('img').src = zoomBtn.dataset.full;
    dialog.addEventListener('close', () => dialog.remove());
    document.body.appendChild(dialog);
    dialog.showModal();
  });

  // Update filter pill counts automatically from data.json
  const counts = {
    all: works.length,
    website: works.filter((w) => w.category === 'website').length,
    flyer: works.filter((w) => w.category === 'flyer').length
  };
  document.querySelectorAll('[data-count]').forEach((badge) => {
    const key = badge.dataset.count;
    if (key in counts) badge.textContent = counts[key];
  });

  // Contact page links follow data.json (the HTML values are only a fallback)
  const setLink = (key, href, text) => {
    const link = document.querySelector(`[data-contact="${key}"]`);
    if (!link) return;
    link.href = href;
    link.textContent = text;
  };
  if (contact.phone) {
    const intl = contact.phone.replace(/^0/, '+234');
    setLink('phone', `tel:${intl}`, contact.phone);
  }
  if (contact.whatsapp) setLink('whatsapp', `https://wa.me/${contact.whatsapp}`, `+${contact.whatsapp}`);
  if (contact.email) setLink('email', `mailto:${contact.email}`, contact.email);
  if (contact.snapchat) {
    setLink('snapchat', `https://www.snapchat.com/add/${encodeURIComponent(contact.snapchat)}`, `@${contact.snapchat}`);
  }

  if (contact.instagram) {
    setLink('instagram', `https://www.instagram.com/${encodeURIComponent(contact.instagram)}/`, `@${contact.instagram}`);
  }
  if (contact.github) {
    setLink('github', `https://github.com/${encodeURIComponent(contact.github)}`, contact.github);
  }

  // 1. WORK ARCHIVE: one folder per project
  const grid = document.getElementById('folderGrid');
  if (grid) {
    const searchInput = document.getElementById('projectSearch');
    const counter = document.getElementById('folderCount');
    const pad = (n) => String(n).padStart(2, '0');
    const typeOf = (item) => (item.category === 'website' ? 'Website' : 'Flyer');
    let activeFilter = 'all';
    let searchQuery = '';
    let openSheet = null;

    const renderFolders = () => {
      const visible = works.filter((item) => {
        const text = [item.title, item.desc, ...item.details, ...item.tools].join(' ').toLowerCase();
        return (activeFilter === 'all' || item.category === activeFilter) && text.includes(searchQuery);
      });
      counter.textContent = `${pad(visible.length)} FOLDER${visible.length === 1 ? '' : 'S'}`;
      if (!visible.length) {
        const message = works.length ? 'No matching folders found.' : 'New work is coming soon.';
        grid.innerHTML = `<p class="empty-note">${message}</p>`;
        return;
      }
      grid.innerHTML = visible
        .map((item) => `
          <button type="button" class="work-folder tone-${(item.index - 1) % 5}" data-folder="${item.slug}">
            <span class="work-folder-tab">NO. ${pad(item.index)}</span>
            <span class="work-folder-body">
              <span class="work-folder-type">${typeOf(item)}${item.year ? ' / ' + item.year : ''}</span>
              <span class="work-folder-title">${item.title}</span>
              <span class="work-folder-open">Open file &rarr;</span>
            </span>
          </button>`)
        .join('');
      reveal('.work-folder');
    };

    const showFolder = (item) => {
      const sheet = document.createElement('dialog');
      sheet.className = `folder-file tone-${(item.index - 1) % 5}`;
      sheet.setAttribute('aria-label', 'Project file');
      const picture = item.image
        ? `<button type="button" class="zoom-flyer-btn" data-full="${item.image}" aria-label="View ${item.title} full size">
             <img src="${item.image}" alt="${item.title}" />
           </button>
           <figcaption>Tap to enlarge</figcaption>`
        : `<div class="no-picture">Picture coming soon</div>`;
      const paragraphs = [item.desc, ...item.details].filter(Boolean).map((p) => `<p>${p}</p>`).join('');

      sheet.innerHTML = `
        <div class="file-bar">
          <span>FILE NO. ${pad(item.index)}</span>
          <form method="dialog"><button class="close-folder-link">Close File &times;</button></form>
        </div>
        <article class="file-page">
          <div class="file-dateline">
            <span>${typeOf(item)}</span><span>${item.year || 'Lagos, NG'}</span>
          </div>
          <figure class="file-picture">${picture}</figure>
          <h2>${item.title}</h2>
          ${paragraphs}
          ${item.tools.length ? `<h3>What I used</h3><div class="chip-group">${item.tools.map((t) => `<span class="spec-chip">${t}</span>`).join('')}</div>` : ''}
          ${item.url ? `<p class="file-link"><a class="visit-link" href="${item.url}" target="_blank" rel="noopener noreferrer">Visit Site &rarr;</a></p>` : ''}
        </article>`;

      sheet.addEventListener('close', () => {
        sheet.remove();
        if (openSheet !== sheet) return; // already handled by the Back button
        openSheet = null;
        if (history.state && history.state.folder) history.back();
        else history.replaceState(null, '', location.pathname + location.search);
      });
      document.body.appendChild(sheet);
      openSheet = sheet;
      sheet.showModal();
      sheet.scrollTop = 0;
    };

    const findFolder = () => works.find((w) => '#' + w.slug === location.hash);

    grid.addEventListener('click', (e) => {
      const folder = e.target.closest('[data-folder]');
      if (!folder) return;
      history.pushState({ folder: true }, '', '#' + folder.dataset.folder);
      showFolder(findFolder());
    });

    // The phone's Back button closes an open folder
    window.addEventListener('popstate', () => {
      if (openSheet) {
        const sheet = openSheet;
        openSheet = null;
        sheet.close();
      }
      const item = findFolder();
      if (item) showFolder(item);
    });

    document.querySelectorAll('.pill-btn[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        activeFilter = btn.dataset.filter;
        renderFolders();
      });
    });

    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      renderFolders();
    });

    renderFolders();
    const linked = findFolder();
    if (linked) showFolder(linked);
  }

  // TESTIMONIALS
  const letters = document.getElementById('letters');
  if (letters) {
    letters.innerHTML = testimonials.length
      ? testimonials
          .map((t) => `
            <figure class="dossier-card letter">
              <blockquote>&ldquo;${t.quote}&rdquo;</blockquote>
              <figcaption><strong>${t.name}</strong>${t.business ? ', ' + t.business : ''}</figcaption>
            </figure>`)
          .join('')
      : '<p class="empty-note">Client testimonials are coming soon.</p>';
    reveal('.letter, #letters .empty-note');
  }

  // 2. ABOUT & CONTACT PAGE
  const channelsWrap = document.getElementById('contactChannels');
  if (channelsWrap) {
    if (contact.email) {
      channelsWrap.insertAdjacentHTML(
        'beforeend',
        `<a class="channel-badge" href="mailto:${esc(contact.email)}"><span>Email</span>${esc(contact.email)}</a>`
      );
    }
    if (contact.whatsapp) {
      channelsWrap.insertAdjacentHTML(
        'beforeend',
        `<a class="channel-badge" href="https://wa.me/${contact.whatsapp}" target="_blank" rel="noopener noreferrer"><span>WhatsApp</span>+${contact.whatsapp}</a>`
      );
    }
    if (!contact.email && !contact.whatsapp) {
      channelsWrap.innerHTML = `<span class="channel-badge"><span>Location</span>Lagos State, Nigeria</span>`;
    }
  }

  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const status = document.getElementById('contactStatus');
      const via = e.submitter ? e.submitter.value : 'whatsapp';
      const name = document.getElementById('cName').value.trim();
      const service = document.getElementById('cService').value;
      const msg = document.getElementById('cMsg').value.trim();
      const bodyText = `Hi Tobiloba, I'm ${name}. I need: ${service}.\n\n${msg}`;

      if (via === 'whatsapp' && contact.whatsapp) {
        status.textContent = 'Opening WhatsApp...';
        window.location.href = `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(bodyText)}`;
      } else if (via === 'email' && contact.email) {
        status.textContent = 'Opening your email app...';
        window.location.href = `mailto:${contact.email}?subject=${encodeURIComponent('Project Inquiry')}&body=${encodeURIComponent(bodyText)}`;
      } else {
        status.textContent = 'Add your email or WhatsApp number in data.json to enable direct sending.';
      }
    });
  }
}

fetch('data.json', { cache: 'no-cache' })
  .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
  .catch(() => ({}))
  .then((data) => initPortfolio(cleanData(data)));
