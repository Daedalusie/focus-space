const docWidths = ['680px', '960px', '100%'];
const docWidthLabels = ['↔ Стандарт', '↔ Широко', '↔ Весь экран'];
let currentWidthIdx = parseInt(localStorage.getItem('yonote_doc_width_idx') || '0', 10);

function applyDocWidth() {
    document.documentElement.style.setProperty('--doc-width', docWidths[currentWidthIdx]);
    const btn = document.getElementById('doc-width-btn');
    if (btn) btn.innerText = docWidthLabels[currentWidthIdx];
}

function cycleDocWidth() {
    currentWidthIdx = (currentWidthIdx + 1) % docWidths.length;
    localStorage.setItem('yonote_doc_width_idx', currentWidthIdx.toString());
    applyDocWidth();
}

function autoResizeAllTextareas() {
    document.querySelectorAll('#doc-blocks-container textarea').forEach(ta => {
        ta.style.height = 'auto';
        ta.style.height = Math.max(90, ta.scrollHeight + 4) + 'px';
    });
}

function toggleBlockExpand(btn) {
    const block = btn.closest('.content-block');
    const ta = block?.querySelector('textarea');
    if (!ta) return;
    if (ta.dataset.expanded === '1') {
        ta.dataset.expanded = '0';
        ta.style.height = '110px';
        btn.innerText = '⤢';
    } else {
        ta.dataset.expanded = '1';
        ta.style.height = Math.max(140, ta.scrollHeight + 8) + 'px';
        btn.innerText = '⤡';
    }
}

function openCardDoc(cardId, fromPop = false) {
    const card = db.cards.find(c => c.id === cardId);
    if (!card) return;
    activeCardId = cardId;
    const stage = db.stages.find(s => s.id === card.stageId);
    document.getElementById('doc-stage-name').innerText = stage ? 'Этап: ' + stage.title : 'Микро-цель';
    document.getElementById('doc-done-check').checked = !!card.done;
    document.getElementById('doc-title-edit').value = card.title;
    applyDocWidth();
    renderDocBlocks();
    document.getElementById('doc-modal').classList.add('open');
    setTimeout(autoResizeAllTextareas, 10);

    if (!fromPop && typeof pushNavState === 'function') {
        pushNavState({ view: db.activeView, cardId: cardId });
    }
}

function closeDoc(fromPop = false) {
    if (!activeCardId) return;
    activeCardId = null;
    document.getElementById('doc-modal').classList.remove('open');
    render();

    if (!fromPop && typeof pushNavState === 'function') {
        pushNavState({ view: db.activeView, cardId: null });
    }
}

function toggleCurrentCardDone() {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    card.done = document.getElementById('doc-done-check').checked;
    save(false);
}

function updateDocTitle() {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    card.title = document.getElementById('doc-title-edit').value;
    save(false);
}

function deleteCurrentCard() {
    if (!activeCardId || !confirm('Удалить эту микро-цель и её документ?')) return;
    db.cards = db.cards.filter(c => c.id !== activeCardId);
    closeDoc();
    save();
}

function addDocBlock(type) {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    if (!card.blocks) card.blocks = [];
    const id = Date.now().toString();

    if (type === 'link') {
        const url = prompt('Вставь ссылку (https://...):');
        if (!url) return;
        const label = prompt('Название ссылки:') || url;
        card.blocks.push({ id, type, content: url, label });
    } else if (type === 'table') {
        card.blocks.push({ id, type: 'table', rows: [['Колонка 1', 'Колонка 2'], ['', '']] });
    } else {
        card.blocks.push({ id, type, content: '' });
    }
    save(false);
    renderDocBlocks();
    setTimeout(autoResizeAllTextareas, 10);
}

function handleDocImage(event) {
    const card = db.cards.find(c => c.id === activeCardId);
    const file = event.target.files[0];
    if (!card || !file) return;
    if (!card.blocks) card.blocks = [];

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const maxW = 800;
            const scale = img.width > maxW ? maxW / img.width : 1;
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            card.blocks.push({ id: Date.now().toString(), type: 'image', content: canvas.toDataURL('image/jpeg', 0.72) });
            save(false);
            renderDocBlocks();
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function updateDocBlock(blockId, val, el) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        b.content = val;
        save(false);
    }
    if (el) {
        el.style.height = 'auto';
        el.style.height = Math.max(90, el.scrollHeight + 4) + 'px';
    }
}

