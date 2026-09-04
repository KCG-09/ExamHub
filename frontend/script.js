// ============================================================ // THEME //
function toggleTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const newTheme = isDark ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('examhub_theme', newTheme);
  const icon = isDark ? '🌙' : '☀️';
  document.querySelectorAll('.theme-toggle').forEach(b => b.textContent = icon);
}
(function() {
  const saved = localStorage.getItem('examhub_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  document.querySelectorAll('.theme-toggle').forEach(b => b.textContent = saved === 'dark' ? '☀️' : '🌙');
})();

// ============================================================ // DATABASE — IndexedDB primary, localStorage fallback //
const _dbCache = {};
let _idb = null;
function _idbOpen() {
  return new Promise((res, rej) => {
    const req = indexedDB.open('ExamHub_DB', 2);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('store')) db.createObjectStore('store', { keyPath: 'k' });
    };
    req.onsuccess = e => res(e.target.result);
    req.onerror = () => rej(req.error);
  });
}
async function _idbGet(key) {
  try {
    const db = _idb || (_idb = await _idbOpen());
    return new Promise((res) => {
      const tx = db.transaction('store', 'readonly');
      const req = tx.objectStore('store').get(key);
      req.onsuccess = () => res(req.result ? req.result.v : null);
      req.onerror = () => res(null);
    });
  } catch { return null; }
}
async function _idbSet(key, val) {
  try {
    const db = _idb || (_idb = await _idbOpen());
    return new Promise((res) => {
      const tx = db.transaction('store', 'readwrite');
      tx.objectStore('store').put({ k: key, v: val });
      tx.oncomplete = () => res(true);
      tx.onerror = () => res(false);
    });
  } catch { return false; }
}
async function _loadCacheFromIDB() {
  try {
    const db = _idb || (_idb = await _idbOpen());
    return new Promise((res) => {
      const tx = db.transaction('store', 'readonly');
      const req = tx.objectStore('store').getAll();
      req.onsuccess = () => { (req.result || []).forEach(row => { _dbCache[row.k] = row.v; }); res(); };
      req.onerror = () => res();
    });
  } catch { return; }
}

const DB = {
  get(key) {
    if (_dbCache[key] !== undefined) return _dbCache[key];
    const v = JSON.parse(localStorage.getItem('examhub_' + key));
    if (v !== null) _dbCache[key] = v;
    return v;
  },
  set(key, val) {
    _dbCache[key] = val;
    try { localStorage.setItem('examhub_' + key, JSON.stringify(val)); } catch(e) {}
    _idbSet(key, val).catch(() => {});
    try { syncChannel.postMessage({ key, val, ts: Date.now() }); } catch(e) {}
  },
  init() {
    if (!DB.get('initialized')) {
      DB.set('users', [
        { id:1, username:'admin', password:'admin123', role:'admin', name:'System Admin', email:'admin@examhub.com', created:'2024-01-01' },
        { id:2, username:'teacher1', password:'teach123', role:'teacher', name:'Dr. Sarah Johnson', email:'sarah@examhub.com', created:'2024-01-05', subject:'Mathematics' },
        { id:3, username:'teacher2', password:'teach123', role:'teacher', name:'Prof. Mike Chen', email:'mike@examhub.com', created:'2024-01-06', subject:'Science' },
        { id:4, username:'student1', password:'stud123', role:'student', name:'Alice Thompson', email:'alice@examhub.com', created:'2024-02-01' },
        { id:5, username:'student2', password:'stud123', role:'student', name:'Bob Martinez', email:'bob@examhub.com', created:'2024-02-02' },
        { id:6, username:'student3', password:'stud123', role:'student', name:'Carol Williams', email:'carol@examhub.com', created:'2024-02-03' }
      ]);
      DB.set('subjects', [
        { id:1, name:'Mathematics', code:'MATH101', description:'Algebra, Calculus & Statistics', createdBy:2 },
        { id:2, name:'Physics', code:'PHY101', description:'Mechanics, Optics & Waves', createdBy:3 },
        { id:3, name:'Chemistry', code:'CHE101', description:'Organic & Inorganic Chemistry', createdBy:3 },
        { id:4, name:'Computer Science', code:'CS101', description:'Programming, Data Structures & Algorithms', createdBy:2 },
        { id:5, name:'English', code:'ENG101', description:'Literature, Grammar & Composition', createdBy:2 }
      ]);
      DB.set('chapters', [
        { id:1, subjectId:1, name:'Algebra', order:1 },
        { id:2, subjectId:1, name:'Calculus', order:2 },
        { id:3, subjectId:1, name:'Statistics', order:3 },
        { id:4, subjectId:2, name:'Mechanics', order:1 },
        { id:5, subjectId:2, name:'Optics', order:2 },
        { id:6, subjectId:3, name:'Organic Chemistry', order:1 },
        { id:7, subjectId:4, name:'Programming Basics', order:1 },
        { id:8, subjectId:4, name:'Data Structures', order:2 },
        { id:9, subjectId:4, name:'Inorganic Chemistry', order:2 },
        { id:10, subjectId:5, name:'Literature', order:1 }
      ]);
      DB.set('questions', [
        { id:1, subjectId:1, chapterId:1, text:'What is the value of π to 2 decimal places?', definition:'Pi (π) is a mathematical constant representing the ratio of a circle\'s circumference to its diameter.', options:['3.14','3.16','3.12','3.18'], correct:0, marks:1, createdBy:2, aiGenerated:false },
        { id:2, subjectId:1, chapterId:1, text:'If x² = 144, what is the value of x?', definition:'Quadratic equations involve variables raised to the power of 2.', options:['10','12','14','16'], correct:1, marks:2, createdBy:2, aiGenerated:false },
        { id:3, subjectId:1, chapterId:2, text:'What is the derivative of sin(x)?', definition:'Differentiation is the process of finding the rate at which a function changes.', options:['-cos(x)','cos(x)','-sin(x)','tan(x)'], correct:1, marks:3, createdBy:2, aiGenerated:false },
        { id:4, subjectId:1, chapterId:3, text:'The sum of angles in a triangle is:', definition:'A triangle is a polygon with three sides and three interior angles.', options:['90°','180°','270°','360°'], correct:1, marks:1, createdBy:2, aiGenerated:false },
        { id:5, subjectId:1, chapterId:3, text:'What is 15% of 200?', definition:'Percentage is a number expressed as a fraction of 100.', options:['25','30','35','40'], correct:1, marks:1, createdBy:2, aiGenerated:false },
        { id:6, subjectId:2, chapterId:4, text:'What is the SI unit of force?', definition:'The SI unit system is the International System of Units used for scientific measurement.', options:['Watt','Joule','Newton','Pascal'], correct:2, marks:1, createdBy:3, aiGenerated:false },
        { id:7, subjectId:2, chapterId:4, text:'Speed of light in vacuum is approximately:', definition:'The speed of light is a universal physical constant denoted by c.', options:['2×10⁸ m/s','3×10⁸ m/s','4×10⁸ m/s','5×10⁸ m/s'], correct:1, marks:2, createdBy:3, aiGenerated:false },
        { id:8, subjectId:2, chapterId:4, text:'What does F=ma represent?', definition:'Newton\'s laws of motion describe the relationship between force, mass, and acceleration.', options:["Hooke's Law","Newton's 2nd Law","Ohm's Law","Boyle's Law"], correct:1, marks:2, createdBy:3, aiGenerated:false },
        { id:9, subjectId:3, chapterId:7, text:'What is the atomic number of Carbon?', definition:'The atomic number of an element is the number of protons in the nucleus of an atom.', options:['4','6','8','12'], correct:1, marks:1, createdBy:3, aiGenerated:false },
        { id:10, subjectId:3, chapterId:6, text:'The pH of pure water is:', definition:'pH is a scale used to specify the acidity or basicity of an aqueous solution.', options:['5','6','7','8'], correct:2, marks:1, createdBy:3, aiGenerated:false },
        { id:11, subjectId:4, chapterId:8, text:'What does HTML stand for?', definition:'HTML is the standard markup language for creating web pages and web applications.', options:['Hyper Text Markup Language','High Tech Modern Language','Hyper Transfer Markup Language','None'], correct:0, marks:1, createdBy:2, aiGenerated:false },
        { id:12, subjectId:4, chapterId:9, text:'Which data structure uses LIFO principle?', definition:'LIFO stands for Last In, First Out — a method for organizing data access.', options:['Queue','Stack','Array','Tree'], correct:1, marks:2, createdBy:2, aiGenerated:false },
        { id:13, subjectId:4, chapterId:9, text:'Time complexity of binary search is:', definition:'Time complexity measures how the runtime of an algorithm grows with input size.', options:['O(n)','O(n²)','O(log n)','O(1)'], correct:2, marks:3, createdBy:2, aiGenerated:false },
        { id:14, subjectId:4, chapterId:8, text:'What is a closure in JavaScript?', definition:'Closures are a fundamental concept in JavaScript related to scope and function access.', options:['A loop construct','A function with access to outer scope','A type of variable','An array method'], correct:1, marks:4, createdBy:2, aiGenerated:false },
        { id:15, subjectId:5, chapterId:10, text:'Who wrote "Romeo and Juliet"?', definition:'Elizabethan literature refers to the body of work produced during the reign of Queen Elizabeth I.', options:['Charles Dickens','William Shakespeare','Jane Austen','Mark Twain'], correct:1, marks:1, createdBy:2, aiGenerated:false }
      ]);
      DB.set('exams', [
        { id:1, title:'Mathematics Mid-Term', subjectId:1, questionIds:[1,2,3,4,5], duration:30, createdBy:2, active:true, created:'2024-03-01', passMark:60, randomize:true },
        { id:2, title:'Physics Fundamentals', subjectId:2, questionIds:[6,7,8], duration:20, createdBy:3, active:true, created:'2024-03-05', passMark:60, randomize:true },
        { id:3, title:'Computer Science Quiz', subjectId:4, questionIds:[11,12,13,14], duration:25, createdBy:2, active:true, created:'2024-03-10', passMark:70, randomize:true },
        { id:4, title:'Chemistry Basics', subjectId:3, questionIds:[9,10], duration:15, createdBy:3, active:false, created:'2024-03-12', passMark:60, randomize:false }
      ]);
      DB.set('results', [
        { id:1, examId:1, userId:4, score:80, totalMarks:8, earnedMarks:6, answers:{0:0,1:1,2:1,3:1,4:0}, questionOrder:[1,2,3,4,5], timeTaken:1450, tabSwitches:0, violations:[], date:'2024-03-02', completed:true, timePerQuestion:{0:180,1:220,2:310,3:150,4:590} },
        { id:2, examId:2, userId:4, score:66.7, totalMarks:5, earnedMarks:3, answers:{0:2,1:1,2:1}, questionOrder:[6,7,8], timeTaken:900, tabSwitches:0, violations:[], date:'2024-03-06', completed:true, timePerQuestion:{0:280,1:340,2:280} },
        { id:3, examId:1, userId:5, score:60, totalMarks:10, earnedMarks:7, answers:{0:0,1:1,2:2,3:1}, questionOrder:[1,1,2,3,4,5], timeTaken:1100, tabSwitches:0, violations:[], date:'2024-03-11', completed:true, timePerQuestion:{0:150,1:300,2:280,3:370} },
        { id:4, examId:3, userId:5, score:75, totalMarks:10, earnedMarks:7, answers:{0:0,1:1,2:2,3:1}, questionOrder:[11,12,13,14], timeTaken:1200, tabSwitches:0, violations:[], date:'2024-03-02', completed:true, timePerQuestion:{0:210,1:190,2:300,3:250,4:250} },
        { id:6, examId:1, userId:6, score:50, totalMarks:10, earnedMarks:5, answers:{0:0,1:1,2:0,3:0}, questionOrder:[12,14,13,11], timeTaken:1300, tabSwitches:0, violations:[], date:'2024-03-11', completed:true, timePerQuestion:{0:280,1:400,2:310,3:310} }
      ]);
      DB.set('nextId', { user:7, subject:6, chapter:11, question:16, exam:5, result:7 });
      DB.set('initialized', true);
    }
  },
  nextId(type) {
    const ids = DB.get('nextId') || {};
    const id = ids[type] || 1;
    ids[type] = id + 1;
    DB.set('nextId', ids);
    return id;
  }
};
let syncChannel;
try { syncChannel = new BroadcastChannel('examhub_sync'); } catch(e) { syncChannel = { postMessage(){}, onmessage:null }; }
syncChannel.onmessage = (e) => {
  if (currentUser && !examActive) {
    const currentPage = document.querySelector('.sidebar-nav a.active');
    if (currentPage) navigate(currentPage.dataset.page);
  }
};

const API_URL = "http://localhost:5000";

