// ===== FIREBASE INITIALIZATION =====
let db, auth;

if (typeof firebase === 'undefined') {
    console.error('❌ Firebase не загружен');
    setTimeout(() => showNotification('Ошибка подключения к базе данных', 'error'), 1000);
} else {
    try {
        db = firebase.firestore();
        auth = firebase.auth();
        console.log('✅ Firebase инициализирован');
    } catch (error) {
        console.error('❌ Ошибка Firebase:', error);
    }
}

// ===== HELPER FUNCTIONS =====
function formatPrice(price) {
    return new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 }).format(price);
}

function showNotification(msg, type = 'info') {
    const container = document.getElementById('notifications');
    if (!container) return;
    const notif = document.createElement('div');
    notif.className = `notification ${type}`;
    notif.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i><span>${msg}</span>`;
    container.appendChild(notif);
    setTimeout(() => { notif.style.opacity = '0'; setTimeout(() => notif.remove(), 300); }, 3000);
}

function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function closeModal() {
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
    document.body.style.overflow = 'auto';
}

// ===== GLOBAL VARIABLES =====
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let halls = [];
let orders = [];
let bookings = [];
let users = [];
let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
let currentProduct = null;
let editingProductId = null;
let editingOrderId = null;

const FALLBACK_IMAGE = 'https://via.placeholder.com/300x200?text=Нет+изображения';

// ===== DEFAULT HALLS =====
const defaultHalls = [
    { id: "1", name: "Изумрудный зал", price: 15000, description: "Просторный зал на 100 гостей", category: "hall", image: "https://via.placeholder.com/300x200?text=Изумрудный+зал", isPopular: true },
    { id: "2", name: "Янтарный ресторан", price: 25000, description: "Элитный ресторан", category: "restaurant", image: "https://via.placeholder.com/300x200?text=Янтарный+ресторан", isPopular: true },
    { id: "3", name: "Летняя терраса", price: 12000, description: "Уютная веранда", category: "summer", image: "https://via.placeholder.com/300x200?text=Летняя+терраса", isPopular: true },
    { id: "4", name: "Зимний сад", price: 18000, description: "Закрытая веранда", category: "winter", image: "https://via.placeholder.com/300x200?text=Зимний+сад", isPopular: true },
    { id: "5", name: "Бальный зал", price: 30000, description: "Роскошный зал для свадеб", category: "hall", image: "https://via.placeholder.com/300x200?text=Бальный+зал", isPopular: true },
];

// ===== FIREBASE SYNC =====
async function loadHallsFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('halls').get();
        if (!snapshot.empty) {
            halls = [];
            snapshot.forEach(doc => halls.push({ id: doc.id, ...doc.data() }));
            localStorage.setItem('halls', JSON.stringify(halls));
            return true;
        }
        return false;
    } catch (error) { console.error(error); return false; }
}

async function syncHallsToFirebase() {
    if (!db) return false;
    try {
        const batch = db.batch();
        const snapshot = await db.collection('halls').get();
        snapshot.forEach(doc => batch.delete(doc.ref));
        halls.forEach(hall => batch.set(db.collection('halls').doc(hall.id), hall));
        await batch.commit();
        return true;
    } catch (error) { console.error(error); return false; }
}

async function loadOrdersFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('orders').orderBy('createdAt', 'desc').get();
        orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return true;
    } catch (error) { return false; }
}

async function addOrderToFirebase(order) {
    if (!db) return false;
    try {
        await db.collection('orders').doc(order.id).set(order);
        await loadOrdersFromFirebase();
        return true;
    } catch (error) { return false; }
}

async function updateOrderInFirebase(orderId, updates) {
    if (!db) return false;
    try {
        await db.collection('orders').doc(orderId).update(updates);
        await loadOrdersFromFirebase();
        return true;
    } catch (error) { return false; }
}

async function loadBookingsFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('bookings').orderBy('date', 'desc').get();
        bookings = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return true;
    } catch (error) { return false; }
}

async function addBookingToFirebase(booking) {
    if (!db) return false;
    try {
        await db.collection('bookings').doc(booking.id).set(booking);
        await loadBookingsFromFirebase();
        return true;
    } catch (error) { return false; }
}

async function loadUsersFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('users').get();
        users = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return true;
    } catch (error) { return false; }
}

async function addUserToFirebase(user) {
    if (!db) return false;
    try {
        await db.collection('users').doc(user.email).set(user);
        await loadUsersFromFirebase();
        return true;
    } catch (error) { return false; }
}

// ===== INITIALIZATION =====
async function initializeData() {
    if (!db) {
        halls = [...defaultHalls];
    } else {
        const loaded = await loadHallsFromFirebase();
        if (!loaded || halls.length === 0) {
            halls = [...defaultHalls];
            await syncHallsToFirebase();
        }
    }
    await loadOrdersFromFirebase();
    await loadBookingsFromFirebase();
    await loadUsersFromFirebase();
    updateCartCount();
    displayPopularHalls();
    displayHalls();
}

// ===== DISPLAY HALLS =====
function displayPopularHalls() {
    const container = document.getElementById('popular-halls');
    if (!container) return;
    const popular = halls.filter(h => h.isPopular).slice(0, 3);
    if (!popular.length) { container.innerHTML = '<p>Нет популярных залов</p>'; return; }
    let html = '';
    popular.forEach(h => {
        html += `<div class="feature-card">
            <img src="${h.image || FALLBACK_IMAGE}" class="feature-img" onerror="this.src='${FALLBACK_IMAGE}'">
            <h3>${h.name}</h3>
            <p>${h.description.substring(0, 80)}...</p>
            <div class="price">${formatPrice(h.price)}/час</div>
            <button class="btn-primary" onclick="addToCart('${h.id}')">Забронировать</button>
        </div>`;
    });
    container.innerHTML = html;
}

function displayHalls(category = 'all', search = '') {
    const container = document.getElementById('hall-items');
    if (!container) return;
    let filtered = [...halls];
    if (category !== 'all') filtered = filtered.filter(h => h.category === category);
    if (search) filtered = filtered.filter(h => h.name.toLowerCase().includes(search.toLowerCase()));
    
    if (!filtered.length) { container.innerHTML = '<div style="text-align:center; padding:60px;">Залы не найдены</div>'; return; }
    
    let html = '';
    filtered.forEach(h => {
        html += `<div class="menu-item" onclick="openHallModal('${h.id}')">
            <img src="${h.image || FALLBACK_IMAGE}" class="menu-item-image" onerror="this.src='${FALLBACK_IMAGE}'">
            <div class="menu-item-name">${h.name}</div>
            <div class="price">${formatPrice(h.price)}/час</div>
            <button class="btn-primary" onclick="event.stopPropagation(); addToCart('${h.id}')">Забронировать</button>
        </div>`;
    });
    container.innerHTML = html;
}

function openHallModal(id) {
    const hall = halls.find(h => h.id === id);
    if (hall) {
        currentProduct = hall;
        document.getElementById('product-image').src = hall.image || FALLBACK_IMAGE;
        document.getElementById('product-name').textContent = hall.name;
        document.getElementById('product-price').textContent = formatPrice(hall.price) + '/час';
        document.getElementById('product-description').textContent = hall.description;
        document.getElementById('quantity-value').textContent = '1';
        document.getElementById('product-modal').classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

// ===== CART FUNCTIONS =====
function updateCartCount() {
    const count = cart.reduce((s, i) => s + i.quantity, 0);
    const el = document.getElementById('cart-count');
    if (el) { el.textContent = count; el.style.display = count > 0 ? 'flex' : 'none'; }
}

function addToCart(hallId, qty = 1) {
    const hall = halls.find(h => h.id === hallId);
    if (!hall) return;
    const existing = cart.find(i => i.id === hallId);
    if (existing) existing.quantity += qty;
    else cart.push({ id: hall.id, name: hall.name, price: hall.price, image: hall.image, quantity: qty });
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartCount();
    showNotification(`"${hall.name}" добавлен в корзину`, 'success');
}

function showCart() {
    const container = document.getElementById('cart-items');
    const totalEl = document.getElementById('cart-total');
    if (!container) return;
    if (!cart.length) {
        container.innerHTML = '<div style="text-align:center; padding:40px;">Корзина пуста</div>';
        totalEl.textContent = '0₽';
    } else {
        let html = '';
        cart.forEach((item, idx) => {
            html += `<div class="cart-item">
                <div class="cart-item-image" style="background-image:url('${item.image || FALLBACK_IMAGE}')"></div>
                <div><strong>${item.name}</strong><br>${formatPrice(item.price)}/час × ${item.quantity} ч.</div>
                <div class="cart-item-controls">
                    <button class="quantity-btn" onclick="updateCartItem(${idx},${item.quantity-1})">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" onclick="updateCartItem(${idx},${item.quantity+1})">+</button>
                    <button class="remove-item" onclick="removeFromCart(${idx})"><i class="fas fa-trash"></i></button>
                </div>
            </div>`;
        });
        container.innerHTML = html;
        totalEl.textContent = formatPrice(getCartTotal());
    }
    document.getElementById('cart-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function getCartTotal() {
    return cart.reduce((s, i) => s + (i.price * i.quantity), 0);
}

function removeFromCart(index) {
    if (confirm('Удалить из корзины?')) {
        cart.splice(index, 1);
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartCount();
        showCart();
    }
}

function updateCartItem(index, qty) {
    if (qty < 1) removeFromCart(index);
    else { cart[index].quantity = qty; localStorage.setItem('cart', JSON.stringify(cart)); updateCartCount(); showCart(); }
}

function clearCart() {
    if (cart.length && confirm('Очистить корзину?')) {
        cart = [];
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartCount();
        showCart();
    }
}

// ===== ORDER SUBMISSION =====
async function submitOrder(e) {
    e.preventDefault();
    const name = document.getElementById('order-name').value.trim();
    const phone = document.getElementById('order-phone').value.trim();
    const date = document.getElementById('order-date').value;
    const time = document.getElementById('order-time').value;
    const guests = document.getElementById('order-guests').value;
    
    if (!name || !phone || !date) {
        showNotification('Заполните имя, телефон и дату', 'error');
        return;
    }
    if (!cart.length) {
        showNotification('Корзина пуста', 'error');
        return;
    }
    
    const order = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 4),
        customer: { name, phone, email: currentUser?.email || 'guest' },
        eventDate: date,
        eventTime: time,
        guests: parseInt(guests),
        items: [...cart],
        total: getCartTotal(),
        status: 'new',
        createdAt: new Date().toISOString()
    };
    
    const success = await addOrderToFirebase(order);
    if (success) {
        cart = [];
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartCount();
        closeModal();
        document.getElementById('confirmation-title').innerHTML = 'Заявка оформлена!';
        document.getElementById('confirmation-text').innerHTML = `Спасибо, ${name}! Мы свяжемся с вами.`;
        document.getElementById('confirmation-modal').classList.add('active');
        showNotification('Заявка отправлена', 'success');
    } else {
        showNotification('Ошибка при оформлении', 'error');
    }
}

function showCheckoutForm() {
    if (!cart.length) { showNotification('Корзина пуста', 'error'); return; }
    let html = '';
    cart.forEach(item => {
        html += `<div><strong>${item.name}</strong> × ${item.quantity} ч. — ${formatPrice(item.price * item.quantity)}</div>`;
    });
    document.getElementById('checkout-items').innerHTML = html;
    document.getElementById('checkout-total').textContent = formatPrice(getCartTotal());
    if (currentUser) {
        document.getElementById('order-name').value = currentUser.name || '';
        document.getElementById('order-phone').value = currentUser.phone || '';
    }
    document.getElementById('checkout-modal').classList.add('active');
}

// ===== AUTHENTICATION =====
function updateAuthUI() {
    const loginLink = document.querySelector('[data-page="login"]');
    const profileLink = document.getElementById('profile-link');
    const adminLink = document.getElementById('admin-link');
    const userProfile = document.getElementById('user-profile');
    
    if (currentUser) {
        if (loginLink) { loginLink.innerHTML = '<i class="fas fa-sign-out-alt"></i> Выход'; loginLink.setAttribute('data-page', 'logout'); }
        if (profileLink) profileLink.style.display = 'flex';
        if (adminLink) adminLink.style.display = currentUser.email === 'admin@banketam.net' ? 'flex' : 'none';
        if (userProfile) userProfile.style.display = 'flex';
        document.getElementById('user-email').textContent = currentUser.email;
        document.getElementById('user-role').textContent = currentUser.role === 'admin' ? 'Админ' : 'Клиент';
    } else {
        if (loginLink) { loginLink.innerHTML = '<i class="fas fa-sign-in-alt"></i> Вход'; loginLink.setAttribute('data-page', 'login'); }
        if (profileLink) profileLink.style.display = 'none';
        if (adminLink) adminLink.style.display = 'none';
        if (userProfile) userProfile.style.display = 'none';
    }
}

async function loginUser() {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value.trim();
    if (!email || !password) { showNotification('Заполните поля', 'error'); return; }
    
    if (email === 'admin@banketam.net' && password === 'admin123') {
        currentUser = { email, role: 'admin', name: 'Администратор' };
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        updateAuthUI();
        showNotification('Вход выполнен', 'success');
        showPage('home');
        return;
    }
    
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
        currentUser = existingUser;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        updateAuthUI();
        showNotification('Вход выполнен', 'success');
        showPage('home');
    } else {
        showNotification('Пользователь не найден', 'error');
    }
}

async function registerUser() {
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value.trim();
    const name = document.getElementById('register-name').value.trim();
    const phone = document.getElementById('register-phone').value.trim();
    
    if (!email || !password || !name || !phone) { showNotification('Заполните все поля', 'error'); return; }
    if (!validateEmail(email)) { showNotification('Некорректный email', 'error'); return; }
    if (password.length < 6) { showNotification('Пароль минимум 6 символов', 'error'); return; }
    
    if (users.find(u => u.email === email)) {
        showNotification('Пользователь уже существует', 'error');
        return;
    }
    
    const newUser = { email, name, phone, role: 'user', createdAt: new Date().toISOString() };
    const saved = await addUserToFirebase(newUser);
    if (saved) {
        showNotification('Регистрация успешна!', 'success');
        document.getElementById('login-email').value = email;
        document.getElementById('register-form').style.display = 'none';
        document.getElementById('login-form').style.display = 'block';
    }
}

function logoutUser() {
    if (confirm('Выйти?')) {
        currentUser = null;
        localStorage.removeItem('currentUser');
        updateAuthUI();
        showNotification('Вы вышли', 'info');
        showPage('home');
    }
}

// ===== PROFILE =====
function loadUserProfile() {
    if (!currentUser) { showPage('login'); return; }
    document.getElementById('profile-name').textContent = currentUser.name || 'Не указано';
    document.getElementById('profile-email').textContent = currentUser.email;
    document.getElementById('profile-role').textContent = currentUser.role === 'admin' ? 'Администратор' : 'Клиент';
    
    const userOrders = orders.filter(o => o.customer?.email === currentUser.email);
    const container = document.getElementById('profile-orders');
    if (userOrders.length) {
        container.innerHTML = userOrders.map(o => `
            <div class="profile-order-card">
                <div>Заявка #${o.id?.slice(0,6)}</div>
                <div>${o.eventDate} • ${formatPrice(o.total)}</div>
                <div>${getStatusText(o.status)}</div>
            </div>
        `).join('');
    } else {
        container.innerHTML = '<div>У вас пока нет заявок</div>';
    }
}

// ===== ADMIN PANEL =====
function loadAdminPanel() {
    if (!currentUser || currentUser.email !== 'admin@banketam.net') {
        showNotification('Доступ только для администратора', 'error');
        showPage('home');
        return;
    }
    loadAdminStats();
    loadAdminProducts();
    loadAdminOrders();
    loadAdminBookings();
    loadAdminUsers();
}

function loadAdminStats() {
    document.getElementById('total-orders').textContent = orders.length;
    document.getElementById('total-revenue').textContent = formatPrice(orders.reduce((s, o) => s + (o.total || 0), 0));
    document.getElementById('total-products').textContent = halls.length;
    document.getElementById('pending-orders').textContent = orders.filter(o => o.status === 'new').length;
}

function loadAdminProducts() {
    const container = document.getElementById('admin-products');
    if (!container) return;
    container.innerHTML = halls.map(h => `
        <div class="service-admin-card">
            <div><img src="${h.image || FALLBACK_IMAGE}" style="width:50px; height:50px; border-radius:8px;"> ${h.name} - ${formatPrice(h.price)}/час</div>
            <div>
                <button class="btn-primary" onclick="editProduct('${h.id}')">✏️</button>
                <button class="btn-primary" onclick="deleteProduct('${h.id}')">🗑️</button>
            </div>
        </div>
    `).join('');
}

async function loadAdminOrders() {
    const container = document.getElementById('all-orders');
    const filter = document.getElementById('order-filter')?.value || 'all';
    let filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter);
    container.innerHTML = filtered.map(o => `
        <div style="padding:15px; background:#f9f9f9; border-radius:10px; margin-bottom:10px;">
            <div>#${o.id?.slice(0,6)} - ${o.customer?.name} - ${o.eventDate} - ${formatPrice(o.total)}</div>
            <div>Статус: ${getStatusText(o.status)}</div>
            <button class="btn-primary" onclick="viewOrder('${o.id}')">Детали</button>
        </div>
    `).join('');
}

function getStatusText(status) {
    const map = { 'new': 'Новая', 'processing': 'В обработке', 'completed': 'Банкет назначен', 'cancelled': 'Отклонена' };
    return map[status] || status;
}

function viewOrder(id) {
    const order = orders.find(o => o.id === id);
    if (!order) return;
    editingOrderId = id;
    document.getElementById('modal-order-number').textContent = id.slice(0,8);
    document.getElementById('modal-customer-name').textContent = order.customer?.name;
    document.getElementById('modal-customer-phone').textContent = order.customer?.phone;
    document.getElementById('modal-order-items').innerHTML = order.items?.map(i => `<div>${i.name} × ${i.quantity} ч. — ${formatPrice(i.price * i.quantity)}</div>`).join('');
    document.getElementById('modal-order-total').textContent = formatPrice(order.total);
    document.getElementById('order-status').value = order.status;
    document.getElementById('order-modal').classList.add('active');
}

async function saveOrderStatus() {
    const status = document.getElementById('order-status').value;
    await updateOrderInFirebase(editingOrderId, { status });
    showNotification('Статус обновлён', 'success');
    loadAdminStats();
    loadAdminOrders();
    closeModal();
}

async function loadAdminBookings() {
    const container = document.getElementById('all-bookings');
    container.innerHTML = bookings.map(b => `
        <div style="padding:15px; background:#f9f9f9; border-radius:10px; margin-bottom:10px;">
            <div>${b.customer?.name} - ${b.date} ${b.time} - Зал ${b.table}</div>
        </div>
    `).join('');
}

async function loadAdminUsers() {
    const container = document.getElementById('admin-users');
    await loadUsersFromFirebase();
    container.innerHTML = users.map(u => `
        <div style="padding:15px; background:#f9f9f9; border-radius:10px; margin-bottom:10px;">
            <div>${u.name} - ${u.email}</div>
            <button class="btn-primary" onclick="deleteUser('${u.email}')">Удалить</button>
        </div>
    `).join('');
}

async function deleteUser(email) {
    if (confirm('Удалить пользователя?')) {
        await db.collection('users').doc(email).delete();
        await loadUsersFromFirebase();
        loadAdminUsers();
        showNotification('Пользователь удалён', 'success');
    }
}

function editProduct(id) {
    const hall = halls.find(h => h.id === id);
    if (!hall) return;
    editingProductId = id;
    document.getElementById('modal-title').textContent = 'Редактировать зал';
    document.getElementById('modal-name').value = hall.name;
    document.getElementById('modal-price').value = hall.price;
    document.getElementById('modal-description').value = hall.description;
    document.getElementById('modal-category').value = hall.category;
    document.getElementById('modal-image').value = hall.image || '';
    document.getElementById('modal-popular').checked = hall.isPopular;
    document.getElementById('product-admin-modal').classList.add('active');
}

function openProductAdminModal() {
    editingProductId = null;
    document.getElementById('modal-title').textContent = 'Добавить зал';
    document.getElementById('modal-name').value = '';
    document.getElementById('modal-price').value = '';
    document.getElementById('modal-description').value = '';
    document.getElementById('modal-category').value = 'hall';
    document.getElementById('modal-image').value = '';
    document.getElementById('modal-popular').checked = false;
    document.getElementById('product-admin-modal').classList.add('active');
}

async function saveProduct() {
    const name = document.getElementById('modal-name').value.trim();
    const price = parseFloat(document.getElementById('modal-price').value);
    const desc = document.getElementById('modal-description').value.trim();
    const cat = document.getElementById('modal-category').value;
    let img = document.getElementById('modal-image').value.trim();
    const popular = document.getElementById('modal-popular').checked;
    
    if (!name || !price) { showNotification('Заполните поля', 'error'); return; }
    if (!img) img = FALLBACK_IMAGE;
    
    if (editingProductId) {
        const index = halls.findIndex(h => h.id === editingProductId);
        if (index !== -1) {
            halls[index] = { ...halls[index], name, price, description: desc, category: cat, image: img, isPopular: popular };
            await db.collection('halls').doc(editingProductId).update(halls[index]);
        }
    } else {
        const newId = (Math.max(...halls.map(h => parseInt(h.id)), 0) + 1).toString();
        const newHall = { id: newId, name, price, description: desc, category: cat, image: img, isPopular: popular };
        halls.push(newHall);
        await db.collection('halls').doc(newId).set(newHall);
    }
    showNotification('Сохранено', 'success');
    loadAdminProducts();
    displayHalls();
    displayPopularHalls();
    closeModal();
}

async function deleteProduct(id) {
    if (confirm('Удалить зал?')) {
        halls = halls.filter(h => h.id !== id);
        await db.collection('halls').doc(id).delete();
        loadAdminProducts();
        displayHalls();
        displayPopularHalls();
    }
}

// ===== BOOKING =====
function showBookingForm() {
    generateTimeSlots();
    generateTables();
    if (currentUser) {
        document.getElementById('booking-name').value = currentUser.name || '';
        document.getElementById('booking-phone').value = currentUser.phone || '';
    }
    document.getElementById('booking-modal').classList.add('active');
}

function generateTimeSlots() {
    const container = document.getElementById('time-slots');
    if (!container) return;
    container.innerHTML = '';
    for (let h = 12; h <= 22; h++) {
        const time = `${h}:00`;
        const slot = document.createElement('div');
        slot.className = 'time-slot';
        slot.textContent = time;
        slot.onclick = () => selectTime(time);
        container.appendChild(slot);
    }
}

function generateTables() {
    const container = document.getElementById('tables-grid');
    if (!container) return;
    container.innerHTML = '';
    halls.slice(0, 12).forEach(hall => {
        const table = document.createElement('div');
        table.className = 'table-item';
        table.dataset.table = hall.name;
        table.innerHTML = `<div>${hall.name}</div><div>${formatPrice(hall.price)}/час</div>`;
        table.onclick = () => selectTable(hall.name);
        container.appendChild(table);
    });
}

let selectedTable = null;
let selectedTime = null;

function selectTime(time) {
    selectedTime = time;
    document.querySelectorAll('.time-slot').forEach(s => s.classList.toggle('selected', s.textContent === time));
}

function selectTable(table) {
    selectedTable = table;
    document.querySelectorAll('.table-item').forEach(t => t.classList.toggle('selected', t.dataset.table === table));
}

async function submitBooking(e) {
    e.preventDefault();
    const name = document.getElementById('booking-name').value.trim();
    const phone = document.getElementById('booking-phone').value.trim();
    const date = document.getElementById('booking-date').value;
    const guests = document.getElementById('booking-guests').value;
    
    if (!name || !phone || !date) { showNotification('Заполните поля', 'error'); return; }
    if (!selectedTable) { showNotification('Выберите зал', 'error'); return; }
    if (!selectedTime) { showNotification('Выберите время', 'error'); return; }
    
    const booking = {
        id: Date.now().toString(),
        customer: { name, phone, email: currentUser?.email || 'guest' },
        date, time: selectedTime, table: selectedTable, guests: parseInt(guests),
        status: 'confirmed', createdAt: new Date().toISOString()
    };
    
    await addBookingToFirebase(booking);
    showNotification('Зал забронирован!', 'success');
    closeModal();
    selectedTable = null;
    selectedTime = null;
}

// ===== NAVIGATION =====
function showPage(pageId) {
    if (pageId === 'admin' && (!currentUser || currentUser.email !== 'admin@banketam.net')) {
        showNotification('Доступ только для администратора', 'error');
        showPage('login');
        return;
    }
    if (pageId === 'profile' && !currentUser) {
        showNotification('Необходимо войти', 'error');
        showPage('login');
        return;
    }
    if (pageId === 'logout') { logoutUser(); return; }
    
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const target = document.getElementById(pageId);
    if (target) target.classList.add('active');
    const activeLink = document.querySelector(`.nav-link[data-page="${pageId}"]`);
    if (activeLink) activeLink.classList.add('active');
    
    if (pageId === 'profile') loadUserProfile();
    if (pageId === 'admin') loadAdminPanel();
    window.scrollTo({ top: 0 });
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
    document.querySelectorAll('[data-page]').forEach(el => {
        el.addEventListener('click', (e) => { e.preventDefault(); showPage(el.getAttribute('data-page')); });
    });
    
    document.getElementById('menu-toggle')?.addEventListener('click', () => {
        document.querySelector('.nav-links')?.classList.toggle('active');
    });
    document.getElementById('cart-button')?.addEventListener('click', showCart);
    document.getElementById('clear-cart-btn')?.addEventListener('click', clearCart);
    document.getElementById('checkout-btn')?.addEventListener('click', showCheckoutForm);
    document.getElementById('checkout-form')?.addEventListener('submit', submitOrder);
    document.getElementById('cancel-checkout')?.addEventListener('click', closeModal);
    document.getElementById('show-booking-modal-btn')?.addEventListener('click', showBookingForm);
    document.getElementById('booking-form')?.addEventListener('submit', submitBooking);
    document.getElementById('cancel-booking')?.addEventListener('click', closeModal);
    document.getElementById('confirmation-ok-btn')?.addEventListener('click', closeModal);
    document.getElementById('profile-logout')?.addEventListener('click', logoutUser);
    document.getElementById('admin-logout-btn')?.addEventListener('click', logoutUser);
    document.getElementById('login-btn')?.addEventListener('click', loginUser);
    document.getElementById('register-btn')?.addEventListener('click', registerUser);
    document.getElementById('switch-to-register')?.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('login-form').style.display = 'none';
        document.getElementById('register-form').style.display = 'block';
    });
    document.getElementById('switch-to-login')?.addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('register-form').style.display = 'none';
        document.getElementById('login-form').style.display = 'block';
    });
    document.getElementById('add-product-btn')?.addEventListener('click', openProductAdminModal);
    document.getElementById('cancel-product')?.addEventListener('click', closeModal);
    document.getElementById('product-form')?.addEventListener('submit', (e) => { e.preventDefault(); saveProduct(); });
    document.getElementById('save-order-status')?.addEventListener('click', saveOrderStatus);
    document.getElementById('order-filter')?.addEventListener('change', () => loadAdminOrders());
    document.getElementById('booking-filter')?.addEventListener('change', () => loadAdminBookings());
    
    document.querySelectorAll('.modal-close').forEach(btn => btn.addEventListener('click', closeModal));
    document.querySelectorAll('.modal').forEach(modal => modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); }));
    
    document.getElementById('quantity-minus')?.addEventListener('click', () => {
        const qty = document.getElementById('quantity-value');
        if (qty) qty.textContent = Math.max(1, parseInt(qty.textContent) - 1);
    });
    document.getElementById('quantity-plus')?.addEventListener('click', () => {
        const qty = document.getElementById('quantity-value');
        if (qty) qty.textContent = parseInt(qty.textContent) + 1;
    });
    document.getElementById('add-to-cart-btn')?.addEventListener('click', () => {
        if (currentProduct) {
            const qty = parseInt(document.getElementById('quantity-value')?.textContent || 1);
            addToCart(currentProduct.id, qty);
            closeModal();
        }
    });
    
    document.querySelectorAll('.admin-nav-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
            document.getElementById(`${this.dataset.tab}-tab`).classList.add('active');
            if (this.dataset.tab === 'stats') loadAdminStats();
            if (this.dataset.tab === 'halls') loadAdminProducts();
            if (this.dataset.tab === 'orders') loadAdminOrders();
            if (this.dataset.tab === 'bookings') loadAdminBookings();
            if (this.dataset.tab === 'users') loadAdminUsers();
        });
    });
    
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        let timeout;
        searchInput.addEventListener('input', function() {
            clearTimeout(timeout);
            timeout = setTimeout(() => {
                const cat = document.querySelector('.filter-btn.active')?.dataset.category || 'all';
                displayHalls(cat, this.value);
            }, 300);
        });
    }
    
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            displayHalls(this.dataset.category, document.getElementById('search-input')?.value || '');
        });
    });
}

// ===== START =====
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('current-year').textContent = new Date().getFullYear();
    initializeData();
    setupEventListeners();
    updateAuthUI();
    setTimeout(() => {
        const preloader = document.getElementById('preloader');
        if (preloader) preloader.remove();
    }, 800);
});

// Global exports
window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.updateCartItem = updateCartItem;
window.clearCart = clearCart;
window.showCart = showCart;
window.viewOrder = viewOrder;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.deleteUser = deleteUser;
window.closeModal = closeModal;

// ===== FIX LAG & SHAKING =====
// Отключаем все CSS transition и transform через JS
(function fixPerformance() {
    // Добавляем глобальный стиль для отключения анимаций
    const style = document.createElement('style');
    style.textContent = `
        /* Отключаем все анимации и переходы */
        .menu-item, 
        .feature-card, 
        .promotion-card,
        .btn-primary,
        .nav-link,
        .hero-button,
        .booking-cta-button,
        .filter-btn,
        .admin-nav-btn {
            transition: none !important;
            transform: none !important;
            animation: none !important;
        }
        
        .menu-item:hover,
        .feature-card:hover,
        .promotion-card:hover,
        .btn-primary:hover {
            transform: none !important;
        }
        
        /* Фикс для сетки */
        .menu-items {
            contain: layout style paint;
        }
        
        .menu-item {
            contain: content;
            will-change: auto;
        }
        
        /* Отключаем hover эффекты которые вызывают перерисовку */
        .menu-item:hover {
            box-shadow: 0 1px 3px rgba(0,0,0,0.1) !important;
        }
        
        /* Отключаем анимацию страниц */
        .page {
            animation: none !important;
        }
    `;
    document.head.appendChild(style);
    
    // Отключаем обработку событий мыши на карточках если они вызывают лаги
    document.addEventListener('mouseover', (e) => {
        if (e.target.closest('.menu-item')) {
            e.stopPropagation();
        }
    }, { passive: true });
    
    console.log('✅ Оптимизация производительности включена');
})();