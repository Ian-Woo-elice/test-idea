/**
 * Finance Tracker - Premium Smart Real-Time Finance Tracker Core Logic (Firebase Sync & Auth)
 */

// --- Firebase Config & Initialization ---
const firebaseConfig = {
  apiKey: "AIzaSyDFWYGVgvWWGbJF3_xT9QzTLzyTVijHtVE",
  authDomain: "finance-tracker-77560.firebaseapp.com",
  projectId: "finance-tracker-77560",
  storageBucket: "finance-tracker-77560.firebasestorage.app",
  messagingSenderId: "856991851555",
  appId: "1:856991851555:web:cf231826745ba6b34d3d96"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

// Firestore reference for user states (assigned dynamically on authentication)
let userDocRef = null;
let currentUser = null;

// Default initial state structure
const defaultState = {
    transactions: [],
    categories: [
        { id: 'cat-1', name: '식비', color: '#ff9500', group: 'variable' },
        { id: 'cat-2', name: '교통', color: '#007aff', group: 'variable' },
        { id: 'cat-3', name: '쇼핑', color: '#ff3b30', group: 'variable' },
        { id: 'cat-4', name: '급여', color: '#34c759', group: 'income' },
        { id: 'cat-5', name: '저축', color: '#5856d6', group: 'saving' },
        { id: 'cat-6', name: '월세', color: '#af52de', group: 'fixed' },
        { id: 'cat-7', name: '통신비', color: '#5ac8fa', group: 'fixed' }
    ],
    investments: [],   // Array of { id, name, avgPrice, qty, currentPrice }
    subscriptions: [], // Array of { id, name, cost, payDay }
    budget: 0,
    theme: 'dark'
};

// State variable to track which investment is being edited
let state = JSON.parse(JSON.stringify(defaultState));
let editingInvestmentId = null;

// --- DOM Elements ---
const elements = {
    // Screens & Tab items
    screens: document.querySelectorAll('.app-screen'),
    tabItems: document.querySelectorAll('.tab-item'),
    
    // Status Bar & Theme
    statusTime: document.getElementById('statusTime'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    themeIcon: document.getElementById('themeIcon'),
    
    // Elegant Float Toast (Galaxy S26 Safe)
    iosToast: document.getElementById('iosToast'),
    toastIcon: document.getElementById('toastIcon'),
    toastTitle: document.getElementById('toastTitle'),
    toastDesc: document.getElementById('toastDesc'),
    
    // Dashboard Core
    totalBalance: document.getElementById('totalBalance'),
    netCashBalance: document.getElementById('netCashBalance'),
    totalInvestmentVal: document.getElementById('totalInvestmentVal'),
    balanceCard: document.getElementById('balanceCard'),
    
    // Dashboard Group Breakdown progress
    fixedExpenseVal: document.getElementById('fixedExpenseVal'),
    variableExpenseVal: document.getElementById('variableExpenseVal'),
    fixedExpenseProgressBar: document.getElementById('fixedExpenseProgressBar'),
    fixedVsVarText: document.getElementById('fixedVsVarText'),
    
    // Dashboard Widgets
    subscriptionWidget: document.getElementById('subscriptionWidget'),
    portfolioWidgetList: document.getElementById('portfolioWidgetList'),
    portfolioTotalGain: document.getElementById('portfolioTotalGain'),
    syncStockBtn: document.getElementById('syncStockBtn'),
    syncIcon: document.getElementById('syncIcon'),
    
    // Budget Ring Elements
    budgetRing: document.getElementById('budgetRing'),
    budgetPercent: document.getElementById('budgetPercent'),
    budgetText: document.getElementById('budgetText'),
    budgetRemaining: document.getElementById('budgetRemaining'),
    setBudgetShortcutBtn: document.getElementById('setBudgetShortcutBtn'),
    
    // Recent Transactions
    recentList: document.getElementById('recentList'),
    viewAllTransactionsBtn: document.getElementById('viewAllTransactionsBtn'),
    
    // History Screen Elements
    periodSegments: document.querySelectorAll('.period-filter .segment'),
    historyPeriodIncome: document.getElementById('historyPeriodIncome'),
    historyPeriodExpense: document.getElementById('historyPeriodExpense'),
    historyListContainer: document.getElementById('historyListContainer'),
    
    // Stats Screen
    assetTrendCanvas: document.getElementById('assetTrendChart'),
    groupBreakdownCanvas: document.getElementById('groupBreakdownChart'),
    groupLegend: document.getElementById('groupLegend'),
    categoryBreakdownCanvas: document.getElementById('categoryBreakdownChart'),
    categoryLegend: document.getElementById('categoryLegend'),
    
    // Settings Screen Core Elements
    budgetInput: document.getElementById('budgetInput'),
    saveBudgetBtn: document.getElementById('saveBudgetBtn'),
    newCatColor: document.getElementById('newCatColor'),
    newCatName: document.getElementById('newCatName'),
    newCatGroup: document.getElementById('newCatGroup'),
    addCategoryBtn: document.getElementById('addCategoryBtn'),
    settingsCategoryList: document.getElementById('settingsCategoryList'),
    resetDataBtn: document.getElementById('resetDataBtn'),
    
    // Settings Portfolio Inputs
    newInvestName: document.getElementById('newInvestName'),
    newInvestPrice: document.getElementById('newInvestPrice'),
    newInvestAvgPrice: document.getElementById('newInvestAvgPrice'),
    newInvestQty: document.getElementById('newInvestQty'),
    addInvestmentBtn: document.getElementById('addInvestmentBtn'),
    settingsInvestmentList: document.getElementById('settingsInvestmentList'),
    investGroupTitle: document.getElementById('investGroupTitle'),
    
    // Settings Subscriptions Inputs
    newSubName: document.getElementById('newSubName'),
    newSubCost: document.getElementById('newSubCost'),
    newSubDay: document.getElementById('newSubDay'),
    addSubscriptionBtn: document.getElementById('addSubscriptionBtn'),
    settingsSubscriptionList: document.getElementById('settingsSubscriptionList'),
    
    // Bottom Sheet Form
    fabAddBtn: document.getElementById('fabAddBtn'),
    bottomSheetBackdrop: document.getElementById('bottomSheetBackdrop'),
    bottomSheet: document.getElementById('bottomSheet'),
    closeBottomSheetBtn: document.getElementById('closeBottomSheetBtn'),
    
    // Form Inputs
    typeSegments: document.querySelectorAll('.type-toggle .segment'),
    transAmount: document.getElementById('transAmount'),
    transDate: document.getElementById('transDate'),
    transCategory: document.getElementById('transCategory'),
    transMemo: document.getElementById('transMemo'),
    saveTransactionBtn: document.getElementById('saveTransactionBtn'),
    
    // Auth Screen elements
    authScreen: document.getElementById('authScreen'),
    authEmail: document.getElementById('authEmail'),
    authPassword: document.getElementById('authPassword'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),
    toggleSignInBtn: document.getElementById('toggleSignInBtn'),
    toggleSignUpBtn: document.getElementById('toggleSignUpBtn'),
    userAccountEmail: document.getElementById('userAccountEmail'),
    signOutBtn: document.getElementById('signOutBtn')
};

// Current filters state
let activePeriodFilter = 'daily';
let activeTransactionType = 'expense';

// --- Cloud Firebase Data Sync Logic ---
async function saveState() {
    if (!userDocRef) return;
    try {
        // Upload state object to Firebase Firestore
        await userDocRef.set(state);
        console.log("Firebase sync completed successfully.");
    } catch (e) {
        console.error("Firebase saveState error: ", e);
        showNotificationToast('동기화 오류', '서버 데이터 저장 도중 에러가 발생했습니다.', false);
    }
}

async function loadState() {
    if (!userDocRef) return;
    try {
        const doc = await userDocRef.get();
        if (doc.exists) {
            state = doc.data();
            // Ensure compatibility parameters
            if (!state.transactions) state.transactions = [];
            if (!state.investments) state.investments = [];
            if (!state.subscriptions) state.subscriptions = [];
            console.log("Firebase data loaded successfully.");
        } else {
            console.log("No remote config found. Initializing Firebase DB with default state...");
            state = JSON.parse(JSON.stringify(defaultState));
            await saveState();
        }
    } catch (e) {
        console.error("Firebase loadState error: ", e);
        showNotificationToast('로딩 오류', '클라우드 데이터를 불러오지 못했습니다. 로컬 스토리지를 백업으로 로드합니다.', false);
        
        // Backup LocalStorage fallback if server fails
        const localSaved = localStorage.getItem('FinanceTracker_state');
        if (localSaved) {
            state = JSON.parse(localSaved);
        }
    }
}

// --- Firebase Authentication Core Business Logic ---
let activeAuthMode = 'signin'; // 'signin' or 'signup'

function initAuthListener() {
    auth.onAuthStateChanged(async (user) => {
        if (user) {
            currentUser = user;
            userDocRef = db.collection("users").doc(user.uid);
            
            // UI Transition (Hide auth overlay)
            elements.authScreen.classList.remove('active');
            elements.userAccountEmail.textContent = user.email;
            
            // Clear input fields
            elements.authEmail.value = '';
            elements.authPassword.value = '';
            
            showNotificationToast('로그인 성공', `${user.email} 계정으로 안전하게 연결되었습니다.`, true);
            
            // Load and update UI
            await loadState();
            applyTheme(state.theme);
            populateCategoryDropdowns();
            renderApp();
            syncRealTimeStockPrices(false);
        } else {
            currentUser = null;
            userDocRef = null;
            
            // Reset to initial clean default state to protect privacy
            state = JSON.parse(JSON.stringify(defaultState));
            
            // UI Transition (Show auth overlay)
            elements.authScreen.classList.add('active');
            elements.userAccountEmail.textContent = '-';
            
            renderApp();
        }
    });
}

async function handleAuthSubmit() {
    const email = elements.authEmail.value.trim();
    const password = elements.authPassword.value;
    
    if (!email || !password) {
        showNotificationToast('입력 오류', '이메일과 비밀번호를 모두 입력해 주세요.', false);
        return;
    }
    
    if (password.length < 6) {
        showNotificationToast('비밀번호 오류', '비밀번호는 최소 6자리 이상이어야 합니다.', false);
        return;
    }
    
    const submitBtn = elements.authSubmitBtn;
    submitBtn.disabled = true;
    submitBtn.textContent = activeAuthMode === 'signin' ? '로그인 중...' : '계정 생성 중...';
    
    try {
        if (activeAuthMode === 'signin') {
            await auth.signInWithEmailAndPassword(email, password);
        } else {
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            // For newly registered user, pre-populate with default state
            userDocRef = db.collection("users").doc(user.uid);
            state = JSON.parse(JSON.stringify(defaultState));
            await saveState();
            
            showNotificationToast('회원가입 완료', '계정이 생성되고 자동으로 로그인되었습니다.', true);
        }
    } catch (e) {
        console.error("Auth submit error: ", e);
        let errorMsg = '인증 처리 도중 예기치 못한 에러가 발생했습니다.';
        
        switch (e.code) {
            case 'auth/invalid-email':
                errorMsg = '유효하지 않은 이메일 형식입니다.';
                break;
            case 'auth/user-disabled':
                errorMsg = '이 계정은 사용이 정지되었습니다.';
                break;
            case 'auth/user-not-found':
                errorMsg = '존재하지 않는 계정입니다. 회원가입을 먼저 해주세요.';
                break;
            case 'auth/wrong-password':
                errorMsg = '비밀번호가 올바르지 않습니다.';
                break;
            case 'auth/email-already-in-use':
                errorMsg = '이미 사용 중인 이메일 주소입니다.';
                break;
            case 'auth/weak-password':
                errorMsg = '비밀번호는 최소 6자리 이상이어야 합니다.';
                break;
            case 'auth/operation-not-allowed':
                errorMsg = '이메일/비밀번호 로그인이 콘솔에서 비활성화되어 있습니다.';
                break;
            default:
                errorMsg = e.message;
        }
        
        showNotificationToast('인증 오류', errorMsg, false);
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = activeAuthMode === 'signin' ? '로그인' : '회원가입';
    }
}

// --- Text Comma Real-time Formatting ---
function formatNumberWithCommas(value) {
    const clean = value.replace(/\D/g, '');
    if (!clean) return '';
    return Number(clean).toLocaleString();
}

function cleanFormattedNumber(value) {
    if (typeof value === 'number') return value;
    return parseFloat(value.replace(/,/g, '')) || 0;
}

function setupCommaFormatting(inputField) {
    if (!inputField) return;
    inputField.addEventListener('input', (e) => {
        const cursorPosition = e.target.selectionStart;
        const originalLength = e.target.value.length;
        
        const formatted = formatNumberWithCommas(e.target.value);
        e.target.value = formatted;
        
        const newLength = formatted.length;
        const diff = newLength - originalLength;
        e.target.setSelectionRange(cursorPosition + diff, cursorPosition + diff);
    });
}

// --- Time Helper ---
function updateStatusTime() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    hours = hours < 10 ? '0' + hours : hours;
    minutes = minutes < 10 ? '0' + minutes : minutes;
    elements.statusTime.textContent = `${hours}:${minutes}`;
}

// Today display date format
function getGreetingDate() {
    const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const now = new Date();
    const month = now.getMonth() + 1;
    const date = now.getDate();
    const dayName = days[now.getDay()];
    return `${month}월 ${date}일 ${dayName}`;
}

// --- Elegant Dropdown Toast Notification ---
let toastTimer = null;
function showNotificationToast(title, desc, isSuccess = true) {
    if (toastTimer) {
        clearTimeout(toastTimer);
        elements.iosToast.classList.remove('active');
    }
    
    elements.toastTitle.textContent = title;
    elements.toastDesc.textContent = desc;
    
    const icon = elements.iosToast.querySelector('.toast-icon');
    if (icon) {
        icon.className = `toast-icon ${isSuccess ? 'success' : 'danger'}`;
        icon.setAttribute('data-lucide', isSuccess ? 'check-circle' : 'alert-circle');
        lucide.createIcons();
    }
    
    elements.iosToast.classList.add('active');
    
    toastTimer = setTimeout(() => {
        elements.iosToast.classList.remove('active');
    }, 3200);
}

// --- Category Select Dropdown Population ---
function populateCategoryDropdowns() {
    elements.transCategory.innerHTML = '';
    state.categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.id;
        option.textContent = `[${formatGroupLabel(cat.group)}] ${cat.name}`;
        elements.transCategory.appendChild(option);
    });
}

