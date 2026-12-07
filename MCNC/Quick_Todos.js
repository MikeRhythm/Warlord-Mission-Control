const fs = require('fs');
const path = require('path');
const { resolveTenantContext } = require('./Tenant_Scope_Resolver');

module.exports = function mountQuickTodos(app, DATA_PATH, DOCS_PATH, broadcast) {
    function getTenantTodoFile(req) {
        const ctx = resolveTenantContext(req);
        const isMaster = (ctx.role === 'EXEC_ADMIN' && ctx.effectiveTenant === 'Mike');
        const dir = isMaster
            ? path.join(DATA_PATH, 'Quick_Todos')
            : path.join(DATA_PATH, 'Tenants', ctx.effectiveTenant, 'Quick_Todos');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        return { file: path.join(dir, 'quick_todos.json'), tenant: ctx.effectiveTenant, isMaster };
    }

    function readTodos(filePath) {
        if (!fs.existsSync(filePath)) {
            const seed = { items: [] };
            fs.writeFileSync(filePath, JSON.stringify(seed, null, 2), 'utf8');
            return seed;
        }
        try {
            const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
            return { items: Array.isArray(parsed.items) ? parsed.items : [] };
        } catch (e) {
            return { items: [] };
        }
    }

    function writeTodos(filePath, data) {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    }

    function parseNaturalQuickInput(rawText, sourceTab) {
        let text = String(rawText || '').trim();
        let priority = 'p4';
        const prioMatch = text.match(/(?:^|\s)!(p[1-4])\b/i);
        if (prioMatch) {
            priority = prioMatch[1].toLowerCase();
            text = text.replace(prioMatch[0], ' ').trim();
        }

        const tags = [];
        const tagMatches = text.match(/#[a-zA-Z0-9_-]+/g);
        if (tagMatches) {
            tagMatches.forEach(t => {
                const clean = t.slice(1).toLowerCase();
                if (!tags.includes(clean)) tags.push(clean);
            });
            text = text.replace(/#[a-zA-Z0-9_-]+/g, ' ').trim();
        }

        let assignee = '';
        const assignMatch = text.match(/@(monty|charlie|roxy|jack|tess|vance|dante|sara|echo|vector|cipher|nexus|blake|reagan|bishop|kahn)\b/i);
        if (assignMatch) {
            assignee = assignMatch[1].toUpperCase();
            text = text.replace(assignMatch[0], ' ').trim();
        }

        text = text.replace(/\s{2,}/g, ' ').trim();
        return {
            title: text,
            priority,
            tags,
            assignee,
            sourceTab: String(sourceTab || '01 EXEC').trim()
        };
    }

    app.get('/api/quick-todos', (req, res) => {
        try {
            const { file } = getTenantTodoFile(req);
            const data = readTodos(file);
            res.json({ success: true, items: data.items });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/quick-todos', (req, res) => {
        try {
            const { file } = getTenantTodoFile(req);
            const { text, priority, tags, assignee, sourceTab } = req.body || {};
            if (!text || !String(text).trim()) {
                return res.status(400).json({ success: false, error: 'Task text is required.' });
            }

            const parsed = parseNaturalQuickInput(text, sourceTab);
            const finalPriority = priority && /^p[1-4]$/i.test(priority) ? priority.toLowerCase() : parsed.priority;
            const finalTags = Array.isArray(tags) && tags.length > 0 ? tags : parsed.tags;
            const finalAssignee = assignee ? String(assignee).toUpperCase() : parsed.assignee;

            const newItem = {
                id: `qt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title: parsed.title || String(text).trim(),
                priority: finalPriority,
                tags: finalTags,
                assignee: finalAssignee,
                sourceTab: parsed.sourceTab,
                completed: false,
                promotedToDocs: false,
                createdAt: new Date().toISOString()
            };

            const data = readTodos(file);
            data.items.unshift(newItem);
            writeTodos(file, data);
            if (typeof broadcast === 'function') {
                broadcast('QUICK_TODOS_UPDATED', { count: data.items.filter(i => !i.completed).length });
            }
            res.json({ success: true, item: newItem, items: data.items });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.patch('/api/quick-todos/:id', (req, res) => {
        try {
            const { file } = getTenantTodoFile(req);
            const { id } = req.params;
            const patch = req.body || {};
            const data = readTodos(file);
            let updatedItem = null;

            data.items = data.items.map(item => {
                if (item.id !== id) return item;
                updatedItem = {
                    ...item,
                    title: patch.title !== undefined ? String(patch.title).trim() : item.title,
                    priority: patch.priority !== undefined ? String(patch.priority).toLowerCase() : item.priority,
                    completed: patch.completed !== undefined ? Boolean(patch.completed) : item.completed,
                    assignee: patch.assignee !== undefined ? String(patch.assignee).toUpperCase() : item.assignee,
                    tags: Array.isArray(patch.tags) ? patch.tags : item.tags,
                    updatedAt: new Date().toISOString()
                };
                return updatedItem;
            });

            if (!updatedItem) return res.status(404).json({ success: false, error: 'Todo item not found.' });
            writeTodos(file, data);
            if (typeof broadcast === 'function') {
                broadcast('QUICK_TODOS_UPDATED', { count: data.items.filter(i => !i.completed).length });
            }
            res.json({ success: true, item: updatedItem, items: data.items });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.delete('/api/quick-todos/:id', (req, res) => {
        try {
            const { file } = getTenantTodoFile(req);
            const { id } = req.params;
            const data = readTodos(file);
            data.items = data.items.filter(item => item.id !== id);
            writeTodos(file, data);
            if (typeof broadcast === 'function') {
                broadcast('QUICK_TODOS_UPDATED', { count: data.items.filter(i => !i.completed).length });
            }
            res.json({ success: true, items: data.items });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/quick-todos/clear-completed', (req, res) => {
        try {
            const { file } = getTenantTodoFile(req);
            const data = readTodos(file);
            data.items = data.items.filter(item => !item.completed);
            writeTodos(file, data);
            res.json({ success: true, items: data.items });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });

    app.post('/api/quick-todos/:id/promote', (req, res) => {
        try {
            const { file } = getTenantTodoFile(req);
            const { id } = req.params;
            const data = readTodos(file);
            const target = data.items.find(i => i.id === id);
            if (!target) return res.status(404).json({ success: false, error: 'Todo item not found.' });

            const roadmapPath = path.join(DOCS_PATH, 'General', 'active_todo_list.md');
            if (!fs.existsSync(path.dirname(roadmapPath))) {
                fs.mkdirSync(path.dirname(roadmapPath), { recursive: true });
            }

            const dateLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
            const sectionHeader = `## ${dateLabel}`;
            const tagStr = target.tags && target.tags.length ? ` [${target.tags.map(t => '#' + t).join(' ')}]` : '';
            const ownerStr = target.assignee ? ` (@${target.assignee})` : '';
            const bulletLine = `- [ ] **[${target.priority.toUpperCase()} // ${target.sourceTab}]** ${target.title}${ownerStr}${tagStr}`;

            let docContent = fs.existsSync(roadmapPath)
                ? fs.readFileSync(roadmapPath, 'utf8')
                : `# BASE 1 MISSION CONTROL // ACTIVE TASK REGISTER & ROADMAP\n\n${sectionHeader}\n`;

            if (docContent.includes(sectionHeader)) {
                docContent = docContent.replace(sectionHeader, `${sectionHeader}\n${bulletLine}`);
            } else {
                docContent = docContent.trimEnd() + `\n\n${sectionHeader}\n${bulletLine}\n`;
            }
            fs.writeFileSync(roadmapPath, docContent, 'utf8');

            data.items = data.items.map(i => i.id === id ? { ...i, promotedToDocs: true } : i);
            writeTodos(file, data);
            res.json({ success: true, items: data.items, roadmapPath });
        } catch (err) {
            res.status(500).json({ success: false, error: err.message });
        }
    });
};