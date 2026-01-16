// Configuration globale
const API_BASE = window.location.origin + '/api';

// Variables globales
let currentDate = new Date();
let adminCurrentDate = new Date();
let selectedDate = null;
let timesheetData = {};
let entities = [];
let currentUser = null;

// =======================
// INITIALISATION
// =======================

document.addEventListener('DOMContentLoaded', () => {
    loadEntities();
    checkSession();
});

async function loadEntities() {
    try {
        const response = await fetch(`${API_BASE}/auth/entities`);
        entities = await response.json();

        // Peupler les sélecteurs d'entités
        const userEntitySelect = document.getElementById('loginEntity');
        const adminEntitySelect = document.getElementById('superadminEntity');

        entities.forEach(entity => {
            const option1 = document.createElement('option');
            option1.value = entity.code;
            option1.textContent = entity.name;
            userEntitySelect.appendChild(option1);

            const option2 = document.createElement('option');
            option2.value = entity.code;
            option2.textContent = entity.name;
            adminEntitySelect.appendChild(option2);
        });
    } catch (error) {
        console.error('Erreur chargement entités:', error);
        showLoginAlert('❌ Erreur de connexion au serveur', 'danger');
    }
}

async function checkSession() {
    try {
        const response = await fetch(`${API_BASE}/auth/check-session`, {
            credentials: 'include'
        });
        const data = await response.json();

        if (data.authenticated) {
            if (data.type === 'superadmin') {
                currentUser = { type: 'superadmin', entity: data.entity, entityName: data.entityName };
                showAdminPage();
            } else {
                currentUser = {
                    type: 'user',
                    id: data.userId,
                    name: data.userName,
                    costCenter: data.costCenter
                };
                showUserPage();
            }
        }
    } catch (error) {
        console.error('Erreur vérification session:', error);
    }
}

// =======================
// AUTHENTIFICATION
// =======================

function toggleAccountType() {
    const accountType = document.getElementById('accountType').value;
    const userFields = document.getElementById('userFields');
    const superadminFields = document.getElementById('superadminFields');

    if (accountType === 'superadmin') {
        userFields.style.display = 'none';
        superadminFields.style.display = 'block';
    } else {
        userFields.style.display = 'block';
        superadminFields.style.display = 'none';
    }
}

function togglePassword(inputId, iconId) {
    const input = document.getElementById(inputId);
    const icon = document.getElementById(iconId);
    if (input.type === 'password') {
        input.type = 'text';
        icon.textContent = '🙈';
    } else {
        input.type = 'password';
        icon.textContent = '👁️';
    }
}

function updateCostCenters() {
    const entityCode = document.getElementById('loginEntity').value;
    const costCenterSelect = document.getElementById('loginCostCenter');

    costCenterSelect.innerHTML = '<option value="">-- Sélectionner un centre de coût --</option>';

    if (entityCode) {
        const entity = entities.find(e => e.code === entityCode);
        if (entity && entity.costCenters) {
            costCenterSelect.disabled = false;
            entity.costCenters.forEach(cc => {
                const option = document.createElement('option');
                option.value = cc;
                option.textContent = cc;
                costCenterSelect.appendChild(option);
            });
        }
    } else {
        costCenterSelect.disabled = true;
    }
}

async function handleLogin() {
    const accountType = document.getElementById('accountType').value;

    if (accountType === 'superadmin') {
        await handleSuperAdminLogin();
    } else {
        await handleUserLogin();
    }
}

async function handleUserLogin() {
    const name = document.getElementById('loginName').value.trim();
    const entity = document.getElementById('loginEntity').value;
    const costCenter = document.getElementById('loginCostCenter').value;
    const password = document.getElementById('loginPassword').value;

    if (!name || !entity || !costCenter || !password) {
        showLoginAlert('❌ Tous les champs sont requis', 'danger');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name, entity, costCenter, password })
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = { type: 'user', ...data.user };
            showLoginAlert('✅ Connexion réussie!', 'success');
            setTimeout(() => showUserPage(), 500);
        } else {
            showLoginAlert('❌ ' + data.error, 'danger');
        }
    } catch (error) {
        console.error('Erreur login:', error);
        showLoginAlert('❌ Erreur de connexion au serveur', 'danger');
    }
}