async function loadUsersFromBackend() {
    try {
        const response = await fetch(`${API_URL}/api/users`);

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        const data = await response.json();

        if (data.success) {
            DB.set("users", data.users);
            console.log("Users loaded from PostgreSQL:", data.users);
            return data.users;
        }

        return [];
    } catch (error) {
        console.error("Could not load users from backend:", error);
        return DB.get("users") || [];
    }
}
async function loadExamsFromBackend() {
    try {
        const response = await fetch(`${API_URL}/api/exams`);
        const data = await response.json();

        if (!data.success) {
            console.error("Failed to load exams:", data.message);
            return [];
        }

        const backendExams = data.exams || [];
        const formattedExams = [];

        for (const exam of backendExams) {

            const questionResponse = await fetch(
                `${API_URL}/api/exams/${exam.id}/questions`
            );

            const questionData = await questionResponse.json();

            const questions = (questionData.questions || []).map(q => {

                const correctMap = {
                    A: 0,
                    B: 1,
                    C: 2,
                    D: 3
                };

                return {
                    id: q.id,
                    text: q.question_text,
                    options: [
                        q.option_a,
                        q.option_b,
                        q.option_c,
                        q.option_d
                    ],
                    correct: correctMap[String(q.correct_option).trim().toUpperCase()],
                    marks: q.marks || 1,
                    difficulty: q.difficulty || "easy",
                    chapterId: q.chapter_id
                };
            });

            questions.forEach(q => {
                DB.set(`question_${q.id}`, q);
            });

            const questionIds = questions.map(q => q.id);

            formattedExams.push({
                id: exam.id,
                title: exam.title,
                subject: exam.subject,
                questionIds: questionIds,
                duration: exam.duration_minutes,
                totalMarks: exam.total_marks,
                active: exam.status === "active",
                randomize: false,
                passMark: 60,
                created: exam.created_at
            });
        }

        DB.set("exams", formattedExams);
        DB.set("questions", formattedExams.flatMap(exam =>
            exam.questionIds.map(id => DB.get(`question_${id}`))
        ));

        console.log("Exams loaded from PostgreSQL:", formattedExams);

        return formattedExams;

    } catch (error) {
        console.error("Error loading exams from backend:", error);
        return [];
    }
}

_loadCacheFromIDB().then(async () => {
    DB.init();
    await loadUsersFromBackend();
});

// ============================================================ // AUTH //
let currentUser = null;
let examState = null;
let timerInterval = null;
let tabSwitchCount = 0;
let questionStartTime = null;
var pages = {};

async function doLogin() {
  const u = document.getElementById('login-user').value.trim();
  const p = document.getElementById('login-pass').value.trim();
  const r = document.getElementById('login-role').value;

  if (!u || !p) {
    toast('Please enter username and password.', 'error');
    return;
  }

  try {
    const response = await fetch('http://localhost:5000/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        username: u,
        password: p,
        role: r
      })
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      toast(data.message || 'Invalid credentials.', 'error');
      return;
    }

    const user = data.user;

    currentUser = user;

    sessionStorage.setItem(
      'examhub_session',
      JSON.stringify(user)
    );

    document.getElementById('auth-page').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');

    document.getElementById('topbar-user').textContent =
      user.full_name || user.username;

    const roleEl = document.getElementById('topbar-role');

    roleEl.textContent = user.role;
    roleEl.className = `badge-role badge-${user.role}`;

    buildSidebar();
    navigate('dashboard');

  } catch (error) {
    console.error('Login error:', error);
    toast(
      'Cannot connect to ExamHub server. Make sure backend is running.',
      'error'
    );
  }
}
function doLogout() {
  if (examActive) { if (!confirm('An exam is in progress. Logout anyway?')) return; endExam(true); }
  sessionStorage.removeItem('examhub_session');
  currentUser = null;
  document.getElementById('app').classList.add('hidden');
  document.getElementById('auth-page').classList.remove('hidden');
  document.getElementById('login-pass').value = '';
}

// ============================================================ // NAVIGATION //
const NAV = {
  student: [
    { id:'dashboard', label:'Dashboard', icon:'📊' },
    { id:'exams', label:'Available Exams', icon:'📝' },
    { id:'my-results', label:'My Results', icon:'✅' },
    { id:'performance', label:'Performance', icon:'📈' }
  ],
  teacher: [
    { id:'dashboard', label:'Dashboard', icon:'📊' },
    { id:'subjects', label:'Subjects & Chapters', icon:'📚' },
    { id:'questions', label:'Question Bank', icon:'❓' },
    { id:'manage-exams', label:'Manage Exams', icon:'📄' },
    { id:'student-results', label:'Student Results', icon:'✅' },
    { id:'reports', label:'Reports', icon:'📈' }
  ],
  admin: [
    { id:'dashboard', label:'Dashboard', icon:'📊' },
    { id:'users', label:'Users', icon:'👥' },
    { id:'subjects', label:'Subjects & Chapters', icon:'📚' },
    { id:'questions', label:'Questions', icon:'❓' },
    { id:'manage-exams', label:'Exams', icon:'📄' },
    { id:'admin-results', label:'All Results', icon:'✅' },
    { id:'system-report', label:'System Report', icon:'📈' }
  ]
};
function buildSidebar() {
  const nav = NAV[currentUser.role];
  document.getElementById('sidebar-nav').innerHTML = nav.map(item => `
    <a onclick="navigate('${item.id}')" data-page="${item.id}">
      <span style="font-size:15px;">${item.icon}</span> <span>${item.label}</span>
    </a>`).join('');
}
function navigate(page) {
  const renderer = pages[page];
  document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.toggle('active', a.dataset.page === page));
  document.getElementById('page-content').innerHTML = renderer ? renderer() : `<div class="page-header"><h1>Not found</h1></div>`;
  attachPageEvents(page);
}

