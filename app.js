// ==========================================
// 0. CONEXIÓN FIREBASE (YA CONFIGURADA)
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyCnGEj-tM5Pa9cav-ynX6_Nm6Vy_3Yehfs",
  authDomain: "dama-bisuteria.firebaseapp.com",
  projectId: "dama-bisuteria",
  storageBucket: "dama-bisuteria.firebasestorage.app",
  messagingSenderId: "1027769223856",
  appId: "1:1027769223856:web:c68f7e0720bdb934bc8975"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const productsRef = db.collection('productos');

// ==========================================
// 1. CONFIGURACIÓN PRINCIPAL
// ==========================================
const STORE_CONFIG = {
  storeName: 'Damas’Bisuteria',
  sellerName: 'Damas’Bisuteria',
  whatsappNumber: '5049700-8078',
  adminPin: '1800'
};

// ==========================================
// 2. CATÁLOGO INICIAL DE RESPALDO
// ==========================================
const INITIAL_PRODUCTS = [
  {
    id: 'ar-honduras-azul',
    name: 'Aritos Guacamaya Pétalos Azul',
    category: 'Artesanal',
    price: 260,
    stock: 5,
    desc: 'Diseño artesanal con detalle Honduras, flores blancas y pétalos azul rey.',
    image: './foto6.jpeg'
  },
  {
    id: 'ar-honduras-turquesa',
    name: 'Aritos Guacamaya Turquesa',
    category: 'Artesanal',
    price: 260,
    stock: 5,
    desc: 'Diseño artesanal con detalle Honduras, flores blancas y cristales azul turquesa.',
    image: './foto5.jpeg'
  },
  {
    id: 'ar-guacamaya-cristal',
    name: 'Aritos Guacamaya Cristal',
    category: 'Fiesta',
    price: 280,
    stock: 5,
    desc: 'Ilustración de guacamaya con flores tropicales y cascada de cristales.',
    image: './foto4.jpeg'
  },
  {
    id: 'ar-guacamayas-doble',
    name: 'Aritos Doble Guacamaya',
    category: 'Artesanal',
    price: 250,
    stock: 5,
    desc: 'Par con doble guacamaya y cuentas multicolor en tonos vibrantes.',
    image: './foto3.jpeg'
  },
  {
    id: 'ar-vuelo-cielo',
    name: 'Aritos Guacamaya Vuelo',
    category: 'Artesanal',
    price: 240,
    stock: 5,
    desc: 'Detalle en hoja dorada con guacamaya en vuelo y cuentas celestes.',
    image: './foto1.jpeg'
  },
  {
    id: 'ar-set-rojo',
    name: 'Set Carmesí Cristal y Oro',
    category: 'Fiesta',
    price: 320,
    stock: 5,
    desc: 'Conjunto festivo en tono rojo rubí con acabado dorado.',
    image: './foto7.jpeg'
  },
  {
    id: 'ar-coleccion-artesanal',
    name: 'Colección Flores y Filigrana',
    category: 'Artesanal',
    price: 230,
    stock: 5,
    desc: 'Diseños artesanales con flores nacaradas, cuentas y detalles dorados.',
    image: './foto2.jpeg'
  }
];

const FALLBACK_IMAGE = './foto1.jpeg';

// ==========================================
// 3. ESTADO Y LÓGICA EN TIEMPO REAL
// ==========================================
let isAdminAuthenticated = false;
let logoTapCount = 0;
let logoTapTimer = null;

let products = [...INITIAL_PRODUCTS];
let cart = loadStoredArray('aritos_cart', []);
let selectedCategory = 'Todos';
let uploadedImageBase64 = '';
let toastTimer = null;

function loadStoredArray(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...fallback];
  } catch (e) {
    return [...fallback];
  }
}

function saveCart() {
  localStorage.setItem('aritos_cart', JSON.stringify(cart));
}

