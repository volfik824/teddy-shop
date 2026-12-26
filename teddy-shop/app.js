const SUPABASE_URL = 'https://bpkgoyaaxhtlofolqbrd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJwa2dveWFheGh0bG9mb2xxYnJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyMjUzMjksImV4cCI6MjExMzgwMTMyOX0.tfIOFcIz77wQnISgY6HurNlED65Wj4UsO-KC95N-_lc';

const grid = document.getElementById('products-grid');
document.getElementById('year').textContent = new Date().getFullYear();

async function loadProducts() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?order=created_at.desc`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });

    if (!res.ok) throw new Error('Ошибка загрузки');
    const products = await res.json();

    if (!products.length) {
      grid.innerHTML = '<p class="empty">Пока нет товаров 🧸</p>';
      return;
    }

    grid.innerHTML = products.map(p => `
      <div class="product-card ${p.in_stock ? '' : 'out-of-stock'}">
        ${p.image_url ? `<img src="${p.image_url}" alt="${p.name}" class="product-image" loading="lazy">` : `<div class="product-image"></div>`}
        <div class="product-info">
          ${p.category ? `<span class="product-category">${p.category}</span>` : ''}
          <h3 class="product-name">${p.name} ${p.in_stock ? '' : '<span class="stock-label">Нет в наличии</span>'}</h3>
          <p class="product-description">${p.description || ''}</p>
          <div class="product-price">${Number(p.price).toLocaleString('ru-RU')} ₽</div>
        </div>
      </div>
    `).join('');
  } catch (e) {
    console.error(e);
    grid.innerHTML = '<p class="empty">Не удалось загрузить товары 😢</p>';
  }
}

loadProducts();