// ============================================================ // UTILS //
function toast(msg, type='info') {
  const el = document.createElement('div');
  el.className = `toast-item ${type}`;
  el.textContent = msg;
  document.getElementById('toast').appendChild(el);
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => el.remove(), 3500);
}
function showModal(html) {
  document.getElementById('modal-container').innerHTML = `<div class="modal-overlay" onclick="if(event.target===this)closeModal()">${html}</div>`;
}
function closeModal() { document.getElementById('modal-container').innerHTML = ''; }
function getSubjectName(id) { const s = (DB.get('subjects')||[]).find(x=>x.id===id); return s ? s.name : '—'; }
function getChapterName(id) { const c = (DB.get('chapters')||[]).find(x=>x.id===id); return c ? c.name : '—'; }
function getChaptersBySubject(subId) { return (DB.get('chapters')||[]).filter(c=>c.subjectId===subId); }
function getUserName(id) { const u = (DB.get('users')||[]).find(x=>x.id===id); return u ? u.name : 'Unknown'; }
function getExam(id) { return (DB.get('exams')||[]).find(x=>x.id===id); }
function getQuestion(id) { return (DB.get('questions')||[]).find(x=>x.id===id); }
function scoreGrade(score) {
  if (score>=90) return {grade:'A+',color:'#065f46',bg:'#d1fae5'};
  if (score>=80) return {grade:'A',color:'#065f46',bg:'#d1fae5'};
  if (score>=70) return {grade:'B',color:'#1e40af',bg:'#dbeafe'};
  if (score>=60) return {grade:'C',color:'#92400e',bg:'#fef3c7'};
  return {grade:'F',color:'#991b1b',bg:'#fee2e2'};
}
function formatTime(secs) { const m=Math.floor(secs/60),s=secs%60; return `${m}m ${s}s`; }
function shuffle(arr) { const a=[...arr]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function calcIntegrityScore(tabSwitches) { return Math.max(0,100-tabSwitches*30); }
function integrityBadge(tabSwitches) {
  if (tabSwitches===0) return '<span class="integrity-score integrity-high">✓ Clean</span>';
  return `<span class="integrity-score integrity-low">⚠ Switch${tabSwitches>1?'es':''}</span>`;
}
function getCurrentTimeString() {
  if (!examState) return '00:00:00';
  const elapsed = examState.exam.duration*60-examState.timeLeft;
  return [Math.floor(elapsed/3600),Math.floor((elapsed%3600)/60),elapsed%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function getUniqueQuestions(examId, userId, questionIds) {
  const allResults = DB.get('results') || [];
  const recentTwo = allResults.filter(r => r.examId===examId && r.userId!==userId).slice(-2);
  const usedOrder = new Set();
  recentTwo.forEach(r => { const used = r.questionOrder || []; used.slice(0,10).forEach(qid => usedOrder.add(qid)); });
  const preferred = questionIds.filter(id => !usedOrder.has(id));
  const fallback = questionIds.filter(id => usedOrder.has(id));
  if (preferred.length >= questionIds.length) return shuffle(preferred).slice(0, questionIds.length);
  return shuffle([...preferred, ...fallback]).slice(0, questionIds.length);
}
function setupAntiCheat() {
  document.addEventListener('visibilitychange', _visHandler);
  document.addEventListener('copy', _preventCopy);
  document.addEventListener('paste', _preventCopy);
  document.addEventListener('contextmenu', _preventCtx);
}
function teardownAntiCheat() {
  document.removeEventListener('visibilitychange', _visHandler);
  document.removeEventListener('copy', _preventCopy);
  document.removeEventListener('paste', _preventCopy);
  document.removeEventListener('contextmenu', _preventCtx);
}
function _visHandler() {
  if (!examActive) return;
  if (document.hidden) {
    tabSwitchCount++;
    if (examState) examState.tabSwitches = tabSwitchCount;
    examState.violations.push({ type:'tab_switch', time:getCurrentTimeString() });
    showTabSwitchWarning();
  }
}
function _preventCopy(e) { if (examActive) { e.preventDefault(); toast('Disabled during exam', 'error'); } }
function _preventCtx(e) { if (examActive) e.preventDefault(); }
function showTabSwitchWarning() {
  const overlay = document.createElement('div');
  overlay.className = 'focus-lost';
  overlay.id = 'ts-overlay';
  overlay.innerHTML = `<h2>⚠ Tab Switch Detected!</h2><div class="warning-count">${tabSwitchCount}</div><p>You switched tabs or minimized the window.<br><strong>Your exam is being auto-submitted now.</strong></p>`;
  document.body.appendChild(overlay);
  setTimeout(() => { endExam(false); }, 1800);
}

// ============================================================ // EXAM FLOW //
let examActive = false;
  pages.exams = () => {

    setTimeout(async () => {

        const exams = await loadExamsFromBackend();
        const container = document.getElementById("page-content");

        if (!container) return;

        if (!exams || exams.length === 0) {
            container.innerHTML = `
                <div class="page-header">
                    <h1>Available Exams</h1>
                </div>

                <div class="empty-state">
                    <h3>No active exams available</h3>
                    <p>There are currently no exams available.</p>
                </div>
            `;
            return;
        }

        // Check attempts for every exam
        const examStatus = await Promise.all(
            exams.map(async exam => {

                try {
                    const response = await fetch(
                        `${API_URL}/api/exams/${exam.id}/attempt/${currentUser.id}`
                    );

                    const data = await response.json();

                    return {
                        exam,
                        attempted: data.attempted,
                        attempt: data.attempt
                    };

                } catch (error) {

                    console.error(
                        "Error checking exam attempt:",
                        error
                    );

                    return {
                        exam,
                        attempted: false,
                        attempt: null
                    };
                }
            })
        );

        container.innerHTML = `
            <div class="page-header">
                <h1>Available Exams</h1>
                <p>Select an exam to begin.</p>
            </div>

            <div class="exam-grid">

                ${examStatus.map(({ exam, attempted, attempt }) => `

                    <div class="exam-card">

                        <div class="exam-card-header">

                            <h3>${exam.title}</h3>

                            <span class="badge ${
                                attempted
                                    ? "badge-secondary"
                                    : "badge-success"
                            }">
                                ${attempted ? "Completed" : "Active"}
                            </span>

                        </div>

                        <div class="exam-info">

                            <div>
                                <strong>Subject</strong>
                                <span>${exam.subject || "—"}</span>
                            </div>

                            <div>
                                <strong>Questions</strong>
                                <span>${exam.questionIds.length}</span>
                            </div>

                            <div>
                                <strong>Marks</strong>
                                <span>${exam.totalMarks}</span>
                            </div>

                            <div>
                                <strong>Duration</strong>
                                <span>${exam.duration} minutes</span>
                            </div>

                        </div>

                        ${
                            attempted
                                ? `
                                    <div class="exam-completed">
                                        <strong>✓ Exam Submitted</strong>
                                        <p>
                                            Score:
                                            <strong>
                                                ${attempt.score}%
                                            </strong>
                                        </p>
                                    </div>
                                `
                                : `
                                    <button
                                        class="btn btn-primary"
                                        onclick="startExam(${exam.id})">
                                        Start Exam
                                    </button>
                                `
                        }

                    </div>

                `).join("")}

            </div>
        `;

    }, 0);

    return `
        <div class="page-header">
            <h1>Available Exams</h1>
        </div>

        <div class="loading-state">
            <h3>Loading exams...</h3>
            <p>Please wait.</p>
        </div>
    `;
};

function startExam(examId) {
  const exam = getExam(examId);
  if (!exam) return;
  const totalMarks = (DB.get('questions')||[]).filter(q=>exam.questionIds.includes(q.id)).reduce((a,q)=>a+(q.marks||1),0);
  showModal(`<div class="modal"><h3>Ready to Start?</h3>
    <p><strong>${exam.title}</strong><br><br>
    ❓ ${exam.questionIds.length} questions &nbsp; ⭐ ${totalMarks} total marks<br>
    ${exam.randomize?'🔀 Questions randomized per student<br>':''}
    <strong style="color:var(--red);">⚠ Switching tabs will INSTANTLY auto-submit your exam</strong><br>
    🚫 Copy/paste and right-click disabled</p>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="closeModal();launchExam(${examId})">Begin Exam →</button>
    </div></div>`);
}
function launchExam(examId) {
  const exam = getExam(examId);
  if (!exam) return;
  const orderedIds = exam.randomize ? getUniqueQuestions(examId, currentUser.id, exam.questionIds) : exam.questionIds;
  const questions = orderedIds.map(id => getQuestion(id)).filter(Boolean);
  examState = { exam, questions, questionOrder: orderedIds, answers:{}, timePerQuestion:{}, current:0, timeLeft: exam.duration*60, startTime: Date.now() };
  examActive = true;
  tabSwitchCount = 0;
  examState.violations = [];
  examState.tabSwitches = 0;
  questionStartTime = Date.now();
  const layer = document.getElementById('exam-page-layer');
  layer.classList.remove('hidden');
  layer.innerHTML = renderExamPage();
  startTimer();
  setupAntiCheat();
}
function renderExamPage() {
  const { exam, questions, current, answers, timeLeft } = examState;
  const q = questions[current];
  const mins = String(Math.floor(timeLeft/60)).padStart(2,'0');
  const secs = String(timeLeft%60).padStart(2,'0');
  const timerClass = timeLeft<60?'danger':timeLeft<300?'warning':'';
  const answeredCount = Object.keys(answers).length;
  const totalMarks = questions.reduce((a,q,i)=>a+(q.marks||1),0);
  const earnedSoFar = questions.reduce((a,q,i)=>a+((answers[i]===q.correct)?(q.marks||1):0),0);
  return `
  <div class="exam-page-wrap"><div class="exam-container">
    <div class="exam-header">
      <div><div style="font-weight:700;font-family:'Fraunces',serif;">${exam.title}</div>
      <div style="display:flex;gap:8px;margin-top:3px;align-items:center;flex-wrap:wrap;">
        <span style="font-size:12px;color:var(--text2);">Q${current+1}/${questions.length}</span>
        <span style="font-size:12px;color:var(--text2);">·</span>
        <span style="font-size:12px;color:var(--text2);">${answeredCount} answered</span>
      </div></div>
      <div style="text-align:right;">
        <div class="exam-timer ${timerClass}" id="exam-timer">${mins}:${secs}</div>
        <div style="font-size:11px;color:var(--text3);margin-top:2px;">Time remaining</div>
      </div>
    </div>
    <div class="question-nav" id="q-nav">
      ${questions.map((q,i)=>`<div class="q-dot ${answers[i]!==undefined?'answered':''} ${i===current?'current':''}" onclick="goToQuestion(${i})">${i+1}</div>`).join('')}
    </div>
    <div class="question-card">
      <div class="question-num">Q${current+1} · ${getChapterName(q.chapterId)} <span class="marks-badge">⭐ ${q.marks||1} mark${(q.marks||1)>1?'s':''}</span></div>
      <div class="question-text">${q.text}</div>
      ${q.definition?`<div class="question-definition">${q.definition}</div>`:''}
      <div class="option-list">
        ${q.options.map((opt,i)=>`<div class="option-item ${answers[current]===i?'selected':''}" onclick="selectOption(${i})">
          <div class="option-letter">${String.fromCharCode(65+i)}</div>
          <div style="font-size:14px;">${opt}</div>
        </div>`).join('')}
      </div>
    </div>
    <div style="display:flex;gap:8px;justify-content:space-between;margin-top:1rem;">
      <button class="btn btn-secondary" onclick="prevQuestion()" ${current===0?'disabled':''}>← Previous</button>
      <button class="btn btn-danger" onclick="confirmSubmit()">Submit Exam</button>
      <button class="btn btn-primary" onclick="nextQuestion()" ${current===questions.length-1?'disabled':''}>Next →</button>
    </div>
  </div></div>`;
}
function startTimer() {
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!examState) { clearInterval(timerInterval); return; }
    examState.timeLeft--;
    const el = document.getElementById('exam-timer');
    if (el) {
      const mins = String(Math.floor(examState.timeLeft/60)).padStart(2,'0');
      const secs = String(examState.timeLeft%60).padStart(2,'0');
      el.textContent = `${mins}:${secs}`;
      el.className = `exam-timer ${examState.timeLeft<60?'danger':examState.timeLeft<300?'warning':''}`;
    }
    if (examState.timeLeft<=0) { clearInterval(timerInterval); toast('Time is up!', 'error'); endExam(false); }
  }, 1000);
}
function recordQuestionTime(idx) {
  if (questionStartTime) {
    const elapsed = Math.floor((Date.now()-questionStartTime)/1000);
    examState.timePerQuestion[idx] = (examState.timePerQuestion[idx]||0)+elapsed;
  }
  questionStartTime = Date.now();
}
function goToQuestion(idx) {
  recordQuestionTime(examState.current);
  examState.current = idx;
  document.getElementById('exam-page-layer').innerHTML = renderExamPage();
}
function nextQuestion() { goToQuestion(Math.min(examState.current+1, examState.questions.length-1)); }
function prevQuestion() { goToQuestion(Math.max(examState.current-1, 0)); }
function selectOption(idx) {
  examState.answers[examState.current] = idx;
  document.querySelectorAll('.option-item').forEach((el,i) => {
    el.classList.toggle('selected', i===idx);
    const letter = el.querySelector('.option-letter');
    if (i===idx) { letter.style.background = 'var(--accent)'; letter.style.color='white'; letter.style.borderColor='var(--accent)'; }
    else { letter.style.background=''; letter.style.color=''; letter.style.borderColor=''; }
  });
  document.querySelectorAll('.q-dot')[examState.current]?.classList.add('answered');
}
function confirmSubmit() {
  const answered = Object.keys(examState.answers).length, total = examState.questions.length;
  showModal(`<div class="modal"><h3>Submit Exam?</h3>
  <p>You answered <strong>${answered}/${total}</strong> questions.<br>
  ${total-answered>0?`<span style="color:var(--red);">${total-answered} unanswered.</span><br>`:'✅ All answered.<br>'}
  This cannot be undone.</p>
  <div class="modal-actions">
    <button class="btn btn-secondary" onclick="closeModal()">Continue</button>
    <button class="btn btn-primary" onclick="closeModal();endExam(false)">Submit →</button>
  </div></div>`);
}
async function endExam(aborted) {
    clearInterval(timerInterval);
    examActive = false;
    teardownAntiCheat();

    const layer = document.getElementById('exam-page-layer');

    if (layer) {
        layer.classList.add('hidden');
        layer.innerHTML = '';
    }

    const overlay = document.getElementById('ts-overlay');
    if (overlay) overlay.remove();

    if (!examState || aborted) {
        examState = null;
        navigate('exams');
        return;
    }

    recordQuestionTime(examState.current);

    const {
        exam,
        questions,
        answers
    } = examState;

    // Convert answers object into an array
    const answerArray = questions.map((q, index) => {
        return answers[index] !== undefined
            ? answers[index]
            : null;
    });

    try {

        const response = await fetch(
            `${API_URL}/api/exams/${exam.id}/submit`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    userId: currentUser.id,
                    answers: answerArray
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {

            if (response.status === 409) {
                alert("You have already submitted this exam. Re-exam is not allowed.");
            } else {
                alert(data.message || "Failed to submit exam.");
            }

            examState = null;
            navigate('exams');
            return;
        }

        // Save a local copy only for displaying the result
        const result = {
            id: data.result.id,
            examId: exam.id,
            userId: currentUser.id,
            score: Number(data.result.score),
            totalMarks: Number(data.result.total_marks),
            completed: true,
            date: new Date().toISOString().split('T')[0]
        };

        const results = DB.get('results') || [];

        results.push(result);

        DB.set('results', results);

        examState = null;

        alert("Exam submitted successfully!");

        navigate('exams');

    } catch (error) {

        console.error("Submit exam error:", error);

        alert(
            "Could not submit the exam. Please check that the backend server is running."
        );
    }
}

// ============================================================ // DEEP RESULT ANALYSIS //
function viewResult(resultId) {
  const result = (DB.get('results')||[]).find(r=>r.id===resultId);
  if (!result) return;
  const exam = getExam(result.examId);
  const questionOrder = result.questionOrder || (exam?exam.questionIds:[]);
  const questions = questionOrder.map(id=>getQuestion(id)).filter(Boolean);
  const correctCount = questions.filter((q,i)=>result.answers[i]===q.correct).length;
  const wrongCount = questions.filter((q,i)=>result.answers[i]!==undefined&&result.answers[i]!==q.correct).length;
  const skippedCount = questions.length-correctCount-wrongCount;
  const tpq = result.timePerQuestion||{};
  const timeValues = Object.values(tpq).filter(v=>v>0);
  const avgTime = timeValues.length?Math.round(timeValues.reduce((a,b)=>a+b,0)/timeValues.length):0;
  const maxTimeIdx = timeValues.length?Object.entries(tpq).filter(([,v])=>v>0).reduce((a,b)=>b[1]>a[1]?b:a,['0',0])[0]:null;
  const minTimeIdx = timeValues.length?Object.entries(tpq).filter(([,v])=>v>0).reduce((a,b)=>b[1]<a[1]?b:a,['0',Infinity])[0]:null;
  const diffStats = { easy:{t:0,c:0}, medium:{t:0,c:0}, hard:{t:0,c:0} };
  questions.forEach((q,i)=>{ const d=q.difficulty||'easy'; diffStats[d].t++; if(result.answers[i]===q.correct) diffStats[d].c++; });
  const allExamResults = (DB.get('results')||[]).filter(r=>r.examId===result.examId&&r.completed);
  const scores = allExamResults.map(r=>r.score).sort((a,b)=>a-b);
  const myRank = scores.length-scores.indexOf(result.score);
  const percentile = scores.length>1?Math.round((myRank/(scores.length-1))*100):100;
  const classAvg = scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0;
  const integrityPct = calcIntegrityScore(result.tabSwitches);
  const passed = result.score>=(exam?exam.passMark:60);
  const g = scoreGrade(result.score);

  document.getElementById('page-content').innerHTML = `
  <div style="max-width:860px;">
    <div class="result-score">
      <div class="big-score">${Math.round(result.score)}%</div>
      <div style="font-size:13.5px;color:var(--text2);margin-top:4px;">${result.earnedMarks||'?'}/${result.totalMarks||'?'} marks · ${questions.length} questions · ${formatTime(result.timeTaken)}</div>
      <div style="margin-top:12px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
        <span class="grade-badge" style="background:${g.bg};color:${g.color};">Grade: ${g.grade}</span>
        <span class="grade-badge" style="background:${passed?'#d1fae5':'#fee2e2'};color:${passed?'#065f46':'#991b1b'};">${passed?'✓ Passed':'✗ Failed'}</span>
        ${integrityBadge(result.tabSwitches)}
      </div>
    </div>
    <div class="grid-4" style="margin-bottom:1.4rem;">
      <div class="stat-card"><div class="stat-label">Correct</div><div class="stat-val" style="color:var(--green);">${correctCount}</div></div>
      <div class="stat-card"><div class="stat-label">Wrong</div><div class="stat-val" style="color:var(--red);">${wrongCount}</div></div>
      <div class="stat-card"><div class="stat-label">Skipped</div><div class="stat-val" style="color:var(--amber);">${skippedCount}</div></div>
      <div class="stat-card"><div class="stat-label">Marks</div><div class="stat-val">${result.earnedMarks||'?'}/${result.totalMarks||'?'}</div></div>
    </div>
    <div style="display:flex;gap:4px;margin-bottom:1.4rem;background:var(--bg2);border-radius:var(--radius);padding:4px;">
      <button class="btn btn-primary" id="tab-overview" onclick="switchAnalysisTab('overview')" style="flex:1;border-radius:8px;">📊 Overview</button>
      <button class="btn btn-secondary" id="tab-questions" onclick="switchAnalysisTab('questions')" style="flex:1;border-radius:8px;">❓ Questions</button>
      <button class="btn btn-secondary" id="tab-time" onclick="switchAnalysisTab('time')" style="flex:1;border-radius:8px;">⏱ Time</button>
      <button class="btn btn-secondary" id="tab-integrity" onclick="switchAnalysisTab('integrity')" style="flex:1;border-radius:8px;">🛡 Integrity</button>
    </div>
    <div id="analysis-overview">
      <div class="grid-2" style="margin-bottom:1.4rem;">
        <div class="card"><div class="card-title">Performance By Difficulty</div><div class="chart-wrap" style="height:190px;"><canvas id="resultPieChart"></canvas></div></div>
        <div class="card"><div class="card-title">Difficulty Breakdown</div>
          ${['easy','medium','hard'].map(d=>{ const s=diffStats[d]; const pct=s.t>0?Math.round(s.c/s.t*100):0; const color=pct>=70?'var(--green)':pct>=50?'var(--amber)':'var(--red)'; const tag={easy:'tag-green',medium:'tag-amber',hard:'tag-red'}[d];
          return `<div class="difficulty-row"><span class="tag ${tag}">${d}</span><div class="dbar"><div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%;background:${color};"></div></div></div><span class="dstats">${s.c}/${s.t}</span></div>`;}).join('')}
        </div>
      </div>
      ${scores.length>1?`<div class="card" style="margin-bottom:1.4rem;">
        <div class="card-title">Class Comparison</div><div class="card-sub">Among ${scores.length} students</div>
        <div class="grid-3">
          <div class="stat-card"><div class="stat-label">Your Score</div><div class="stat-val">${Math.round(result.score)}<span>%</span></div></div>
          <div class="stat-card"><div class="stat-label">Class Avg</div><div class="stat-val">${classAvg}<span>%</span></div></div>
          <div class="stat-card"><div class="stat-label">Percentile</div><div class="percentile-bar"><div class="percentile-fill" style="width:${percentile}%;"></div><div class="percentile-label">Top ${100-percentile}%</div></div></div>
        </div></div>`:''}
      <div class="insight-card"><div class="insight-icon ${correctCount/questions.length>=0.7?'green':'red'}">${correctCount/questions.length>=0.7?'🎯':'📉'}</div>
        <div class="insight-body"><h4>Overall Performance</h4><p>${correctCount/questions.length>=0.7?'Exceptional! You mastered this topic.':correctCount/questions.length>=0.5?'Good performance. Review missed questions.':'Significant improvement needed. Re-study the material.'}</p></div></div>
      <div class="insight-card"><div class="insight-icon blue">⏱</div>
        <div class="insight-body"><h4>Avg ${avgTime}s per question</h4><p>${avgTime>120?'Spent a lot of time per question. Work on decisive answering.':avgTime<20?'Very fast. Ensure you read questions carefully.':'Good pacing overall.'}</p></div></div>
    </div>
    <div class="card" id="analysis-questions" class="hidden">
      <div class="card-title" style="margin-bottom:1rem;">Question Review</div>
      ${questions.map((q,i)=>{ const userAns=result.answers[i]; const isSkipped=userAns===undefined; const isCorrect=userAns===q.correct; const ttime=tpq[i];
      return `<div style="padding:13px;border:1px solid var(--border);border-radius:var(--radius2);margin-bottom:9px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:5px;flex-wrap:wrap;gap:6px;">
          <span style="font-size:12px;font-weight:700;color:${isSkipped?'var(--amber)':isCorrect?'var(--green)':'var(--red)'};">${isSkipped?'⊘ Skipped':isCorrect?'✓ Correct':'✗ Incorrect'}</span>
          <span class="marks-badge">⭐ ${q.marks||1}m</span>
          ${ttime?`<span style="font-size:11px;color:var(--text3);">⏱ ${formatTime(ttime)}</span>`:''}
        </div>
        <div style="font-size:13.5px;font-weight:600;margin-bottom:6px;">Q${i+1}. ${q.text}</div>
        ${q.definition?`<div style="font-size:12px;color:var(--text2);margin-bottom:6px;">${q.definition}</div>`:''}
        ${!isSkipped&&!isCorrect?`<div style="font-size:12.5px;color:var(--red);margin-bottom:3px;">Your answer: ${q.options[userAns]}</div>`:''}
        ${!isCorrect?`<div style="font-size:12.5px;color:var(--green);">Correct: ${q.options[q.correct]}</div>`:''}
      </div>`; }).join('')}
    </div>
    <div id="analysis-time" class="hidden">
      <div class="grid-2" style="margin-bottom:1.4rem;">
        <div class="time-insight"><div style="font-weight:600;margin-bottom:0.8rem;">⏱ Time Summary</div>
          <div class="time-stat"><span>Total taken</span><span class="tval">${formatTime(result.timeTaken)}</span></div>
          <div class="time-stat"><span>Allotted</span><span class="tval">${exam?exam.duration:'—'}' min</span></div>
          <div class="time-stat"><span>Avg per question</span><span class="tval">${avgTime?formatTime(avgTime):'—'}</span></div>
          <div class="time-stat"><span>Fastest</span><span class="tval">${minTimeIdx==null&&tpq[minTimeIdx]?'—':(minTimeIdx!=null?'Q'+(parseInt(minTimeIdx)+1)+' ('+formatTime(tpq[minTimeIdx])+')':'—')}</span></div>
          <div class="time-stat"><span>Slowest</span><span class="tval">${maxTimeIdx==null&&tpq[maxTimeIdx]?'—':(maxTimeIdx!=null?'Q'+(parseInt(maxTimeIdx)+1)+' ('+formatTime(tpq[maxTimeIdx])+')':'—')}</span></div>
        </div>
        <div class="card"><div class="card-title">Time per Question</div><div class="chart-wrap" style="height:190px;"><canvas id="timeChart"></canvas></div></div>
      </div>
    </div>
    <div id="analysis-integrity" class="hidden">
      <div class="grid-3" style="margin-bottom:1.4rem;">
        <div class="stat-card"><div class="stat-label">Integrity</div><div class="stat-val" style="color:${integrityPct>=80?'var(--green)':integrityPct>=50?'var(--amber)':'var(--red)'};">${integrityPct}<span>%</span></div></div>
        <div class="stat-card"><div class="stat-label">Tab Switches</div><div class="stat-val" style="color:${result.tabSwitches===0?'var(--green)':'var(--red)'};">${result.tabSwitches}</div></div>
        <div class="stat-card"><div class="stat-label">Violations</div><div class="stat-val" style="color:${(result.violations||[]).length===0?'var(--green)':'var(--red)'};">${(result.violations||[]).length}</div></div>
      </div>
      <div class="card"><div class="card-title" style="margin-bottom:1rem;">Violation Log</div>
      ${(result.violations||[]).length===0?'<p style="text-align:center;padding:1.5rem;color:var(--green);">✅ No violations — clean exam</p>':
      `<table><thead><tr><th>#</th><th>Type</th><th>Time</th></tr></thead><tbody>${(result.violations||[]).map((v,i)=>`<tr><td>${i+1}</td><td><span class="tag tag-red">${v.type==='tab_switch'?'Tab Switch':'Violation'}</span></td><td style="font-family:monospace;">${v.time||'—'}</td></tr>`).join('')}</tbody></table>`}
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:1.4rem;flex-wrap:wrap;">
      <button class="btn btn-secondary" onclick="navigate('exams')">+ Back to Exams</button>
      <button class="btn btn-primary" onclick="navigate('performance')">Performance →</button>
    </div>
  </div>`;
  setTimeout(() => {
    const pieCtx = document.getElementById('resultPieChart');
    if (pieCtx) new Chart(pieCtx, { type:'doughnut', data:{ labels:['Correct','Wrong','Skipped'], datasets:[{ data:[correctCount,wrongCount,skippedCount], backgroundColor:['#16a34a','#dc2626','#d97706'], borderWidth:0 }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ position:'bottom' } } } });
    const timeCtx = document.getElementById('timeChart');
    if (timeCtx && Object.keys(tpq).length) new Chart(timeCtx, { type:'bar', data:{ labels:questions.map((_,i)=>`Q${i+1}`), datasets:[{ label:'s', data:questions.map((_,i)=>tpq[i]||0), backgroundColor: questions.map((q,i)=>result.answers[i]===q.correct?'#16a34a':'#dc2626'), borderRadius:4 }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ callback:v=>v+'s' } } } } });
  }, 150);
}
function switchAnalysisTab(tab) {
  ['overview','questions','time','integrity'].forEach(t => { const el=document.getElementById('analysis-'+t); if(el) el.classList.toggle('hidden', t!==tab); const btn=document.getElementById('tab-'+t); if(el) btn.classList.toggle('btn-primary',t===tab); btn.classList.toggle('btn-secondary',t!==tab); });
}

// ============================================================ // PAGES //
pages.dashboard = () => {
  if (currentUser.role==='student') return studentDashboard();
  if (currentUser.role==='teacher') return teacherDashboard();
  return adminDashboard();
};
function studentDashboard() {
  const displayName = currentUser.name || currentUser.full_name || currentUser.username;
  const results = (DB.get('results')||[]).filter(r=>r.userId===currentUser.id);
  const avg = results.length?Math.round(results.reduce((a,b)=>a+b.score,0)/results.length):0;
  const exams = DB.get('exams')||[];
  return `
  <div class="page-header"><h1>Welcome, ${displayName.split(' ')[0]}!</h1><p>Your learning overview</p></div>
  <div class="grid-4" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">Exams Taken</div><div class="stat-val">${results.length}</div></div>
    <div class="stat-card"><div class="stat-label">Avg Score</div><div class="stat-val">${avg}<span>%</span></div></div>
    <div class="stat-card"><div class="stat-label">Available</div><div class="stat-val">${exams.filter(e=>e.active).length}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">Recent Results</div>
    ${results.slice(-5).reverse().map(r=>{ const exam=getExam(r.examId); const g=scoreGrade(r.score);
    return `<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border);"><span style="font-weight:500;font-size:13.5px;">${exam?exam.title:'Unknown'}</span><div style="display:flex;gap:6px;align-items:center;"><span class="tag" style="background:${g.bg};color:${g.color};">${Math.round(r.score)}% ${g.grade}</span><button class="btn btn-secondary btn-sm" onclick="viewResult(${r.id})">View</button></div></div>`;}).join('')||'<p style="color:var(--text2);">No exams taken yet.</p>'}
    </div>
    <div class="card"><div class="card-title">Score Trend</div><div class="chart-wrap" style="height:190px;"><canvas id="dashChart"></canvas></div></div>
  </div>`;
}
function teacherDashboard() {
  const allExams = DB.get('exams')||[];
  const myExams = allExams.filter(e=>e.createdBy===currentUser.id);
  const myQuestions = (DB.get('questions')||[]).filter(q=>q.createdBy===currentUser.id);
  const allResults = DB.get('results')||[];
  const myResults = allResults.filter(r=>myExams.some(e=>e.id===r.examId));
  return `
  <div class="page-header"><h1>Teacher Dashboard</h1><p>Exams &amp; student performance</p></div>
  <div class="grid-4" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">My Exams</div><div class="stat-val">${myExams.length}</div></div>
    <div class="stat-card"><div class="stat-label">My Questions</div><div class="stat-val">${myQuestions.length}</div></div>
    <div class="stat-card"><div class="stat-label">Submissions</div><div class="stat-val">${myResults.length}</div></div>
    <div class="stat-card"><div class="stat-label">Avg Score</div><div class="stat-val">${myResults.length?Math.round(myResults.reduce((a,b)=>a+b.score,0)/myResults.length):0}<span>%</span></div></div>
  </div>
  <div class="card"><div class="card-title">My Exams</div>
  ${myExams.slice(-5).map(e=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--border);flex-wrap:wrap;gap:6px;"><span style="font-weight:500;font-size:13.5px;">${e.title}${e.randomize?'<span class="randomized-badge">🔀</span>':''}</span><span class="tag ${e.active?'tag-green':'tag-red'}">${e.active?'Active':'Inactive'}</span></div>`).join('')||'<p style="color:var(--text2);">No exams yet.</p>'}
  </div>`;
}
function adminDashboard() {
  const users = DB.get('users')||[];
  const exams = DB.get('exams')||[];
  const questions = DB.get('questions')||[];
  const results = DB.get('results')||[];
  return `
  <div class="page-header"><h1>Admin Dashboard</h1><p>Full system overview</p></div>
  <div class="grid-4" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">Users</div><div class="stat-val">${users.length}</div></div>
    <div class="stat-card"><div class="stat-label">Exams</div><div class="stat-val">${exams.length}</div></div>
    <div class="stat-card"><div class="stat-label">Questions</div><div class="stat-val">${questions.length}</div></div>
    <div class="stat-card"><div class="stat-label">Submissions</div><div class="stat-val">${results.length}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">User Distribution</div><div class="chart-wrap" style="height:210px;"><canvas id="dashChart"></canvas></div></div>
    <div class="card"><div class="card-title">Recent Activity</div>
    ${results.slice(-5).reverse().map(r=>{ const exam=exams.find(e=>e.id===r.examId); const user=users.find(u=>u.id===r.userId); const g=scoreGrade(r.score);
    return `<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);"><span style="font-size:13px;font-weight:500;">${user?user.name:'?'} · ${r.date}</span><span class="tag" style="background:${g.bg};color:${g.color};">${Math.round(r.score)}%</span></div>`;}).join('')}
    </div>
  </div>`;
}

// — SUBJECTS & CHAPTERS —
pages.subjects = () => {
  const subjects = DB.get('subjects')||[];
  const chapters = DB.get('chapters')||[];
  const questions = DB.get('questions')||[];
  return `
  <div class="page-header page-header-row"><div><h1>Subjects & Chapters</h1><p>Manage course structure</p></div><button class="btn btn-primary" onclick="addSubjectModal()">+ Add Subject</button></div>
  ${subjects.map(s=>{ const schaps=chapters.filter(c=>c.subjectId===s.id); const qcount=questions.filter(q=>q.subjectId===s.id).length;
  return `<div class="card" style="margin-bottom:0.9rem;">
    <div style="display:flex;justify-content:space-between;margin-left:8px;flex-wrap:wrap;gap:8px;">
      <div><span style="font-size:15.5px;font-weight:700;font-family:'Fraunces',serif;">${s.name}</span> <span style="font-size:12px;color:var(--text2);">${s.code}</span></div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-secondary btn-sm" onclick="addChapterModal(${s.id})">+ Chapter</button>
        <button class="btn btn-secondary btn-sm" onclick="editSubjectModal(${s.id})">Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteSubject(${s.id})">Delete</button>
      </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:7px;margin-top:9px;">
    ${schaps.map(c=>`<span style="background:var(--bg2);border:1px solid var(--border2);border-radius:20px;padding:4px 12px;display:flex;align-items:center;gap:6px;font-size:12px;">${c.name} <span style="cursor:pointer;color:var(--text3);" onclick="deleteChapter(${c.id})">×</span></span>`).join('')||'<span style="font-size:12.5px;color:var(--text3);">No chapters yet — click "+ Chapter" to add one</span>'}
    </div>
  </div>`;}).join('')||'<div class="card"><p style="color:var(--text2);">No subjects yet.</p></div>'}`;
};
function addSubjectModal(sid=null) {
  const subjects=DB.get('subjects')||[]; const s=sid?subjects.find(x=>x.id===sid):null;
  showModal(`<div class="modal"><h3>${s?'Edit':'Add'} Subject</h3>
  <div class="form-group"><label>Subject Name</label><input class="form-control" id="s-name" value="${s?.name||''}" placeholder="e.g. Mathematics"></div>
  <div class="form-group"><label>Subject Code</label><input class="form-control" id="s-code" value="${s?.code||''}" placeholder="e.g. MATH101"></div>
  <div class="form-group"><label>Description</label><textarea class="form-control" id="s-desc">${s?.description||''}</textarea></div>
  <div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveSubject(${sid||'null'})">Save</button></div></div>`);
}
function editSubjectModal(id) { addSubjectModal(id); }
function saveSubject(sid) {
  const name=document.getElementById('s-name').value.trim(), code=document.getElementById('s-code').value.trim(), desc=document.getElementById('s-desc').value.trim();
  if (!name||!code) { toast('Fill all fields', 'error'); return; }
  const subjects=DB.get('subjects')||[];
  const idx=subjects.findIndex(s=>s.id===sid);
  if (idx>-1) subjects[idx]={...subjects[idx],name,code,description:desc};
  else subjects.push({id:DB.nextId('subject'),name,code,description:desc,createdBy:currentUser.id});
  DB.set('subjects',subjects); closeModal(); toast(sid?'Subject updated!':'Subject added!','success'); navigate('subjects');
}
function deleteSubject(id) {
  if (!confirm('Delete this subject and all its chapters?')) return;
  DB.set('subjects',(DB.get('subjects')||[]).filter(s=>s.id!==id));
  DB.set('chapters',(DB.get('chapters')||[]).filter(c=>c.subjectId!==id));
  toast('Subject deleted','info'); navigate('subjects');
}
function addChapterModal(subjectId) {
  showModal(`<div class="modal"><h3>Add Chapter</h3>
  <div class="form-group"><label>Chapter Name</label><input class="form-control" id="ch-name" placeholder="e.g. Algebra Basics"></div>
  <div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveChapter(${subjectId})">Add Chapter</button></div></div>`);
}
function saveChapter(subjectId) {
  const name=document.getElementById('ch-name').value.trim();
  if (!name) { toast('Enter chapter name','error'); return; }
  const chapters=DB.get('chapters')||[];
  const order=chapters.filter(c=>c.subjectId===subjectId).length+1;
  chapters.push({id:DB.nextId('chapter'),subjectId,name,order});
  DB.set('chapters',chapters); closeModal(); toast('Chapter added!','success'); navigate('subjects');
}
function deleteChapter(id) {
  if (!confirm('Delete this chapter?')) return;
  DB.set('chapters',(DB.get('chapters')||[]).filter(c=>c.id!==id));
  toast('Chapter deleted','info'); navigate('subjects');
}

// — QUESTIONS —
pages.questions = () => {
  const questions=(DB.get('questions')||[]).filter(q=>currentUser.role==='admin'||q.createdBy===currentUser.id);
  return `
  <div class="page-header page-header-row"><div><h1>Question Bank</h1><p>${questions.length} questions</p></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
  <button class="btn btn-secondary" onclick="importQuestionsModal()">📥 Import from File</button>
  <button class="btn btn-primary" onclick="addQuestionModal()">+ Add Question</button>
  </div></div>
  <div class="card" style="margin-bottom:1rem;">
  <select class="form-control" id="q-filter-sub" style="width:auto;min-width:160px;display:inline-block;" onchange="filterQuestions()"><option value="">All Subjects</option>${(DB.get('subjects')||[]).map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select>
  <select class="form-control" id="q-filter-chap" style="width:auto;min-width:160px;display:inline-block;" onchange="filterQuestions()"><option value="">All Chapters</option></select>
  </div>
  <div class="card"><div class="table-wrap" id="q-table-wrap">${renderQuestionsTable(questions)}</div></div>`;
};
function renderQuestionsTable(questions) {
  return `<table><thead><tr><th>Question</th><th>Subject</th><th>Chapter</th><th>Marks</th><th>Actions</th></tr></thead><tbody>
  ${questions.map(q=>`<tr><td style="max-width:280px;">${q.text.length>60?q.text.slice(0,60)+'…':q.text}</td><td>${getSubjectName(q.subjectId)}</td><td>${getChapterName(q.chapterId)}</td><td><span class="marks-badge">⭐ ${q.marks||1}</span></td>
  <td style="display:flex;gap:5px;"><button class="btn btn-secondary btn-sm" onclick="editQuestionModal(${q.id})">Edit</button><button class="btn btn-danger btn-sm" onclick="deleteQuestion(${q.id})">Delete</button></td></tr>`).join('')||'<tr><td colspan="5" style="text-align:center;color:var(--text2);padding:2rem;">No questions yet</td></tr>'}
  </tbody></table>`;
}
function filterQuestions() {
  const subId=parseInt(document.getElementById('q-filter-sub').value)||null;
  const chapSel=document.getElementById('q-filter-chap');
  if (subId) { const chaps=getChaptersBySubject(subId); chapSel.innerHTML=`<option value="">All Chapters</option>${chaps.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}`; }
  else chapSel.innerHTML='<option value="">All Chapters</option>';
  const chapId=parseInt(chapSel.value)||null;
  let questions=(DB.get('questions')||[]).filter(q=>currentUser.role==='admin'||q.createdBy===currentUser.id);
  if (subId) questions=questions.filter(q=>q.subjectId===subId);
  if (chapId) questions=questions.filter(q=>q.chapterId===chapId);
  document.getElementById('q-table-wrap').innerHTML=renderQuestionsTable(questions);
}
function addQuestionModal(qId=null) {
  const subjects=DB.get('subjects')||[];
  const q=qId?getQuestion(qId):null;
  const chapters=q?getChaptersBySubject(q.subjectId):[];
  showModal(`<div class="modal"><h3>${q?'Edit':'Add'} Question</h3>
  <div class="form-group"><label>Subject</label><select class="form-control" id="q-subject" onchange="updateChapterSelect()">${subjects.map(s=>`<option value="${s.id}" ${q&&q.subjectId===s.id?'selected':''}>${s.name}</option>`).join('')}</select></div>
  <div class="form-group"><label>Chapter</label><select class="form-control" id="q-chapter">${chapters.map(c=>`<option value="${c.id}" ${q&&q.chapterId===c.id?'selected':''}>${c.name}</option>`).join('')||'<option value="">— No chapters —</option>'}</select></div>
  <div class="form-group"><label>Question Text</label><textarea class="form-control" id="q-text" rows="3" placeholder="Enter the question text...">${q?.text||''}</textarea></div>
  <div class="form-group"><label>Definition / Context (shown to student)</label><textarea class="form-control" id="q-definition" rows="2" placeholder="Optional: define terms or provide context...">${q?.definition||''}</textarea></div>
  <div class="form-group"><label>Answer Options (select correct answer with radio)</label>
  ${[0,1,2,3].map(i=>`<div class="option-input-row"><input type="radio" name="correct-opt" class="option-radio" value="${i}" ${q&&q.correct===i?'checked':(i===0&&!q?'checked':'')}><input class="form-control" id="opt-${i}" placeholder="Option ${String.fromCharCode(65+i)}" value="${q?.options[i]||''}"></div>`).join('')}
  </div>
  <div class="form-group"><label>Marks (1-4)</label><select class="form-control" id="q-marks">${[1,2,3,4].map(m=>`<option value="${m}" ${q&&q.marks===m?'selected':(m===1&&!q?'selected':'')}>⭐ ${m} mark${m>1?'s':''}</option>`).join('')}</select></div>
  <div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveQuestion(${qId||'null'})">Save Question</button></div></div>`);
}
function editQuestionModal(id) { addQuestionModal(id); }
function updateChapterSelect() {
  const subId=parseInt(document.getElementById('q-subject').value);
  const chapters=getChaptersBySubject(subId);
  document.getElementById('q-chapter').innerHTML=chapters.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')||'<option value="">— No chapters —</option>';
}
function saveQuestion(qId) {
  const text=document.getElementById('q-text').value.trim();
  const definition=document.getElementById('q-definition').value.trim();
  const subjectId=parseInt(document.getElementById('q-subject').value);
  const chapterIdEl=document.getElementById('q-chapter');
  const chapterId=chapterIdEl?parseInt(chapterIdEl.value)||null:null;
  const opts=[0,1,2,3].map(i=>document.getElementById('opt-'+i).value.trim());
  const correctEl=document.querySelector('input[name="correct-opt"]:checked');
  const correct=correctEl?parseInt(correctEl.value):0;
  const marks=parseInt(document.getElementById('q-marks').value)||1;
  if (!text||!opts.some(o=>!!o)) { toast('Please fill all fields','error'); return; }
  const questions=DB.get('questions')||[];
  if (qId) { const idx=questions.findIndex(q=>q.id===qId); if(idx>-1) questions[idx]={...questions[idx],text,definition,subjectId,chapterId,options:opts,correct,marks}; }
  else questions.push({id:DB.nextId('question'),subjectId,chapterId,text,definition,options:opts,correct,marks,createdBy:currentUser.id,aiGenerated:false});
  DB.set('questions',questions); closeModal(); toast(qId?'Question updated!':'Question added!','success'); navigate('questions');
}
function deleteQuestion(id) {
  if (!confirm('Delete this question?')) return;
  DB.set('questions',(DB.get('questions')||[]).filter(q=>q.id!==id));
  toast('Question deleted','info'); navigate('questions');
}

// ============================================================ //
// FILE IMPORT — Extract questions using Claude AI directly from the browser.
// No internet connection or API key needed — the browser and the system will automatically detect and extract questions.
// Supports: PDF, DOCX, TXT, RTF, CSV, JSON, PNG, JPG, JPEG, WEBP, GIF
// ============================================================ //
let _importedQuestions = [];
function importQuestionsModal() {
  const subjects = DB.get('subjects') || [];
  showModal(`<div class="modal" style="max-width:680px;"><h3>📥 Import Questions from File</h3>
  <p>Upload a document containing MCQ questions — PDF, Word, plain text, or JSON — and the system will automatically detect and extract questions. <strong>No internet connection or API key needed</strong></p>
  <div class="form-group"><label>Assign to Subject</label><select class="form-control" id="imp-subject" onchange="updateImpChapter()"><option value="">— Add a subject first —</option>${subjects.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select></div>
  <div class="form-group"><label>Assign to Chapter</label><select class="form-control" id="imp-chapter"><option value="">— Select subject first —</option></select></div>
  <div class="import-drop-zone" id="imp-dropzone" ondragover="event.preventDefault();this.classList.add('drag-over')" ondragleave="this.classList.remove('drag-over')" ondrop="handleImportDrop(event)">
    <input type="file" id="imp-file-input" accept=".pdf,.doc,.docx,.txt,.rtf,.csv,.json" onchange="handleImportFile(this.files[0])">
    <div class="drop-icon">📄</div><h4>Drop file here or click to browse</h4>
    <p>Questions are extracted locally — no API key needed</p>
    <div style="background:var(--bg2);border-radius:var(--radius2);padding:10px 14px;display:block;margin-bottom:5px;"><strong style="color:var(--text);">Supported MCQ format (in your .txt, .docx or .pdf):</strong><code style="font-size:11.5px;line-height:1.9;display:block;white-space:pre;">1. What is the capital of France?
A. Berlin B. Paris C. Rome D. Madrid
Answer: B</code><span style="font-size:11.5px;">Also works with (a)/(b)/(c)/(d), numbered options, Q1./Q2., multi-line questions, and JSON export files.</span></div>
    <div class="file-type-badges"><span class="file-type-badge">PDF</span><span class="file-type-badge">DOCX</span><span class="file-type-badge">TXT</span><span class="file-type-badge">CSV</span><span class="file-type-badge">JSON</span></div>
  </div>
  <div id="imp-progress" class="import-progress hidden"><div class="prog-label"><div id="imp-prog-spinner" class="spinner"></div><span id="imp-prog-text">Reading file…</span></div><div style="height:4px;background:var(--border2);border-radius:2px;margin-top:8px;"><div id="imp-prog-fill" style="height:100%;width:0%;background:var(--accent);border-radius:2px;transition:width .4s;"></div></div></div>
  <div id="imp-preview" class="import-preview hidden">
    <div style="font-size:13.5px;font-weight:600;"><span id="imp-count">0</span> questions extracted</div>
    <div style="display:flex;gap:8px;margin-bottom:0.8rem;"><button class="btn btn-secondary btn-sm" onclick="selectAllImport(true)">Select All</button><button class="btn btn-secondary btn-sm" id="imp-q-list" style="max-width:300px;overflow-y:auto;" onclick="selectAllImport(false)">Deselect All</button></div>
  </div>
  <div id="imp-error" class="hidden" style="background:#fee2e2;border:1px solid #fecaca;border-radius:var(--radius2);padding:10px 14px;color:#991b1b;font-size:13px;margin-top:1rem;"></div>
  <div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary hidden" id="imp-save-btn" onclick="saveImportedQuestions()">💾 Save Questions</button></div></div>`);
  setTimeout(updateImpChapter, 50);
}
function updateImpChapter() {
  const subId=parseInt(document.getElementById('imp-subject').value);
  const chapSel=document.getElementById('imp-chapter');
  if (!subId) return;
  const chapters=getChaptersBySubject(subId);
  chapSel.innerHTML=chapters.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')||'<option value="">— No chapters —</option>';
}
function handleImportDrop(e) {
  e.preventDefault(); document.getElementById('imp-dropzone').classList.remove('drag-over');
  const file=e.dataTransfer.files[0]; if (file) handleImportFile(file);
}
async function handleImportFile(file) {
  if (!file) return;
  _importedQuestions = [];
  const previewEl=document.getElementById('imp-preview');
  const progressEl=document.getElementById('imp-progress');
  const errorEl=document.getElementById('imp-error');
  const saveBtn=document.getElementById('imp-save-btn');
  if (previewEl) previewEl.classList.add('hidden');
  if (errorEl) errorEl.classList.add('hidden');
  if (saveBtn) saveBtn.classList.add('hidden');
  if (progressEl) progressEl.classList.remove('hidden');
  setImportProgress(10, 'Reading file…');
  try {
    const ext = file.name.split('.').pop().toLowerCase();
    const isImage = ['png','jpg','jpeg','webp','gif'].includes(ext);
    const isPdf = ext === 'pdf';
    const isJson = ext === 'json';
    if (isImage) { throw new Error('Image files cannot be parsed without an AI service. Please convert your image to a text (.txt) or Word (.docx) file and try again.'); }
    // — JSON: structured import —
    if (isJson) {
      setImportProgress(50, 'Parsing JSON…');
      const text = await fileToText(file);
      try {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        if (Array.isArray(arr) && arr.length && arr[0].text && arr[0].options) {
          _importedQuestions = arr.map(q=>({ text:q.text||q.question||'', definition:q.definition||q.context||'', options:Array.isArray(q.options)?q.options:['Option A','Option B','Option C','Option D'], correct: typeof q.correct==='number'?q.correct:0, marks:q.marks||1 }));
        }
        if (!_importedQuestions.length) throw new Error('JSON file has no valid questions.');
        setImportProgress(100, 'Done!'); showImportPreview(); return;
      } catch(e) { throw new Error('Invalid JSON format. Expected an array of question objects with "text" and "options" fields.'); }
    }
    // — PDF: extract text via PDF.js —
    if (isPdf) {
      setImportProgress(20, 'Loading PDF reader…');
      const text = await extractPdfText(file, (pct) => setImportProgress(20+Math.round(pct*0.5), `Reading PDF page…`));
      if (!text || text.trim().length < 20) throw new Error('Could not extract text from this PDF. It may be a scanned image — please use a text-based PDF or copy the content into a .txt file.');
      setImportProgress(75, 'Detecting questions…');
      _importedQuestions = parseMCQFromText(text);
      if (!_importedQuestions.length) throw new Error('No MCQ questions detected in the PDF. Make sure the file uses a standard format (numbered questions with A/B/C/D options).');
      setImportProgress(100,'Done!'); showImportPreview(); return;
    }
    // — DOCX / TXT / RTF / CSV —
    setImportProgress(30, 'Reading file…');
    const text = await fileToText(file);
    if (!text || text.trim().length < 10) throw new Error('The file appears to be empty or unreadable.');
    setImportProgress(70, 'Detecting questions…');
    _importedQuestions = parseMCQFromText(text);
    if (!_importedQuestions.length) throw new Error('No MCQ questions detected. Make sure your file uses a standard format:\n\n1. Question text?\nA. Option one\nB. Option two\nC. Option three\nD. Option four\nAnswer: B');
    setImportProgress(100, 'Done!'); showImportPreview();
  } catch(err) {
    if (progressEl) progressEl.classList.add('hidden');
    if (errorEl) { errorEl.classList.remove('hidden'); errorEl.innerHTML = `<strong>Error:</strong> ${_esc(err.message)}`; }
  }
}
// — PDF TEXT EXTRACTION (PDF.js only needed if window.pdfjsLib) —
async function extractPdfText(file, onProgress) {
  if (!window.pdfjsLib) {
    await new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.onload = res; s.onerror = () => rej(new Error('Failed to load PDF reader library.'));
      document.head.appendChild(s);
    });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    fullText += content.items.map(item => item.str).join(' ') + '\n';
    if (onProgress) onProgress(i / pdf.numPages);
  }
  return fullText;
}
// — CLIENT-SIDE MCQ PARSER (no API key needed) —
// Supports common MCQ formats found in teacher-uploaded Word / PDF / TXT files.
function parseMCQFromText(raw) {
  // Normalise line endings and clean up text
  const text = raw.replace(/\r\n/g,'\n');
  let lines = text.split('\n');
  // Letter index map: a=0,b=1,c=2,d=3, A=0,B=1,C=2,D=3, '1':0,'2':1,'3':2,'4':3
  const letterIdx = { a:0,b:1,c:2,d:3, A:0,B:1,C:2,D:3, '1':0,'2':1,'3':2,'4':3 };
  // Regex: detects a question line (numbered or Q-prefixed)
  const reQ = /^(?:Q\.?\s*)?(\d+)[.)]\s*(.+)/i;
  // Regex: detects an option line
  const reOpt = /^[\s]*(?:\(([a-dA-D])\)|([a-dA-D])[.):])\s*(.+)/;
  // Regex: detects answer line
  const reAns = /^(?:ans(?:wer)?|correct)\s*[:.\-]?\s*\(?([a-dA-D1-4])\)?/i;

  const questions = [];
  let i = 0;
  while (i < lines.length) {
    let line = lines[i].trim();
    if (!line) { i++; continue; }
    const qMatch = line.match(reQ);
    if (!qMatch) { i++; continue; }
    let qText = qMatch[2].trim();
    let j = i + 1;
    let next = lines[j] ? lines[j].trim() : '';
    // Multi-line question: keep collecting until first option line
    while (j < lines.length && !reOpt.test(next) && !reQ.test(next) && !reAns.test(next)) {
      if (!next) break;
      qText += ' ' + next; j++; next = lines[j] ? lines[j].trim() : '';
    }
    // Now collect options
    const opts = []; let answerIdx = -1;
    while (j < lines.length && opts.length < 4) {
      const oLine = lines[j] ? lines[j].trim() : '';
      if (!oLine) { j++; continue; }
      const oMatch = oLine.match(reOpt);
      if (oMatch) {
        const key = (oMatch[1]||oMatch[2]).toLowerCase();
        let oText = oMatch[3].trim();
        // Check for answer key on the next few lines after options
        const aMatch = oLine.match(reAns);
        if (aMatch) { answerIdx = letterIdx[aMatch[1].toLowerCase()] ?? -1; }
        // Pad missing options while iterating
        opts.push({ text:oText, key });
        j++;
      } else if (reAns.test(oLine)) {
        const aMatch = oLine.match(reAns);
        answerIdx = letterIdx[aMatch[1].toLowerCase()] ?? -1;
        j++; break;
      } else if (opts.length>0 && opts.length<4) {
        // could be a continuation of the previous option
        opts[opts.length-1].text += ' ' + oLine; j++;
      } else break;
    }
    // Check answer key in the next few lines after options
    if (answerIdx < 0) {
      let k = j;
      while (k < lines.length && k < j + 3) {
        const kLine = lines[k].trim();
        const aMatch = kLine.match(reAns);
        if (aMatch) { answerIdx = letterIdx[aMatch[1].toLowerCase()] ?? 0; break; }
        k++;
      }
    }
    // Pad missing options while opts.length < 4
    if (opts.length >= 2) {
      questions.push({ text: qText, definition: '', options: opts.slice(0,4).map(o=>o.text), correct: answerIdx >= 0 ? answerIdx : 0, marks: 1 });
    }
    i = j;
  }
  return questions;
}
function setImportProgress(pct, label) {
  const fill = document.getElementById('imp-prog-fill');
  const text = document.getElementById('imp-prog-text');
  if(fill) fill.style.width = pct + '%';
  if(text) text.textContent = label;
}
async function fileToBase64(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Failed to read file')); r.readAsDataURL(file); }); }
async function fileToText(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'docx' || ext === 'doc') {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const uint8 = new Uint8Array(arrayBuffer);
      const decoder = new TextDecoder('utf-8', { fatal: false });
      const raw = decoder.decode(uint8);
      const textMatches = raw.match(/<w:t[^>]*>([^<]+)<\/w:t>/g);
      if (textMatches && textMatches.length > 5) { return textMatches.map(m => m.replace(/<[^>]+>/g,'')).join(' '); }
    } catch(e) {}
  }
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Failed to read file')); r.readAsText(file); });
}
function showImportPreview() {
  const progressEl=document.getElementById('imp-progress');
  const previewEl=document.getElementById('imp-preview');
  const listEl=document.getElementById('imp-q-list');
  const saveBtn=document.getElementById('imp-save-btn');
  const countEl=document.getElementById('imp-count');
  if (progressEl) progressEl.classList.add('hidden');
  if (previewEl) previewEl.classList.remove('hidden');
  if (saveBtn) saveBtn.classList.remove('hidden');
  if (countEl) countEl.textContent = _importedQuestions.length;
  if (listEl) listEl.innerHTML = _importedQuestions.map((q,i)=>`<div class="import-q-item"><label style="display:flex;align-items:flex-start;gap:8px;cursor:pointer;"><input type="checkbox" class="imp-q-check" data-idx="${i}" checked style="margin-top:3px;accent-color:var(--accent);"><div class="q-preview-text" style="flex:1;">Q${i+1}. ${q.text}${q.definition?`<div style="font-size:12px;color:var(--text2);margin-bottom:5px;">${q.definition}</div>`:''}
    <div class="q-preview-opts">${q.options.map((o,oi)=>`<span class="q-preview-opt ${oi===q.correct?'correct':''}">${String.fromCharCode(65+oi)}. ${o}${oi===q.correct?' ✓':''}</span>`).join('')}</div></div></label></div>`).join('');
}
function selectAllImport(val) { document.querySelectorAll('.imp-q-check').forEach(cb=>cb.checked=val); }
function saveImportedQuestions() {
  const subId=parseInt(document.getElementById('imp-subject').value);
  const chapIdEl=document.getElementById('imp-chapter');
  const chapId = chapIdEl ? parseInt(chapIdEl.value)||null : null;
  if (!subId) { toast('Select a subject','error'); return; }
  const cb = [...document.querySelectorAll('.imp-q-check:checked')].map(c=>parseInt(c.dataset.idx));
  if (!cb.length) { toast('Select at least one question','error'); return; }
  const questions=DB.get('questions')||[]; let added=0;
  cb.forEach(idx => {
    const q = _importedQuestions[idx];
    if (!q) return;
    const opts=[...q.options]; while(opts.length<4) opts.push('—');
    questions.push({ id:DB.nextId('question'), subjectId:subId, chapterId:chapId, text:q.text, definition:q.definition, options:opts.slice(0,4), correct:q.correct, marks:q.marks||1, createdBy:currentUser.id, aiGenerated:true });
    added++;
  });
  DB.set('questions',questions); closeModal(); toast(`✅ ${added} question${added>1?'s':''} imported successfully!`, 'success'); navigate('questions');
}