function listenToCloudProducts() {
  productsRef.onSnapshot(
    (snapshot) => {
      if (snapshot.empty) {
        INITIAL_PRODUCTS.forEach((prod) => {
          productsRef.doc(prod.id).set(prod);
        });
        return;
      }

      const cloudList = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data()
      }));

      cloudList.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      products = cloudList;

      renderCategories();
      renderCatalog();
      renderCart();
      if (isAdminAuthenticated) {
        renderAdminInventory();
      }
    },
    (error) => {
      console.error('Error conectando con Firebase:', error);
      showToast('Modo sin conexión: mostrando catálogo base');
    }
  );
}

function formatMoney(amount) {
  return 'L. ' + Number(amount || 0).toLocaleString('es-HN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}

// --- ACCESO SECRETO ADMIN ---
function checkSecretAdminTrigger() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('admin') === 'true') {
    document.getElementById('secretAdminBtn').classList.remove('hidden');
  }
}

function handleSecretLogoTap() {
  logoTapCount++;
  clearTimeout(logoTapTimer);
  logoTapTimer = setTimeout(() => {
    logoTapCount = 0;
  }, 1500);

  if (logoTapCount >= 5) {
    logoTapCount = 0;
    document.getElementById('secretAdminBtn').classList.remove('hidden');
    requestAdminAccess();
  }
}

