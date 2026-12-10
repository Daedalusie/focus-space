let db = JSON.parse(localStorage.getItem('focus_space_v1') || localStorage.getItem('yonote_board_v4')) || {
    goals: [],
    stages: [],
    cards: [],
    generalTasks: [],
    activeView: 'general'
};

let activeCardId = null;
let isNavigatingHistory = false;

function pushNavState(viewId, cardId = null) {
    if (isNavigatingHistory) return;
    history.pushState({ view: viewId, cardId: cardId }, '');
}

window.addEventListener('popstate', function(e) {
    isNavigatingHistory = true;
    const state = e.state;

    // Если открыт документ, закрываем его при шаге назад
    if (!state || !state.cardId) {
        if (activeCardId) {
            activeCardId = null;
            document.getElementById('doc-modal').classList.remove('open');
        }
    }

    // Если на телефоне открыто боковое меню — закрываем его
    const sidebar = document.getElementById('sidebar');
    if (sidebar && sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
        document.getElementById('sidebar-overlay').classList.remove('open');
    }

    // Переключаем экран (цель или общие задачи)
    if (state && state.view) {
        db.activeView = state.view;
        save(true);
        if (state.cardId && typeof openCardDoc === 'function') {
            openCardDoc(state.cardId, true);
        }
    } else {
        // Если дошли до самого начала истории, ставим базовое состояние, чтобы не выкидывало с сайта
        history.replaceState({ view: db.activeView, cardId: null }, '');
        render();
    }

    isNavigatingHistory = false;
});

function applyTheme(theme) {
    const isLight = theme === 'light';
    document.body.classList.toggle('light-theme', isLight);
    const btn = document.getElementById('theme-btn');
    if (btn) btn.innerText = isLight ? '🌙' : '☀️';
    const meta = document.getElementById('meta-theme');
    if (meta) meta.content = isLight ? '#f3f5f8' : '#0c0c0f';
}

function toggleTheme() {
    const next = document.body.classList.contains('light-theme') ? 'dark' : 'light';
    localStorage.setItem('focus_space_theme', next);
    applyTheme(next);
}

function save(needRender = true) {
    try {
        localStorage.setItem('focus_space_v1', JSON.stringify(db));
        if (needRender) render();
    } catch (e) {
        alert('Память заполнена! Удалите старые фото или сохраните бэкап.');
    }
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-overlay').classList.toggle('open');
}

function selectView(viewId, skipHistory = false) {
    if (db.activeView !== viewId && !skipHistory) {
        pushNavState(viewId, null);
    }
    db.activeView = viewId;
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('open');
    save();
}

function addGoal() {
    const titleInp = document.getElementById('new-goal-title');
    const emojiInp = document.getElementById('new-goal-emoji');
    const title = titleInp.value.trim();
    const emoji = emojiInp.value.trim() || '🎯';
    if (!title) return;
    const id = Date.now().toString();
    db.goals.push({ id, title, emoji });
    db.stages.push({ id: (Date.now() + 1).toString(), goalId: id, title: 'Этап 1' });
    titleInp.value = '';
    selectView(id);
}

function deleteActiveGoal() {
    const gId = db.activeView;
    if (!confirm('Удалить эту цель со всеми этапами и карточками?')) return;
    const stageIds = db.stages.filter(s => s.goalId === gId).map(s => s.id);
    db.goals = db.goals.filter(g => g.id !== gId);
    db.stages = db.stages.filter(s => s.goalId !== gId);
    db.cards = db.cards.filter(c => !stageIds.includes(c.stageId));
    const nextView = db.goals[0]?.id || 'general';
    selectView(nextView);
}

function addStage() {
    const inp = document.getElementById('new-stage-input');
    const title = inp.value.trim();
    if (!title) return;
    db.stages.push({ id: Date.now().toString(), goalId: db.activeView, title });
    save();
}

function renameStage(stageId, val) {
    const s = db.stages.find(x => x.id === stageId);
    if (s) { s.title = val; save(false); }
}

function deleteStage(stageId) {
    if (!confirm('Удалить этап и все его микро-цели?')) return;
    db.stages = db.stages.filter(s => s.id !== stageId);
    db.cards = db.cards.filter(c => c.stageId !== stageId);
    save();
}

function addCard(stageId) {
    const inp = document.getElementById('card-in-' + stageId);
    const title = inp.value.trim();
    if (!title) return;
    db.cards.push({ id: Date.now().toString(), stageId, title, done: false, blocks: [] });
    save();
}

function toggleCard(cardId, e) {
    e.stopPropagation();
    const c = db.cards.find(x => x.id === cardId);
    if (c) c.done = !c.done;
    save();
}

function addGeneralTask() {
    const inp = document.getElementById('gen-task-input');
    const date = document.getElementById('gen-task-date').value;
    if (!inp.value.trim()) return;
    db.generalTasks.push({ id: Date.now().toString(), title: inp.value.trim(), date, done: false });
    inp.value = '';
    save();
}

function toggleGenTask(id) {
    const t = db.generalTasks.find(x => x.id === id);
    if (t) t.done = !t.done;
    save();
}

function delGenTask(id) {
    db.generalTasks = db.generalTasks.filter(x => x.id !== id);
    save();
}

function getStageStats(stageId) {
    const cards = db.cards.filter(c => c.stageId === stageId);
    const total = cards.length;
    const done = cards.filter(c => c.done).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
}

function getGoalStats(goalId) {
    const stageIds = db.stages.filter(s => s.goalId === goalId).map(s => s.id);
    const cards = db.cards.filter(c => stageIds.includes(c.stageId));
    const total = cards.length;
    const done = cards.filter(c => c.done).length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    return { total, done, pct };
}

function esc(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function exportData() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'focus-space-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
}

function importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
        try { db = JSON.parse(ev.target.result); save(); alert('Данные загружены!'); }
        catch (err) { alert('Ошибка чтения файла.'); }
    };
    reader.readAsText(file);
}

function render() {
    document.getElementById('nav-general').classList.toggle('active', db.activeView === 'general');
    document.getElementById('sidebar-goals').innerHTML = db.goals.map(g => {
        const st = getGoalStats(g.id);
        const active = db.activeView === g.id ? 'active' : '';
        return '<button class="side-item ' + active + '" onclick="selectView(\'' + g.id + '\')">' +
            '<div class="side-item-left"><span>' + g.emoji + '</span><span class="side-item-title">' + esc(g.title) + '</span></div>' +
            '<span class="side-pct">' + st.pct + '%</span></button>';
    }).join('');

    const boardEl = document.getElementById('board-view');
    const genEl = document.getElementById('general-view');
    const progPanel = document.getElementById('goal-progress-panel');
    const delGoalBtn = document.getElementById('del-goal-btn');

    if (db.activeView === 'general') {
        document.getElementById('view-emoji').innerText = '📋';
        document.getElementById('view-title').innerText = 'Общие задачи';
        progPanel.style.display = 'none';
        delGoalBtn.style.display = 'none';
        boardEl.style.display = 'none';
        genEl.style.display = 'block';

        const sorted = [...db.generalTasks].sort((a, b) => a.done - b.done);
        document.getElementById('gen-tasks-list').innerHTML = sorted.length ? sorted.map(t =>
            '<div class="gen-row"><div class="row" style="gap:10px;">' +
            '<input type="checkbox" style="width:18px;height:18px;accent-color:var(--green);" ' + (t.done ? 'checked' : '') + ' onchange="toggleGenTask(\'' + t.id + '\')">' +
            '<span class="' + (t.done ? 'strike' : '') + '" style="font-size:14px;">' + esc(t.title) + '</span>' +
            (t.date ? '<span class="doc-badge">📅 ' + t.date + '</span>' : '') +
            '</div><button class="del-btn" onclick="delGenTask(\'' + t.id + '\')">✕</button></div>'
        ).join('') : '<p style="color:var(--muted);text-align:center;font-size:14px;margin-top:20px;">Общих задач пока нет.</p>';
        return;
    }

    const goal = db.goals.find(g => g.id === db.activeView);
    if (!goal) {
        selectView('general', true);
        return;
    }

    document.getElementById('view-emoji').innerText = goal.emoji;
    document.getElementById('view-title').innerText = goal.title;
    progPanel.style.display = 'block';
    delGoalBtn.style.display = 'block';
    boardEl.style.display = 'flex';
    genEl.style.display = 'none';

    const gStats = getGoalStats(goal.id);
    document.getElementById('goal-prog-text').innerText = gStats.pct + '% (' + gStats.done + ' из ' + gStats.total + ')';
    document.getElementById('goal-prog-bar').style.width = gStats.pct + '%';

    const stages = db.stages.filter(s => s.goalId === goal.id);
    const colsHtml = stages.map((st, idx) => {
        const sStats = getStageStats(st.id);
        const cards = db.cards.filter(c => c.stageId === st.id);

        const cardsHtml = cards.map(c => {
            const blocksCount = c.blocks?.length || 0;
            return '<div class="micro-card" onclick="openCardDoc(\'' + c.id + '\')">' +
                '<input type="checkbox" ' + (c.done ? 'checked' : '') + ' onclick="toggleCard(\'' + c.id + '\', event)">' +
                '<div class="micro-card-body">' +
                '<div class="micro-card-title ' + (c.done ? 'done' : '') + '">' + esc(c.title) + '</div>' +
                (blocksCount ? '<div class="micro-card-meta">📄 Блоков: ' + blocksCount + '</div>' : '') +
                '</div></div>';
        }).join('');

        return '<div class="stage-col">' +
            '<div class="stage-head">' +
            '<div class="stage-title-row"><span class="stage-num">' + (idx + 1) + '</span>' +
            '<input type="text" class="stage-name-input" value="' + esc(st.title) + '" onchange="renameStage(\'' + st.id + '\', this.value)">' +
            '<button class="del-btn" onclick="deleteStage(\'' + st.id + '\')">✕</button></div>' +
            '<div class="stage-prog-info"><span>Выполнено: ' + sStats.done + '/' + sStats.total + '</span><span>' + sStats.pct + '%</span></div>' +
            '<div class="stage-prog-bar"><div class="stage-prog-fill ' + (sStats.pct === 100 && sStats.total > 0 ? 'full' : '') + '" style="width:' + sStats.pct + '%"></div></div>' +
            '</div>' +
            '<div class="cards-list">' + cardsHtml + '</div>' +
            '<div class="row"><input type="text" id="card-in-' + st.id + '" placeholder="+ Микро-цель..."><button class="btn-accent" onclick="addCard(\'' + st.id + '\')">+</button></div>' +
            '</div>';
    }).join('');

    const addStageBox = document.createElement('div');
    addStageBox.className = 'add-stage-col';
    addStageBox.innerHTML = '<input type="text" id="new-stage-input" placeholder="Название нового этапа...">' +
        '<button class="btn-accent" style="width:100%;margin-top:8px;" onclick="addStage()">+ Добавить этап</button>';

    boardEl.innerHTML = colsHtml;
    boardEl.appendChild(addStageBox);
}

// Инициализация базовой записи истории, чтобы кнопка "Назад" не выкидывала сразу со страницы
history.replaceState({ view: db.activeView, cardId: null }, '');
history.pushState({ view: db.activeView, cardId: null }, '');

applyTheme(localStorage.getItem('focus_space_theme') || localStorage.getItem('yonote_theme') || 'dark');
render();
