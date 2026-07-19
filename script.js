// script.js

/**
 * Task Manager Application Logic
 */

const App = (() => {
    // State
    let tasks = JSON.parse(localStorage.getItem('taskify_tasks')) || [];
    
    // DOM Elements
    const elements = {
        navBtns: document.querySelectorAll('.nav-btn'),
        views: document.querySelectorAll('.view-section'),
        
        // Header
        greeting: document.getElementById('greeting'),
        currentDate: document.getElementById('current-date'),
        currentTime: document.getElementById('current-time'),
        
        // Dashboard Stats
        circularProgress: document.getElementById('circular-progress'),
        progressValue: document.getElementById('progress-value'),
        statCompleted: document.getElementById('stat-completed'),
        statPending: document.getElementById('stat-pending'),
        statTotal: document.getElementById('stat-total'),
        nextTaskContainer: document.getElementById('next-task-container'),
        
        // Task Form & List
        taskForm: document.getElementById('task-form'),
        editTaskId: document.getElementById('edit-task-id'),
        taskTitle: document.getElementById('task-title'),
        taskDueDate: document.getElementById('task-due-date'),
        taskPriority: document.getElementById('task-priority'),
        taskCategory: document.getElementById('task-category'),
        submitBtn: document.getElementById('submit-btn'),
        taskList: document.getElementById('task-list'),
        linearProgress: document.getElementById('linear-progress'),
        
        // Filters
        searchInput: document.getElementById('search-input'),
        filterPriority: document.getElementById('filter-priority'),
        filterStatus: document.getElementById('filter-status'),
        sortTasks: document.getElementById('sort-tasks'),
        
        // Widgets
        wSmCount: document.getElementById('w-sm-count'),
        wSmProgress: document.getElementById('w-sm-progress'),
        wMdDay: document.getElementById('w-md-day'),
        wMdDate: document.getElementById('w-md-date'),
        wMdNext: document.getElementById('w-md-next'),
        wMdBar: document.getElementById('w-md-bar'),
        wLgPercent: document.getElementById('w-lg-percent'),
        wLgList: document.getElementById('w-lg-list')
    };

    // Initialize Application
    const init = () => {
        updateClock();
        setInterval(updateClock, 1000);
        
        setDefaultDate();
        setupEventListeners();
        renderAll();
        registerServiceWorker();
    };

    // Setup Event Listeners
    const setupEventListeners = () => {
        // Navigation
        elements.navBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                elements.navBtns.forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                
                const targetView = e.target.getAttribute('data-target');
                elements.views.forEach(view => {
                    view.classList.remove('active');
                    if(view.id === targetView) view.classList.add('active');
                });
                
                if (targetView === 'dashboard' || targetView === 'widgets') {
                    renderAll(); // Refresh metrics when switching tabs
                }
            });
        });

        // Form Submit
        elements.taskForm.addEventListener('submit', handleTaskSubmit);

        // Filters and Sorting
        elements.searchInput.addEventListener('input', renderTasks);
        elements.filterPriority.addEventListener('change', renderTasks);
        elements.filterStatus.addEventListener('change', renderTasks);
        elements.sortTasks.addEventListener('change', renderTasks);

        // Ripple Effect
        document.querySelectorAll('.ripple').forEach(btn => {
            btn.addEventListener('click', createRipple);
        });
    };

    // Set Default Date in form
    const setDefaultDate = () => {
        const today = new Date().toISOString().split('T')[0];
        elements.taskDueDate.value = today;
    };

    // Update Clock and Greeting
    const updateClock = () => {
        const now = new Date();
        
        // Time
        let hours = now.getHours();
        let minutes = now.getMinutes();
        let ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12 || 12;
        minutes = minutes < 10 ? '0' + minutes : minutes;
        elements.currentTime.textContent = `${hours}:${minutes} ${ampm}`;
        
        // Date
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        elements.currentDate.textContent = now.toLocaleDateString('en-US', options);
        
        // Greeting
        const currentHour = now.getHours();
        let greetingText = 'Good Evening';
        if (currentHour < 12) greetingText = 'Good Morning';
        else if (currentHour < 18) greetingText = 'Good Afternoon';
        elements.greeting.textContent = greetingText;
    };

    // Handle Add/Edit Task
    const handleTaskSubmit = (e) => {
        e.preventDefault();
        
        const title = elements.taskTitle.value.trim();
        const dueDate = elements.taskDueDate.value;
        const priority = elements.taskPriority.value;
        const category = elements.taskCategory.value;
        const editId = elements.editTaskId.value;
        
        if (!title || !dueDate) return;

        if (editId) {
            // Update existing
            tasks = tasks.map(t => {
                if (t.id === editId) {
                    return { ...t, title, dueDate, priority, category };
                }
                return t;
            });
            elements.editTaskId.value = '';
            elements.submitBtn.textContent = 'Add Task';
        } else {
            // Add new
            const newTask = {
                id: Date.now().toString(),
                title,
                dueDate,
                priority,
                category,
                completed: false,
                createdAt: new Date().toISOString()
            };
            tasks.push(newTask);
        }

        saveTasks();
        elements.taskTitle.value = '';
        setDefaultDate();
        renderAll();
    };

    // Save to LocalStorage
    const saveTasks = () => {
        localStorage.setItem('taskify_tasks', JSON.stringify(tasks));
    };

    // Toggle Task Status
    const toggleTask = (id) => {
        tasks = tasks.map(t => {
            if (t.id === id) return { ...t, completed: !t.completed };
            return t;
        });
        saveTasks();
        renderAll();
    };

    // Delete Task
    const deleteTask = (id) => {
        tasks = tasks.filter(t => t.id !== id);
        saveTasks();
        renderAll();
    };

    // Edit Task preparation
    const editTask = (id) => {
        const task = tasks.find(t => t.id === id);
        if (!task) return;
        
        elements.taskTitle.value = task.title;
        elements.taskDueDate.value = task.dueDate;
        elements.taskPriority.value = task.priority;
        elements.taskCategory.value = task.category;
        elements.editTaskId.value = task.id;
        
        elements.submitBtn.textContent = 'Update Task';
        elements.taskTitle.focus();
    };

    // Expose methods to global scope for inline onclick handlers
    window.toggleTask = toggleTask;
    window.deleteTask = deleteTask;
    window.editTask = editTask;

    // Render Everything
    const renderAll = () => {
        renderTasks();
        updateDashboardStats();
        updateWidgets();
    };

    // Render Tasks based on filters/sort
    const renderTasks = () => {
        const searchTerm = elements.searchInput.value.toLowerCase();
        const priorityFilter = elements.filterPriority.value;
        const statusFilter = elements.filterStatus.value;
        const sortBy = elements.sortTasks.value;

        let filteredTasks = tasks.filter(task => {
            const matchSearch = task.title.toLowerCase().includes(searchTerm);
            const matchPriority = priorityFilter === 'all' || task.priority === priorityFilter;
            const matchStatus = statusFilter === 'all' || 
                                (statusFilter === 'completed' && task.completed) || 
                                (statusFilter === 'pending' && !task.completed);
            return matchSearch && matchPriority && matchStatus;
        });

        // Sorting
        filteredTasks.sort((a, b) => {
            if (sortBy === 'date-desc') return new Date(b.createdAt) - new Date(a.createdAt);
            if (sortBy === 'date-asc') return new Date(a.createdAt) - new Date(b.createdAt);
            if (sortBy === 'due-date') return new Date(a.dueDate) - new Date(b.dueDate);
            return 0;
        });

        // Generate HTML
        elements.taskList.innerHTML = '';
        if (filteredTasks.length === 0) {
            elements.taskList.innerHTML = '<p class="empty-state" style="text-align:center;">No tasks found.</p>';
        } else {
            filteredTasks.forEach(task => {
                const trClass = `task-item priority-${task.priority} ${task.completed ? 'completed' : ''}`;
                
                const html = `
                    <div class="${trClass}">
                        <div class="task-info">
                            <div class="custom-checkbox" onclick="toggleTask('${task.id}')"></div>
                            <div class="task-details">
                                <span class="task-title">${task.title}</span>
                                <div class="task-meta">
                                    <span>${task.category}</span>
                                    <span>Due: ${task.dueDate}</span>
                                </div>
                            </div>
                        </div>
                        <div class="task-actions">
                            <button class="btn-icon" onclick="editTask('${task.id}')" title="Edit">✎</button>
                            <button class="btn-icon delete" onclick="deleteTask('${task.id}')" title="Delete">✕</button>
                        </div>
                    </div>
                `;
                elements.taskList.insertAdjacentHTML('beforeend', html);
            });
        }
    };

    // Update Dashboard Statistics
    const updateDashboardStats = () => {
        const total = tasks.length;
        const completed = tasks.filter(t => t.completed).length;
        const pending = total - completed;
        let percent = total === 0 ? 0 : Math.round((completed / total) * 100);

        // Update Text
        elements.statTotal.textContent = total;
        elements.statCompleted.textContent = completed;
        elements.statPending.textContent = pending;
        elements.progressValue.textContent = `${percent}%`;

        // Update Circular Progress
        elements.circularProgress.style.background = `conic-gradient(var(--accent-color) ${percent * 3.6}deg, rgba(255,255,255,0.1) 0deg)`;
        
        // Update Linear Progress (Tasks Tab)
        elements.linearProgress.style.width = `${percent}%`;

        // Update Next Task
        const pendingTasks = tasks.filter(t => !t.completed)
                                  .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
        
        if (pendingTasks.length > 0) {
            const next = pendingTasks[0];
            elements.nextTaskContainer.innerHTML = `
                <h4 style="font-size: 18px; margin-bottom: 5px;">${next.title}</h4>
                <p style="font-size: 14px; color: var(--text-secondary);">Due: ${next.dueDate} | ${next.priority.toUpperCase()}</p>
            `;
        } else {
            elements.nextTaskContainer.innerHTML = '<p class="empty-state">No pending tasks. You are all caught up!</p>';
        }
    };

    // Update Widget Previews
    const updateWidgets = () => {
        const total = tasks.length;
        const completed = tasks.filter(t => t.completed).length;
        const pending = total - completed;
        let percent = total === 0 ? 0 : Math.round((completed / total) * 100);
        
        const pendingTasks = tasks.filter(t => !t.completed)
                                  .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

        // Small Widget
        elements.wSmCount.textContent = pending;
        elements.wSmProgress.style.background = `conic-gradient(var(--accent-color) ${percent * 3.6}deg, rgba(255,255,255,0.1) 0deg)`;

        // Medium Widget
        const now = new Date();
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        elements.wMdDay.textContent = days[now.getDay()];
        elements.wMdDate.textContent = now.getDate();
        elements.wMdNext.textContent = pendingTasks.length > 0 ? pendingTasks[0].title : 'All Done';
        elements.wMdBar.style.width = `${percent}%`;

        // Large Widget
        elements.wLgPercent.textContent = `${percent}%`;
        elements.wLgList.innerHTML = '';
        
        const displayTasks = tasks.slice(0, 5); // Show max 5 in widget
        if (displayTasks.length === 0) {
            elements.wLgList.innerHTML = '<li style="color:var(--text-secondary)">No tasks yet</li>';
        } else {
            displayTasks.forEach(t => {
                const html = `<li class="${t.completed ? 'completed' : ''}">
                    <span class="text-truncate">${t.title}</span>
                </li>`;
                elements.wLgList.insertAdjacentHTML('beforeend', html);
            });
        }
    };

    // Ripple Effect Logic
    const createRipple = function(e) {
        const button = e.currentTarget;
        const circle = document.createElement('span');
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;

        const rect = button.getBoundingClientRect();
        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${e.clientX - rect.left - radius}px`;
        circle.style.top = `${e.clientY - rect.top - radius}px`;
        circle.classList.add('ripple-span');

        const existing = button.querySelector('.ripple-span');
        if (existing) existing.remove();
        button.appendChild(circle);
    };

    // Service Worker Registration
    const registerServiceWorker = () => {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./service-worker.js')
                    .then(reg => console.log('SW registered:', reg.scope))
                    .catch(err => console.log('SW registration failed:', err));
            });
        }
    };

    // Expose init
    return { init };
})();

// Start App
document.addEventListener('DOMContentLoaded', App.init);