function requestAdminAccess() {
  if (isAdminAuthenticated) {
    toggleAdminModal(true);
    return;
  }
  document.getElementById('pinErrorMsg').classList.add('hidden');
  document.getElementById('adminPinInput').value = '';
  document.getElementById('pinModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('adminPinInput').focus(), 80);
}

function closePinModal() {
  document.getElementById('pinModal').classList.add('hidden');
}

function verifyAdminPin(event) {
  event.preventDefault();
  const entered = document.getElementById('adminPinInput').value.trim();
  if (entered === STORE_CONFIG.adminPin) {
    isAdminAuthenticated = true;
    closePinModal();
    toggleAdminModal(true);
  } else {
    document.getElementById('pinErrorMsg').classList.remove('hidden');
    document.getElementById('adminPinInput').value = '';
  }
}

// --- MARCA Y CATÁLOGO ---
function updateBrandUI() {
  document.title = `${STORE_CONFIG.storeName} — Tienda Oficial`;
  document.getElementById('headerStoreName').textContent = STORE_CONFIG.storeName;
  document.getElementById('footerStoreName').textContent = STORE_CONFIG.storeName;
  document.getElementById('sellerCardName').textContent = STORE_CONFIG.sellerName;
  document.getElementById('sellerCardPhone').textContent = `WhatsApp: +${cleanPhone(STORE_CONFIG.whatsappNumber)}`;
}

function renderCategories() {
  const categories = ['Todos', ...new Set(products.map((p) => p.category))];
  const container = document.getElementById('categoryFilters');
  container.innerHTML = categories
    .map((cat) => {
      const activeClass = cat === selectedCategory ? 'cat-btn active' : 'cat-btn';
      return `<button type="button" onclick="selectCategory('${escapeJs(cat)}')" class="${activeClass}">${escapeHtml(cat)}</button>`;
    })
    .join('');
}

function selectCategory(cat) {
  selectedCategory = cat;
  renderCategories();
  renderCatalog();
}

function resetFilters() {
  selectedCategory = 'Todos';
  document.getElementById('searchInput').value = '';
  renderCategories();
  renderCatalog();
}

function renderCatalog() {
  const searchEl = document.getElementById('searchInput');
  const query = searchEl ? searchEl.value.toLowerCase().trim() : '';
  const grid = document.getElementById('productsGrid');
  const emptyState = document.getElementById('emptyCatalogState');

  const filtered = products.filter((p) => {
    const matchCat = selectedCategory === 'Todos' || p.category === selectedCategory;
    const matchText =
      p.name.toLowerCase().includes(query) ||
      (p.desc && p.desc.toLowerCase().includes(query));
    return matchCat && matchText;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  grid.innerHTML = filtered
    .map((product) => {
      const outOfStock = Number(product.stock) <= 0;
      const inCartItem = cart.find((item) => item.id === product.id);
      const qtyInCart = inCartItem ? inCartItem.qty : 0;

      let stockClass = 'stock-ok';
      let stockLabel = `Disponibles: ${product.stock}`;
      if (outOfStock) {
        stockClass = 'stock-out';
        stockLabel = 'Agotado';
      } else if (product.stock <= 2) {
        stockClass = 'stock-low';
        stockLabel = `Últimos: ${product.stock}`;
      }

      let actionHtml = '';
      if (outOfStock) {
        actionHtml = `<button type="button" disabled class="btn full-width">Sin unidades disponibles</button>`;
      } else if (qtyInCart > 0) {
        actionHtml = `
          <div class="qty-stepper">
            <button type="button" onclick="updateCartQty('${product.id}', -1)">-</button>
            <span>${qtyInCart} en tu carrito</span>
            <button type="button" onclick="updateCartQty('${product.id}', 1)">+</button>
          </div>
        `;
      } else {
        actionHtml = `<button type="button" onclick="addToCart('${product.id}')" class="btn btn-green full-width">+ Agregar al carrito</button>`;
      }

      return `
        <article class="product-card">
          <div class="product-img-wrap">
            <img
              src="${escapeHtml(product.image || FALLBACK_IMAGE)}"
              alt="${escapeHtml(product.name)}"
              loading="lazy"
              onerror="this.src='${FALLBACK_IMAGE}'"
              class="${outOfStock ? 'out-img' : ''}"
            />
            <span class="badge-cat">${escapeHtml(product.category)}</span>
            <span class="badge-stock ${stockClass}">${stockLabel}</span>
          </div>

          <div class="product-body">
            <div>
              <div class="product-header">
                <h3>${escapeHtml(product.name)}</h3>
                <span class="product-price">${formatMoney(product.price)}</span>
              </div>
              <p class="product-desc">${escapeHtml(product.desc || 'Diseño exclusivo listo para entregar.')}</p>
            </div>
            <div>${actionHtml}</div>
          </div>
        </article>
      `;
    })
    .join('');
}

// --- CARRITO ---
function addToCart(productId) {
  const product = products.find((p) => p.id === productId);
  if (!product || product.stock <= 0) return;

  const existing = cart.find((item) => item.id === productId);
  if (existing) {
    if (existing.qty >= product.stock) {
      showToast(`Solo hay ${product.stock} unidades disponibles`);
      return;
    }
    existing.qty += 1;
  } else {
    cart.push({ id: productId, qty: 1 });
  }

  saveCart();
  renderCatalog();
  renderCart();
  showToast(`"${product.name}" agregado al carrito`);
}

function updateCartQty(productId, delta) {
  const product = products.find((p) => p.id === productId);
  const index = cart.findIndex((item) => item.id === productId);
  if (index === -1) return;

  const newQty = cart[index].qty + delta;
  if (newQty <= 0) {
    cart.splice(index, 1);
  } else if (product && newQty > product.stock) {
    showToast(`Máximo disponible: ${product.stock} unidades`);
    return;
  } else {
    cart[index].qty = newQty;
  }

  saveCart();
  renderCatalog();
  renderCart();
}

function renderCart() {
  cart = cart.filter((item) => {
    const prod = products.find((p) => p.id === item.id);
    return prod && prod.stock > 0;
  });

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  document.getElementById('cartBadge').textContent = totalItems;

  const container = document.getElementById('cartItemsContainer');
  const footer = document.getElementById('cartFooter');

  if (cart.length === 0) {
    footer.classList.add('hidden');
    container.innerHTML = `
      <div class="empty-cart">
        <h4>Tu carrito está vacío</h4>
        <p>Selecciona los aritos que te gusten del catálogo para armar tu pedido de WhatsApp.</p>
      </div>
    `;
    return;
  }

  footer.classList.remove('hidden');
  let grandTotal = 0;

  container.innerHTML = cart
    .map((item) => {
      const product = products.find((p) => p.id === item.id);
      const subtotal = product.price * item.qty;
      grandTotal += subtotal;

      return `
        <div class="cart-item">
          <img src="${escapeHtml(product.image || FALLBACK_IMAGE)}" alt="${escapeHtml(product.name)}" onerror="this.src='${FALLBACK_IMAGE}'" />
          <div class="cart-item-info">
            <h4>${escapeHtml(product.name)}</h4>
            <p>${formatMoney(product.price)} c/u</p>
            <div class="qty-stepper" style="margin-top:6px;">
              <button type="button" onclick="updateCartQty('${product.id}', -1)">-</button>
              <span>${item.qty}</span>
              <button type="button" onclick="updateCartQty('${product.id}', 1)">+</button>
            </div>
          </div>
          <div class="cart-item-right">
            <div>${formatMoney(subtotal)}</div>
            <button type="button" onclick="updateCartQty('${product.id}', -999)" class="remove-btn">Quitar</button>
          </div>
        </div>
      `;
    })
    .join('');

  document.getElementById('cartTotalDisplay').textContent = formatMoney(grandTotal);
}

function toggleCartDrawer(open) {
  const overlay = document.getElementById('cartOverlay');
  if (open) {
    renderCart();
    overlay.classList.remove('hidden');
  } else {
    overlay.classList.add('hidden');
  }
}

// --- WHATSAPP ---
function cleanPhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function buildWhatsAppUrl(phone, text) {
  const isMobileOrTablet = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const encoded = encodeURIComponent(text);
  if (isMobileOrTablet) {
    return `https://api.whatsapp.com/send?phone=${phone}&text=${encoded}`;
  }
  return `https://web.whatsapp.com/send?phone=${phone}&text=${encoded}`;
}

function openDirectWhatsApp() {
  const phone = cleanPhone(STORE_CONFIG.whatsappNumber);
  const text = `¡Hola ${STORE_CONFIG.sellerName}! Vi la página de *${STORE_CONFIG.storeName}* y me gustaría hacer una consulta sobre los aritos disponibles.`;
  window.open(buildWhatsAppUrl(phone, text), '_blank');
}

function sendOrderToWhatsApp() {
  if (cart.length === 0) return;

  const phone = cleanPhone(STORE_CONFIG.whatsappNumber);
  const customerName = document.getElementById('customerNameInput').value.trim();
  const deliveryNote = document.getElementById('deliveryNoteInput').value.trim();

  let total = 0;
  const lines = cart.map((item, idx) => {
    const prod = products.find((p) => p.id === item.id);
    const sub = prod.price * item.qty;
    total += sub;
    return `${idx + 1}. *${prod.name}* (x${item.qty}) — ${formatMoney(sub)}`;
  });

  let message = `¡Hola! Quisiera hacer el siguiente pedido en *${STORE_CONFIG.storeName}*:\n\n`;
  if (customerName) message += `*Cliente:* ${customerName}\n`;
  message += `*Detalle del carrito:*\n${lines.join('\n')}\n\n`;
  message += `*TOTAL A PAGAR: ${formatMoney(total)}*\n`;
  if (deliveryNote) message += `*Nota / Entrega:* ${deliveryNote}\n`;
  message += `\n*Métodos de pago disponibles:*\n`;
  message += `1. *Transferencia (BAC):* Cuenta *756130601* (enviar comprobante por aquí).\n`;
  message += `2. *Pago al entregar:* en efectivo al momento de recibir el pedido.\n`;
  message += `\n¿Me confirmas disponibilidad y con cuál método prefieres pagar?`;

  window.open(buildWhatsAppUrl(phone, message), '_blank');
}

// --- PANEL ADMIN CON FIREBASE ---
function toggleAdminModal(open) {
  if (open && !isAdminAuthenticated) {
    requestAdminAccess();
    return;
  }
  const modal = document.getElementById('adminModal');
  if (open) {
    renderAdminInventory();
    modal.classList.remove('hidden');
  } else {
    modal.classList.add('hidden');
  }
}

function switchAdminTab(tab) {
  const map = {
    inventory: { btn: 'tabBtnInventory', panel: 'adminTabInventory' },
    add: { btn: 'tabBtnAdd', panel: 'addProductForm' },
    publish: { btn: 'tabBtnPublish', panel: 'adminTabPublish' }
  };

  Object.keys(map).forEach((key) => {
    const btn = document.getElementById(map[key].btn);
    const panel = document.getElementById(map[key].panel);
    if (key === tab) {
      btn.classList.add('active');
      panel.classList.remove('hidden');
    } else {
      btn.classList.remove('active');
      panel.classList.add('hidden');
    }
  });
}

function renderAdminInventory() {
  const list = document.getElementById('adminInventoryList');
  list.innerHTML = products
    .map(
      (prod) => `
    <div class="admin-row">
      <div class="admin-row-left">
        <img src="${escapeHtml(prod.image || FALLBACK_IMAGE)}" alt="${escapeHtml(prod.name)}" onerror="this.src='${FALLBACK_IMAGE}'" />
        <div>
          <strong>${escapeHtml(prod.name)}</strong>
          <span>${escapeHtml(prod.category)} • ${formatMoney(prod.price)}</span>
        </div>
      </div>

      <div class="admin-row-controls">
        <button type="button" onclick="adjustProductStock('${prod.id}', -1)" class="stock-btn">-</button>
        <strong style="min-width:24px;text-align:center;">${prod.stock}</strong>
        <button type="button" onclick="adjustProductStock('${prod.id}', 1)" class="stock-btn plus">+</button>
        <button type="button" onclick="deleteProduct('${prod.id}')" class="delete-btn">Eliminar</button>
      </div>
    </div>
  `
    )
    .join('');
}

async function adjustProductStock(id, delta) {
  if (!isAdminAuthenticated) return;
  const prod = products.find((p) => p.id === id);
  if (!prod) return;
  const newStock = Math.max(0, Number(prod.stock) + delta);
  try {
    await productsRef.doc(id).update({ stock: newStock });
    showToast('Inventario actualizado en la nube');
  } catch (e) {
    showToast('Error al actualizar en Firebase');
  }
}

async function deleteProduct(id) {
  if (!isAdminAuthenticated) return;
  try {
    await productsRef.doc(id).delete();
    cart = cart.filter((c) => c.id !== id);
    saveCart();
    showToast('Diseño eliminado para todos');
  } catch (e) {
    showToast('Error al eliminar en Firebase');
  }
}

// --- COMPRESIÓN AUTOMÁTICA DE IMAGEN ---
function compressImageFile(file, maxDimension = 900, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagen no válida'));
      img.onload = () => {
        let { width, height } = img;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    showToast('Optimizando foto...');
    uploadedImageBase64 = await compressImageFile(file, 900, 0.75);
    document.getElementById('imagePreviewEl').src = uploadedImageBase64;
    document.getElementById('imagePreviewBox').classList.remove('hidden');
    showToast('Foto lista para guardar');
  } catch (e) {
    uploadedImageBase64 = '';
    showToast('No se pudo procesar la foto, intenta con otra');
  }
}

async function handleAddProduct(event) {
  event.preventDefault();
  if (!isAdminAuthenticated) return;

  const name = document.getElementById('newProdName').value.trim();
  const category = document.getElementById('newProdCategory').value;
  const price = parseFloat(document.getElementById('newProdPrice').value);
  const stock = parseInt(document.getElementById('newProdStock').value, 10);
  const desc = document.getElementById('newProdDesc').value.trim();
  const urlInput = document.getElementById('newProdUrl').value.trim();

  const finalImage = uploadedImageBase64 || urlInput || FALLBACK_IMAGE;
  const newId = 'ar-' + Date.now();

  try {
    await productsRef.doc(newId).set({
      id: newId,
      name,
      category,
      price,
      stock,
      desc,
      image: finalImage,
      createdAt: Date.now()
    });

    event.target.reset();
    uploadedImageBase64 = '';
    document.getElementById('imagePreviewBox').classList.add('hidden');
    switchAdminTab('inventory');
    showToast(`¡"${name}" guardado en la nube!`);
  } catch (e) {
    showToast('Error al guardar: verifica que la foto no sea muy pesada');
  }
}

function syncWithFileData() {
  INITIAL_PRODUCTS.forEach((prod) => {
    productsRef.doc(prod.id).set(prod);
  });
  showToast('Catálogo inicial restaurado en Firebase');
}

// --- UTILIDADES ---
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJs(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// --- INICIO ---
checkSecretAdminTrigger();
updateBrandUI();
renderCategories();
renderCatalog();
renderCart();
listenToCloudProducts();