// — MANAGE EXAMS —
pages['manage-exams'] = () => {
  const exams=(DB.get('exams')||[]).filter(e=>currentUser.role==='admin'||e.createdBy===currentUser.id);
  const results=DB.get('results')||[];
  return `
  <div class="page-header page-header-row"><div><h1>Manage Exams</h1><p>${exams.length} exams</p></div><button class="btn btn-primary" onclick="createExamModal()">+ Create Exam</button></div>
  <div style="display:grid;gap:1rem;">
  ${exams.map(e=>{ const totalMarks=(DB.get('questions')||[]).filter(q=>e.questionIds.includes(q.id)).reduce((a,q)=>a+(q.marks||1),0);
  return `<div class="card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
    <div style="flex:1;"><div style="font-size:15px;font-weight:700;">${e.title}</div>
    <span class="tag ${e.active?'tag-green':'tag-red'}">${e.active?'Active':'Inactive'}</span>${e.randomize?'<span class="randomized-badge">🔀 Randomized</span>':''}
    <span style="display:flex;gap:1rem;font-size:12.5px;color:var(--text2);flex-wrap:wrap;">📚 ${getSubjectName(e.subjectId)} · ❓ ${e.questionIds.length}Q <span>⭐ ${totalMarks} marks</span></span></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;">
    <button class="btn btn-secondary btn-sm" onclick="toggleExam(${e.id})">${e.active?'Deactivate':'Activate'}</button>
    <button class="btn btn-secondary btn-sm" onclick="editExamModal(${e.id})">Edit</button>
    <button class="btn btn-danger btn-sm" onclick="deleteExam(${e.id})">Delete</button>
    </div>
  </div>`;}).join('')||'<div class="card"><p style="color:var(--text2);">No exams yet.</p></div>'}
  </div>`;
};
function createExamModal(examId=null) {
  const subjects=DB.get('subjects')||[]; const questions=DB.get('questions')||[];
  const exam=examId?getExam(examId):null;
  showModal(`<div class="modal" style="max-width:620px;"><h3>${exam?'Edit':'Create'} Exam</h3>
  <div class="form-group"><label>Exam Title</label><input class="form-control" id="ex-title" value="${exam?.title||''}" placeholder="Exam title"></div>
  <div class="form-group"><label>Subject</label><select class="form-control" id="ex-subject" onchange="updateExamQuestions()">${subjects.map(s=>`<option value="${s.id}" ${exam&&exam.subjectId===s.id?'selected':''}>${s.name}</option>`).join('')}</select></div>
  <div class="form-group"><label>Duration (minutes)</label><input class="form-control" id="ex-duration" type="number" value="${exam?.duration||30}" min="5" max="180"></div>
  <div class="form-group"><label>Pass Mark (%)</label><input class="form-control" id="ex-pass" type="number" value="${exam?.passMark||60}" min="1" max="100"></div>
  <div class="form-group" style="display:flex;align-items:center;gap:10px;"><input type="checkbox" id="ex-randomize" ${exam&&exam.randomize?'checked':''} style="width:14px;height:14px;accent-color:var(--accent);"> <label for="ex-randomize" style="margin:0;cursor:pointer;font-size:13.5px;">Randomize question order per student</label></div>
  <div class="form-group"><label>Select Questions <span id="ex-marks-total" style="font-size:12.5px;color:var(--text2);"></span></label>
  <div id="q-list" style="max-height:220px;overflow-y:auto;border:1px solid var(--border);border-radius:var(--radius2);padding:8px;">
  ${renderExamQuestionSelect(questions.filter(q=>!exam||q.subjectId===exam.subjectId), exam)}
  </div></div>
  <div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveExam(${examId||'null'})">Save Exam</button></div></div>`);
  setTimeout(()=>updateExamMarksTally(),100);
}
function editExamModal(id) { createExamModal(id); }
function renderExamQuestionSelect(qs,exam) {
  if (!qs.length) return '<p style="color:var(--text2);font-size:13px;padding:8px;">No questions for this subject.</p>';
  const chapters=[...new Set(qs.map(q=>q.chapterId))];
  return chapters.map(cid => { const cqs=qs.filter(q=>q.chapterId===cid);
  return `<div style="margin-bottom:10px;"><div style="font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:0.4px;padding:4px 0;border-bottom:1px solid var(--border);margin-bottom:5px;">${getChapterName(cid)}</div>
  ${cqs.map(q=>`<label style="display:flex;align-items:flex-start;gap:8px;padding:5px 0;cursor:pointer;"><input type="checkbox" style="margin-top:3px;accent-color:var(--accent);" value="${q.id}" onchange="updateExamMarksTally()" ${exam&&exam.questionIds.includes(q.id)?'checked':''}> <span style="font-size:12.5px;">${q.text.slice(0,55)}… <span class="marks-badge">⭐ ${q.marks||1}</span></span></label>`).join('')}</div>`;}).join('');
}
function updateExamQuestions() {
  const subId=parseInt(document.getElementById('ex-subject').value);
  const qs=(DB.get('questions')||[]).filter(q=>q.subjectId===subId);
  document.getElementById('q-list').innerHTML = renderExamQuestionSelect(qs,null);
  updateExamMarksTally();
}
function updateExamMarksTally() {
  const checked=[...document.querySelectorAll('#q-list input[type=checkbox]:checked')].map(c=>parseInt(c.value));
  const total=checked.reduce((a,id)=>{ const q=getQuestion(id); return a+(q?q.marks||1:0); },0);
  const el=document.getElementById('ex-marks-total'); if(el) el.textContent = checked.length?`· ${checked.length} selected · ⭐ ${total} total marks`:'';
}
function saveExam(examId) {
  const title=document.getElementById('ex-title').value.trim();
  const subjectId=parseInt(document.getElementById('ex-subject').value);
  const duration=parseInt(document.getElementById('ex-duration').value);
  const passMark=parseInt(document.getElementById('ex-pass').value);
  const randomize=document.getElementById('ex-randomize').checked;
  const checked=[...document.querySelectorAll('#q-list input[type=checkbox]:checked')].map(c=>parseInt(c.value));
  if (!title) { toast('Enter exam title','error'); return; }
  if (!checked.length) { toast('Select at least one question','error'); return; }
  const exams=DB.get('exams')||[];
  if (examId) { const idx=exams.findIndex(e=>e.id===examId); if(idx>-1) exams[idx]={...exams[idx],title,subjectId,duration,passMark,randomize,questionIds:checked}; }
  else exams.push({id:DB.nextId('exam'),title,subjectId,duration,passMark,randomize,questionIds:checked,createdBy:currentUser.id,active:true,created:new Date().toISOString().split('T')[0]});
  DB.set('exams',exams); closeModal(); toast(examId?'Exam updated!':'Exam created!','success'); navigate('manage-exams');
}
function toggleExam(id) {
  const exams=DB.get('exams')||[]; const idx=exams.findIndex(e=>e.id===id); if(idx>-1) exams[idx].active=!exams[idx].active;
  DB.set('exams',exams); toast('Exam status updated','info'); navigate('manage-exams');
}
function deleteExam(id) {
  if (!confirm('Delete this exam and all its results?')) return;
  DB.set('exams',(DB.get('exams')||[]).filter(e=>e.id!==id));
  DB.set('results',(DB.get('results')||[]).filter(r=>r.examId!==id));
  toast('Exam deleted','info'); navigate('manage-exams');
}