function formatGroupLabel(group) {
    if (group === 'fixed') return '고정 지출';
    if (group === 'variable') return '변동 지출';
    if (group === 'saving') return '저축/투자';
    return '수입';
}

// --- Main App Rendering Pipeline ---
function renderApp() {
    updateStatusTime();
    
    // --- 1. Calculate Cash and Investments ---
    let cashIncome = 0;
    let cashExpense = 0;
    
    state.transactions.forEach(t => {
        if (t.type === 'income') cashIncome += t.amount;
        else cashExpense += t.amount;
    });
    
    const netCashAmount = cashIncome - cashExpense;
    elements.netCashBalance.textContent = `₩${netCashAmount.toLocaleString()}`;
    
    // Portfolio Calculation
    let totalInvestValue = 0;
    let totalInvestCost = 0;
    
    state.investments.forEach(inv => {
        totalInvestValue += inv.qty * inv.currentPrice;
        totalInvestCost += inv.qty * inv.avgPrice;
    });
    
    elements.totalInvestmentVal.textContent = `₩${Math.round(totalInvestValue).toLocaleString()}`;
    
    // Global Portfolio gain percentage
    let globalGainPercent = 0;
    if (totalInvestCost > 0) {
        globalGainPercent = ((totalInvestValue - totalInvestCost) / totalInvestCost) * 100;
    }
    
    elements.portfolioTotalGain.textContent = `${globalGainPercent >= 0 ? '+' : ''}${globalGainPercent.toFixed(2)}%`;
    elements.portfolioTotalGain.className = `portfolio-gain-badge ${globalGainPercent >= 0 ? '' : 'loss'}`;
    
    // Combined Total Asset Balance
    const totalAssetAmount = netCashAmount + totalInvestValue;
    elements.totalBalance.textContent = `₩${Math.round(totalAssetAmount).toLocaleString()}`;
    
    // Card background state colorization
    elements.balanceCard.className = 'apple-card';
    if (totalAssetAmount < 0) {
        elements.balanceCard.classList.add('warning');
    } else if (totalAssetAmount > 300000) {
        elements.balanceCard.classList.add('saving');
    }
    
    // --- 2. Calculate This Month's Fixed vs Variable Expense ---
    const now = new Date();
    const thisYear = now.getFullYear();
    const thisMonth = now.getMonth();
    
    let currentMonthIncome = 0;
    let currentMonthExpense = 0;
    let fixedExpenseSum = 0;
    let variableExpenseSum = 0;
    
    state.transactions.forEach(t => {
        const tDate = new Date(t.date);
        if (tDate.getFullYear() === thisYear && tDate.getMonth() === thisMonth) {
            if (t.type === 'income') {
                currentMonthIncome += t.amount;
            } else {
                currentMonthExpense += t.amount;
                const cat = state.categories.find(c => c.id === t.categoryId);
                if (cat && cat.group === 'fixed') {
                    fixedExpenseSum += t.amount;
                } else {
                    variableExpenseSum += t.amount;
                }
            }
        }
    });
    
    elements.fixedExpenseVal.textContent = `₩${fixedExpenseSum.toLocaleString()}`;
    elements.variableExpenseVal.textContent = `₩${variableExpenseSum.toLocaleString()}`;
    
    // Update progress meter bar (Fixed vs Variable)
    const totalExp = fixedExpenseSum + variableExpenseSum;
    if (totalExp > 0) {
        const fixedPercent = (fixedExpenseSum / totalExp) * 100;
        elements.fixedExpenseProgressBar.style.width = `${fixedPercent}%`;
        
        if (fixedPercent >= 60) {
            elements.fixedExpenseProgressBar.className = 'ios-progress-bar warning';
            elements.fixedVsVarText.textContent = `⚠️ 고정비 비율(${Math.round(fixedPercent)}%)이 너무 높아 재정 부담이 우려됩니다.`;
        } else {
            elements.fixedExpenseProgressBar.className = 'ios-progress-bar';
            elements.fixedVsVarText.textContent = `이번 달 고정 지출 비중은 ${Math.round(fixedPercent)}% 로 안정적인 상태입니다.`;
        }
    } else {
        elements.fixedExpenseProgressBar.style.width = '0%';
        elements.fixedVsVarText.textContent = '이번 달에 지출한 내역이 아직 없습니다.';
    }
    
    // --- 3. Render Widgets & Sublists ---
    renderBudgetRing(currentMonthExpense);
    renderSubscriptionWidget();
    renderPortfolioWidget();
    renderRecentTransactions();
    
    // --- 4. Subscreen updates ---
    renderHistoryScreen();
    renderStatsScreen();
    
    // --- 5. Settings Screen Dynamic Lists ---
    renderSettingsCategoryList();
    renderSettingsInvestmentList();
    renderSettingsSubscriptionList();
}