async function handleSuperAdminLogin() {
    const entity = document.getElementById('superadminEntity').value;
    const password = document.getElementById('superadminPassword').value;

    if (!entity || !password) {
        showLoginAlert('❌ Tous les champs sont requis', 'danger');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/auth/login-admin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ entity, password })
        });

        const data = await response.json();

        if (response.ok) {
            currentUser = { type: 'superadmin', entity: data.admin.entity, entityName: data.admin.entityName };
            showLoginAlert('✅ Connexion Super Admin réussie!', 'success');
            setTimeout(() => showAdminPage(), 500);
        } else {
            showLoginAlert('❌ ' + data.error, 'danger');
        }
    } catch (error) {
        console.error('Erreur login admin:', error);
        showLoginAlert('❌ Erreur de connexion au serveur', 'danger');
    }
}

async function handleLogout() {
    if (!confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) return;

    try {
        await fetch(`${API_BASE}/auth/logout`, {
            method: 'POST',
            credentials: 'include'
        });

        currentUser = null;
        timesheetData = {};

        document.getElementById('loginPage').style.display = 'block';
        document.getElementById('mainPage').style.display = 'none';
        document.getElementById('superadminPage').style.display = 'none';

        // Réinitialiser les champs
        document.getElementById('accountType').value = 'user';
        toggleAccountType();
        document.getElementById('loginName').value = '';
        document.getElementById('loginEntity').value = '';
        document.getElementById('loginPassword').value = '';
        document.getElementById('superadminEntity').value = '';
        document.getElementById('superadminPassword').value = '';
        updateCostCenters();
    } catch (error) {
        console.error('Erreur logout:', error);
    }
}

// =======================
// INTERFACE UTILISATEUR
// =======================

function showUserPage() {
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('mainPage').style.display = 'block';
    document.getElementById('superadminPage').style.display = 'none';

    document.getElementById('userBadge').textContent = `👤 ${currentUser.name}`;
    document.getElementById('employeeName').value = currentUser.name;
    document.getElementById('employeeCostCenter').value = currentUser.costCenter;

    loadMonthData();
}

function showAdminPage() {
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('mainPage').style.display = 'none';
    document.getElementById('superadminPage').style.display = 'block';

    document.getElementById('adminEntityName').textContent = currentUser.entityName;

    updateAdminMonthDisplay();
    refreshAdminData();
}

async function loadMonthData() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;

    try {
        const response = await fetch(`${API_BASE}/timesheet/month/${year}/${month}`, {
            credentials: 'include'
        });

        if (response.ok) {
            timesheetData = await response.json();
            renderCalendar();
            updateSummary();
        } else {
            console.error('Erreur chargement données');
        }
    } catch (error) {
        console.error('Erreur:', error);
    }
}

// =======================
// CALENDRIER
// =======================

function renderCalendar() {
    const calendar = document.getElementById('calendar');
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const monthName = currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    document.getElementById('currentMonth').textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    calendar.innerHTML = '';

    const dayHeaders = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    dayHeaders.forEach(day => {
        const header = document.createElement('div');
        header.className = 'calendar-day-header';
        header.textContent = day;
        calendar.appendChild(header);
    });

    const startDay = firstDay === 0 ? 6 : firstDay - 1;

    for (let i = 0; i < startDay; i++) {
        const emptyDay = document.createElement('div');
        emptyDay.className = 'calendar-day empty';
        calendar.appendChild(emptyDay);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dayElement = document.createElement('div');
        dayElement.className = 'calendar-day';

        const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayData = timesheetData[dateKey];

        let totalDayHours = 0;
        if (dayData && dayData.tasks) {
            dayData.tasks.forEach(task => {
                totalDayHours += parseFloat(task.hours) || 0;
            });
        }

        if (totalDayHours > 0) {
            dayElement.classList.add('has-hours');
        }

        if (selectedDate && selectedDate === dateKey) {
            dayElement.classList.add('selected');
        }

        dayElement.innerHTML = `
            <div class="day-number">${day}</div>
            ${totalDayHours > 0 ? `<div class="day-hours">${totalDayHours.toFixed(1)}h</div>` : ''}
        `;

        dayElement.onclick = () => selectDay(dateKey);
        calendar.appendChild(dayElement);
    }
}