// — MY RESULTS —
pages['my-results'] = () => {
  const results=(DB.get('results')||[]).filter(r=>r.userId===currentUser.id).reverse();
  return `
  <div class="page-header"><h1>My Results</h1><p>All exam history with deep analysis</p></div>
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Exam</th><th>Date</th><th>Score</th><th>Marks</th><th>Integrity</th><th>Status</th><th></th></tr></thead><tbody>
  ${results.map(r=>{ const exam=getExam(r.examId); const g=scoreGrade(r.score); const passed=r.score>=(exam?exam.passMark:60);
  return `<tr><td style="font-weight:500;">${exam?exam.title:'?'}</td><td style="color:var(--text2);">${r.date}</td><td><span class="tag" style="background:${g.bg};color:${g.color};">${Math.round(r.score)}% ${g.grade}</span></td><td><span class="marks-badge">⭐ ${r.earnedMarks||'?'}/${r.totalMarks||'?'}</span></td><td>${integrityBadge(r.tabSwitches)}</td><td><span class="tag ${passed?'tag-green':'tag-red'}">${passed?'Passed':'Failed'}</span></td><td><button class="btn btn-secondary btn-sm" onclick="viewResult(${r.id})">🔍 Analysis</button></td></tr>`;}).join('')||'<tr><td colspan="8" style="text-align:center;color:var(--text2);padding:2rem;">No results yet</td></tr>'}
  </tbody></table></div></div>`;
};