function updateTableCell(blockId, rIdx, cIdx, val) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b && b.rows[rIdx]) { b.rows[rIdx][cIdx] = val; save(false); }
}

function addTableRow(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        b.rows.push(new Array(b.rows[0]?.length || 2).fill(''));
        save(false);
        renderDocBlocks();
    }
}

function addTableCol(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) {
        b.rows.forEach((row, i) => row.push(i === 0 ? 'Колонка' : ''));
        save(false);
        renderDocBlocks();
    }
}

function copyDocCode(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    const b = card?.blocks?.find(x => x.id === blockId);
    if (b) { navigator.clipboard.writeText(b.content); alert('Код скопирован!'); }
}

function delDocBlock(blockId) {
    const card = db.cards.find(c => c.id === activeCardId);
    if (!card) return;
    card.blocks = card.blocks.filter(x => x.id !== blockId);
    save(false);
    renderDocBlocks();
}

function renderDocBlocks() {
    const card = db.cards.find(c => c.id === activeCardId);
    const cont = document.getElementById('doc-blocks-container');
    if (!card) return;

    cont.innerHTML = (card.blocks || []).map(b => {
        if (b.type === 'text') {
            return '<div class="content-block"><div class="block-head"><span>📝 Текст</span>' +
                '<div class="block-actions"><button class="btn-ghost" style="padding:3px 7px;font-size:12px;" onclick="toggleBlockExpand(this)" title="Свернуть/развернуть">⤡</button>' +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<textarea data-expanded="1" rows="4" placeholder="Заметки..." oninput="updateDocBlock(\'' + b.id + '\', this.value, this)">' + esc(b.content) + '</textarea></div>';
        }
        if (b.type === 'table') {
            const rowsHtml = b.rows.map((row, rIdx) => '<tr>' + row.map((cell, cIdx) =>
                '<td><input type="text" value="' + esc(cell) + '" oninput="updateTableCell(\'' + b.id + '\',' + rIdx + ',' + cIdx + ',this.value)"></td>'
            ).join('') + '</tr>').join('');
            return '<div class="content-block"><div class="block-head"><span>📊 Таблица</span><button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div>' +
                '<div class="table-wrap"><table class="doc-table">' + rowsHtml + '</table></div>' +
                '<div class="row" style="margin-top:6px;"><button class="btn-sub" onclick="addTableRow(\'' + b.id + '\')">+ Строка</button><button class="btn-sub" onclick="addTableCol(\'' + b.id + '\')">+ Столбец</button></div></div>';
        }
        if (b.type === 'code') {
            return '<div class="content-block"><div class="block-head"><span>💻 Код</span><div class="block-actions">' +
                '<button class="btn-sub" onclick="copyDocCode(\'' + b.id + '\')">Копировать</button>' +
                '<button class="btn-ghost" style="padding:3px 7px;font-size:12px;" onclick="toggleBlockExpand(this)" title="Свернуть/развернуть">⤡</button>' +
                '<button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div></div>' +
                '<textarea data-expanded="1" rows="5" class="code-area" placeholder="// Код..." oninput="updateDocBlock(\'' + b.id + '\', this.value, this)">' + esc(b.content) + '</textarea></div>';
        }
        if (b.type === 'image') {
            return '<div class="content-block"><div class="block-head"><span>🖼️ Фото</span><button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div>' +
                '<img src="' + b.content + '" class="block-img"></div>';
        }
        if (b.type === 'link') {
            return '<div class="content-block"><div class="block-head"><span>🔗 Ссылка</span><button class="del-btn" onclick="delDocBlock(\'' + b.id + '\')">✕</button></div>' +
                '<a href="' + esc(b.content) + '" target="_blank" class="link-card">🌐 ' + esc(b.label) + '</a></div>';
        }
        return '';
    }).join('');
}