function selectDay(dateKey) {
    selectedDate = dateKey;
    const dayData = timesheetData[dateKey] || { tasks: [] };

    const date = new Date(dateKey);
    const dateStr = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    document.getElementById('selectedDayTitle').textContent = `Pointage du ${dateStr}`;

    const tasksContainer = document.getElementById('tasksContainer');
    tasksContainer.innerHTML = '';

    if (dayData.tasks && dayData.tasks.length > 0) {
        dayData.tasks.forEach((task, index) => {
            addTaskCard(task, index);
        });
    } else {
        addTaskCard(null, 0);
    }

    document.getElementById('dayDetailSection').classList.add('active');
    updateDayTotal();
    renderCalendar();
}

function addTask() {
    const tasksContainer = document.getElementById('tasksContainer');
    const taskIndex = tasksContainer.children.length;
    addTaskCard(null, taskIndex);
    updateDayTotal();
}

function addTaskCard(taskData, index) {
    const tasksContainer = document.getElementById('tasksContainer');
    const taskCard = document.createElement('div');
    taskCard.className = 'task-card';
    taskCard.id = `task-${index}`;

    let entityOptions = '<option value="">-- Sélectionner l\'entité --</option>';
    entities.forEach(e => {
        const selected = taskData && taskData.entity === e.code ? 'selected' : '';
        entityOptions += `<option value="${e.code}" data-color="${e.color}" ${selected}>${e.name}</option>`;
    });

    let hoursOptions = '<option value="">-- Sélectionner --</option>';
    [0.5,1,1.5,2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8,8.5,9,9.5,10,10.5,11].forEach(h => {
        const selected = taskData && taskData.hours == h ? 'selected' : '';
        hoursOptions += `<option value="${h}" ${selected}>${h}h</option>`;
    });

    taskCard.innerHTML = `
        <div class="task-number">Tâche ${index + 1}</div>
        <div class="form-grid">
            <div class="form-field">
                <label>Entité *</label>
                <select class="task-entity" onchange="changeEntityColor(this); updateDayTotal()">
                    ${entityOptions}
                </select>
            </div>
            <div class="form-field">
                <label>Nombre d'heures *</label>
                <select class="task-hours" onchange="updateDayTotal()">
                    ${hoursOptions}
                </select>
            </div>
        </div>
        <div class="form-field">
            <label>Description de la tâche</label>
            <input type="text" class="task-comment" value="${taskData ? taskData.comment || '' : ''}" placeholder="Ex: Réunion client, formation...">
        </div>
        <div class="task-actions">
            <button class="btn btn-danger btn-small" onclick="removeTask(${index})">🗑️ Supprimer</button>
        </div>
    `;

    tasksContainer.appendChild(taskCard);

    const entitySelect = taskCard.querySelector('.task-entity');
    changeEntityColor(entitySelect);
}

function removeTask(index) {
    const taskCard = document.getElementById(`task-${index}`);
    if (taskCard) {
        taskCard.remove();
        renumberTasks();
        updateDayTotal();
    }
}

function renumberTasks() {
    const tasksContainer = document.getElementById('tasksContainer');
    const taskCards = tasksContainer.querySelectorAll('.task-card');
    taskCards.forEach((card, index) => {
        card.id = `task-${index}`;
        const taskNumber = card.querySelector('.task-number');
        if (taskNumber) {
            taskNumber.textContent = `Tâche ${index + 1}`;
        }
        const deleteBtn = card.querySelector('.task-actions button');
        if (deleteBtn) {
            deleteBtn.onclick = () => removeTask(index);
        }
    });
}

function updateDayTotal() {
    const tasksContainer = document.getElementById('tasksContainer');
    const taskCards = tasksContainer.querySelectorAll('.task-card');
    let total = 0;

    taskCards.forEach(card => {
        const hoursSelect = card.querySelector('.task-hours');
        const hours = parseFloat(hoursSelect.value) || 0;
        total += hours;
    });

    document.getElementById('dayTotal').innerHTML = `Total du jour : <strong>${total.toFixed(1)}h</strong>`;
}

function changeEntityColor(select) {
    const selectedOption = select.options[select.selectedIndex];
    const color = selectedOption.dataset.color;

    select.style.backgroundColor = color || '';
    select.style.color = ['#00FF00', '#FFD700'].includes(color) ? '#333' : 'white';
}