// — PERFORMANCE —
pages.performance = () => {
  const results=(DB.get('results')||[]).filter(r=>r.userId===currentUser.id);
  const avgIntegrity=results.length?Math.round(results.reduce((a,r)=>a+calcIntegrityScore(r.tabSwitches),0)/results.length):100;
  return `
  <div class="page-header"><h1>Performance</h1><p>Your learning analytics</p></div>
  <div class="grid-4" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">Exams Taken</div><div class="stat-val">${results.length}</div></div>
    <div class="stat-card"><div class="stat-label">Avg Score</div><div class="stat-val">${results.length?Math.round(results.reduce((a,b)=>a+b.score,0)/results.length):0}<span>%</span></div></div>
    <div class="stat-card"><div class="stat-label">Integrity Avg</div><div class="stat-val" style="color:${avgIntegrity>=80?'var(--green)':'var(--red)'};">${avgIntegrity}<span>%</span></div></div>
    <div class="stat-card"><div class="stat-label">Passed</div><div class="stat-val">${results.filter(r=>r.score>=60).length}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">Subject Scores</div><div class="chart-wrap" style="height:240px;"><canvas id="perfChart1"></canvas></div></div>
    <div class="card"><div class="card-title">Score Trend</div><div class="chart-wrap" style="height:240px;"><canvas id="perfChart2"></canvas></div></div>
  </div>`;
};

