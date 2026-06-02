// ===== FIREBASE INITIALIZATION =====
let db, auth, analytics;

if (typeof firebase === 'undefined') {
    console.error('❌ Firebase не загружен! Проверьте подключение скриптов');
    setTimeout(() => {
        showNotification('Ошибка подключения к базе данных. Пожалуйста, обновите страницу.', 'error');
    }, 1000);
} else {
    try {
        db = firebase.firestore();
        auth = firebase.auth();
        analytics = firebase.analytics();
        console.log('✅ Firebase сервисы инициализированы');
        console.log('✅ Firestore доступен:', !!db);
    } catch (error) {
        console.error('❌ Ошибка инициализации Firebase:', error);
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

function validatePhone(phone) {
    const digits = phone.replace(/\D/g, '');
    return digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'));
}

function formatPhoneNumber(input) {
    let val = input.value.replace(/\D/g, '');
    if (!val.length) { input.value = ''; return; }
    if (val.startsWith('8')) val = '7' + val.substring(1);
    let formatted = '+7';
    if (val.length > 1) formatted += ' (' + val.substring(1,4);
    if (val.length >= 4) formatted += ') ' + val.substring(4,7);
    if (val.length >= 7) formatted += '-' + val.substring(7,9);
    if (val.length >= 9) formatted += '-' + val.substring(9,11);
    input.value = formatted;
}

function closeModal() {
    document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
    document.body.style.overflow = 'auto';
}

// ===== GLOBAL VARIABLES =====
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let products = [];
let orders = [];
let bookings = [];
let users = [];
let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
let currentProduct = null;
let editingProductId = null;
let editingOrderId = null;
let selectedDelivery = 'pickup';
let selectedTable = null;
let selectedTime = null;
let lastScrollY = 0;
let navigation = document.querySelector('.navigation');

// ===== FALLBACK IMAGE =====
const FALLBACK_IMAGE = 'image/1.jpg'; // или любое другое изображение по умолчанию

// ===== DEFAULT PRODUCTS (FULL 44 PRODUCTS) with LOCAL IMAGES =====
const defaultProducts = [
    // ===== КОФЕ (11 позиций) =====
    { id: "1", name: "Эспрессо Итальяно", price: 250, description: "Крепкий эспрессо из 100% арабики с насыщенным вкусом и плотной пенкой", category: "coffee", image: "image/1.jpg", isPopular: true },
    { id: "2", name: "Капучино Классико", price: 280, description: "Нежный капучино с высокой молочной пенкой и посыпкой из корицы", category: "coffee", image: "image/2.jpg", isPopular: true },
    { id: "3", name: "Латте Ароматико", price: 290, description: "Мягкий латте с бархатистой текстурой и тонким ароматом ванили", category: "coffee", image: "image/3.jpg", isPopular: true },
    { id: "4", name: "Раф-кофе Ванильный", price: 320, description: "Авторский напиток на основе сливок с нежным ванильным вкусом", category: "coffee", image: "image/4.jpg", isPopular: true },
    { id: "5", name: "Мокко Шоколадный", price: 340, description: "Кофе с добавлением горячего шоколада и взбитых сливок", category: "coffee", image: "image/5.jpg", isPopular: true },
    { id: "6", name: "Американо Классик", price: 220, description: "Эспрессо, разбавленный горячей водой для более мягкого вкуса", category: "coffee", image: "image/6.jpg", isPopular: false },
    { id: "7", name: "Флэт Уайт", price: 310, description: "Австралийский кофе с двойной порцией эспрессо и микропенкой", category: "coffee", image: "image/7.jpg", isPopular: true },
    { id: "8", name: "Латте Макиато", price: 330, description: "Слоеный кофейный напиток с нежной молочной пенкой", category: "coffee", image: "image/8.jpg", isPopular: false },
    { id: "9", name: "Глясе", price: 300, description: "Охлажденный кофе с шариком ванильного мороженого", category: "coffee", image: "image/9.jpg", isPopular: true },
    { id: "10", name: "Ристретто", price: 240, description: "Сверхкрепкий эспрессо уменьшенного объема", category: "coffee", image: "image/10.jpg", isPopular: false },
    { id: "11", name: "Кофе по-венски", price: 350, description: "Эспрессо с шапкой взбитых сливок и шоколадной крошкой", category: "coffee", image: "image/11.jpg", isPopular: true },

    // ===== ЧАЙ (11 позиций) =====
    { id: "12", name: "Английский Breakfast", price: 180, description: "Крепкий черный чай с насыщенным вкусом и ароматом", category: "tea", image: "image/12.jpg", isPopular: true },
    { id: "13", name: "Зеленый Жасмин", price: 200, description: "Нежный зеленый чай с лепестками жасмина", category: "tea", image: "image/13.jpg", isPopular: true },
    { id: "14", name: "Фруктовый Микс", price: 190, description: "Ароматный фруктовый чай с кусочками ягод и цитрусов", category: "tea", image: "image/14.jpg", isPopular: false },
    { id: "15", name: "Матча Лате", price: 350, description: "Японский порошковый чай с молоком, богатый антиоксидантами", category: "tea", image: "image/15.jpg", isPopular: true },
    { id: "16", name: "Чай с бергамотом", price: 210, description: "Черный чай с маслом бергамота (Эрл Грей)", category: "tea", image: "image/16.jpg", isPopular: false },
    { id: "17", name: "Ройбуш", price: 190, description: "Травяной чай из Южной Африки, без кофеина", category: "tea", image: "image/17.jpg", isPopular: false },
    { id: "18", name: "Имбирный чай", price: 220, description: "Согревающий напиток с имбирем, лимоном и медом", category: "tea", image: "image/18.jpg", isPopular: true },
    { id: "19", name: "Мятный чай", price: 200, description: "Освежающий чай с мятой и мелиссой", category: "tea", image: "image/19.jpg", isPopular: false },
    { id: "20", name: "Каркаде", price: 180, description: "Красный чай из лепестков гибискуса с кислинкой", category: "tea", image: "image/20.jpg", isPopular: true },
    { id: "21", name: "Улун молочный", price: 280, description: "Китайский чай с нежным молочным ароматом", category: "tea", image: "image/21.jpg", isPopular: true },
    { id: "22", name: "Пуэр", price: 320, description: "Ферментированный чай с землистым вкусом", category: "tea", image: "image/22.jpg", isPopular: false },

    // ===== ЗАВТРАКИ (11 позиций) =====
    { id: "23", name: "Брускетта с авокадо", price: 380, description: "Свежий авокадо на хрустящем хлебе с томатами черри", category: "breakfast", image: "image/23.jpg", isPopular: true },
    { id: "24", name: "Панини с прошутто", price: 420, description: "Теплый панини с прошутто, моцареллой и вялеными томатами", category: "breakfast", image: "image/24.jpg", isPopular: true },
    { id: "25", name: "Овсяная каша", price: 250, description: "Нежная овсянка на кокосовом молоке с ягодами и медом", category: "breakfast", image: "image/25.jpg", isPopular: false },
    { id: "26", name: "Сырники", price: 320, description: "Домашние сырники со сметаной и вареньем", category: "breakfast", image: "image/26.jpg", isPopular: true },
    { id: "27", name: "Яичница с беконом", price: 350, description: "Глазунья из двух яиц с хрустящим беконом и тостом", category: "breakfast", image: "image/27.jpg", isPopular: true },
    { id: "28", name: "Французский тост", price: 290, description: "Багет в яйце с корицей, кленовым сиропом и ягодами", category: "breakfast", image: "image/28.jpg", isPopular: false },
    { id: "29", name: "Сэндвич с лососем", price: 450, description: "Булочка с красной рыбой, сливочным сыром и рукколой", category: "breakfast", image: "image/29.jpg", isPopular: true },
    { id: "30", name: "Гранола с йогуртом", price: 320, description: "Домашняя гранола с греческим йогуртом и свежими ягодами", category: "breakfast", image: "image/30.jpg", isPopular: true },
    { id: "31", name: "Блинчики", price: 290, description: "Тонкие блинчики со сгущенкой или джемом", category: "breakfast", image: "image/31.jpg", isPopular: true },
    { id: "32", name: "Омлет с сыром", price: 310, description: "Пышный омлет с моцареллой и зеленью", category: "breakfast", image: "image/32.jpg", isPopular: false },
    { id: "33", name: "Каша гречневая", price: 230, description: "Рассыпчатая гречка с маслом и зеленью", category: "breakfast", image: "image/33.jpg", isPopular: false },

    // ===== ДЕСЕРТЫ (11 позиций) =====
    { id: "34", name: "Медовые мадленки", price: 280, description: "Нежные французские пирожные в форме ракушек с медом", category: "dessert", image: "image/34.jpg", isPopular: true },
    { id: "35", name: "Панна-котта ванильная", price: 310, description: "Итальянский десерт из сливок с ванилью и ягодным соусом", category: "dessert", image: "image/35.jpg", isPopular: true },
    { id: "36", name: "Лимонный тарт", price: 290, description: "Хрустящая песочная основа с нежной лимонной начинкой", category: "dessert", image: "image/36.jpg", isPopular: true },
    { id: "37", name: "Чизкейк Нью-Йорк", price: 350, description: "Классический чизкейк с творожным сыром и ягодным топпингом", category: "dessert", image: "image/37.jpg", isPopular: true },
    { id: "38", name: "Тирамису", price: 380, description: "Итальянский десерт с маскарпоне, кофе и какао", category: "dessert", image: "image/38.jpg", isPopular: true },
    { id: "39", name: "Шоколадный брауни", price: 290, description: "Влажный шоколадный пирог с грецкими орехами", category: "dessert", image: "image/39.jpg", isPopular: false },
    { id: "40", name: "Эклер с заварным кремом", price: 270, description: "Французское пирожное с нежным заварным кремом", category: "dessert", image: "image/40.jpg", isPopular: true },
    { id: "41", name: "Красный бархат", price: 360, description: "Бархатный красный бисквит с сырным кремом", category: "dessert", image: "image/41.jpg", isPopular: true },
    { id: "42", name: "Мороженое пломбир", price: 180, description: "Классическое молочное мороженое с добавками на выбор", category: "dessert", image: "image/42.jpg", isPopular: true },
    { id: "43", name: "Фруктовый салат", price: 250, description: "Сезонные фрукты с йогуртовой заправкой", category: "dessert", image: "image/43.jpg", isPopular: false },
    { id: "44", name: "Чуррос", price: 240, description: "Испанские пончики с шоколадным соусом", category: "dessert", image: "image/44.jpg", isPopular: true }
];
// ===== FIREBASE SYNC FUNCTIONS =====

// Load products from Firestore
async function loadProductsFromFirebase() {
    if (!db) {
        console.error('❌ Firebase не инициализирован');
        return false;
    }
    try {
        const snapshot = await db.collection('products').get();
        if (!snapshot.empty) {
            products = [];
            snapshot.forEach(doc => {
                products.push({ id: doc.id, ...doc.data() });
            });
            localStorage.setItem('products', JSON.stringify(products));
            console.log('✅ Products loaded from Firebase:', products.length);
            return true;
        }
        return false;
    } catch (error) {
        console.error('❌ Error loading products:', error);
        return false;
    }
}

// Sync products to Firebase
async function syncProductsToFirebase() {
    if (!db) return false;
    try {
        const productsRef = db.collection('products');
        const snapshot = await productsRef.get();
        const batch = db.batch();
        
        snapshot.forEach(doc => {
            batch.delete(doc.ref);
        });
        
        products.forEach(product => {
            const docRef = productsRef.doc(product.id);
            batch.set(docRef, product);
        });
        
        await batch.commit();
        console.log('✅ Products synced to Firebase:', products.length);
        return true;
    } catch (error) {
        console.error('❌ Error syncing products:', error);
        return false;
    }
}

// Load orders from Firestore
async function loadOrdersFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('orders').orderBy('createdAt', 'desc').get();
        if (!snapshot.empty) {
            orders = [];
            snapshot.forEach(doc => {
                orders.push({ id: doc.id, ...doc.data() });
            });
            console.log('✅ Orders loaded from Firebase:', orders.length);
            return true;
        }
        orders = [];
        return false;
    } catch (error) {
        console.error('❌ Error loading orders:', error);
        orders = [];
        return false;
    }
}

