let allProducts = [];
let categories = [];
let currentCategory = 'all';
let searchQuery = '';
let loaded = false;
let currentCollection = 'all';

function readFilters() {
  const params = new URLSearchParams(location.search);
  const category = params.get('cat') || 'all';
  currentCategory = categories.find(c => c.slug === category || c.name === category)?.name || 'all';
  searchQuery = params.get('q') || '';
  currentCollection = ['hot', 'new'].includes(params.get('collection')) ? params.get('collection') : 'all';
  document.getElementById('collection-filter').value = currentCollection;
  document.getElementById('search-input').value = searchQuery;
}
function writeFilters() {
  const url = new URL(location.href);
  for (const [key, value] of [['cat', currentCategory === 'all' ? '' : categories.find(c => c.name === currentCategory)?.slug || currentCategory], ['q', searchQuery.trim()], ['collection', currentCollection === 'all' ? '' : currentCollection]]) {
    if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
  }
  history.replaceState({}, '', url);
}
function renderCategories() {
  document.getElementById('category-tabs').innerHTML = [{ name: 'All products', value: 'all' }, ...categories.map(c => ({ name: c.name, value: c.name }))].map(c => `<button class="cat-tab ${currentCategory === c.value ? 'active' : ''}" aria-pressed="${currentCategory === c.value}" data-category="${escapeHTML(c.value)}">${escapeHTML(c.name)}</button>`).join('');
}
async function loadProducts() {
  const grid = document.getElementById('product-grid');
  grid.setAttribute('aria-busy', 'true');
  grid.innerHTML = Array(6).fill('<div class="product-skeleton" aria-hidden="true"><div></div><span></span><span></span></div>').join('');
  try {
    const [productData, categoryData] = await Promise.all([API.get('/api/products'), API.get('/api/categories')]);
    allProducts = productData.products;
    categories = categoryData.categories;
    loaded = true;
    readFilters(); renderCategories(); renderProducts();
  } catch {
    document.getElementById('product-count-display').textContent = 'Collection unavailable';
    grid.innerHTML = '<div class="catalog-empty"><h3>We couldn’t load the collection.</h3><p>Check your connection and try again.</p><button class="btn btn-primary" data-retry-catalog>Try again</button></div>';
  } finally { grid.setAttribute('aria-busy', 'false'); }
}
function renderProducts() {
  if (!loaded) return;
  let filtered = allProducts.filter(p => currentCategory === 'all' || p.category === currentCategory);
  if (currentCollection === 'hot' && allProducts.some(product => product.is_featured)) filtered = filtered.filter(product => product.is_featured);
  if (currentCollection === 'new') {
    if (allProducts.some(product => product.is_new)) filtered = filtered.filter(product => product.is_new);
    filtered = filtered.slice().sort((a, b) => b.id - a.id);
  }
  const term = searchQuery.toLowerCase().trim();
  if (term) filtered = filtered.filter(p => `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(term));
  document.getElementById('product-count-display').textContent = `${filtered.length} ${filtered.length === 1 ? 'product' : 'products'}${term ? ` for “${searchQuery.trim()}”` : ''}`;
  document.getElementById('clear-filters').hidden = currentCategory === 'all' && !term && currentCollection === 'all';
  const grid = document.getElementById('product-grid');
  grid.innerHTML = filtered.length ? filtered.map(productCardMarkup).join('') : '<div class="catalog-empty"><h3>No products found.</h3><p>Try another search or explore the full collection.</p><button class="btn btn-secondary" data-clear-catalog>Clear filters</button></div>';
}
function resetFilters() {
  currentCategory = 'all'; searchQuery = ''; currentCollection = 'all';
  document.getElementById('search-input').value = '';
  document.getElementById('collection-filter').value = 'all';
  writeFilters(); renderCategories(); renderProducts();
}
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('category-tabs').addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    currentCategory = button.dataset.category; writeFilters(); renderCategories(); renderProducts();
  });
  document.getElementById('search-input').addEventListener('input', event => { searchQuery = event.target.value; writeFilters(); renderProducts(); });
  document.getElementById('collection-filter').addEventListener('change', event => { currentCollection = event.target.value; writeFilters(); renderProducts(); });
  if (location.hash === '#search-input') document.getElementById('search-input').focus();
  document.getElementById('clear-filters').addEventListener('click', resetFilters);
  document.getElementById('product-grid').addEventListener('click', event => {
    if (event.target.closest('[data-retry-catalog]')) loadProducts();
    if (event.target.closest('[data-clear-catalog]')) resetFilters();
  });
  loadProducts();
});
window.addEventListener('popstate', () => { readFilters(); renderCategories(); renderProducts(); });
