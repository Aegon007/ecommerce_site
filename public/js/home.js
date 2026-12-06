async function loadHomeCollections() {
  const grids = [document.getElementById('hot-grid'), document.getElementById('new-grid')];
  for (const grid of grids) {
    grid.setAttribute('aria-busy', 'true');
    grid.innerHTML = Array(3).fill('<div class="product-skeleton" aria-hidden="true"><div></div><span></span></div>').join('');
  }
  try {
    const { products } = await API.get('/api/products');
    const featured = products.filter(product => product.is_featured);
    const newest = products.filter(product => product.is_new);
    const collections = [
      featured.length ? featured : products,
      (newest.length ? newest : products).slice().sort((a, b) => b.id - a.id)
    ];
    collections.forEach((collection, index) => {
      grids[index].innerHTML = collection.length ? collection.slice(0, 3).map(productCardMarkup).join('') :
        '<p class="collection-empty">The next collection is on its way. <a href="/contact.html">Ask us about products ↗</a></p>';
    });
  } catch {
    for (const grid of grids) grid.innerHTML = '<p class="collection-empty">The collection could not be loaded. <button class="text-button" data-retry-home>Try again</button></p>';
  } finally {
    for (const grid of grids) grid.setAttribute('aria-busy', 'false');
  }
}
document.addEventListener('click', event => { if (event.target.closest('[data-retry-home]')) loadHomeCollections(); });
loadHomeCollections();