// Add order to Firebase
async function addOrderToFirebase(order) {
    if (!db) return false;
    try {
        const orderToSave = {
            ...order,
            createdAt: order.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        await db.collection('orders').doc(order.id).set(orderToSave);
        console.log('✅ Order added to Firebase:', order.id);
        await loadOrdersFromFirebase();
        return true;
    } catch (error) {
        console.error('❌ Error adding order:', error);
        showNotification('Ошибка при сохранении заказа', 'error');
        return false;
    }
}

// Update order in Firebase
async function updateOrderInFirebase(orderId, updates) {
    if (!db) return false;
    try {
        await db.collection('orders').doc(orderId).update({
            ...updates,
            updatedAt: new Date().toISOString()
        });
        console.log('✅ Order updated in Firebase:', orderId);
        await loadOrdersFromFirebase();
        return true;
    } catch (error) {
        console.error('❌ Error updating order:', error);
        return false;
    }
}

// Delete order from Firebase
async function deleteOrderFromFirebase(orderId) {
    if (!db) return false;
    try {
        await db.collection('orders').doc(orderId).delete();
        console.log('✅ Order deleted from Firebase:', orderId);
        await loadOrdersFromFirebase();
        return true;
    } catch (error) {
        console.error('❌ Error deleting order:', error);
        return false;
    }
}

// Load bookings from Firestore
async function loadBookingsFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('bookings').orderBy('date', 'desc').get();
        if (!snapshot.empty) {
            bookings = [];
            snapshot.forEach(doc => {
                bookings.push({ id: doc.id, ...doc.data() });
            });
            console.log('✅ Bookings loaded from Firebase:', bookings.length);
            return true;
        }
        bookings = [];
        return false;
    } catch (error) {
        console.error('❌ Error loading bookings:', error);
        bookings = [];
        return false;
    }
}

// Add booking to Firebase
async function addBookingToFirebase(booking) {
    if (!db) return false;
    try {
        await db.collection('bookings').doc(booking.id).set(booking);
        console.log('✅ Booking added to Firebase:', booking.id);
        await loadBookingsFromFirebase();
        return true;
    } catch (error) {
        console.error('❌ Error adding booking:', error);
        return false;
    }
}

// Load users from Firestore
async function loadUsersFromFirebase() {
    if (!db) return false;
    try {
        const snapshot = await db.collection('users').get();
        if (!snapshot.empty) {
            users = [];
            snapshot.forEach(doc => {
                users.push({ id: doc.id, ...doc.data() });
            });
            console.log('✅ Users loaded from Firestore:', users.length);
            return true;
        }
        users = [];
        console.log('📭 Коллекция users пуста');
        return false;
    } catch (error) {
        console.error('❌ Error loading users:', error);
        users = [];
        return false;
    }
}

// Add user to Firestore
async function addUserToFirebase(user) {
    if (!db) return false;
    try {
        await db.collection('users').doc(user.email).set(user);
        console.log('✅ User added to Firestore:', user.email);
        await loadUsersFromFirebase();
        return true;
    } catch (error) {
        console.error('❌ Error adding user:', error);
        return false;
    }
}

// Product CRUD
async function addProductToFirebase(product) {
    if (!db) return false;
    try {
        await db.collection('products').doc(product.id).set(product);
        console.log('✅ Product added to Firebase:', product.id);
        return true;
    } catch (error) {
        console.error('❌ Error adding product:', error);
        return false;
    }
}

