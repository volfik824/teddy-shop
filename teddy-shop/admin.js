const SUPABASE_URL = 'https://bpkgoyaaxhtlofolqbrd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJwa2dveWFheGh0bG9mb2xxYnJkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyMjUzMjksImV4cCI6MjExMzgwMTMyOX0.tfIOFcIz77wQnISgY6HurNlED65Wj4UsO-KC95N-_lc';

let accessToken = localStorage.getItem('sb_token');
let editingId = null;

const $ = id => document.getElementById(id);

// Показать/скрыть экраны
function showScreen(loggedIn) {
  $('login-screen').classList.toggle('hidden', loggedIn);
  $('admin-screen').classList.toggle('hidden', !loggedIn);
}

// Вход
$('login-btn').onclick = async () => {
  const email = $('login-email').value.trim();
  const password = $('login-password').value;
  $('login-error').textContent = '';

  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error_description || 'Неверный email или пароль');

    accessToken = data.access_token;
    localStorage.setItem('sb_token', accessToken);
    showScreen(true);
    loadProductsList();
  } catch (e) {
    $('login-error').textContent = e.message;
  }
};

// Выход
$('logout-btn').onclick = () => {
  localStorage.removeItem('sb_token');
  accessToken = null;
  showScreen(false);
};

// Проверка сохранённого токена
async function checkAuth() {
  if (!accessToken) { showScreen(false); return; }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${accessToken}`
      }
    });
    if (!res.ok) throw new Error();
    showScreen(true);
    loadProductsList();
  } catch {
    localStorage.removeItem('sb_token');
    accessToken = null;
    showScreen(false);
  }
}

// Загрузка списка товаров в админке
async function loadProductsList() {
  const list = $('products-list');
  list.textContent = 'Загрузка...';
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/products?order=created_at.desc`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${accessToken}`
      }
    });
    const products = await res.json();
    if (!products.length) { list.textContent = 'Товаров пока нет'; return; }

    list.innerHTML = products.map(p => `
      <div class="product-row">
        ${p.image_url ? `<img src="${p.image_url}" alt="">` : `<img src="" alt="">`}
        <div class="product-row-info">
          <strong>${p.name}</strong>
          <span>${Number(p.price).toLocaleString('ru-RU')} ₽</span>
          ${p.in_stock ? '' : ' <span class="stock-label">Нет в наличии</span>'}
        </div>
        <div class="product-row-actions">
          <button class="btn btn-small" onclick="editProduct('${p.id}')">✏️</button>
          <button class="btn btn-small btn-red" onclick="deleteProduct('${p.id}')">🗑</button>
        </div>
      </div>
    `).join('');
  } catch (e) {
    list.textContent = 'Ошибка загрузки';
  }
}

// Загрузка фото в Storage
async function uploadImage(file) {
  const fileName = `${Date.now()}-${file.name}`;
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/product-images/${fileName}`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_ANON_KEY,
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': file.type
    },
    body: file
  });
  if (!res.ok) throw new Error('Ошибка загрузки фото');
  return `${SUPABASE_URL}/storage/v1/object/public/product-images/${fileName}`;
}

// Сохранить товар (создать или обновить)
$('save-btn').onclick = async () => {
  const name = $('product-name').value.trim();
  const price = parseFloat($('product-price').value);
  const description = $('product-description').value.trim();
  const category = $('product-category').value;
  const inStock = $('product-in-stock').checked;
  const imageFile = $('product-image').files[0];

  if (!name || isNaN(price) || price < 0) {
    alert('Заполните название и цену');
    return;
  }

  try {
    let image_url = editingId ? (await getProduct(editingId)).image_url : null;

    if (imageFile) {
      $('form-msg').textContent = 'Загружаем фото...';
      image_url = await uploadImage(imageFile);
    }

    const payload = { name, description, price, category, in_stock: inStock, image_url };
    const url = editingId
      ? `${SUPABASE_URL}/rest/v1/products?id=eq.${editingId}`
      : `${SUPABASE_URL}/rest/v1/products`;

    const res = await fetch(url, {
      method: editingId ? 'PATCH' : 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('Ошибка сохранения');

    $('form-msg').textContent = '✅ Сохранено!';
    resetForm();
    loadProductsList();
    setTimeout(() => $('form-msg').textContent = '', 2000);
  } catch (e) {
    $('form-msg').textContent = '❌ ' + e.message;
  }
};

async function getProduct(id) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${id}`, {
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${accessToken}` }
  });
  const arr = await res.json();
  return arr[0];
}

// Редактирование
window.editProduct = async (id) => {
  const p = await getProduct(id);
  editingId = id;
  $('form-title').textContent = 'Редактировать товар';
  $('product-name').value = p.name;
  $('product-description').value = p.description || '';
  $('product-price').value = p.price;
  $('product-category').value = p.category || '';
  $('product-in-stock').checked = p.in_stock;
  $('cancel-btn').classList.remove('hidden');
  if (p.image_url) {
    $('image-preview').src = p.image_url;
    $('image-preview').style.display = 'block';
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// Удалить
window.deleteProduct = async (id) => {
  if (!confirm('Удалить этот товар?')) return;
  await fetch(`${SUPABASE_URL}/rest/v1/products?id=eq.${id}`, {
    method: 'DELETE',
    headers: { 'apikey': SUPABASE_ANON_KEY, 'Authorization': `Bearer ${accessToken}` }
  });
  loadProductsList();
};

// Отмена редактирования
$('cancel-btn').onclick = resetForm;

function resetForm() {
  editingId = null;
  $('form-title').textContent = 'Добавить товар';
  $('product-name').value = '';
  $('product-description').value = '';
  $('product-price').value = '';
  $('product-category').value = '';
  $('product-in-stock').checked = true;
  $('product-image').value = '';
  $('image-preview').style.display = 'none';
  $('cancel-btn').classList.add('hidden');
}

// Превью фото
$('product-image').onchange = e => {
  const file = e.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = ev => {
      $('image-preview').src = ev.target.result;
      $('image-preview').style.display = 'block';
    };
    reader.readAsDataURL(file);
  }
};

checkAuth();