// — STUDENT RESULTS (teacher) —
pages['student-results'] = () => {
  const myExams=(DB.get('exams')||[]).filter(e=>e.createdBy===currentUser.id);
  const allResults=DB.get('results')||[]; const users=DB.get('users')||[];
  const results=allResults.filter(r=>myExams.some(e=>e.id===r.examId));
  return `
  <div class="page-header"><h1>Student Results</h1><p>Performance &amp; integrity tracking</p></div>
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Student</th><th>Exam</th><th>Date</th><th>Score</th><th>Marks</th><th>Integrity</th><th>Status</th><th></th></tr></thead><tbody>
  ${results.sort((a,b)=>b.id-a.id).map(r=>{ const exam=myExams.find(e=>e.id===r.examId); const user=users.find(u=>u.id===r.userId); const g=scoreGrade(r.score); const passed=r.score>=(exam?exam.passMark:60);
  return `<tr><td style="font-weight:500;">${user?user.name:'?'}</td><td style="color:var(--text2);">${exam?exam.title:'?'}</td><td style="color:var(--text2);">${r.date}</td><td><span class="tag" style="background:${g.bg};color:${g.color};">${Math.round(r.score)}% ${g.grade}</span></td><td><span class="marks-badge">⭐ ${r.earnedMarks||'?'}/${r.totalMarks||'?'}</span></td><td>${integrityBadge(r.tabSwitches)}</td><td><span class="tag ${passed?'tag-green':'tag-red'}">${passed?'Passed':'Failed'}</span></td><td><button class="btn btn-secondary btn-sm" onclick="viewResult(${r.id})">🔍</button></td></tr>`;}).join('')||'<tr><td colspan="8" style="text-align:center;color:var(--text2);padding:2rem;">No results yet</td></tr>'}
  </tbody></table></div></div>`;
};

// — REPORTS (teacher) —
pages.reports = () => {
  const myExams=(DB.get('exams')||[]).filter(e=>e.createdBy===currentUser.id);
  const allResults=DB.get('results')||[]; const results=allResults.filter(r=>myExams.some(e=>e.id===r.examId));
  const avgScore=results.length?Math.round(results.reduce((a,b)=>a+b.score,0)/results.length):0;
  const passRate=results.length?Math.round(results.filter(r=>r.score>=60).length/results.length*100):0;
  return `
  <div class="page-header"><h1>Reports</h1><p>Analytics for your exams</p></div>
  <div class="grid-4" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">Total Attempts</div><div class="stat-val">${results.length}</div></div>
    <div class="stat-card"><div class="stat-label">Avg Score</div><div class="stat-val">${avgScore}<span>%</span></div></div>
    <div class="stat-card"><div class="stat-label">Pass Rate</div><div class="stat-val">${passRate}<span>%</span></div></div>
    <div class="stat-card"><div class="stat-label">Active Exams</div><div class="stat-val">${myExams.filter(e=>e.active).length}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">Score Distribution</div><div class="chart-wrap" style="height:240px;"><canvas id="reportChart1"></canvas></div></div>
    <div class="card"><div class="card-title">Exam Comparison</div><div class="chart-wrap" style="height:240px;"><canvas id="reportChart2"></canvas></div></div>
  </div>`;
};