async function updateProductInFirebase(product) {
    if (!db) return false;
    try {
        await db.collection('products').doc(product.id).update(product);
        console.log('✅ Product updated in Firebase:', product.id);
        return true;
    } catch (error) {
        console.error('❌ Error updating product:', error);
        return false;
    }
}

async function deleteProductFromFirebase(productId) {
    if (!db) return false;
    try {
        await db.collection('products').doc(productId).delete();
        console.log('✅ Product deleted from Firebase:', productId);
        return true;
    } catch (error) {
        console.error('❌ Error deleting product:', error);
        return false;
    }
}

// Real-time listeners
let ordersUnsubscribe = null;
let bookingsUnsubscribe = null;
let usersUnsubscribe = null;

function setupRealtimeListeners() {
    if (!db) return;
    
    if (ordersUnsubscribe) ordersUnsubscribe();
    if (bookingsUnsubscribe) bookingsUnsubscribe();
    if (usersUnsubscribe) usersUnsubscribe();
    
    ordersUnsubscribe = db.collection('orders').orderBy('createdAt', 'desc').onSnapshot((snapshot) => {
        const updatedOrders = [];
        snapshot.forEach(doc => {
            updatedOrders.push({ id: doc.id, ...doc.data() });
        });
        orders = updatedOrders;
        console.log('🔄 Orders updated via listener:', orders.length);
        
        const adminPage = document.getElementById('admin');
        if (adminPage && adminPage.classList.contains('active')) {
            const activeTab = document.querySelector('.admin-tab.active');
            if (activeTab && activeTab.id === 'orders-tab') loadAdminOrders();
            if (activeTab && activeTab.id === 'stats-tab') loadAdminStats();
        }
    }, (error) => console.error('Orders listener error:', error));
    
    bookingsUnsubscribe = db.collection('bookings').orderBy('date', 'desc').onSnapshot((snapshot) => {
        const updatedBookings = [];
        snapshot.forEach(doc => {
            updatedBookings.push({ id: doc.id, ...doc.data() });
        });
        bookings = updatedBookings;
        console.log('🔄 Bookings updated via listener:', bookings.length);
        
        const adminPage = document.getElementById('admin');
        if (adminPage && adminPage.classList.contains('active')) {
            const activeTab = document.querySelector('.admin-tab.active');
            if (activeTab && activeTab.id === 'bookings-tab') loadAdminBookings();
        }
    }, (error) => console.error('Bookings listener error:', error));
    
    usersUnsubscribe = db.collection('users').onSnapshot((snapshot) => {
        const updatedUsers = [];
        snapshot.forEach(doc => {
            updatedUsers.push({ id: doc.id, ...doc.data() });
        });
        users = updatedUsers;
        console.log('🔄 Users updated via listener:', users.length);
        
        const adminPage = document.getElementById('admin');
        if (adminPage && adminPage.classList.contains('active')) {
            const activeTab = document.querySelector('.admin-tab.active');
            if (activeTab && activeTab.id === 'users-tab') loadAdminUsers();
        }
    }, (error) => console.error('Users listener error:', error));
}

// ===== SCROLL HANDLER =====
function handleScroll() {
    if (!navigation) navigation = document.querySelector('.navigation');
    if (!navigation) return;
    const currentScrollY = window.scrollY;
    if (currentScrollY > lastScrollY && currentScrollY > 100) {
        navigation.style.transform = 'translateY(-100%)';
    } else {
        navigation.style.transform = 'translateY(0)';
    }
    lastScrollY = currentScrollY;
}

// Helper function to handle image errors
function handleImageError(img) {
    if (img.src !== FALLBACK_IMAGE) {
        img.src = FALLBACK_IMAGE;
    }
}

// ===== INITIALIZATION =====
async function initializeData() {
    console.log('=== INITIALIZING DATA ===');
    showNotification('Загрузка меню...', 'info');
    
    if (!db) {
        console.error('❌ Firebase не инициализирован!');
        showNotification('Ошибка подключения к базе данных', 'error');
        products = [...defaultProducts];
        displayPopularProducts();
        displayProducts();
        return;
    }
    
    const productsLoaded = await loadProductsFromFirebase();
    
    if (!productsLoaded || products.length === 0) {
        console.log('No products in Firebase, loading defaults...');
        products = [...defaultProducts];
        await syncProductsToFirebase();
        showNotification(`Меню загружено (${products.length} позиций)`, 'success');
    }
    
    await loadOrdersFromFirebase();
    await loadBookingsFromFirebase();
    await loadUsersFromFirebase();
    
    updateCartCount();
    displayPopularProducts();
    displayProducts();
    setupRealtimeListeners();
    
    console.log('✅ Initialization complete. Products:', products.length, 'Orders:', orders.length, 'Users:', users.length);
}

// ===== CART FUNCTIONS =====
function updateCartCount() {
    const count = cart.reduce((s, i) => s + i.quantity, 0);
    const el = document.getElementById('cart-count');
    if (el) { el.textContent = count; el.style.display = count > 0 ? 'flex' : 'none'; }
}

function addToCart(productId, qty = 1) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    const existing = cart.find(i => i.id === productId);
    if (existing) existing.quantity += qty;
    else cart.push({ id: product.id, name: product.name, price: product.price, image: product.image, quantity: qty });
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartCount();
    showNotification(`"${product.name}" добавлен в корзину`, 'success');
}

function removeFromCart(index) {
    if (confirm('Удалить товар из корзины?')) {
        cart.splice(index, 1);
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartCount();
        showCart();
        showNotification('Товар удалён', 'info');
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
        showNotification('Корзина очищена', 'info');
    }
}

function getCartTotal() {
    return cart.reduce((s, i) => s + (i.price * i.quantity), 0);
}