// 1. Budget Rings Updater
function renderBudgetRing(monthlyExpense) {
    if (state.budget > 0) {
        const percent = Math.min(Math.round((monthlyExpense / state.budget) * 100), 100);
        elements.budgetPercent.textContent = `${percent}%`;
        elements.budgetText.textContent = `월 예산 ₩${state.budget.toLocaleString()} 중 ₩${monthlyExpense.toLocaleString()} 소비`;
        
        const remaining = state.budget - monthlyExpense;
        if (remaining >= 0) {
            elements.budgetRemaining.textContent = `남은 예산: ₩${remaining.toLocaleString()}`;
            elements.budgetRemaining.classList.remove('danger');
        } else {
            elements.budgetRemaining.textContent = `예산 초과: ₩${Math.abs(remaining).toLocaleString()}`;
            elements.budgetRemaining.classList.add('danger');
        }
        
        const circumference = 276.46;
        const offset = circumference - (percent / 100) * circumference;
        elements.budgetRing.style.strokeDashoffset = offset;
        
        if (percent >= 90) elements.budgetRing.style.stroke = 'var(--accent-red)';
        else if (percent >= 70) elements.budgetRing.style.stroke = 'var(--accent-orange)';
        else elements.budgetRing.style.stroke = 'var(--accent-blue)';
        
        elements.setBudgetShortcutBtn.textContent = '예산 변경';
    } else {
        elements.budgetPercent.textContent = '0%';
        elements.budgetRing.style.strokeDashoffset = 276.46;
        elements.budgetText.textContent = '설정된 지출 예산이 없습니다.';
        elements.budgetRemaining.textContent = '남은 예산: ₩0';
        elements.setBudgetShortcutBtn.textContent = '예산 설정하기';
    }
}