// — ADMIN PAGES —
pages.users = () => {
  const users=DB.get('users')||[];
  return `
  <div class="page-header page-header-row"><div><h1>Users</h1><p>${users.length} registered</p></div><button class="btn btn-primary" onclick="addUserModal()">+ Add User</button></div>
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th><th>Created</th><th>Actions</th></tr></thead><tbody>
  ${users.map(u=>`<tr><td style="font-weight:500;">${u.name}</td><td style="color:var(--text2);font-family:monospace;font-size:12.5px;">${u.username}</td><td style="color:var(--text2);">${u.email}</td><td><span class="badge-role badge-${u.role}">${u.role}</span></td><td style="color:var(--text2);">${u.created}</td><td style="display:flex;gap:5px;"><button class="btn btn-secondary btn-sm" onclick="editUserModal(${u.id})">Edit</button>${u.id!==currentUser.id?`<button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})">Delete</button>`:''}</td></tr>`).join('')}
  </tbody></table></div></div>`;
};
function addUserModal(uid=null) {
  const users=DB.get('users')||[]; const u=uid?users.find(x=>x.id===uid):null;
  showModal(`<div class="modal"><h3>${u?'Edit':'Add'} User</h3>
  <div class="form-group"><label>Full Name</label><input class="form-control" id="u-name" value="${u?.name||''}" placeholder="Full name"></div>
  <div class="form-group"><label>Username</label><input class="form-control" id="u-username" value="${u?.username||''}" placeholder="Username"></div>
  <div class="form-group"><label>Email</label><input class="form-control" id="u-email" value="${u?.email||''}" type="email"></div>
  <div class="form-group"><label>Password${u?' (leave blank to keep)':''}</label><input class="form-control" id="u-pass" type="password"></div>
  <div class="form-group"><label>Role</label><select class="form-control" id="u-role"><option value="student" ${u&&u.role==='student'?'selected':''}>Student</option><option value="teacher" ${u&&u.role==='teacher'?'selected':''}>Teacher</option><option value="admin" ${u&&u.role==='admin'?'selected':''}>Admin</option></select></div>
  <div class="modal-actions"><button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn btn-primary" onclick="saveUser(${uid||'null'})">Save</button></div></div>`);
}
function editUserModal(id) { addUserModal(id); }
function saveUser(uid) {
  const name=document.getElementById('u-name').value.trim();
  const username=document.getElementById('u-username').value.trim();
  const email=document.getElementById('u-email').value.trim();
  const role=document.getElementById('u-role').value;
  const pass=document.getElementById('u-pass').value;
  if (!name||!username||!email) { toast('Fill all fields','error'); return; }
  if (!uid && !pass) { toast('Password required','error'); return; }
  const users=DB.get('users')||[];
  if (uid) { const idx=users.findIndex(u=>u.id===uid); if(idx>-1) users[idx]={...users[idx],name,username,email,role,...(pass?{password:pass}:{})}; }
  else users.push({id:DB.nextId('user'),name,username,email,role,password:pass,created:new Date().toISOString().split('T')[0]});
  DB.set('users',users); closeModal(); toast(uid?'User updated!':'User created!','success'); navigate('users');
}
function deleteUser(id) {
  if (!confirm('Delete this user?')) return;
  DB.set('users',(DB.get('users')||[]).filter(u=>u.id!==id));
  toast('User deleted','info'); navigate('users');
}
pages['admin-results'] = () => {
  const results=(DB.get('results')||[]).sort((a,b)=>b.id-a.id);
  const users=DB.get('users')||[]; const exams=DB.get('exams')||[];
  return `
  <div class="page-header"><h1>All Results</h1><p>${results.length} submissions</p></div>
  <div class="card"><div class="table-wrap"><table><thead><tr><th>Student</th><th>Exam</th><th>Date</th><th>Score</th><th>Marks</th><th>Integrity</th><th>Status</th><th></th></tr></thead><tbody>
  ${results.map(r=>{ const exam=exams.find(e=>e.id===r.examId); const user=users.find(u=>u.id===r.userId); const g=scoreGrade(r.score); const passed=r.score>=(exam?exam.passMark:60);
  return `<tr><td style="font-weight:500;">${user?user.name:'?'}</td><td>${exam?exam.title:'?'}</td><td style="color:var(--text2);">${r.date}</td><td><span class="tag" style="background:${g.bg};color:${g.color};">${Math.round(r.score)}% ${g.grade}</span></td><td><span class="marks-badge">⭐ ${r.earnedMarks||'?'}/${r.totalMarks||'?'}</span></td><td>${integrityBadge(r.tabSwitches)}</td><td><span class="tag ${passed?'tag-green':'tag-red'}">${passed?'Passed':'Failed'}</span></td><td><button class="btn btn-secondary btn-sm" onclick="viewResult(${r.id})">🔍</button></td></tr>`;}).join('')||'<tr><td colspan="8" style="text-align:center;color:var(--text2);padding:2rem;">No results</td></tr>'}
  </tbody></table></div></div>`;
};
pages['system-report'] = () => {
  const users=DB.get('users')||[]; const exams=DB.get('exams')||[]; const questions=DB.get('questions')||[]; const results=DB.get('results')||[]; const subjects=DB.get('subjects')||[]; const chapters=DB.get('chapters')||[];
  return `
  <div class="page-header"><h1>System Report</h1><p>Platform analytics &amp; data management</p></div>
  <div class="grid-4" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">Users</div><div class="stat-val">${users.length}</div></div>
    <div class="stat-card"><div class="stat-label">Subjects</div><div class="stat-val">${subjects.length}</div></div>
    <div class="stat-card"><div class="stat-label">Chapters</div><div class="stat-val">${chapters.length}</div></div>
    <div class="stat-card"><div class="stat-label">Questions</div><div class="stat-val">${questions.length}</div></div>
  </div>
  <div class="grid-3" style="margin-bottom:1.4rem;">
    <div class="stat-card"><div class="stat-label">Exams</div><div class="stat-val">${exams.length}</div></div>
    <div class="stat-card"><div class="stat-label">Submissions</div><div class="stat-val">${results.length}</div></div>
    <div class="stat-card"><div class="stat-label">Pass Rate</div><div class="stat-val">${results.length?Math.round(results.filter(r=>r.score>=60).length/results.length*100):0}<span>%</span></div></div>
  </div>
  <div class="card" style="margin-bottom:1.4rem;"><div class="card-title">🗄 Database Management</div><div class="card-sub">Export or import the complete database. All data is stored locally in this browser.</div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:0.8rem;">
  <button class="btn btn-secondary" onclick="document.getElementById('db-import-input').click()">📤 Export Database (JSON)</button>
  <button class="btn btn-secondary" onclick="exportDatabase()">📥 Import Database (JSON)</button>
  <input type="file" id="db-import-input" accept=".json" style="display:none;" onchange="importDatabase(this.files[0])">
  <button class="btn btn-danger" onclick="resetDatabase()">⚠ Reset to Defaults</button>
  </div></div>
  <div class="grid-2"><div class="card"><div class="card-title">Subject Activity</div><div class="chart-wrap" style="height:240px;"><canvas id="sysChart1"></canvas></div></div>
  <div class="card"><div class="card-title">Score Ranges</div><div class="chart-wrap" style="height:240px;"><canvas id="sysChart2"></canvas></div></div></div>`;
};

// ============================================================ // DATABASE EXPORT / IMPORT / RESET //
function exportDatabase() {
  const keys=['users','subjects','chapters','questions','exams','results','nextId'];
  const snapshot={}; keys.forEach(k=>{ const v=DB.get(k); if(v!==null) snapshot[k]=v; });
  const blob=new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=`ExamHub_backup_${new Date().toISOString().split('T')[0]}.json`; a.click();
  URL.revokeObjectURL(url); toast('Database exported!','success');
}
function importDatabase(file) {
  if (!file) return;
  const r=new FileReader();
  r.onload = () => {
    try {
      const data=JSON.parse(r.result);
      if (!data.users || !data.questions) { toast('Invalid backup file','error'); return; }
      if (!confirm(`This will REPLACE all current data with the backup (${data.users.length} users, ${data.questions.length} questions). Continue?`)) return;
      Object.keys(data).forEach(k => DB.set(k, data[k]));
      toast('Database imported successfully!','success'); setTimeout(()=>navigate('system-report'),300);
    } catch(e) { toast('Failed to parse backup file','error'); }
  };
  r.readAsText(file);
}
function resetDatabase() {
  if (!confirm('⚠ This will DELETE all data and reset to defaults. This cannot be undone. Continue?')) return;
  DB.set('initialized', false);
  _idbOpen().then(db => {
    const tx = db.transaction('store','readwrite');
    tx.objectStore('store').clear();
    tx.oncomplete = () => { Object.keys(_dbCache).forEach(k => delete _dbCache[k]); DB.init(); toast('Database reset to defaults','info'); navigate('system-report'); };
  }).catch(() => { DB.init(); toast('Database reset to defaults','info'); navigate('system-report'); });
}

// ============================================================ // CHARTS //
function getChartTheme() {
  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  return { grid: dark?'rgba(255,255,255,0.08)':'rgba(0,0,0,0.06)', label: dark?'#a8a29e':'#57534e' };
}
function attachPageEvents(page) {
  setTimeout(() => {
    const results=DB.get('results')||[]; const exams=DB.get('exams')||[]; const users=DB.get('users')||[];
    const t=getChartTheme();
    const baseOpts={ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ labels:{ color:t.label } } }, scales:{ x:{ ticks:{ color:t.label }, grid:{ color:t.grid } }, y:{ ticks:{ color:t.label }, grid:{ color:t.grid } } } };
    if (page==='dashboard') {
      const ctx=document.getElementById('dashChart'); if (!ctx) return;
      if (currentUser.role==='student') {
        const myR=results.filter(r=>r.userId===currentUser.id);
        new Chart(ctx, { type:'line', data:{ labels:myR.map((_,i)=>`Exam ${i+1}`), datasets:[{ label:'Score', data:myR.map(r=>Math.round(r.score)), borderColor:'#2563eb', backgroundColor:'rgba(37,99,235,0.1)', fill:true, tension:0.4, pointRadius:5, pointBackgroundColor:'#2563eb' }] }, options:{ ...baseOpts, plugins:{ legend:{ display:false } }, scales:{ x:{...baseOpts.scales.x}, y:{...baseOpts.scales.y, min:0, max:100, ticks:{ callback:v=>v+'%' } } } } });
      } else if (currentUser.role==='teacher') {
        const myE=exams.filter(e=>e.createdBy===currentUser.id);
        new Chart(ctx, { type:'bar', data:{ labels:myE.map(e=>e.title.slice(0,12)+'…'), datasets:[{ label:'Avg', data:myE.map(e=>{ const r=results.filter(x=>x.examId===e.id); return r.length?Math.round(r.reduce((a,b)=>a+b.score,0)/r.length):0; }), backgroundColor:'#2563eb', borderRadius:6 }] }, options:{ ...baseOpts, plugins:{ legend:{ display:false } } } });
      } else {
        const c={ Student:users.filter(u=>u.role==='student').length, Teacher:users.filter(u=>u.role==='teacher').length, Admin:users.filter(u=>u.role==='admin').length };
        new Chart(ctx, { type:'doughnut', data:{ labels:Object.keys(c), datasets:[{ data:Object.values(c), backgroundColor:['#2563eb','#16a34a','#d97706'] }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ position:'bottom', labels:{ color:t.label } } } } });
      }
    }
    if (page==='performance') {
      const myR=results.filter(r=>r.userId===currentUser.id);
      const subMap={}; myR.forEach(r=>{ const exam=exams.find(e=>e.id===r.examId); if(!exam) return; const s=getSubjectName(exam.subjectId); if(!subMap[s]) subMap[s]=[]; subMap[s].push(r.score); });
      const labels=Object.keys(subMap); const avgs=labels.map(l=>Math.round(subMap[l].reduce((a,b)=>a+b,0)/subMap[l].length));
      const c1=document.getElementById('perfChart1'); const c2=document.getElementById('perfChart2');
      if (c1) new Chart(c1, { type:'bar', data:{ labels, datasets:[{ label:'Avg %', data:avgs, backgroundColor:avgs.map(v=>v>=70?'#16a34a':v>=60?'#d97706':'#dc2626'), borderRadius:6 }] }, options:{ ...baseOpts, plugins:{ legend:{ display:false } }, scales:{ x:{...baseOpts.scales.x}, y:{...baseOpts.scales.y, min:0, max:100 } } } });
      if (c2) new Chart(c2, { type:'line', data:{ labels:myR.map((_,i)=>`#${i+1}`), datasets:[{ label:'Score', data:myR.map(r=>Math.round(r.score)), borderColor:'#2563eb', backgroundColor:'rgba(37,99,235,0.1)', fill:true, tension:0.4 }] }, options:{ ...baseOpts, plugins:{ legend:{ display:false } } } });
    }
    if (page==='reports') {
      const myE=exams.filter(e=>e.createdBy===currentUser.id);
      const myR=results.filter(r=>myE.some(e=>e.id===r.examId));
      const ranges=[0,0,0,0,0];
      myR.forEach(r=>{ if(r.score<50) ranges[0]++; else if(r.score<60) ranges[1]++; else if(r.score<70) ranges[2]++; else if(r.score<85) ranges[3]++; else ranges[4]++; });
      const c1=document.getElementById('reportChart1'); const c2=document.getElementById('reportChart2');
      if (c1) new Chart(c1, { type:'bar', data:{ labels:['<50','50-59','60-69','70-84','85+'], datasets:[{ data:ranges, backgroundColor:['#dc2626','#d97706','#eab308','#16a34a','#2563eb'], borderRadius:6 }] }, options:{ ...baseOpts, plugins:{ legend:{ display:false } } } });
      if (c2) new Chart(c2, { type:'bar', data:{ labels:myE.map(e=>e.title.slice(0,12)+'…'), datasets:[{ label:'Students', data:myE.map(e=>results.filter(r=>r.examId===e.id).length), backgroundColor:'#2563eb', borderRadius:6 }] }, options:{ ...baseOpts, plugins:{ legend:{ display:false } } } });
    }
    if (page==='system-report') {
      const subjects=DB.get('subjects')||[]; const questions=DB.get('questions')||[];
      const c1=document.getElementById('sysChart1'); const c2=document.getElementById('sysChart2');
      const ranges=[0,0,0,0,0];
      results.forEach(r=>{ if(r.score<50) ranges[0]++; else if(r.score<60) ranges[1]++; else if(r.score<70) ranges[2]++; else if(r.score<85) ranges[3]++; else ranges[4]++; });
      if (c1) new Chart(c1, { type:'bar', data:{ labels:subjects.map(s=>s.name), datasets:[{ label:'Questions', data:subjects.map(s=>questions.filter(q=>q.subjectId===s.id).length), backgroundColor:'#2563eb', borderRadius:4 },{ label:'Exams', data:subjects.map(s=>exams.filter(e=>e.subjectId===s.id).length), backgroundColor:'#16a34a', borderRadius:4 }] }, options:{ ...baseOpts, plugins:{ legend:{ position:'bottom', labels:{ color:t.label } } } } });
      if (c2) new Chart(c2, { type:'pie', data:{ labels:['<50 (F)','50-59 (D)','60-69 (C)','70-84 (B)','85+ (A)'], datasets:[{ data:ranges, backgroundColor:['#dc2626','#d97706','#eab308','#16a34a','#2563eb'], borderWidth:0 }] }, options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ position:'bottom', labels:{ color:t.label } } } } });
    }
  }, 130);
}
function _esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// ============================================================ // INIT //
document.querySelectorAll('.theme-toggle').forEach(b => { b.textContent = document.documentElement.getAttribute('data-theme')==='dark' ? '☀️' : '🌙'; });
document.addEventListener('keydown', function(e) { if (e.key === 'Enter' && !currentUser) { const authPage=document.getElementById('auth-page'); if (authPage && !authPage.classList.contains('hidden')) doLogin(); } });
window.addEventListener('load', () => {

  const authPage = document.getElementById('auth-page');
  const app = document.getElementById('app');

  // Default state: show login page
  authPage.classList.remove('hidden');
  app.classList.add('hidden');

  const saved = sessionStorage.getItem('examhub_session');

  if (saved) {
    try {
      currentUser = JSON.parse(saved);

      authPage.classList.add('hidden');
      app.classList.remove('hidden');

      document.getElementById('topbar-user').textContent =
        currentUser.name || currentUser.full_name || currentUser.username;

      const roleEl = document.getElementById('topbar-role');

      if (roleEl) {
        roleEl.textContent = currentUser.role;
        roleEl.className = `badge-role badge-${currentUser.role}`;
      }

      buildSidebar();
      navigate('dashboard');

    } catch (error) {
      console.error('Session restore failed:', error);

      sessionStorage.removeItem('examhub_session');

      authPage.classList.remove('hidden');
      app.classList.add('hidden');
    }
  }
});