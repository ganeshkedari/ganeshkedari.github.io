const placeGallery = document.querySelector('.place-gallery[data-gallery]');

const mapPin = `
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
    stroke="currentColor" stroke-width="1.75" stroke-linejoin="round">
    <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/>
    <circle cx="12" cy="10" r="2.5"/>
  </svg>`;

const zoomIcon = `
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none"
    stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
    <circle cx="10" cy="10" r="6"/>
    <path d="m14.5 14.5 5 5M7.5 10h5M10 7.5v5"/>
  </svg>`;

function renderPlaceGallery(section, photos) {
  const grid = section.querySelector('.place-gallery-grid');
  const note = section.querySelector('.place-gallery-note');
  const allPlaceholders = photos.every((photo) => photo.placeholder);
  const hasMapPins = photos.some((photo) => photo.mapQuery || photo.location);
  const introduction = allPlaceholders
    ? 'Placeholder photos are shown for now.'
    : 'Select a photo to enlarge it and read its caption.';
  note.textContent = hasMapPins ? `${introduction} Map pins open the listed locations.` : introduction;
  note.hidden = false;

  const template = document.createElement('template');
  template.innerHTML = `
    <figure class="place-gallery-card">
      <a class="place-gallery-preview"><img class="place-gallery-photo" alt="" decoding="async">${zoomIcon}</a>
      <figcaption class="place-gallery-caption">
        <div><h3></h3><p></p><small class="place-gallery-placeholder" hidden>Placeholder photo</small></div>
        <a class="place-gallery-pin" target="_blank" rel="noopener noreferrer">${mapPin}</a>
      </figcaption>
    </figure>`;

  const previews = photos.map((photo, index) => {
    const card = template.content.cloneNode(true);
    const preview = card.querySelector('.place-gallery-preview');
    const image = card.querySelector('img');
    const pin = card.querySelector('.place-gallery-pin');
    const location = card.querySelector('p');

    preview.href = photo.src;
    preview.setAttribute('aria-label', `Enlarge photo for ${photo.title}`);
    image.loading = index === 0 ? 'eager' : 'lazy';
    image.src = photo.src;
    image.alt = photo.alt;
    card.querySelector('h3').textContent = photo.title;
    location.textContent = photo.location || '';
    location.hidden = !photo.location;
    card.querySelector('small').hidden = allPlaceholders || !photo.placeholder;
    if (photo.mapQuery || photo.location) {
      const map = new URL('https://www.google.com/maps/search/');
      map.searchParams.set('api', '1');
      map.searchParams.set('query', photo.mapQuery || `${photo.title}, ${photo.location}`);
      pin.href = map.href;
      pin.setAttribute('aria-label', `Open ${photo.title} location in Google Maps`);
    } else {
      pin.remove();
    }
    grid.append(card);
    return preview;
  });

  if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function') {
    setupPlaceLightbox(section, photos, previews);
  }
}

function setupPlaceLightbox(section, photos, previews) {
  const dialog = document.createElement('dialog');
  dialog.className = 'place-lightbox';
  dialog.setAttribute('aria-labelledby', 'place-lightbox-title');
  dialog.setAttribute('aria-describedby', 'place-lightbox-description');
  dialog.innerHTML = `
    <header class="place-lightbox-header">
      <h2 id="place-lightbox-title" aria-live="polite" aria-atomic="true">Photo preview</h2>
      <form method="dialog"><button class="place-lightbox-close" type="submit" autofocus>Close</button></form>
    </header>
    <img class="place-lightbox-image" alt="">
    <div class="place-lightbox-controls" role="group" aria-label="Photo navigation" hidden>
      <button type="button" data-photo-step="-1" aria-label="Previous photo">Previous</button>
      <span class="place-lightbox-position"></span>
      <button type="button" data-photo-step="1" aria-label="Next photo">Next</button>
    </div>
    <div class="place-lightbox-caption">
      <p id="place-lightbox-description"></p>
      <p class="place-lightbox-note" hidden>Placeholder photo</p>
    </div>`;
  section.append(dialog);

  const title = dialog.querySelector('#place-lightbox-title');
  const description = dialog.querySelector('#place-lightbox-description');
  const image = dialog.querySelector('.place-lightbox-image');
  const position = dialog.querySelector('.place-lightbox-position');
  const note = dialog.querySelector('.place-lightbox-note');
  const controls = dialog.querySelector('.place-lightbox-controls');
  let openingPreview;
  let photoIndex = 0;

  function showPhoto(index) {
    photoIndex = (index + photos.length) % photos.length;
    const photo = photos[photoIndex];
    title.textContent = photo.title;
    description.textContent = photo.description;
    image.alt = photo.alt;
    image.src = photo.src;
    position.textContent = `${photoIndex + 1} of ${photos.length}`;
    note.hidden = !photo.placeholder;
    dialog.scrollTop = 0;
  }

  previews.forEach((preview, index) => {
    preview.setAttribute('aria-haspopup', 'dialog');
    preview.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      openingPreview = preview;
      showPhoto(index);
      dialog.showModal();
    });
  });

  if (photos.length > 1) {
    controls.hidden = false;
    for (const button of controls.querySelectorAll('[data-photo-step]')) {
      button.addEventListener('click', () => showPhoto(photoIndex + Number(button.dataset.photoStep)));
    }
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showPhoto(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
      }
    });
  }

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
  dialog.addEventListener('close', () => openingPreview?.focus({ preventScroll: true }));
}

async function loadPlaceGallery(section) {
  const status = section.querySelector('.place-gallery-status');
  status.textContent = 'Loading photos…';
  status.hidden = false;
  try {
    const url = new URL(section.dataset.gallery, document.baseURI);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Gallery request failed (${response.status})`);
    }
    const photos = await response.json();
    if (photos.length === 0) {
      status.textContent = 'Photos coming soon.';
      return;
    }
    renderPlaceGallery(section, photos.map((photo) => ({ ...photo, src: new URL(photo.image, url).href })));
    status.hidden = true;
  } catch (error) {
    status.textContent = 'The photos could not be loaded. Reload the page to try again.';
    console.error(error);
  }
}

if (placeGallery) {
  loadPlaceGallery(placeGallery);
}