function closeDayDetail() {
    document.getElementById('dayDetailSection').classList.remove('active');
    selectedDate = null;
    renderCalendar();
}

async function saveDayData() {
    if (!selectedDate) return;

    const tasksContainer = document.getElementById('tasksContainer');
    const taskCards = tasksContainer.querySelectorAll('.task-card');
    const tasks = [];

    let hasError = false;
    taskCards.forEach(card => {
        const entity = card.querySelector('.task-entity').value;
        const hours = card.querySelector('.task-hours').value;
        const comment = card.querySelector('.task-comment').value;

        if (entity && hours) {
            tasks.push({ entity, hours, comment });
        } else if (entity || hours || comment) {
            hasError = true;
        }
    });

    if (hasError) {
        showAlert('⚠️ Certaines tâches sont incomplètes', 'danger');
        return;
    }

    if (tasks.length === 0) {
        showAlert('⚠️ Veuillez ajouter au moins une tâche', 'danger');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/timesheet/day`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ date: selectedDate, tasks })
        });

        if (response.ok) {
            showAlert('✅ Tâches enregistrées avec succès!', 'success');
            await loadMonthData();
            closeDayDetail();
        } else {
            const data = await response.json();
            showAlert('❌ ' + data.error, 'danger');
        }
    } catch (error) {
        console.error('Erreur sauvegarde:', error);
        showAlert('❌ Erreur de connexion au serveur', 'danger');
    }
}

async function deleteAllTasks() {
    if (!selectedDate) return;

    if (!confirm('⚠️ Êtes-vous sûr de vouloir supprimer toutes les tâches de ce jour ?')) return;

    try {
        const response = await fetch(`${API_BASE}/timesheet/day/${selectedDate}`, {
            method: 'DELETE',
            credentials: 'include'
        });

        if (response.ok) {
            showAlert('✅ Tâches supprimées', 'success');
            await loadMonthData();
            closeDayDetail();
        } else {
            showAlert('❌ Erreur lors de la suppression', 'danger');
        }
    } catch (error) {
        console.error('Erreur suppression:', error);
        showAlert('❌ Erreur de connexion au serveur', 'danger');
    }
}

function previousMonth() {
    currentDate.setMonth(currentDate.getMonth() - 1);
    loadMonthData();
}

function nextMonth() {
    currentDate.setMonth(currentDate.getMonth() + 1);
    loadMonthData();
}

async function clearMonth() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    const monthName = currentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

    if (!confirm(`⚠️ Êtes-vous sûr de vouloir effacer toutes les données du mois de ${monthName} ?`)) return;

    try {
        const response = await fetch(`${API_BASE}/timesheet/month/${year}/${month}`, {
            method: 'DELETE',
            credentials: 'include'
        });

        if (response.ok) {
            showAlert(`✅ Mois de ${monthName} effacé`, 'success');
            await loadMonthData();
        } else {
            showAlert('❌ Erreur lors de la suppression', 'danger');
        }
    } catch (error) {
        console.error('Erreur:', error);
        showAlert('❌ Erreur de connexion au serveur', 'danger');
    }
}

async function updateSummary() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;

    try {
        const response = await fetch(`${API_BASE}/timesheet/stats/${year}/${month}`, {
            credentials: 'include'
        });

        if (response.ok) {
            const data = await response.json();

            const summaryGrid = document.getElementById('summaryGrid');
            summaryGrid.innerHTML = '';

            data.byEntity.forEach(stat => {
                const div = document.createElement('div');
                div.className = 'summary-item';
                div.style.backgroundColor = stat.entity_color;
                div.style.color = ['#00FF00', '#FFD700'].includes(stat.entity_color) ? '#333' : 'white';
                div.innerHTML = `
                    <div style="font-size: 13px; margin-bottom: 8px; opacity: 0.9;">${stat.entity_name}</div>
                    <div style="font-size: 28px;">${stat.total_hours.toFixed(1)}h</div>
                `;
                summaryGrid.appendChild(div);
            });

            document.getElementById('totalHours').textContent = data.totalHours.toFixed(1) + 'h';
        }
    } catch (error) {
        console.error('Erreur stats:', error);
    }
}

async function exportToExcel() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;

    try {
        const response = await fetch(`${API_BASE}/export/user/${year}/${month}`, {
            credentials: 'include'
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `pointage_${currentUser.name.replace(/\s+/g, '_')}_${year}-${String(month).padStart(2, '0')}.xlsx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            showAlert('✅ Export réussi!', 'success');
        } else {
            const data = await response.json();
            showAlert('❌ ' + data.error, 'warning');
        }
    } catch (error) {
        console.error('Erreur export:', error);
        showAlert('❌ Erreur lors de l\'export', 'danger');
    }
}