function showCart() {
    const container = document.getElementById('cart-items');
    const totalEl = document.getElementById('cart-total');
    if (!container) return;
    if (!cart.length) {
        container.innerHTML = '<div style="text-align:center; padding:40px;"><i class="fas fa-shopping-cart" style="font-size:48px; color:#ddd;"></i><p>Корзина пуста</p></div>';
        totalEl.textContent = '0₽';
    } else {
        let html = '';
        cart.forEach((item, idx) => {
            const imgUrl = item.image || FALLBACK_IMAGE;
            html += `<div class="cart-item">
                <div class="cart-item-image" style="background-image:url('${imgUrl}')"></div>
                <div style="flex:1;"><strong>${item.name}</strong><br>${formatPrice(item.price)} × ${item.quantity}</div>
                <div class="cart-item-controls">
                    <button class="quantity-btn" onclick="window.updateCartItem(${idx},${item.quantity-1})">-</button>
                    <span>${item.quantity}</span>
                    <button class="quantity-btn" onclick="window.updateCartItem(${idx},${item.quantity+1})">+</button>
                    <button class="remove-item" onclick="window.removeFromCart(${idx})"><i class="fas fa-trash"></i></button>
                </div>
            </div>`;
        });
        container.innerHTML = html;
        totalEl.textContent = formatPrice(getCartTotal());
    }
    document.getElementById('cart-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function showCheckoutForm() {
    if (!cart.length) { showNotification('Корзина пуста', 'error'); return; }
    let html = '';
    cart.forEach(item => {
        html += `<div style="display:flex; justify-content:space-between; margin-bottom:10px;"><span>${item.name} × ${item.quantity}</span><span>${formatPrice(item.price * item.quantity)}</span></div>`;
    });
    document.getElementById('checkout-items').innerHTML = html;
    document.getElementById('checkout-total').textContent = formatPrice(getCartTotal() + (selectedDelivery === 'delivery' ? 200 : 0));
    if (currentUser) {
        if (document.getElementById('order-name')) document.getElementById('order-name').value = currentUser.name || '';
        if (document.getElementById('order-phone')) document.getElementById('order-phone').value = currentUser.phone || '';
    }
    document.getElementById('checkout-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function selectDelivery(type) {
    selectedDelivery = type;
    document.querySelectorAll('.delivery-option').forEach(opt => opt.classList.toggle('selected', opt.dataset.type === type));
    const addressField = document.getElementById('address-field');
    if (type === 'delivery') { addressField.style.display = 'block'; document.getElementById('order-address').required = true; }
    else { addressField.style.display = 'none'; document.getElementById('order-address').required = false; }
    document.getElementById('checkout-total').textContent = formatPrice(getCartTotal() + (type === 'delivery' ? 200 : 0));
}

function changeQuantity(delta) {
    const el = document.getElementById('quantity-value');
    if (el) el.textContent = Math.max(1, parseInt(el.textContent) + delta);
}

// ===== DISPLAY PRODUCTS =====
function displayPopularProducts() {
    const container = document.getElementById('popular-products');
    if (!container) return;
    const popular = products.filter(p => p.isPopular).slice(0, 3);
    if (!popular.length) { container.innerHTML = '<p>Нет популярных товаров</p>'; return; }
    let html = '';
    popular.forEach(p => {
        const imgUrl = p.image || FALLBACK_IMAGE;
        html += `<div class="feature-card">
            <img src="${imgUrl}" class="feature-img" onerror="this.src='${FALLBACK_IMAGE}'">
            <h3><i class="fas fa-star"></i> ${p.name}</h3>
            <p>${p.description ? p.description.substring(0, 80) + '...' : 'Вкусный напиток'}</p>
            <div style="font-size:24px; font-weight:bold;">${formatPrice(p.price)}</div>
            <button class="btn-primary" onclick="addToCart('${p.id}')"><i class="fas fa-cart-plus"></i> В корзину</button>
        </div>`;
    });
    container.innerHTML = html;
}

function displayProducts(category = 'all', search = '') {
    const container = document.getElementById('menu-items');
    if (!container) return;
    let filtered = [...products];
    if (category !== 'all') filtered = filtered.filter(p => p.category === category);
    if (search) { const term = search.toLowerCase(); filtered = filtered.filter(p => p.name.toLowerCase().includes(term) || (p.description && p.description.toLowerCase().includes(term))); }
    if (!filtered.length) { container.innerHTML = '<div style="text-align:center; padding:60px;">Ничего не найдено</div>'; return; }
    let html = '';
    filtered.forEach(p => {
        const imgUrl = p.image || FALLBACK_IMAGE;
        html += `<div class="menu-item" onclick="openProductModalById('${p.id}')">
            <img src="${imgUrl}" class="menu-item-image" onerror="this.src='${FALLBACK_IMAGE}'">
            <div class="menu-item-name">${p.name}</div>
            <div class="price">${formatPrice(p.price)}</div>
            <button class="btn-primary" onclick="event.stopPropagation(); addToCart('${p.id}')"><i class="fas fa-cart-plus"></i> В корзину</button>
        </div>`;
    });
    container.innerHTML = html;
}

function openProductModalById(id) {
    const p = products.find(p => p.id === id);
    if (p) openProductModal(p);
}

function openProductModal(p) {
    currentProduct = p;
    const imgUrl = p.image || FALLBACK_IMAGE;
    document.getElementById('product-image').src = imgUrl;
    document.getElementById('product-image').onerror = function() { this.src = FALLBACK_IMAGE; };
    document.getElementById('product-name').textContent = p.name;
    document.getElementById('product-price').textContent = formatPrice(p.price);
    document.getElementById('product-description').textContent = p.description || 'Вкусный напиток из нашего меню';
    document.getElementById('quantity-value').textContent = '1';
    document.getElementById('product-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

// ===== AUTHENTICATION (простой, без Firebase Auth) =====
function updateAuthUI() {
    const loginLink = document.querySelector('[data-page="login"]');
    const profileLink = document.getElementById('profile-link');
    const adminLink = document.getElementById('admin-link');
    const userProfile = document.getElementById('user-profile');
    
    if (currentUser) {
        if (loginLink) { loginLink.innerHTML = '<i class="fas fa-sign-out-alt"></i> Выход'; loginLink.setAttribute('data-page', 'logout'); }
        if (profileLink) profileLink.style.display = 'flex';
        if (adminLink) adminLink.style.display = currentUser.email === 'admin@cozy.ru' ? 'flex' : 'none';
        if (userProfile) userProfile.style.display = 'flex';
        const userEmailEl = document.getElementById('user-email');
        const userRoleEl = document.getElementById('user-role');
        if (userEmailEl) userEmailEl.textContent = currentUser.email;
        if (userRoleEl) userRoleEl.textContent = currentUser.role === 'admin' ? 'Админ' : 'Клиент';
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
    
    if (!email || !password) { 
        showNotification('Заполните все поля', 'error'); 
        return; 
    }
    if (!validateEmail(email)) { 
        showNotification('Некорректный email', 'error'); 
        return; 
    }
    
    if (!db) {
        showNotification('Ошибка подключения к базе данных', 'error');
        return;
    }
    
    // Проверяем админа
    if (email === 'admin@cozy.ru' && password === 'admin123') {
        currentUser = { 
            email: email, 
            role: 'admin', 
            name: 'Администратор' 
        };
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        updateAuthUI();
        showNotification('Вход выполнен успешно!', 'success');
        showPage('home');
        document.getElementById('login-email').value = '';
        document.getElementById('login-password').value = '';
        return;
    }
    
    // Ищем пользователя в Firestore
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
        currentUser = existingUser;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        updateAuthUI();
        showNotification('Вход выполнен успешно!', 'success');
        showPage('home');
        document.getElementById('login-email').value = '';
        document.getElementById('login-password').value = '';
    } else {
        showNotification('Пользователь не найден. Зарегистрируйтесь сначала.', 'error');
    }
}

async function registerUser() {
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value.trim();
    const name = document.getElementById('register-name').value.trim();
    const phone = document.getElementById('register-phone').value.trim();
    
    if (!email || !password || !name || !phone) { 
        showNotification('Заполните все поля', 'error'); 
        return; 
    }
    if (!validateEmail(email)) { 
        showNotification('Некорректный email', 'error'); 
        return; 
    }
    if (password.length < 6) { 
        showNotification('Пароль минимум 6 символов', 'error'); 
        return; 
    }
    if (!validatePhone(phone)) { 
        showNotification('Некорректный телефон', 'error'); 
        return; 
    }
    
    if (!db) {
        showNotification('Ошибка подключения к базе данных', 'error');
        return;
    }
    
    // Проверяем, существует ли пользователь
    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
        showNotification('Пользователь с таким email уже существует', 'error');
        return;
    }
    
    const newUser = { 
        email: email, 
        name: name, 
        phone: phone, 
        role: 'user', 
        createdAt: new Date().toISOString()
    };
    
    const saved = await addUserToFirebase(newUser);
    
    if (saved) {
        showNotification('Регистрация успешна! Теперь войдите в аккаунт.', 'success');
        
        // Очищаем форму регистрации
        document.getElementById('register-email').value = '';
        document.getElementById('register-password').value = '';
        document.getElementById('register-name').value = '';
        document.getElementById('register-phone').value = '';
        
        // Переключаем на форму входа
        document.getElementById('register-form').style.display = 'none';
        document.getElementById('login-form').style.display = 'block';
        
        // Автоматически заполняем email в форме входа
        document.getElementById('login-email').value = email;
        document.getElementById('login-password').value = '';
        
        // Обновляем список пользователей в админке
        if (document.getElementById('admin')?.classList.contains('active')) {
            setTimeout(() => loadAdminUsers(), 500);
        }
    } else {
        showNotification('Ошибка при регистрации. Попробуйте еще раз.', 'error');
    }
}

function logoutUser() {
    if (confirm('Выйти из аккаунта?')) {
        currentUser = null;
        localStorage.removeItem('currentUser');
        updateAuthUI();
        showNotification('Вы вышли из аккаунта', 'info');
        showPage('home');
    }
}

// ===== PROFILE =====
function loadUserProfile() {
    if (!currentUser) { showPage('login'); return; }
    const profileNameEl = document.getElementById('profile-name');
    const profileEmailEl = document.getElementById('profile-email');
    const profileRoleEl = document.getElementById('profile-role');
    
    if (profileNameEl) profileNameEl.textContent = currentUser.name || 'Не указано';
    if (profileEmailEl) profileEmailEl.textContent = currentUser.email;
    if (profileRoleEl) profileRoleEl.textContent = currentUser.role === 'admin' ? 'Администратор' : 'Клиент';
    
    const userOrders = orders.filter(o => o.customer?.email === currentUser.email);
    const userBookings = bookings.filter(b => b.customer?.email === currentUser.email);
    
    displayUserOrders(userOrders);
    displayUserBookings(userBookings);
}

function displayUserOrders(ordersList) {
    const container = document.getElementById('profile-orders');
    if (!container) return;
    if (!ordersList.length) { container.innerHTML = '<div style="text-align:center; padding:20px;">У вас пока нет заказов</div>'; return; }
    let html = '';
    ordersList.slice().reverse().forEach(o => {
        html += `<div class="profile-order-card">
            <div><strong>Заказ #${o.id?.slice(0,6)}</strong></div>
            <div>${new Date(o.createdAt).toLocaleDateString()} • ${formatPrice(o.total)}</div>
            <div><span style="background:#cce5ff; padding:2px 8px; border-radius:10px;">${getStatusText(o.status)}</span></div>
        </div>`;
    });
    container.innerHTML = html;
}

function displayUserBookings(bookingsList) {
    const container = document.getElementById('profile-bookings');
    if (!container) return;
    if (!bookingsList.length) { container.innerHTML = '<div style="text-align:center; padding:20px;">У вас пока нет бронирований</div>'; return; }
    let html = '';
    bookingsList.slice().reverse().forEach(b => {
        html += `<div class="profile-order-card">
            <div><strong>${b.date} в ${b.time}</strong></div>
            <div>Стол ${b.table} • ${b.guests} чел.</div>
        </div>`;
    });
    container.innerHTML = html;
}

// ===== ADMIN PANEL =====
function loadAdminPanel() {
    if (!currentUser || currentUser.email !== 'admin@cozy.ru') { 
        showNotification('Доступ только для администратора', 'error');
        showPage('home'); 
        return; 
    }
    const adminUserEmailEl = document.getElementById('admin-user-email');
    if (adminUserEmailEl) {
        adminUserEmailEl.innerHTML = `<i class="fas fa-user-circle"></i> ${currentUser.email} <span style="background:#28a745; color:white; padding:2px 8px; border-radius:10px;">Админ</span>`;
    }
    loadAdminStats();
    loadAdminProducts();
    loadAdminOrders();
    loadAdminBookings();
    loadAdminUsers();
}

function switchAdminTab(tab) {
    document.querySelectorAll('.admin-nav-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tab));
    document.querySelectorAll('.admin-tab').forEach(t => t.classList.toggle('active', t.id === `${tab}-tab`));
    
    if (tab === 'stats') loadAdminStats();
    if (tab === 'products') loadAdminProducts();
    if (tab === 'orders') loadAdminOrders();
    if (tab === 'bookings') loadAdminBookings();
    if (tab === 'users') loadAdminUsers();
}

function loadAdminStats() {
    const totalOrdersEl = document.getElementById('total-orders');
    const totalRevenueEl = document.getElementById('total-revenue');
    const totalProductsEl = document.getElementById('total-products');
    const pendingOrdersEl = document.getElementById('pending-orders');
    const todayBookingsEl = document.getElementById('today-bookings');
    
    if (totalOrdersEl) totalOrdersEl.textContent = orders.length;
    if (totalRevenueEl) totalRevenueEl.textContent = formatPrice(orders.reduce((s, o) => s + (o.total || 0), 0));
    if (totalProductsEl) totalProductsEl.textContent = products.length;
    if (pendingOrdersEl) pendingOrdersEl.textContent = orders.filter(o => o.status === 'new').length;
    if (todayBookingsEl) todayBookingsEl.textContent = bookings.filter(b => b.date === new Date().toISOString().split('T')[0]).length;
    
    const recent = document.getElementById('recent-orders');
    if (recent) {
        const lastOrders = orders.slice(-5).reverse();
        if (!lastOrders.length) recent.innerHTML = '<p>Нет заказов</p>';
        else {
            let html = '';
            lastOrders.forEach(o => {
                html += `<div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid #ddd; flex-wrap:wrap; gap:10px;">
                    <span><strong>#${o.id?.slice(0,6)}</strong></span>
                    <span>${o.customer?.name || 'Неизвестно'}</span>
                    <span>${formatPrice(o.total || 0)}</span>
                    <span><span style="background:${getStatusColor(o.status)}; color:white; padding:2px 8px; border-radius:10px;">${getStatusText(o.status)}</span></span>
                    <button class="btn-primary" style="padding:5px 10px;" onclick="viewOrder('${o.id}')">Детали</button>
                </div>`;
            });
            recent.innerHTML = html;
        }
    }
}

function loadAdminProducts() {
    const container = document.getElementById('admin-products');
    if (!container) return;
    if (!products.length) { container.innerHTML = '<p>Нет товаров</p>'; return; }
    let html = '';
    products.forEach(p => {
        const imgUrl = p.image || FALLBACK_IMAGE;
        html += `<div class="service-admin-card">
            <div style="display:flex; align-items:center; gap:10px;">
                <img src="${imgUrl}" style="width:50px; height:50px; border-radius:8px; object-fit:cover;" onerror="this.src='${FALLBACK_IMAGE}'">
                <div><strong>${p.name}</strong><br>${formatPrice(p.price)} • ${p.category}</div>
            </div>
            <div>
                <button class="btn-primary" style="padding:5px 10px; margin-right:5px;" onclick="editProduct('${p.id}')"><i class="fas fa-edit"></i></button>
                <button class="btn-primary" style="padding:5px 10px; background:#e74c3c;" onclick="deleteProduct('${p.id}')"><i class="fas fa-trash"></i></button>
            </div>
        </div>`;
    });
    container.innerHTML = html;
}

async function loadAdminOrders() {
    const container = document.getElementById('all-orders');
    if (!container) return;
    
    await loadOrdersFromFirebase();
    
    const filter = document.getElementById('order-filter')?.value || 'all';
    let filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter);
    
    if (!filtered.length) { 
        container.innerHTML = '<div style="padding:20px; text-align:center;">Нет заказов</div>'; 
        return; 
    }
    
    let html = '';
    filtered.forEach(o => {
        html += `<div style="display:flex; justify-content:space-between; align-items:center; padding:15px; background:#f9f9f9; border-radius:10px; margin-bottom:10px; flex-wrap:wrap; gap:10px;">
            <div><strong>#${o.id?.slice(0,8)}</strong><br><small>${new Date(o.createdAt).toLocaleString()}</small></div>
            <div><i class="fas fa-user"></i> ${o.customer?.name || 'Неизвестно'}</div>
            <div><i class="fas fa-phone"></i> ${o.customer?.phone || 'Нет'}</div>
            <div><i class="fas fa-ruble-sign"></i> ${formatPrice(o.total || 0)}</div>
            <div><span style="background:${getStatusColor(o.status)}; color:white; padding:4px 12px; border-radius:20px;">${getStatusText(o.status)}</span></div>
            <div>
                <button class="btn-primary" style="padding:5px 12px;" onclick="viewOrder('${o.id}')"><i class="fas fa-eye"></i> Детали</button>
                <button class="btn-primary" style="padding:5px 12px; background:#e74c3c; margin-left:5px;" onclick="deleteOrder('${o.id}')"><i class="fas fa-trash"></i></button>
            </div>
        </div>`;
    });
    container.innerHTML = html;
}

async function deleteOrder(orderId) {
    if (confirm('Удалить этот заказ?')) {
        await deleteOrderFromFirebase(orderId);
        showNotification('Заказ удален', 'success');
        loadAdminOrders();
        loadAdminStats();
    }
}

function getStatusColor(status) {
    const colors = { 'new': '#3498db', 'processing': '#f39c12', 'completed': '#27ae60', 'cancelled': '#e74c3c' };
    return colors[status] || '#95a5a6';
}

function getStatusText(status) {
    const map = { 'new': 'Новый', 'processing': 'В обработке', 'completed': 'Завершён', 'cancelled': 'Отменён' };
    return map[status] || status;
}

async function loadAdminBookings() {
    const container = document.getElementById('all-bookings');
    if (!container) return;
    
    await loadBookingsFromFirebase();
    
    const filter = document.getElementById('booking-filter')?.value || 'all';
    let filtered = [...bookings];
    const today = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const weekLater = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    
    if (filter === 'today') filtered = bookings.filter(b => b.date === today);
    else if (filter === 'tomorrow') filtered = bookings.filter(b => b.date === tomorrow);
    else if (filter === 'week') filtered = bookings.filter(b => b.date <= weekLater && b.date >= today);
    
    if (!filtered.length) { container.innerHTML = '<div style="padding:20px; text-align:center;">Нет бронирований</div>'; return; }
    
    let html = '';
    filtered.forEach(b => {
        html += `<div style="display:flex; justify-content:space-between; align-items:center; padding:15px; background:#f9f9f9; border-radius:10px; margin-bottom:10px; flex-wrap:wrap; gap:10px;">
            <div><strong>${b.customer?.name || 'Неизвестно'}</strong></div>
            <div><i class="fas fa-calendar"></i> ${b.date}</div>
            <div><i class="fas fa-clock"></i> ${b.time}</div>
            <div><i class="fas fa-chair"></i> Стол ${b.table}</div>
            <div><i class="fas fa-users"></i> ${b.guests} чел.</div>
            <div><span style="background:#27ae60; color:white; padding:4px 12px; border-radius:20px;">${b.status || 'Подтверждено'}</span></div>
        </div>`;
    });
    container.innerHTML = html;
}

async function loadAdminUsers() {
    const container = document.getElementById('admin-users');
    if (!container) return;
    
    if (!db) {
        console.error('❌ Firestore не инициализирован');
        container.innerHTML = '<div style="padding:20px; text-align:center; color:red;">Ошибка подключения к БД</div>';
        return;
    }
    
    showNotification('Загрузка пользователей...', 'info');
    
    try {
        const snapshot = await db.collection('users').get();
        
        if (snapshot.empty) {
            console.log('Нет пользователей в коллекции users');
            container.innerHTML = '<div style="padding:20px; text-align:center;">Нет зарегистрированных пользователей</div>';
            return;
        }
        
        users = [];
        snapshot.forEach(doc => {
            users.push({ id: doc.id, ...doc.data() });
        });
        
        console.log('✅ Загружено пользователей из Firestore:', users.length);
        
        let html = '<div style="display: flex; flex-direction: column; gap: 15px;">';
        
        users.forEach(user => {
            html += `
                <div style="padding:15px; background:#f0f0f0; border-radius:10px; border-left: 4px solid #27ae60;">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
                        <div>
                            <h4 style="margin: 0 0 5px 0;"><i class="fas fa-user-circle"></i> ${user.name || 'Без имени'}</h4>
                            <p style="margin: 5px 0;"><i class="fas fa-envelope"></i> Email: ${user.email}</p>
                            <p style="margin: 5px 0;"><i class="fas fa-phone"></i> Телефон: ${user.phone || 'Не указан'}</p>
                            <p style="margin: 5px 0;"><i class="fas fa-tag"></i> Роль: ${user.role === 'admin' ? 'Администратор' : 'Клиент'}</p>
                            <p style="margin: 5px 0;"><i class="fas fa-calendar"></i> Зарегистрирован: ${user.createdAt ? new Date(user.createdAt).toLocaleString() : 'Неизвестно'}</p>
                        </div>
                        <div>
                            <button class="btn-primary" style="padding:5px 10px; background:#e74c3c;" onclick="deleteUser('${user.email}')">
                                <i class="fas fa-trash"></i> Удалить
                            </button>
                        </div>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        html += `<div style="margin-top: 20px; padding: 10px; background: #e8f5e9; border-radius: 10px; text-align: center;">
            <strong>Всего пользователей: ${users.length}</strong>
        </div>`;
        
        container.innerHTML = html;
        
    } catch (error) {
        console.error('❌ Ошибка загрузки пользователей:', error);
        container.innerHTML = '<div style="padding:20px; text-align:center; color:red;">Ошибка загрузки пользователей: ' + error.message + '</div>';
    }
}

async function deleteUser(email) {
    if (!confirm('Удалить этого пользователя? Это действие нельзя отменить.')) return;
    
    if (!db) {
        showNotification('Ошибка подключения к базе данных', 'error');
        return;
    }
    
    showNotification('Удаление пользователя...', 'info');
    
    try {
        await db.collection('users').doc(email).delete();
        console.log('✅ Пользователь удален из Firestore:', email);
        
        await loadAdminUsers();
        await loadUsersFromFirebase();
        
        showNotification('Пользователь удален', 'success');
    } catch (error) {
        console.error('❌ Ошибка удаления:', error);
        showNotification('Ошибка удаления: ' + error.message, 'error');
    }
}

function openProductAdminModal() {
    editingProductId = null;
    document.getElementById('modal-title').textContent = 'Добавить позицию';
    document.getElementById('modal-name').value = '';
    document.getElementById('modal-price').value = '';
    document.getElementById('modal-description').value = '';
    document.getElementById('modal-category').value = 'coffee';
    document.getElementById('modal-image').value = '';
    document.getElementById('modal-popular').checked = false;
    document.getElementById('product-admin-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function editProduct(id) {
    const p = products.find(p => p.id === id);
    if (!p) return;
    editingProductId = id;
    document.getElementById('modal-title').textContent = 'Редактировать позицию';
    document.getElementById('modal-name').value = p.name;
    document.getElementById('modal-price').value = p.price;
    document.getElementById('modal-description').value = p.description || '';
    document.getElementById('modal-category').value = p.category;
    document.getElementById('modal-image').value = p.image || '';
    document.getElementById('modal-popular').checked = p.isPopular || false;
    document.getElementById('product-admin-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

async function saveProduct() {
    const name = document.getElementById('modal-name').value.trim();
    const price = parseFloat(document.getElementById('modal-price').value);
    const desc = document.getElementById('modal-description').value.trim();
    const cat = document.getElementById('modal-category').value;
    let img = document.getElementById('modal-image').value.trim();
    const popular = document.getElementById('modal-popular').checked;
    
    if (!name || !price) { showNotification('Заполните обязательные поля', 'error'); return; }
    if (!img) img = FALLBACK_IMAGE;
    
    if (editingProductId) {
        const idx = products.findIndex(p => p.id === editingProductId);
        if (idx !== -1) {
            products[idx] = { ...products[idx], name, price, description: desc, category: cat, image: img, isPopular: popular };
            await updateProductInFirebase(products[idx]);
        }
    } else {
        const newId = (products.length ? Math.max(...products.map(p => parseInt(p.id) || 0)) + 1 : 1).toString();
        const newProduct = { id: newId, name, price, description: desc, category: cat, image: img, isPopular: popular, createdAt: new Date().toISOString() };
        products.push(newProduct);
        await addProductToFirebase(newProduct);
    }
    showNotification('Сохранено', 'success');
    loadAdminProducts();
    displayProducts();
    displayPopularProducts();
    closeModal();
}

async function deleteProduct(id) {
    if (confirm('Удалить товар?')) {
        products = products.filter(p => p.id !== id);
        await deleteProductFromFirebase(id);
        showNotification('Удалено', 'info');
        loadAdminProducts();
        displayProducts();
        displayPopularProducts();
    }
}

function viewOrder(id) {
    const order = orders.find(o => o.id === id);
    if (!order) return;
    editingOrderId = id;
    const modalOrderNumber = document.getElementById('modal-order-number');
    const modalCustomerName = document.getElementById('modal-customer-name');
    const modalCustomerPhone = document.getElementById('modal-customer-phone');
    const modalOrderItems = document.getElementById('modal-order-items');
    const modalOrderTotal = document.getElementById('modal-order-total');
    const orderStatus = document.getElementById('order-status');
    
    if (modalOrderNumber) modalOrderNumber.textContent = id.slice(0, 8);
    if (modalCustomerName) modalCustomerName.textContent = order.customer?.name || 'Неизвестно';
    if (modalCustomerPhone) modalCustomerPhone.textContent = order.customer?.phone || 'Не указан';
    
    let itemsHtml = '';
    if (order.items?.length) {
        itemsHtml = '<table style="width:100%; border-collapse:collapse;">';
        order.items.forEach(i => {
            itemsHtml += `<tr style="border-bottom:1px solid #ddd;">
                <td style="padding:8px;">${i.name}</td>
                <td style="padding:8px;">× ${i.quantity}</td>
                <td style="padding:8px; text-align:right;">${formatPrice(i.price * i.quantity)}</td>
            </tr>`;
        });
        itemsHtml += '</table>';
    } else {
        itemsHtml = '<div>Нет товаров</div>';
    }
    if (modalOrderItems) modalOrderItems.innerHTML = itemsHtml;
    if (modalOrderTotal) modalOrderTotal.textContent = formatPrice(order.total || 0);
    if (orderStatus) orderStatus.value = order.status || 'new';
    document.getElementById('order-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

async function saveOrderStatus() {
    const status = document.getElementById('order-status').value;
    const order = orders.find(o => o.id === editingOrderId);
    if (order) {
        await updateOrderInFirebase(editingOrderId, { status });
        showNotification('Статус обновлён', 'success');
        loadAdminStats();
        loadAdminOrders();
        closeModal();
    }
}

// ===== SUBMIT ORDER =====
async function submitOrder(e) {
    e.preventDefault();
    
    const name = document.getElementById('order-name').value.trim();
    const phone = document.getElementById('order-phone').value.trim();
    const address = document.getElementById('order-address').value.trim();
    
    if (!name || !phone) { 
        showNotification('Заполните имя и телефон', 'error'); 
        return; 
    }
    if (!validatePhone(phone)) { 
        showNotification('Некорректный телефон', 'error'); 
        return; 
    }
    if (selectedDelivery === 'delivery' && !address) { 
        showNotification('Укажите адрес', 'error'); 
        return; 
    }
    if (!cart.length) { 
        showNotification('Корзина пуста', 'error'); 
        closeModal(); 
        return; 
    }
    
    showNotification('Оформление заказа...', 'info');
    
    const order = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 4),
        customer: { 
            name: name, 
            phone: phone, 
            email: currentUser?.email || 'guest'
        },
        delivery: selectedDelivery,
        address: selectedDelivery === 'delivery' ? address : null,
        items: [...cart],
        total: getCartTotal() + (selectedDelivery === 'delivery' ? 200 : 0),
        status: 'new',
        createdAt: new Date().toISOString()
    };
    
    console.log('Submitting order to Firebase:', order);
    
    const success = await addOrderToFirebase(order);
    
    if (success) {
        cart = [];
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartCount();
        closeModal();
        
        const confirmModal = document.getElementById('confirmation-modal');
        if (confirmModal) {
            const confirmTitle = document.getElementById('confirmation-title');
            const confirmText = document.getElementById('confirmation-text');
            if (confirmTitle) confirmTitle.innerHTML = '<i class="fas fa-check-circle"></i> Заказ оформлен!';
            if (confirmText) confirmText.innerHTML = `Спасибо, ${name}!<br>Мы свяжемся с вами по телефону ${phone}.<br>Номер заказа: ${order.id.slice(-6)}`;
            confirmModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
        showNotification('Заказ оформлен!', 'success');
    } else {
        showNotification('Ошибка при оформлении заказа. Попробуйте еще раз.', 'error');
    }
}

// ===== BOOKING =====
function showBookingForm() {
    generateTimeSlots();
    generateTables();
    resetBookingSelection();
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateInput = document.getElementById('booking-date');
    if (dateInput) {
        dateInput.min = today.toISOString().split('T')[0];
        dateInput.value = tomorrow.toISOString().split('T')[0];
    }
    if (currentUser) {
        const bookingName = document.getElementById('booking-name');
        const bookingPhone = document.getElementById('booking-phone');
        if (bookingName) bookingName.value = currentUser.name || '';
        if (bookingPhone) bookingPhone.value = currentUser.phone || '';
    }
    document.getElementById('booking-modal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function generateTimeSlots() {
    const container = document.getElementById('time-slots');
    if (!container) return;
    container.innerHTML = '';
    for (let h = 10; h <= 22; h++) {
        for (let m of [0, 30]) {
            const time = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
            const slot = document.createElement('div');
            slot.className = 'time-slot';
            slot.textContent = time;
            slot.onclick = () => selectTime(time);
            container.appendChild(slot);
        }
    }
}

function generateTables() {
    const container = document.getElementById('tables-grid');
    if (!container) return;
    container.innerHTML = '';
    for (let i = 1; i <= 12; i++) {
        const table = document.createElement('div');
        table.className = 'table-item';
        table.dataset.table = i;
        table.innerHTML = `<div>Стол ${i}</div><div style="font-size:12px;">${i <= 4 ? 'VIP' : 'Обычный'}</div>`;
        table.onclick = () => selectTable(i);
        container.appendChild(table);
    }
}

function selectTime(time) {
    selectedTime = time;
    document.querySelectorAll('.time-slot').forEach(s => s.classList.toggle('selected', s.textContent === time));
}

function selectTable(table) {
    selectedTable = table;
    document.querySelectorAll('.table-item').forEach(t => t.classList.toggle('selected', parseInt(t.dataset.table) === table));
}

function resetBookingSelection() {
    selectedTable = null;
    selectedTime = null;
    document.querySelectorAll('.time-slot.selected, .table-item.selected').forEach(el => el.classList.remove('selected'));
}

async function submitBooking(e) {
    e.preventDefault();
    const name = document.getElementById('booking-name').value.trim();
    const phone = document.getElementById('booking-phone').value.trim();
    const date = document.getElementById('booking-date').value;
    const guests = document.getElementById('booking-guests').value;
    
    if (!name || !phone || !date) { 
        showNotification('Заполните имя, телефон и дату', 'error'); 
        return; 
    }
    if (!validatePhone(phone)) { 
        showNotification('Некорректный телефон', 'error'); 
        return; 
    }
    if (!selectedTable) { 
        showNotification('Выберите столик', 'error'); 
        return; 
    }
    if (!selectedTime) { 
        showNotification('Выберите время', 'error'); 
        return; 
    }
    
    const booking = {
        id: Date.now().toString(),
        customer: { name, phone, email: currentUser?.email || 'guest' },
        date,
        time: selectedTime,
        table: selectedTable,
        guests: parseInt(guests),
        status: 'confirmed',
        createdAt: new Date().toISOString()
    };
    
    await addBookingToFirebase(booking);
    
    showNotification('Столик забронирован!', 'success');
    closeModal();
    
    setTimeout(() => {
        const confirmModal = document.getElementById('confirmation-modal');
        if (confirmModal) {
            const confirmTitle = document.getElementById('confirmation-title');
            const confirmText = document.getElementById('confirmation-text');
            if (confirmTitle) confirmTitle.innerHTML = '<i class="fas fa-check-circle"></i> Столик забронирован!';
            if (confirmText) confirmText.innerHTML = `Ждем вас ${date} в ${selectedTime}<br>Стол №${selectedTable}`;
            confirmModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }, 300);
    resetBookingSelection();
}

// ===== NAVIGATION =====
function showPage(pageId) {
    if (pageId === 'admin' && (!currentUser || currentUser.email !== 'admin@cozy.ru')) { 
        showNotification('Доступ только для администратора', 'error'); 
        showPage('login'); 
        return; 
    }
    if (pageId === 'profile' && !currentUser) { 
        showNotification('Необходимо войти', 'error'); 
        showPage('login'); 
        return; 
    }
    if (pageId === 'logout') { 
        logoutUser(); 
        return; 
    }
    
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const target = document.getElementById(pageId);
    if (target) target.classList.add('active');
    const activeLink = document.querySelector(`.nav-link[data-page="${pageId}"]`);
    if (activeLink) activeLink.classList.add('active');
    
    if (pageId === 'profile') loadUserProfile();
    if (pageId === 'admin') loadAdminPanel();
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const navLinks = document.querySelector('.nav-links');
    if (navLinks) navLinks.classList.remove('active');
}

// ===== EVENT LISTENERS =====
function setupEventListeners() {
    window.addEventListener('scroll', handleScroll);
    
    document.querySelectorAll('[data-page]').forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            const page = el.getAttribute('data-page');
            showPage(page);
        });
    });
    
    const menuToggle = document.getElementById('menu-toggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', () => {
            const navLinks = document.querySelector('.nav-links');
            if (navLinks) navLinks.classList.toggle('active');
        });
    }
    
    const cartButton = document.getElementById('cart-button');
    if (cartButton) cartButton.addEventListener('click', showCart);
    
    let searchTimeout;
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                const cat = document.querySelector('.filter-btn.active')?.dataset.category || 'all';
                displayProducts(cat, this.value);
            }, 300);
        });
    }
    
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const searchVal = document.getElementById('search-input')?.value || '';
            displayProducts(this.dataset.category, searchVal);
        });
    });
    
    document.querySelectorAll('.modal-close').forEach(btn => btn.addEventListener('click', closeModal));
    document.querySelectorAll('.modal').forEach(modal => modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); }));
    
    const quantityMinus = document.getElementById('quantity-minus');
    const quantityPlus = document.getElementById('quantity-plus');
    if (quantityMinus) quantityMinus.addEventListener('click', () => changeQuantity(-1));
    if (quantityPlus) quantityPlus.addEventListener('click', () => changeQuantity(1));
    
    const addToCartBtn = document.getElementById('add-to-cart-btn');
    if (addToCartBtn) {
        addToCartBtn.addEventListener('click', () => {
            if (currentProduct) {
                const qtyEl = document.getElementById('quantity-value');
                const qty = qtyEl ? parseInt(qtyEl.textContent) : 1;
                addToCart(currentProduct.id, qty);
            }
            closeModal();
        });
    }
    
    const clearCartBtn = document.getElementById('clear-cart-btn');
    if (clearCartBtn) clearCartBtn.addEventListener('click', clearCart);
    
    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) checkoutBtn.addEventListener('click', showCheckoutForm);
    
    const checkoutForm = document.getElementById('checkout-form');
    if (checkoutForm) checkoutForm.addEventListener('submit', submitOrder);
    
    const cancelCheckout = document.getElementById('cancel-checkout');
    if (cancelCheckout) cancelCheckout.addEventListener('click', closeModal);
    
    const showBookingModalBtn = document.getElementById('show-booking-modal-btn');
    if (showBookingModalBtn) showBookingModalBtn.addEventListener('click', showBookingForm);
    
    const bookingForm = document.getElementById('booking-form');
    if (bookingForm) bookingForm.addEventListener('submit', submitBooking);
    
    const cancelBooking = document.getElementById('cancel-booking');
    if (cancelBooking) cancelBooking.addEventListener('click', closeModal);
    
    const confirmationOkBtn = document.getElementById('confirmation-ok-btn');
    if (confirmationOkBtn) confirmationOkBtn.addEventListener('click', closeModal);
    
    const profileLogout = document.getElementById('profile-logout');
    if (profileLogout) profileLogout.addEventListener('click', logoutUser);
    
    const adminLogoutBtn = document.getElementById('admin-logout-btn');
    if (adminLogoutBtn) adminLogoutBtn.addEventListener('click', logoutUser);
    
    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) loginBtn.addEventListener('click', loginUser);
    
    const registerBtn = document.getElementById('register-btn');
    if (registerBtn) registerBtn.addEventListener('click', registerUser);
    
    const switchToRegister = document.getElementById('switch-to-register');
    if (switchToRegister) {
        switchToRegister.addEventListener('click', (e) => {
            e.preventDefault();
            const loginForm = document.getElementById('login-form');
            const registerForm = document.getElementById('register-form');
            if (loginForm) loginForm.style.display = 'none';
            if (registerForm) registerForm.style.display = 'block';
        });
    }
    
    const switchToLogin = document.getElementById('switch-to-login');
    if (switchToLogin) {
        switchToLogin.addEventListener('click', (e) => {
            e.preventDefault();
            const registerForm = document.getElementById('register-form');
            const loginForm = document.getElementById('login-form');
            if (registerForm) registerForm.style.display = 'none';
            if (loginForm) loginForm.style.display = 'block';
        });
    }
    
    document.querySelectorAll('.admin-nav-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            switchAdminTab(this.dataset.tab);
        });
    });
    
    const addProductBtn = document.getElementById('add-product-btn');
    if (addProductBtn) addProductBtn.addEventListener('click', openProductAdminModal);
    
    const cancelProduct = document.getElementById('cancel-product');
    if (cancelProduct) cancelProduct.addEventListener('click', closeModal);
    
    const closeProductModal = document.getElementById('close-product-modal');
    if (closeProductModal) closeProductModal.addEventListener('click', closeModal);
    
    const productForm = document.getElementById('product-form');
    if (productForm) productForm.addEventListener('submit', (e) => { e.preventDefault(); saveProduct(); });
    
    const saveOrderStatusBtn = document.getElementById('save-order-status');
    if (saveOrderStatusBtn) saveOrderStatusBtn.addEventListener('click', saveOrderStatus);
    
    const closeOrderModal = document.getElementById('close-order-modal');
    if (closeOrderModal) closeOrderModal.addEventListener('click', closeModal);
    
    const orderFilter = document.getElementById('order-filter');
    if (orderFilter) orderFilter.addEventListener('change', () => loadAdminOrders());
    
    const bookingFilter = document.getElementById('booking-filter');
    if (bookingFilter) bookingFilter.addEventListener('change', () => loadAdminBookings());
    
    document.querySelectorAll('.delivery-option').forEach(opt => {
        opt.addEventListener('click', () => selectDelivery(opt.dataset.type));
    });
    
    ['order-phone', 'booking-phone', 'register-phone'].forEach(id => {
        const input = document.getElementById(id);
        if (input) input.addEventListener('input', function() { formatPhoneNumber(this); });
    });
}

// ===== DOM CONTENT LOADED =====
document.addEventListener('DOMContentLoaded', () => {
    const currentYearEl = document.getElementById('current-year');
    if (currentYearEl) currentYearEl.textContent = new Date().getFullYear();
    navigation = document.querySelector('.navigation');
    initializeData();
    setupEventListeners();
    updateAuthUI();
    
    setTimeout(() => {
        const preloader = document.getElementById('preloader');
        if (preloader) { preloader.style.opacity = '0'; setTimeout(() => preloader.remove(), 500); }
    }, 800);
});

// Global exports for onclick
window.addToCart = addToCart;
window.removeFromCart = removeFromCart;
window.updateCartItem = updateCartItem;
window.clearCart = clearCart;
window.showCart = showCart;
window.openProductModalById = openProductModalById;
window.viewOrder = viewOrder;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.deleteOrder = deleteOrder;
window.closeModal = closeModal;
window.deleteUser = deleteUser;