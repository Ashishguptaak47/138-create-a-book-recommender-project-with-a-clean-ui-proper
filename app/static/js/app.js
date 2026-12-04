document.addEventListener('DOMContentLoaded', () => {
  let allBooks = [];
  let shelf = JSON.parse(localStorage.getItem('litmatch_shelf') || '[]');
  let activeGenre = 'all';
  let isRecommendationView = false;

  // Elements
  const booksGrid = document.getElementById('books-grid');
  const emptyState = document.getElementById('empty-state');
  const searchInput = document.getElementById('search-input');
  const genresBar = document.getElementById('genres-bar');
  const shelfDrawer = document.getElementById('shelf-drawer');
  const btnToggleShelf = document.getElementById('btn-toggle-shelf');
  const btnCloseShelf = document.getElementById('btn-close-shelf');
  const shelfCountBadge = document.getElementById('shelf-count-badge');
  const shelfBadgeInner = document.getElementById('shelf-badge-inner');
  const shelfItemsList = document.getElementById('shelf-items-list');
  const btnGenerateHybrid = document.getElementById('btn-generate-hybrid');
  const btnClearShelf = document.getElementById('btn-clear-shelf');
  const recStatusBox = document.getElementById('recommendation-status-box');
  const recBoxTitle = document.getElementById('rec-box-title');
  const recBoxSub = document.getElementById('rec-box-sub');
  const btnClearRecs = document.getElementById('btn-clear-recs');
  const modalBackdrop = document.getElementById('modal-backdrop');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const modalContent = document.getElementById('modal-content');

  // Initial Load
  init();

  async function init() {
    updateShelfUI();
    await loadGenres();
    await fetchBooks();
    setupEventListeners();
  }

  function setupEventListeners() {
    // Search input with debounce
    let timeout = null;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        fetchBooks();
      }, 250);
    });

    // Shelf toggles
    btnToggleShelf.addEventListener('click', () => toggleShelfDrawer(true));
    btnCloseShelf.addEventListener('click', () => toggleShelfDrawer(false));
    btnClearShelf.addEventListener('click', () => {
      shelf = [];
      saveShelf();
      updateShelfUI();
    });

    // Hybrid recommendations button
    btnGenerateHybrid.addEventListener('click', async () => {
      if (!shelf.length) return;
      toggleShelfDrawer(false);
      await fetchShelfRecommendations();
    });

    // Reset recommendations banner
    btnClearRecs.addEventListener('click', () => {
      isRecommendationView = false;
      recStatusBox.classList.add('hidden');
      fetchBooks();
    });

    // Modal close listeners
    btnCloseModal.addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal();
        toggleShelfDrawer(false);
      }
    });
  }

  async function loadGenres() {
    try {
      const res = await fetch('/api/genres');
      const data = await res.json();
      const genres = ['All', ...data.genres];

      genresBar.innerHTML = genres.map(g => {
        const key = g.toLowerCase();
        const isActive = (key === activeGenre);
        return `
          <button 
            data-genre="${key}"
            class="genre-btn px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition 
            ${isActive 
              ? 'bg-brand-600 text-white font-semibold' 
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}">
            ${g}
          </button>
        `;
      }).join('');

      genresBar.querySelectorAll('.genre-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          activeGenre = btn.getAttribute('data-genre');
          genresBar.querySelectorAll('.genre-btn').forEach(b => {
            b.className = 'genre-btn px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition bg-slate-800 text-slate-300 hover:bg-slate-700';
          });
          btn.className = 'genre-btn px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition bg-brand-600 text-white font-semibold';
          isRecommendationView = false;
          recStatusBox.classList.add('hidden');
          fetchBooks();
        });
      });
    } catch (err) {
      console.error('Failed to load genres', err);
    }
  }

  async function fetchBooks() {
    try {
      const search = searchInput.value.trim();
      const params = new URLSearchParams();
      if (activeGenre && activeGenre !== 'all') params.set('genre', activeGenre);
      if (search) params.set('search', search);

      const res = await fetch(`/api/books?${params.toString()}`);
      const data = await res.json();
      allBooks = data.books || [];
      renderBooks(allBooks);
    } catch (err) {
      console.error('Error fetching books:', err);
    }
  }

  async function fetchSingleBookRecommendations(bookId, bookTitle) {
    try {
      const res = await fetch(`/api/recommend/${bookId}?top_n=8`);
      const data = await res.json();
      isRecommendationView = true;
      recBoxTitle.textContent = `Similar to: "${bookTitle}"`;
      recBoxSub.textContent = `Content-based cosine ranking across genre, themes, and description`;
      recStatusBox.classList.remove('hidden');
      renderBooks(data.recommendations);
      window.scrollTo({ top: 180, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to fetch recommendations:', err);
    }
  }

  async function fetchShelfRecommendations() {
    try {
      const res = await fetch('/api/recommend/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ book_ids: shelf, top_n: 8 })
      });
      const data = await res.json();
      isRecommendationView = true;
      recBoxTitle.textContent = `Recommendations Based on Your Shelf (${shelf.length} titles)`;
      recBoxSub.textContent = `Blended vector representations matched against catalog`;
      recStatusBox.classList.remove('hidden');
      renderBooks(data.recommendations);
      window.scrollTo({ top: 180, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to blend shelf recommendations:', err);
    }
  }

  function renderBooks(books) {
    if (!books || books.length === 0) {
      booksGrid.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }
    emptyState.classList.add('hidden');

    booksGrid.innerHTML = books.map(book => {
      const onShelf = shelf.includes(book.id);
      const simBadge = book.similarity_score !== undefined
        ? `<span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">${book.similarity_score}% match</span>`
        : '';

      const tagsHtml = (book.tags || []).slice(0, 3).map(tag => 
        `<span class="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">#${tag}</span>`
      ).join('');

      return `
        <div class="book-card bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div class="flex items-start justify-between gap-2 mb-2">
              <span class="text-xs font-semibold tracking-wide uppercase px-2 py-0.5 rounded bg-brand-900/40 text-brand-300 border border-brand-700/50">
                ${book.genre}
              </span>
              ${simBadge}
            </div>

            <h3 class="text-base font-bold text-white group-hover:text-brand-400 transition cursor-pointer" onclick="window.openBookModal(${book.id})">
              ${book.title}
            </h3>
            <p class="text-xs text-slate-400 mb-3">by <span class="text-slate-300 font-medium">${book.author}</span> &bull; ${book.year}</p>
            
            <p class="text-xs text-slate-400 line-clamp-3 mb-4 leading-relaxed">
              ${book.description}
            </p>
          </div>

          <div>
            <div class="flex flex-wrap gap-1 mb-4">
              ${tagsHtml}
            </div>

            <div class="flex items-center gap-2 pt-3 border-t border-slate-800/80">
              <button 
                onclick="window.openRecommendations(${book.id}, '${escapeQuotes(book.title)}')"
                class="flex-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-brand-600 hover:text-white text-xs font-medium text-slate-200 transition flex items-center justify-center gap-1.5">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                Similar
              </button>

              <button 
                onclick="window.toggleShelfBook(${book.id})"
                title="${onShelf ? 'Remove from shelf' : 'Add to shelf'}"
                class="p-1.5 rounded-lg border transition ${onShelf ? 'bg-brand-600/30 border-brand-500 text-brand-300' : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'}">
                <svg class="w-4 h-4" fill="${onShelf ? 'currentColor' : 'none'}" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Shelf management
  window.toggleShelfBook = (bookId) => {
    const idx = shelf.indexOf(bookId);
    if (idx > -1) {
      shelf.splice(idx, 1);
    } else {
      shelf.push(bookId);
    }
    saveShelf();
    updateShelfUI();
    if (!isRecommendationView) {
      fetchBooks();
    }
  };

  function saveShelf() {
    localStorage.setItem('litmatch_shelf', JSON.stringify(shelf));
  }

  function updateShelfUI() {
    const count = shelf.length;
    shelfCountBadge.textContent = count;
    shelfBadgeInner.textContent = `${count} book${count === 1 ? '' : 's'}`;
    btnGenerateHybrid.disabled = count === 0;

    if (count === 0) {
      shelfItemsList.innerHTML = `
        <div class="text-center py-12 text-slate-500 text-xs">
          Your shelf is empty.<br>Save books you enjoy to produce blended recommendations.
        </div>
      `;
      return;
    }

    shelfItemsList.innerHTML = shelf.map(id => {
      const found = allBooks.find(b => b.id === id);
      const title = found ? found.title : `Book #${id}`;
      const author = found ? found.author : '';
      return `
        <div class="p-3 bg-slate-950/70 border border-slate-800 rounded-lg flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="text-xs font-semibold text-white truncate">${title}</p>
            ${author ? `<p class="text-[11px] text-slate-400 truncate">${author}</p>` : ''}
          </div>
          <button onclick="window.toggleShelfBook(${id})" class="text-slate-500 hover:text-rose-400 p-1">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>
      `;
    }).join('');
  }

  function toggleShelfDrawer(open) {
    if (open) {
      shelfDrawer.classList.remove('translate-x-full');
    } else {
      shelfDrawer.classList.add('translate-x-full');
    }
  }

  // Modal details
  window.openBookModal = async (bookId) => {
    try {
      const res = await fetch(`/api/books/${bookId}`);
      if (!res.ok) return;
      const { book } = await res.json();

      modalContent.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold px-2 py-0.5 rounded bg-brand-900/60 text-brand-300 border border-brand-700">${book.genre}</span>
            <span class="text-xs text-amber-400 font-semibold flex items-center gap-1">
              ★ ${book.rating} / 5.0
            </span>
          </div>
          <h2 class="text-xl font-bold text-white">${book.title}</h2>
          <p class="text-xs text-slate-400">Written by <span class="text-slate-200 font-medium">${book.author}</span> &bull; Published in ${book.year}</p>
          <div class="p-3 rounded-lg bg-slate-950 border border-slate-800/80 text-xs text-slate-300 leading-relaxed">
            ${book.description}
          </div>
          <div>
            <span class="text-xs font-medium text-slate-400 block mb-1.5">Thematic Tags</span>
            <div class="flex flex-wrap gap-1.5">
              ${(book.tags || []).map(t => `<span class="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">#${t}</span>`).join('')}
            </div>
          </div>
          <div class="pt-4 flex gap-2">
            <button onclick="window.openRecommendations(${book.id}, '${escapeQuotes(book.title)}'); window.closeModal();" class="flex-1 py-2 px-3 bg-brand-600 hover:bg-brand-500 rounded-lg text-xs font-semibold text-white transition flex items-center justify-center gap-2">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
              Explore Similar Titles
            </button>
          </div>
        </div>
      `;
      modalBackdrop.classList.remove('hidden');
    } catch (e) {
      console.error(e);
    }
  };

  window.closeModal = closeModal;
  function closeModal() {
    modalBackdrop.classList.add('hidden');
  }

  window.openRecommendations = (id, title) => {
    fetchSingleBookRecommendations(id, title);
  };

  function escapeQuotes(str) {
    return (str || '').replace(/'/g, "\\'");
  }
});