// 2. Subscription D-Day Reminders Widget
function renderSubscriptionWidget() {
    elements.subscriptionWidget.innerHTML = '';
    
    if (state.subscriptions.length === 0) {
        elements.subscriptionWidget.innerHTML = `
            <div class="empty-state mini">
                <i data-lucide="bell-off" class="empty-icon mini"></i>
                <p>등록된 정기 결제가 없습니다. 설정 탭에서 관리하세요.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    const now = new Date();
    const currentDay = now.getDate();
    
    const calculated = state.subscriptions.map(sub => {
        let dday = sub.payDay - currentDay;
        if (dday < 0) {
            const tempDate = new Date(now.getFullYear(), now.getMonth() + 1, sub.payDay);
            const diffTime = Math.abs(tempDate - now);
            dday = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        }
        return { ...sub, dday };
    }).sort((a, b) => a.dday - b.dday);
    
    calculated.forEach(sub => {
        let ddayStr = sub.dday === 0 ? '오늘 결제일' : `D-${sub.dday}`;
        
        const rowHtml = `
            <div class="sub-item-row">
                <div class="sub-left">
                    <div class="sub-calendar-icon">
                        <span class="sub-calendar-day">${sub.payDay}</span>
                        <span class="sub-calendar-lbl">일</span>
                    </div>
                    <div class="sub-info">
                        <span class="sub-name">${sub.name}</span>
                        <span class="sub-dday">${ddayStr}</span>
                    </div>
                </div>
                <div class="sub-right">
                    <span class="sub-cost">₩${sub.cost.toLocaleString()}</span>
                    <button class="sub-pay-btn" onclick="applySubscriptionPayment('${sub.id}')">반영</button>
                </div>
            </div>
        `;
        elements.subscriptionWidget.insertAdjacentHTML('beforeend', rowHtml);
    });
}

window.applySubscriptionPayment = async function(id) {
    const sub = state.subscriptions.find(s => s.id === id);
    if (!sub) return;
    
    let cat = state.categories.find(c => c.name === sub.name || c.group === 'fixed');
    if (!cat) {
        cat = state.categories[5]; // fallback 월세
    }
    
    const todayStr = new Date().toISOString().substring(0, 10);
    
    const newTx = {
        id: 'tx-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
        type: 'expense',
        amount: sub.cost,
        date: todayStr,
        categoryId: cat.id,
        memo: `${sub.name} 정기 결제`
    };
    
    state.transactions.push(newTx);
    await saveState();
    showNotificationToast('정기 결제 기록', `₩${sub.cost.toLocaleString()} 지출이 자동으로 등록되었습니다.`, true);
    renderApp();
};

// 3. Investment Portfolio Widget
function renderPortfolioWidget() {
    elements.portfolioWidgetList.innerHTML = '';
    
    if (state.investments.length === 0) {
        elements.portfolioWidgetList.innerHTML = `
            <div class="empty-state mini">
                <i data-lucide="trending-up" class="empty-icon mini"></i>
                <p>등록된 투자 자산이 없습니다. 설정 탭에서 추가하세요.</p>
            </div>
        `;
        return;
    }
    
    state.investments.forEach(inv => {
        const evalVal = inv.qty * inv.currentPrice;
        const totalCost = inv.qty * inv.avgPrice;
        const gainPercent = totalCost > 0 ? ((evalVal - totalCost) / totalCost) * 100 : 0;
        const profit = evalVal - totalCost;
        
        const rowHtml = `
            <div class="portfolio-item-card" data-ticker="${inv.name}">
                <div class="port-left">
                    <span class="port-symbol">${inv.name}</span>
                    <span class="port-meta">${inv.qty.toLocaleString()}주 • 평단 ₩${inv.avgPrice.toLocaleString()}</span>
                </div>
                <div class="port-right">
                    <span class="port-val">₩${Math.round(evalVal).toLocaleString()}</span>
                    <span class="port-gain ${profit >= 0 ? '' : 'loss'}">
                        ${profit >= 0 ? '▲' : '▼'} ₩${Math.round(Math.abs(profit)).toLocaleString()} (${gainPercent.toFixed(2)}%)
                    </span>
                </div>
            </div>
        `;
        elements.portfolioWidgetList.insertAdjacentHTML('beforeend', rowHtml);
    });
}

// 4. Recent Transactions List
function renderRecentTransactions() {
    elements.recentList.innerHTML = '';
    
    const sorted = [...state.transactions].sort((a, b) => {
        const dateCompare = new Date(b.date) - new Date(a.date);
        if (dateCompare !== 0) return dateCompare;
        return b.id.localeCompare(a.id);
    });
    
    const top3 = sorted.slice(0, 3);
    
    if (top3.length === 0) {
        elements.recentList.innerHTML = `
            <div class="empty-state">
                <i data-lucide="receipt" class="empty-icon"></i>
                <p>등록된 내역이 없습니다.<br>아래 + 버튼을 눌러 기록해 보세요.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    top3.forEach(t => {
        const cat = state.categories.find(c => c.id === t.categoryId) || { name: '기타', color: '#8e8e93', group: 'variable' };
        const dateStr = formatShortDate(t.date);
        
        const itemHtml = `
            <div class="transaction-item" data-id="${t.id}">
                <div class="trans-item-left">
                    <div class="trans-icon-circle" style="background-color: ${cat.color}">
                        ${cat.name.charAt(0)}
                    </div>
                    <div class="trans-info">
                        <span class="trans-title">${t.memo || cat.name}</span>
                        <span class="trans-date-meta">${cat.name} [${formatGroupLabel(cat.group)}] • ${dateStr}</span>
                    </div>
                </div>
                <div class="trans-item-right">
                    <span class="trans-amount ${t.type}">
                        ${t.type === 'income' ? '+' : '-'}₩${t.amount.toLocaleString()}
                    </span>
                </div>
                <button class="trans-delete-btn" onclick="deleteTransaction('${t.id}')">
                    <i data-lucide="trash-2" style="width:16px; height:16px;"></i>
                </button>
            </div>
        `;
        elements.recentList.insertAdjacentHTML('beforeend', itemHtml);
    });
    lucide.createIcons();
}

function formatShortDate(dateString) {
    const d = new Date(dateString);
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

// 5. History Screen list & filter rendering
function renderHistoryScreen() {
    elements.historyListContainer.innerHTML = '';
    
    const filtered = filterTransactionsByPeriod(state.transactions, activePeriodFilter);
    
    let totalPeriodIncome = 0;
    let totalPeriodExpense = 0;
    
    filtered.forEach(t => {
        if (t.type === 'income') totalPeriodIncome += t.amount;
        else totalPeriodExpense += t.amount;
    });
    
    elements.historyPeriodIncome.textContent = `₩${totalPeriodIncome.toLocaleString()}`;
    elements.historyPeriodExpense.textContent = `₩${totalPeriodExpense.toLocaleString()}`;
    
    if (filtered.length === 0) {
        elements.historyListContainer.innerHTML = `
            <div class="empty-state">
                <i data-lucide="calendar" class="empty-icon"></i>
                <p>해당 기간에 기록된 내역이 없습니다.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }
    
    const grouped = {};
    filtered.forEach(t => {
        if (!grouped[t.date]) grouped[t.date] = [];
        grouped[t.date].push(t);
    });
    
    const sortedDates = Object.keys(grouped).sort((a, b) => new Date(b) - new Date(a));
    
    sortedDates.forEach(date => {
        const dailyTransactions = grouped[date];
        const displayDate = formatFullDate(date);
        
        let dailyHtml = `
            <div class="history-group">
                <div class="section-title" style="font-size: 13px; color: var(--text-secondary); margin: 12px 0 6px 4px;">
                    ${displayDate}
                </div>
                <div style="display:flex; flex-direction:column; gap:8px;">
        `;
        
        dailyTransactions.forEach(t => {
            const cat = state.categories.find(c => c.id === t.categoryId) || { name: '기타', color: '#8e8e93', group: 'variable' };
            dailyHtml += `
                <div class="transaction-item" data-id="${t.id}">
                    <div class="trans-item-left">
                        <div class="trans-icon-circle" style="background-color: ${cat.color}">
                            ${cat.name.charAt(0)}
                        </div>
                        <div class="trans-info">
                            <span class="trans-title">${t.memo || cat.name}</span>
                            <span class="trans-date-meta">${cat.name} [${formatGroupLabel(cat.group)}]</span>
                        </div>
                    </div>
                    <div class="trans-item-right">
                        <span class="trans-amount ${t.type}">
                            ${t.type === 'income' ? '+' : '-'}₩${t.amount.toLocaleString()}
                        </span>
                    </div>
                    <button class="trans-delete-btn" onclick="deleteTransaction('${t.id}')">
                        <i data-lucide="trash-2" style="width:16px; height:16px;"></i>
                    </button>
                </div>
            `;
        });
        
        dailyHtml += `
                </div>
            </div>
        `;
        elements.historyListContainer.insertAdjacentHTML('beforeend', dailyHtml);
    });
    
    lucide.createIcons();
}

function formatFullDate(dateString) {
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const d = new Date(dateString);
    return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]})`;
}

function filterTransactionsByPeriod(txs, period) {
    const today = new Date();
    today.setHours(0,0,0,0);
    
    return txs.filter(t => {
        const tDate = new Date(t.date);
        tDate.setHours(0,0,0,0);
        
        if (period === 'daily') {
            return tDate.getTime() === today.getTime();
        } else if (period === 'weekly') {
            const diffTime = Math.abs(today - tDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            return diffDays <= 7 && tDate <= today;
        } else if (period === 'monthly') {
            return tDate.getFullYear() === today.getFullYear() && tDate.getMonth() === today.getMonth();
        } else if (period === 'yearly') {
            return tDate.getFullYear() === today.getFullYear();
        }
        return true;
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
}

window.deleteTransaction = async function(id) {
    const idx = state.transactions.findIndex(t => t.id === id);
    if (idx !== -1) {
        const deleted = state.transactions.splice(idx, 1)[0];
        await saveState();
        showNotificationToast('기록 삭제', `₩${deleted.amount.toLocaleString()} 내역을 완전히 삭제하였습니다.`, true);
        renderApp();
    }
};

// 6. Statistics Analysis rendering
function renderStatsScreen() {
    const isDark = state.theme === 'dark';
    
    const sorted = [...state.transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
    
    const assetLabels = [];
    const assetData = [];
    let runningCash = 0;
    
    let totalInvestValue = 0;
    state.investments.forEach(inv => {
        totalInvestValue += inv.qty * inv.currentPrice;
    });
    
    const dailyBalanceMap = {};
    sorted.forEach(t => {
        if (t.type === 'income') runningCash += t.amount;
        else runningCash -= t.amount;
        
        dailyBalanceMap[t.date] = runningCash + totalInvestValue;
    });
    
    const uniqueDates = Object.keys(dailyBalanceMap).sort((a, b) => new Date(a) - new Date(b));
    uniqueDates.forEach(date => {
        const d = new Date(date);
        assetLabels.push(`${d.getMonth() + 1}/${d.getDate()}`);
        assetData.push(dailyBalanceMap[date]);
    });
    
    updateAssetTrendChart(elements.assetTrendCanvas, assetLabels, assetData, isDark);
    
    // --- 6b. Fixed vs Variable breakdown doughnut chart ---
    const expensesOnly = state.transactions.filter(t => t.type === 'expense');
    let fixedSum = 0;
    let variableSum = 0;
    
    expensesOnly.forEach(t => {
        const cat = state.categories.find(c => c.id === t.categoryId);
        if (cat && cat.group === 'fixed') fixedSum += t.amount;
        else variableSum += t.amount;
    });
    
    const groupLabels = [];
    const groupValues = [];
    const groupColors = ['#5856d6', '#ff2d55'];
    
    elements.groupLegend.innerHTML = '';
    
    if (fixedSum > 0 || variableSum > 0) {
        groupLabels.push('고정 지출');
        groupValues.push(fixedSum);
        
        groupLabels.push('변동 지출');
        groupValues.push(variableSum);
        
        const totalExpSum = fixedSum + variableSum;
        const fixedPct = Math.round((fixedSum / totalExpSum) * 100);
        const varPct = 100 - fixedPct;
        
        elements.groupLegend.innerHTML = `
            <div class="legend-item">
                <div class="legend-color" style="background-color: #5856d6"></div>
                <span class="legend-name">고정 지출</span>
                <span class="legend-percent">${fixedPct}% (₩${fixedSum.toLocaleString()})</span>
            </div>
            <div class="legend-item">
                <div class="legend-color" style="background-color: #ff2d55"></div>
                <span class="legend-name">변동 지출</span>
                <span class="legend-percent">${varPct}% (₩${variableSum.toLocaleString()})</span>
            </div>
        `;
    } else {
        elements.groupLegend.innerHTML = `
            <div style="grid-column:1 / span 2; text-align:center; color:var(--text-secondary); font-size:12px; padding:10px 0;">
                지출 내역이 아직 없습니다.
            </div>
        `;
    }
    
    updateGroupBreakdownChart(elements.groupBreakdownCanvas, groupLabels, groupValues, groupColors, isDark);
    
    // --- 6c. Category detail breakdown ---
    const categoryExpenseTotals = {};
    let totalExpenseSum = 0;
    
    expensesOnly.forEach(t => {
        categoryExpenseTotals[t.categoryId] = (categoryExpenseTotals[t.categoryId] || 0) + t.amount;
        totalExpenseSum += t.amount;
    });
    
    const chartCatLabels = [];
    const chartCatValues = [];
    const chartCatColors = [];
    
    elements.categoryLegend.innerHTML = '';
    
    const catPairs = Object.entries(categoryExpenseTotals).sort((a, b) => b[1] - a[1]);
    
    catPairs.forEach(([catId, amount]) => {
        const cat = state.categories.find(c => c.id === catId) || { name: '기타', color: '#8e8e93' };
        const percent = totalExpenseSum > 0 ? Math.round((amount / totalExpenseSum) * 100) : 0;
        
        chartCatLabels.push(cat.name);
        chartCatValues.push(amount);
        chartCatColors.push(cat.color);
        
        const legendHtml = `
            <div class="legend-item">
                <div class="legend-color" style="background-color: ${cat.color}"></div>
                <span class="legend-name">${cat.name}</span>
                <span class="legend-percent">${percent}% (₩${amount.toLocaleString()})</span>
            </div>
        `;
        elements.categoryLegend.insertAdjacentHTML('beforeend', legendHtml);
    });
    
    if (expensesOnly.length === 0) {
        elements.categoryLegend.innerHTML = `
            <div style="grid-column: 1 / span 2; text-align:center; color:var(--text-secondary); font-size:12px; padding:10px 0;">
                지출 내역이 없습니다.
            </div>
        `;
    }
    
    updateCategoryBreakdownChart(
        elements.categoryBreakdownCanvas, 
        chartCatLabels, 
        chartCatValues, 
        chartCatColors, 
        isDark
    );
}

// 7. Settings tab Dynamic items render
function renderSettingsCategoryList() {
    elements.settingsCategoryList.innerHTML = '';
    state.categories.forEach(cat => {
        const itemHtml = `
            <div class="cat-manage-item">
                <div class="cat-manage-left">
                    <div class="cat-color-badge" style="background-color: ${cat.color}"></div>
                    <span>${cat.name}</span>
                    <span class="cat-group-lbl">${formatGroupLabel(cat.group)}</span>
                </div>
                <button class="delete-cat-btn" onclick="deleteCategory('${cat.id}')">
                    <i data-lucide="minus-circle"></i>
                </button>
            </div>
        `;
        elements.settingsCategoryList.insertAdjacentHTML('beforeend', itemHtml);
    });
    lucide.createIcons();
}

window.deleteCategory = async function(id) {
    const isUsed = state.transactions.some(t => t.categoryId === id);
    if (isUsed) {
        showNotificationToast('오류', '이 카테고리를 사용 중인 가계부 내역이 존재하여 삭제할 수 없습니다.', false);
        return;
    }
    
    if (state.categories.length <= 1) {
        showNotificationToast('오류', '카테고리는 최소 하나 이상 유지되어야 합니다.', false);
        return;
    }
    
    const idx = state.categories.findIndex(c => c.id === id);
    if (idx !== -1) {
        const deleted = state.categories.splice(idx, 1)[0];
        await saveState();
        showNotificationToast('카테고리 삭제', `"${deleted.name}" 카테고리가 안전하게 삭제되었습니다.`, true);
        populateCategoryDropdowns();
        renderApp();
    }
};

// 7b. Investment Portfolio sublist
function renderSettingsInvestmentList() {
    elements.settingsInvestmentList.innerHTML = '';
    
    if (state.investments.length === 0) {
        elements.settingsInvestmentList.innerHTML = `
            <div style="padding:16px; text-align:center; color:var(--text-secondary); font-size:12px;">
                등록된 주식/ETF가 없습니다.
            </div>
        `;
        return;
    }
    
    state.investments.forEach(inv => {
        const itemHtml = `
            <div class="cat-manage-item">
                <div class="cat-manage-left">
                    <i data-lucide="trending-up" style="width:14px; height:14px; color:var(--accent-blue)"></i>
                    <strong style="margin-left:4px; font-family:'Outfit';">${inv.name}</strong>
                    <span style="font-size:11px; color:var(--text-secondary); margin-left:6px;">
                        ${inv.qty}주 • 평단 ₩${inv.avgPrice.toLocaleString()} • 시세 ₩${inv.currentPrice.toLocaleString()}
                    </span>
                </div>
                <div style="display:flex; align-items:center;">
                    <button class="delete-cat-btn" onclick="editInvestment('${inv.id}')" style="color:var(--accent-blue); margin-right:8px;" title="종목 수정">
                        <i data-lucide="pencil" style="width:14px; height:14px;"></i>
                    </button>
                    <button class="delete-cat-btn" onclick="deleteInvestment('${inv.id}')">
                        <i data-lucide="minus-circle"></i>
                    </button>
                </div>
            </div>
        `;
        elements.settingsInvestmentList.insertAdjacentHTML('beforeend', itemHtml);
    });
    lucide.createIcons();
}

// Inline edit mode trigger
window.editInvestment = function(id) {
    const inv = state.investments.find(i => i.id === id);
    if (!inv) return;
    
    editingInvestmentId = id;
    
    elements.newInvestName.value = inv.name;
    elements.newInvestPrice.value = inv.currentPrice.toLocaleString();
    elements.newInvestAvgPrice.value = inv.avgPrice.toLocaleString();
    elements.newInvestQty.value = inv.qty;
    
    elements.newInvestName.classList.add('editing');
    elements.newInvestPrice.classList.add('editing');
    elements.newInvestAvgPrice.classList.add('editing');
    elements.newInvestQty.classList.add('editing');
    
    elements.investGroupTitle.textContent = "투자 자산 정보 수정 중 (편집 중)";
    elements.investGroupTitle.style.color = "var(--accent-blue)";
    elements.addInvestmentBtn.textContent = "투자 종목 정보 수정 완료";
    elements.addInvestmentBtn.style.backgroundColor = "var(--accent-indigo)";
    
    showNotificationToast('수정 모드', `"${inv.name}" 종목 편집 상태로 전환되었습니다.`, true);
    
    document.getElementById('investFormCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

// Reset editing status
function resetInvestmentEditMode() {
    editingInvestmentId = null;
    
    elements.newInvestName.value = '';
    elements.newInvestPrice.value = '';
    elements.newInvestAvgPrice.value = '';
    elements.newInvestQty.value = '';
    
    elements.newInvestName.classList.remove('editing');
    elements.newInvestPrice.classList.remove('editing');
    elements.newInvestAvgPrice.classList.remove('editing');
    elements.newInvestQty.classList.remove('editing');
    
    elements.investGroupTitle.textContent = "투자 자산(ETF/주식) 등록";
    elements.investGroupTitle.style.color = "var(--text-secondary)";
    elements.addInvestmentBtn.textContent = "투자 종목 등록";
    elements.addInvestmentBtn.style.backgroundColor = "var(--accent-blue)";
}

window.deleteInvestment = async function(id) {
    if (editingInvestmentId === id) {
        resetInvestmentEditMode();
    }
    
    const idx = state.investments.findIndex(i => i.id === id);
    if (idx !== -1) {
        const deleted = state.investments.splice(idx, 1)[0];
        await saveState();
        showNotificationToast('자산 종목 삭제', `"${deleted.name}" 종목이 삭제되었습니다.`, true);
        renderApp();
    }
};

// 7c. Subscription Regular bills sublist
function renderSettingsSubscriptionList() {
    elements.settingsSubscriptionList.innerHTML = '';
    
    if (state.subscriptions.length === 0) {
        elements.settingsSubscriptionList.innerHTML = `
            <div style="padding:16px; text-align:center; color:var(--text-secondary); font-size:12px;">
                등록된 정기 결제가 없습니다.
            </div>
        `;
        return;
    }
    
    state.subscriptions.forEach(sub => {
        const itemHtml = `
            <div class="cat-manage-item">
                <div class="cat-manage-left">
                    <i data-lucide="calendar" style="width:14px; height:14px; color:var(--accent-indigo)"></i>
                    <strong style="margin-left:4px;">${sub.name}</strong>
                    <span style="font-size:11px; color:var(--text-secondary); margin-left:6px;">
                        매달 ${sub.payDay}일 • ₩${sub.cost.toLocaleString()}
                    </span>
                </div>
                <button class="delete-cat-btn" onclick="deleteSubscription('${sub.id}')">
                    <i data-lucide="minus-circle"></i>
                </button>
            </div>
        `;
        elements.settingsSubscriptionList.insertAdjacentHTML('beforeend', itemHtml);
    });
    lucide.createIcons();
}

window.deleteSubscription = async function(id) {
    const idx = state.subscriptions.findIndex(s => s.id === id);
    if (idx !== -1) {
        const deleted = state.subscriptions.splice(idx, 1)[0];
        await saveState();
        showNotificationToast('정기 결제 삭제', `"${deleted.name}" 내역이 삭제되었습니다.`, true);
        renderApp();
    }
};

// --- Theme Manager ---
function applyTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    state.theme = themeName;
    saveState();
    
    if (themeName === 'dark') elements.themeIcon.setAttribute('data-lucide', 'sun');
    else elements.themeIcon.setAttribute('data-lucide', 'moon');
    
    lucide.createIcons();
    renderStatsScreen();
}

// --- REAL REAL-TIME STOCK PRICING SYNC ENGINE (Yahoo Finance API) ---
function normalizeTicker(symbol) {
    const clean = symbol.trim().toUpperCase();
    if (/^\d{6}$/.test(clean)) {
        return `${clean}.KS`;
    }
    return clean;
}

async function fetchStockPrice(symbol) {
    const ticker = normalizeTicker(symbol);
    const directUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}`;
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(directUrl)}`;
    
    try {
        const res = await fetch(directUrl);
        if (res.ok) {
            const json = await res.json();
            if (json.chart && json.chart.result && json.chart.result[0]) {
                const livePrice = json.chart.result[0].meta.regularMarketPrice;
                if (livePrice && livePrice > 0) return livePrice;
            }
        }
    } catch (e) {
        console.warn(`Direct fetch failed for ${ticker}. Trying CORS Proxy...`, e);
    }
    
    try {
        const res = await fetch(proxyUrl);
        if (res.ok) {
            const wrapperJson = await res.json();
            if (wrapperJson && wrapperJson.contents) {
                const json = JSON.parse(wrapperJson.contents);
                if (json.chart && json.chart.result && json.chart.result[0]) {
                    const livePrice = json.chart.result[0].meta.regularMarketPrice;
                    if (livePrice && livePrice > 0) return livePrice;
                }
            }
        }
    } catch (e) {
        console.error(`CORS Proxy fetch failed for ${ticker}`, e);
    }
    
    return null;
}

async function syncRealTimeStockPrices(showToast = false) {
    if (state.investments.length === 0) {
        if (showToast) showNotificationToast('알림', '등록된 주식/ETF 종목이 없습니다.', false);
        return;
    }
    
    const syncIcon = document.getElementById('syncIcon');
    if (syncIcon) syncIcon.classList.add('spinning');
    
    let successCount = 0;
    
    for (let i = 0; i < state.investments.length; i++) {
        const inv = state.investments[i];
        const livePrice = await fetchStockPrice(inv.name);
        
        if (livePrice !== null && livePrice > 0) {
            inv.currentPrice = livePrice;
            successCount++;
        }
    }
    
    if (syncIcon) syncIcon.classList.remove('spinning');
    
    if (successCount > 0) {
        await saveState();
        renderApp();
        if (showToast) {
            showNotificationToast('동기화 완료', `성공적으로 ${successCount}개 종목의 실시간 마켓 가격을 연동했습니다.`, true);
        }
    } else {
        if (showToast) {
            showNotificationToast('동기화 실패', '주식 시장이 닫혀있거나 네트워크 연결 상태를 확인하세요.', false);
        }
    }
}

// --- Bind all DOM events ---
function initEventListeners() {
    // Input formatters setup
    setupCommaFormatting(elements.transAmount);
    setupCommaFormatting(elements.budgetInput);
    setupCommaFormatting(elements.newInvestPrice);
    setupCommaFormatting(elements.newInvestAvgPrice);
    setupCommaFormatting(elements.newSubCost);
    
    // Tab switching
    elements.tabItems.forEach(tab => {
        tab.addEventListener('click', () => {
            elements.tabItems.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const screenId = 'screen-' + tab.getAttribute('data-screen');
            elements.screens.forEach(screen => {
                if (screen.id === screenId) screen.classList.add('active');
                else screen.classList.remove('active');
            });
            
            renderApp();
        });
    });
    
    // Shortcuts click
    elements.setBudgetShortcutBtn.addEventListener('click', () => {
        document.querySelector('.tab-item[data-screen="settings"]').click();
        elements.budgetInput.focus();
    });
    
    elements.viewAllTransactionsBtn.addEventListener('click', () => {
        document.querySelector('.tab-item[data-screen="history"]').click();
    });
    
    // Theme toggler click
    elements.themeToggleBtn.addEventListener('click', () => {
        const next = state.theme === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        showNotificationToast(
            next === 'dark' ? '다크 모드' : '라이트 모드', 
            `가계부 테마가 ${next === 'dark' ? '어둡게' : '밝게'} 변경되었습니다.`, 
            true
        );
    });
    
    // Period filter segment click
    elements.periodSegments.forEach(seg => {
        seg.addEventListener('click', () => {
            elements.periodSegments.forEach(s => s.classList.remove('active'));
            seg.classList.add('active');
            activePeriodFilter = seg.getAttribute('data-period');
            renderHistoryScreen();
        });
    });
    
    // Modal window controls
    elements.fabAddBtn.addEventListener('click', () => {
        const today = new Date().toISOString().substring(0, 10);
        elements.transDate.value = today;
        elements.transAmount.value = '';
        elements.transMemo.value = '';
        elements.bottomSheetBackdrop.classList.add('active');
        elements.transAmount.focus();
    });
    
    const closeBottomSheet = () => {
        elements.bottomSheetBackdrop.classList.remove('active');
    };
    
    elements.closeBottomSheetBtn.addEventListener('click', closeBottomSheet);
    elements.bottomSheetBackdrop.addEventListener('click', (e) => {
        if (e.target === elements.bottomSheetBackdrop) closeBottomSheet();
    });
    
    // Segment toggle for Exp vs Inc inside modal
    elements.typeSegments.forEach(seg => {
        seg.addEventListener('click', () => {
            elements.typeSegments.forEach(s => s.classList.remove('active'));
            seg.classList.add('active');
            activeTransactionType = seg.getAttribute('data-type');
        });
    });
    
    // Save transaction submit
    elements.saveTransactionBtn.addEventListener('click', async () => {
        const amountVal = elements.transAmount.value;
        const amount = cleanFormattedNumber(amountVal);
        const date = elements.transDate.value;
        const categoryId = elements.transCategory.value;
        const memo = elements.transMemo.value.trim();
        
        if (amount <= 0) {
            showNotificationToast('입력 오류', '올바른 금액을 숫자로 입력해 주세요.', false);
            return;
        }
        
        if (!date) {
            showNotificationToast('입력 오류', '날짜를 선택해 주세요.', false);
            return;
        }
        
        const newTx = {
            id: 'tx-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            type: activeTransactionType,
            amount: amount,
            date: date,
            categoryId: categoryId,
            memo: memo
        };
        
        state.transactions.push(newTx);
        await saveState();
        closeBottomSheet();
        
        const lbl = activeTransactionType === 'expense' ? '지출' : '수입';
        showNotificationToast('등록 완료', `₩${amount.toLocaleString()} ${lbl} 내역이 안전하게 반영되었습니다.`, true);
        renderApp();
    });
    
    // Budget Save submit
    elements.saveBudgetBtn.addEventListener('click', async () => {
        const valStr = elements.budgetInput.value;
        const val = cleanFormattedNumber(valStr);
        
        if (val < 0) {
            showNotificationToast('입력 오류', '올바른 예산 금액을 입력하세요.', false);
            return;
        }
        
        state.budget = val;
        await saveState();
        showNotificationToast('예산 설정', `월 지출 예산이 ₩${val.toLocaleString()}원으로 변경되었습니다.`, true);
        renderApp();
    });
    
    // Custom Category add
    elements.addCategoryBtn.addEventListener('click', async () => {
        const name = elements.newCatName.value.trim();
        const color = elements.newCatColor.value;
        const group = elements.newCatGroup.value;
        
        if (!name) {
            showNotificationToast('입력 오류', '카테고리 이름을 입력하세요.', false);
            return;
        }
        
        const isDup = state.categories.some(c => c.name.toLowerCase() === name.toLowerCase());
        if (isDup) {
            showNotificationToast('입력 오류', '이미 동일한 이름의 카테고리가 존재합니다.', false);
            return;
        }
        
        const newCat = {
            id: 'cat-' + Date.now(),
            name: name,
            color: color,
            group: group
        };
        
        state.categories.push(newCat);
        await saveState();
        
        elements.newCatName.value = '';
        showNotificationToast('카테고리 추가', `[${formatGroupLabel(group)}] ${name} 카테고리가 생성되었습니다.`, true);
        
        populateCategoryDropdowns();
        renderApp();
    });
    
    // Investment Stocks Add or EDIT 분기 처리
    elements.addInvestmentBtn.addEventListener('click', async () => {
        const name = elements.newInvestName.value.trim().toUpperCase();
        const price = cleanFormattedNumber(elements.newInvestPrice.value);
        const avgPrice = cleanFormattedNumber(elements.newInvestAvgPrice.value);
        const qty = parseFloat(elements.newInvestQty.value) || 0;
        
        if (!name) {
            showNotificationToast('입력 오류', '종목명/코드를 입력하세요.', false);
            return;
        }
        if (price <= 0 || avgPrice <= 0 || qty <= 0) {
            showNotificationToast('입력 오류', '가격 및 수량을 올바르게 입력하세요.', false);
            return;
        }
        
        if (editingInvestmentId !== null) {
            // --- UPDATE (EDIT MODE) ---
            const inv = state.investments.find(i => i.id === editingInvestmentId);
            if (inv) {
                inv.name = name;
                inv.currentPrice = price;
                inv.avgPrice = avgPrice;
                inv.qty = qty;
                
                showNotificationToast('정보 수정 완료', `"${name}" 종목 정보가 성공적으로 업데이트되었습니다.`, true);
            }
            resetInvestmentEditMode();
        } else {
            // --- CREATE (ADD NEW) ---
            const isDup = state.investments.some(i => i.name === name);
            if (isDup) {
                showNotificationToast('입력 오류', '이미 동일한 종목이 등록되어 있습니다.', false);
                return;
            }
            
            const newInv = {
                id: 'inv-' + Date.now(),
                name: name,
                currentPrice: price,
                avgPrice: avgPrice,
                qty: qty
            };
            
            state.investments.push(newInv);
            
            elements.newInvestName.value = '';
            elements.newInvestPrice.value = '';
            elements.newInvestAvgPrice.value = '';
            elements.newInvestQty.value = '';
            
            showNotificationToast('투자 자산 등록', `"${name}" 주식/ETF가 성공적으로 포트폴리오에 등록되었습니다.`, true);
        }
        
        await saveState();
        syncRealTimeStockPrices(false);
        renderApp();
    });
    
    // Regular subscription add
    elements.addSubscriptionBtn.addEventListener('click', async () => {
        const name = elements.newSubName.value.trim();
        const cost = cleanFormattedNumber(elements.newSubCost.value);
        const day = parseInt(elements.newSubDay.value) || 0;
        
        if (!name) {
            showNotificationToast('입력 오류', '정기 결제 서비스명을 입력하세요.', false);
            return;
        }
        if (cost <= 0) {
            showNotificationToast('입력 오류', '올바른 월 결제액을 입력하세요.', false);
            return;
        }
        if (day < 1 || day > 31) {
            showNotificationToast('입력 오류', '결제일은 1일부터 31일 사이여야 합니다.', false);
            return;
        }
        
        const isDup = state.subscriptions.some(s => s.name.toLowerCase() === name.toLowerCase());
        if (isDup) {
            showNotificationToast('입력 오류', '이미 동일한 정기 결제가 등록되어 있습니다.', false);
            return;
        }
        
        const newSub = {
            id: 'sub-' + Date.now(),
            name: name,
            cost: cost,
            payDay: day
        };
        
        state.subscriptions.push(newSub);
        await saveState();
        
        elements.newSubName.value = '';
        elements.newSubCost.value = '';
        elements.newSubDay.value = '';
        
        showNotificationToast('정기 결제 등록', `"${name}" 정기 결제가 등록되었습니다.`, true);
        renderApp();
    });
    
    // Manual Stock sync button click
    elements.syncStockBtn.addEventListener('click', () => {
        syncRealTimeStockPrices(true);
    });
    
    // Reset Database
    elements.resetDataBtn.addEventListener('click', async () => {
        if (confirm("정말로 Finance Tracker의 모든 자산 포트폴리오와 내역을 초기화하시겠습니까?\n이 작업은 복구가 불가능합니다.")) {
            state.transactions = [];
            state.investments = [];
            state.subscriptions = [];
            state.budget = 0;
            await saveState();
            showNotificationToast('초기화 완료', '모든 로컬 데이터가 안전하게 파기되었습니다.', true);
            
            elements.budgetInput.value = '';
            renderApp();
        }
    });
    
    // --- Auth Events Binding ---
    elements.toggleSignInBtn.addEventListener('click', () => {
        activeAuthMode = 'signin';
        elements.toggleSignInBtn.classList.add('active');
        elements.toggleSignUpBtn.classList.remove('active');
        elements.authSubmitBtn.textContent = '로그인';
    });
    
    elements.toggleSignUpBtn.addEventListener('click', () => {
        activeAuthMode = 'signup';
        elements.toggleSignUpBtn.classList.add('active');
        elements.toggleSignInBtn.classList.remove('active');
        elements.authSubmitBtn.textContent = '회원가입';
    });
    
    elements.authSubmitBtn.addEventListener('click', handleAuthSubmit);
    
    // Support enter key submission
    elements.authPassword.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleAuthSubmit();
    });
    
    // Sign out action
    elements.signOutBtn.addEventListener('click', async () => {
        if (confirm("정말로 로그아웃하시겠습니까?")) {
            try {
                await auth.signOut();
                showNotificationToast('로그아웃', '성공적으로 로그아웃되었습니다.', true);
            } catch (e) {
                console.error("Signout error: ", e);
                showNotificationToast('오류', '로그아웃 도중 문제가 발생했습니다.', false);
            }
        }
    });
}

// --- App Bootstrap ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Event listeners & visual formats
    document.getElementById('greetingDate').textContent = getGreetingDate();
    initEventListeners();
    
    // 2. Initialize Auth state listeners (triggers data fetch & rendering automatically on success)
    initAuthListener();
    
    // Start interval timers
    setInterval(updateStatusTime, 30000);
});