// =======================
// INTERFACE ADMIN
// =======================

function updateAdminMonthDisplay() {
    const monthName = adminCurrentDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    document.getElementById('adminCurrentMonth').textContent = monthName.charAt(0).toUpperCase() + monthName.slice(1);
}

async function refreshAdminData() {
    const year = adminCurrentDate.getFullYear();
    const month = adminCurrentDate.getMonth() + 1;

    try {
        // Stats
        const statsResponse = await fetch(`${API_BASE}/admin/stats/${year}/${month}`, {
            credentials: 'include'
        });
        const stats = await statsResponse.json();

        document.getElementById('totalUsers').textContent = stats.totalUsers;
        document.getElementById('totalSubmissions').textContent = stats.activeUsers;
        document.getElementById('totalEntityHours').textContent = stats.totalHours.toFixed(1) + 'h';

        // Liste des utilisateurs
        const usersResponse = await fetch(`${API_BASE}/admin/users/${year}/${month}`, {
            credentials: 'include'
        });
        const users = await usersResponse.json();

        const usersList = document.getElementById('usersList');
        usersList.innerHTML = '';

        if (users.length === 0) {
            usersList.innerHTML = '<p style="text-align: center; color: #666; padding: 20px;">Aucun utilisateur trouvé</p>';
        } else {
            users.forEach(user => {
                const userItem = document.createElement('div');
                userItem.className = 'user-item';
                userItem.innerHTML = `
                    <div class="user-details">
                        <div class="user-name">${user.name}</div>
                        <div class="user-cc">CC: ${user.cost_center}</div>
                    </div>
                    <div class="user-hours">${user.total_hours.toFixed(1)}h</div>
                `;
                usersList.appendChild(userItem);
            });
        }
    } catch (error) {
        console.error('Erreur refresh admin:', error);
        showAdminAlert('❌ Erreur de chargement', 'danger');
    }
}

function adminPreviousMonth() {
    adminCurrentDate.setMonth(adminCurrentDate.getMonth() - 1);
    updateAdminMonthDisplay();
    refreshAdminData();
}

function adminNextMonth() {
    adminCurrentDate.setMonth(adminCurrentDate.getMonth() + 1);
    updateAdminMonthDisplay();
    refreshAdminData();
}

async function exportAllUsers() {
    const year = adminCurrentDate.getFullYear();
    const month = adminCurrentDate.getMonth() + 1;

    try {
        showAdminAlert('⏳ Export en cours...', 'info');

        const response = await fetch(`${API_BASE}/export/admin/${year}/${month}`, {
            credentials: 'include'
        });

        if (response.ok) {
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `EXPORT_${currentUser.entityName.replace(/\s+/g, '_')}_${year}-${String(month).padStart(2, '0')}.xlsx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            showAdminAlert('✅ Export réussi!', 'success');
        } else {
            const data = await response.json();
            showAdminAlert('❌ ' + data.error, 'warning');
        }
    } catch (error) {
        console.error('Erreur export admin:', error);
        showAdminAlert('❌ Erreur lors de l\'export', 'danger');
    }
}

// =======================
// UTILITAIRES
// =======================

function showLoginAlert(message, type) {
    const container = document.getElementById('loginAlertContainer');
    container.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
    setTimeout(() => {
        if (type !== 'success') {
            container.innerHTML = '';
        }
    }, 5000);
}

function showAlert(message, type = 'success') {
    const alertContainer = document.getElementById('alertContainer');
    alertContainer.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
    setTimeout(() => {
        alertContainer.innerHTML = '';
    }, 5000);
}

function showAdminAlert(message, type = 'success') {
    const alertContainer = document.getElementById('adminAlertContainer');
    alertContainer.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
    setTimeout(() => {
        alertContainer.innerHTML = '';
    }, 5000);
}
