/**
 * Productivity Dashboard
 * A personal task management app that syncs with GitHub
 */

// Configuration
const CONFIG = {
    clientId: 'YOUR_GITHUB_CLIENT_ID',
    owner: 'SamuelLittle',
    repo: 'productivity-dashboard',
    branch: 'main',
    dataFile: 'data.json',
    authProxy: null
};

// App State
let state = {
    user: null,
    token: null,
    data: null,
    currentView: 'overview',
    currentProject: null,
    fileSha: null,
    calendarDate: new Date(),
    selectedDate: null,
    selectedPreviousDate: null,
    showCompleted: true,
    draggedTaskKey: null,
    draggedTaskDate: null,
    isSubmitting: false,
    calendarFilter: {
        projectId: null,
        taskId: null
    },
    calendarViewMode: 'month', // 'month' or 'week'
    weekStartDate: null,
    archiveCache: {},      // year (number) → archive data object
    archiveFileShas: {},   // year (number) → GitHub file SHA
    sync: {
        status: 'idle',    // 'idle' | 'syncing' | 'synced' | 'error'
        lastSyncedAt: null,
        retryTimer: null,
        retryDelay: 5000,  // current backoff delay in ms, doubles on each consecutive failure
        retryCount: 0
    }
};

const SYNC_RETRY_BASE_DELAY = 5000;
const SYNC_RETRY_MAX_DELAY = 120000;

// DOM Elements
const elements = {};

// ============================================
// DARK MODE
// ============================================

function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
        document.documentElement.setAttribute('data-theme', 'dark');
        updateThemeIcon(true);
    } else {
        document.documentElement.removeAttribute('data-theme');
        updateThemeIcon(false);
    }
}

function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        updateThemeIcon(false);
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        updateThemeIcon(true);
    }
}

function updateThemeIcon(isDark) {
    const lightIcon = document.getElementById('theme-icon-light');
    const darkIcon = document.getElementById('theme-icon-dark');

    if (lightIcon && darkIcon) {
        if (isDark) {
            lightIcon.classList.add('hidden');
            darkIcon.classList.remove('hidden');
        } else {
            lightIcon.classList.remove('hidden');
            darkIcon.classList.add('hidden');
        }
    }
}

// Initialize theme on page load
initTheme();

function initElements() {
    Object.assign(elements, {
        authScreen: document.getElementById('auth-screen'),
        dashboard: document.getElementById('dashboard'),
        authBtn: document.getElementById('auth-btn'),
        logoutBtn: document.getElementById('logout-btn'),
        userAvatar: document.getElementById('user-avatar'),
        currentDate: document.getElementById('current-date'),
        syncStatus: document.getElementById('sync-status'),
        syncStatusText: document.getElementById('sync-status-text'),
        exportBtn: document.getElementById('export-btn'),
        loading: document.getElementById('loading'),
        toastContainer: document.getElementById('toast-container'),
        navItems: document.querySelectorAll('.nav-item'),
        views: document.querySelectorAll('.view'),
        // Task modal
        taskModal: document.getElementById('task-modal'),
        taskForm: document.getElementById('task-form'),
        taskModalTitle: document.getElementById('task-modal-title'),
        taskId: document.getElementById('task-id'),
        taskProjectId: document.getElementById('task-project-id'),
        taskParentId: document.getElementById('task-parent-id'),
        taskTitle: document.getElementById('task-title'),
        taskDescription: document.getElementById('task-description'),
        taskProject: document.getElementById('task-project'),
        taskSchedule: document.getElementById('task-schedule'),
        taskCustomDate: document.getElementById('task-custom-date'),
        customDateGroup: document.getElementById('custom-date-group'),
        taskPriority: document.getElementById('task-priority'),
        // Complete modal
        completeModal: document.getElementById('complete-modal'),
        completeForm: document.getElementById('complete-form'),
        completeTaskId: document.getElementById('complete-task-id'),
        completeNotes: document.getElementById('complete-notes'),
        completeLinks: document.getElementById('complete-links'),
        // Project modal
        projectModal: document.getElementById('project-modal'),
        projectForm: document.getElementById('project-form'),
        projectModalTitle: document.getElementById('project-modal-title'),
        projectId: document.getElementById('project-id'),
        projectName: document.getElementById('project-name'),
        projectDescription: document.getElementById('project-description'),
        // Progress modal
        progressModal: document.getElementById('progress-modal'),
        progressForm: document.getElementById('progress-form'),
        progressProjectId: document.getElementById('progress-project-id'),
        progressText: document.getElementById('progress-text'),
        // Export modal
        exportModal: document.getElementById('export-modal'),
        exportForm: document.getElementById('export-form'),
        exportMonth: document.getElementById('export-month'),
        exportFormat: document.getElementById('export-format'),
        exportIncludeSubtasks: document.getElementById('export-include-subtasks'),
        exportIncludeDailyAppendix: document.getElementById('export-include-daily-appendix'),
        exportIncludeIncomplete: document.getElementById('export-include-incomplete'),
        exportIncludePlanned: document.getElementById('export-include-planned'),
        // Linear export modal
        linearExportBtn: document.getElementById('linear-export-btn'),
        linearExportModal: document.getElementById('linear-export-modal'),
        linearExportForm: document.getElementById('linear-export-form'),
        linearExportStart: document.getElementById('linear-export-start'),
        linearExportEnd: document.getElementById('linear-export-end'),
        linearExportFolderLabel: document.getElementById('linear-export-folder-label'),
        linearExportChooseFolderBtn: document.getElementById('linear-export-choose-folder-btn'),
        linearExportClearFolderBtn: document.getElementById('linear-export-clear-folder-btn'),
        // AI Summary
        aiSettingsToggle: document.getElementById('ai-settings-toggle'),
        aiSettingsPanel: document.getElementById('ai-settings-panel'),
        anthropicApiKey: document.getElementById('anthropic-api-key'),
        saveApiKeyBtn: document.getElementById('save-api-key-btn'),
        aiSummaryStatus: document.getElementById('ai-summary-status'),
        aiStatusText: document.getElementById('ai-status-text'),
        generateAiSummaryBtn: document.getElementById('generate-ai-summary-btn'),
        aiSummaryContent: document.getElementById('ai-summary-content'),
        aiSummaryText: document.getElementById('ai-summary-text'),
        exportIncludeAiSummary: document.getElementById('export-include-ai-summary'),
        // Project reports
        projectReportTabs: document.getElementById('project-report-tabs'),
        projectReportContent: document.getElementById('project-report-content'),
        noProjectsMessage: document.getElementById('no-projects-message'),
        generateAllProjectAiBtn: document.getElementById('generate-all-project-ai-btn'),
        exportIncludeProjectAiSummaries: document.getElementById('export-include-project-ai-summaries'),
        exportUseTabbedFormat: document.getElementById('export-use-tabbed-format'),
        // Schedule modal
        scheduleModal: document.getElementById('schedule-modal'),
        scheduleProjectId: document.getElementById('schedule-project-id'),
        scheduleTaskId: document.getElementById('schedule-task-id'),
        scheduleSubtaskId: document.getElementById('schedule-subtask-id'),
        scheduleTaskTitle: document.getElementById('schedule-task-title'),
        scheduleCustomDate: document.getElementById('schedule-custom-date'),
        scheduleCustomBtn: document.getElementById('schedule-custom-btn'),
        scheduleSubtasksOption: document.getElementById('schedule-subtasks-option'),
        scheduleIncludeSubtasks: document.getElementById('schedule-include-subtasks'),
        // Pencil In modal
        pencilInModal: document.getElementById('pencil-in-modal'),
        pencilInForm: document.getElementById('pencil-in-form'),
        pencilInProjectId: document.getElementById('pencil-in-project-id'),
        pencilInTaskId: document.getElementById('pencil-in-task-id'),
        pencilInTaskTitle: document.getElementById('pencil-in-task-title'),
        pencilInStart: document.getElementById('pencil-in-start'),
        pencilInEnd: document.getElementById('pencil-in-end'),
        pencilInClearBtn: document.getElementById('pencil-in-clear-btn'),
        // Overview
        overviewProjectsList: document.getElementById('overview-projects-list'),
        overviewProjectsEmpty: document.getElementById('overview-projects-empty'),
        overviewUpcoming: document.getElementById('overview-upcoming'),
        overviewTentative: document.getElementById('overview-tentative'),
        // View containers
        todayTasks: document.getElementById('today-tasks'),
        todayEmpty: document.getElementById('today-empty'),
        previousViewTitle: document.getElementById('previous-view-title'),
        previousTasks: document.getElementById('previous-tasks'),
        previousEmpty: document.getElementById('previous-empty'),
        previousDateInput: document.getElementById('previous-date-input'),
        previousDatePrev: document.getElementById('previous-date-prev'),
        previousDateNext: document.getElementById('previous-date-next'),
        // Today and Previous daily notes
        todayNotes: document.getElementById('today-notes'),
        todayNotesPreview: document.getElementById('today-notes-preview'),
        todayNotesSave: document.getElementById('today-notes-save'),
        previousNotes: document.getElementById('previous-notes'),
        previousNotesPreview: document.getElementById('previous-notes-preview'),
        previousNotesSave: document.getElementById('previous-notes-save'),
        scheduledTasks: document.getElementById('scheduled-tasks'),
        scheduledEmpty: document.getElementById('scheduled-empty'),
        projectsList: document.getElementById('projects-list'),
        projectsEmpty: document.getElementById('projects-empty'),
        archiveList: document.getElementById('archive-list'),
        archiveEmpty: document.getElementById('archive-empty'),
        projectDetailTitle: document.getElementById('project-detail-title'),
        projectTasks: document.getElementById('project-tasks'),
        projectProgress: document.getElementById('project-progress'),
        // Calendar
        calendarGrid: document.getElementById('calendar-grid'),
        calendarMonthYear: document.getElementById('calendar-month-year'),
        calendarPrevBtn: document.getElementById('calendar-prev'),
        calendarNextBtn: document.getElementById('calendar-next'),
        calendarTodayBtn: document.getElementById('calendar-today-btn'),
        calendarProjectFilter: document.getElementById('calendar-project-filter'),
        calendarTaskFilter: document.getElementById('calendar-task-filter'),
        calendarFilterReset: document.getElementById('calendar-filter-reset'),
        // Day detail modal
        dayDetailModal: document.getElementById('day-detail-modal'),
        dayDetailDate: document.getElementById('day-detail-date'),
        dayDetailTasks: document.getElementById('day-detail-tasks'),
        dayDetailPrevBtn: document.getElementById('day-detail-prev'),
        dayDetailNextBtn: document.getElementById('day-detail-next'),
        dayDetailAddBtn: document.getElementById('day-detail-add-btn'),
        dayDetailNotes: document.getElementById('day-detail-notes'),
        dayDetailSaveNotes: document.getElementById('day-detail-save-notes'),
        // Reschedule modal
        rescheduleModal: document.getElementById('reschedule-modal'),
        rescheduleTaskInfo: document.getElementById('reschedule-task-info'),
        rescheduleCustomDate: document.getElementById('reschedule-custom-date'),
        rescheduleCustomBtn: document.getElementById('reschedule-custom-btn'),
        // Task detail modal
        taskDetailModal: document.getElementById('task-detail-modal'),
        taskDetailTitle: document.getElementById('task-detail-title'),
        taskDetailData: document.getElementById('task-detail-data'),
        taskDetailProject: document.getElementById('task-detail-project'),
        taskDetailPriority: document.getElementById('task-detail-priority'),
        taskDetailPriorityText: document.getElementById('task-detail-priority-text'),
        taskDetailDescription: document.getElementById('task-detail-description'),
        taskDetailNotes: document.getElementById('task-detail-notes'),
        taskDetailNotesPreview: document.getElementById('task-detail-notes-preview'),
        taskDetailLinks: document.getElementById('task-detail-links'),
        taskDetailLinkPreview: document.getElementById('task-detail-link-preview'),
        taskDetailCompletionInfo: document.getElementById('task-detail-completion-info'),
        taskDetailCompletedAt: document.getElementById('task-detail-completed-at'),
        taskDetailCompletionNotes: document.getElementById('task-detail-completion-notes'),
        taskDetailSaveBtn: document.getElementById('task-detail-save-btn'),
        // Time pickers
        taskTimeGroup: document.getElementById('task-time-group'),
        taskTimeToggle: document.getElementById('task-time-toggle'),
        taskTime: document.getElementById('task-time'),
        scheduleTimeToggle: document.getElementById('schedule-time-toggle'),
        scheduleTime: document.getElementById('schedule-time'),
        rescheduleTimeToggle: document.getElementById('reschedule-time-toggle'),
        rescheduleTime: document.getElementById('reschedule-time'),
        // Theme toggle
        themeToggle: document.getElementById('theme-toggle'),
        // Weekly Summary modal
        weeklySummaryModal: document.getElementById('weekly-summary-modal'),
        weeklySummaryModalTitle: document.getElementById('weekly-summary-modal-title'),
        weeklyStepConfirm: document.getElementById('weekly-step-confirm'),
        weeklyStepGenerating: document.getElementById('weekly-step-generating'),
        weeklyStepResult: document.getElementById('weekly-step-result'),
        weeklyStepNoKey: document.getElementById('weekly-step-no-key'),
        weeklyConfirmOverview: document.getElementById('weekly-confirm-overview'),
        weeklyGenerateBtn: document.getElementById('weekly-generate-btn'),
        weeklyRegenerateBtn: document.getElementById('weekly-regenerate-btn'),
        weeklySummaryText: document.getElementById('weekly-summary-text'),
        weeklySaveBtn: document.getElementById('weekly-save-btn'),
        weeklyExportPdfBtn: document.getElementById('weekly-export-pdf-btn'),
        // Day detail summary
        dayDetailSummarySection: document.getElementById('day-detail-summary-section'),
        dayDetailSummaryText: document.getElementById('day-detail-summary-text'),
        dayDetailSummaryEditBtn: document.getElementById('day-detail-summary-edit-btn'),
        dayDetailSummaryPdfBtn: document.getElementById('day-detail-summary-pdf-btn'),
        // EOD Summary modal
        eodSummaryModal: document.getElementById('eod-summary-modal'),
        eodSummaryModalTitle: document.getElementById('eod-summary-modal-title'),
        eodStepReflect: document.getElementById('eod-step-reflect'),
        eodStepGenerating: document.getElementById('eod-step-generating'),
        eodStepResult: document.getElementById('eod-step-result'),
        eodStepNoKey: document.getElementById('eod-step-no-key'),
        eodAccomplishments: document.getElementById('eod-accomplishments'),
        eodEffort: document.getElementById('eod-effort'),
        eodLearned: document.getElementById('eod-learned'),
        eodCarryForward: document.getElementById('eod-carry-forward'),
        eodSkipBtn: document.getElementById('eod-skip-btn'),
        eodGenerateBtn: document.getElementById('eod-generate-btn'),
        eodSummaryText: document.getElementById('eod-summary-text'),
        eodSaveBtn: document.getElementById('eod-save-btn'),
        eodRegenerateBtn: document.getElementById('eod-regenerate-btn')
    });
}

// ============================================
// DATE UTILITY FUNCTIONS (FIXED FOR TIMEZONE)
// ============================================

// Get local date string in YYYY-MM-DD format
function getLocalDateString(date = new Date()) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function getToday() {
    return getLocalDateString(new Date());
}

function getYesterday() {
    const date = new Date();
    date.setDate(date.getDate() - 1);
    return getLocalDateString(date);
}

function getTomorrow() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return getLocalDateString(date);
}

function getNextWeek() {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return getLocalDateString(date);
}

function getDateFromString(dateString) {
    // Parse YYYY-MM-DD string into local date
    const [year, month, day] = dateString.split('-').map(Number);
    return new Date(year, month - 1, day);
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function formatDate(dateInput) {
    let date;
    if (typeof dateInput === 'string') {
        // Check if it's an ISO timestamp (contains 'T') or just a date string (YYYY-MM-DD)
        if (dateInput.includes('T')) {
            date = new Date(dateInput);
        } else {
            date = getDateFromString(dateInput);
        }
    } else {
        date = new Date(dateInput);
    }
    return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function formatShortDate(dateInput) {
    let date;
    if (typeof dateInput === 'string') {
        // Check if it's an ISO timestamp (contains 'T') or just a date string (YYYY-MM-DD)
        if (dateInput.includes('T')) {
            date = new Date(dateInput);
        } else {
            date = getDateFromString(dateInput);
        }
    } else {
        date = new Date(dateInput);
    }
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric'
    });
}

// ============================================
// TIME UTILITY FUNCTIONS
// ============================================

function formatTime(timeStr) {
    if (!timeStr) return '';
    const [h, m] = timeStr.split(':').map(Number);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

function getTaskTime(task) {
    return task.scheduledRef?.time || task.time || null;
}

function showLoading() {
    elements.loading?.classList.remove('hidden');
}

function hideLoading() {
    elements.loading?.classList.add('hidden');
}

// ============================================
// SYNC STATUS
// ============================================

function formatRelativeTime(date) {
    if (!date) return '';
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 10) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
}

function setSyncStatus(status) {
    state.sync.status = status;
    renderSyncStatus();
}

function renderSyncStatus() {
    if (!elements.syncStatus || !elements.syncStatusText) return;
    const { status, lastSyncedAt } = state.sync;
    elements.syncStatus.dataset.status = status;

    let text = 'Connecting…';
    let title = '';
    if (status === 'syncing') {
        text = 'Syncing…';
    } else if (status === 'synced') {
        text = lastSyncedAt ? `Synced ${formatRelativeTime(lastSyncedAt)}` : 'Synced';
        title = lastSyncedAt ? `Last synced ${lastSyncedAt.toLocaleString()}` : '';
    } else if (status === 'error') {
        text = state.sync.retryTimer ? 'Sync failed — retrying' : 'Sync issue — click to retry';
        title = (lastSyncedAt ? `Last synced ${lastSyncedAt.toLocaleString()}. ` : '') + 'Click to retry now.';
    }

    elements.syncStatusText.textContent = text;
    elements.syncStatus.title = title;
}

// Cancels any pending backoff retry — called whenever a fresh save is about
// to happen anyway, so we don't end up with a stray retry firing on top of it.
function cancelPendingSyncRetry() {
    if (state.sync.retryTimer) {
        clearTimeout(state.sync.retryTimer);
        state.sync.retryTimer = null;
    }
}

// Schedules another saveData() attempt with exponential backoff. Delay resets
// to the base whenever a save succeeds (see saveData()).
function scheduleSyncRetry() {
    cancelPendingSyncRetry();
    const delay = state.sync.retryDelay;
    state.sync.retryCount++;
    state.sync.retryDelay = Math.min(state.sync.retryDelay * 2, SYNC_RETRY_MAX_DELAY);
    state.sync.retryTimer = setTimeout(() => {
        state.sync.retryTimer = null;
        saveData();
    }, delay);
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    elements.toastContainer?.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ============================================
// AUTHENTICATION
// ============================================

function initAuth() {
    const storedToken = localStorage.getItem('github_token');
    const storedUser = localStorage.getItem('github_user');

    if (storedToken && storedUser) {
        try {
            state.user = JSON.parse(storedUser);
        } catch (error) {
            console.error('Stored user data was corrupted, clearing it:', error);
            localStorage.removeItem('github_token');
            localStorage.removeItem('github_user');
            return;
        }
        state.token = storedToken;
        showDashboard();
        loadData();
    }
}

function handleLogin() {
    const token = prompt(
        'Enter your GitHub Personal Access Token:\n\n' +
        'Create one at: https://github.com/settings/tokens\n' +
        'Required scopes: repo\n\n' +
        'Your token is stored locally and only used to access your repository.'
    );

    if (token) {
        validateToken(token);
    }
}

async function validateToken(token) {
    showLoading();
    try {
        const response = await fetch('https://api.github.com/user', {
            headers: { Authorization: `token ${token}` }
        });

        if (response.ok) {
            state.token = token;
            state.user = await response.json();
            localStorage.setItem('github_token', token);
            localStorage.setItem('github_user', JSON.stringify(state.user));
            showDashboard();
            loadData();
            showToast('Successfully connected to GitHub', 'success');
        } else {
            showToast('Invalid token', 'error');
        }
    } catch (error) {
        console.error('Token validation error:', error);
        showToast('Failed to validate token', 'error');
    }
    hideLoading();
}

function handleLogout() {
    cancelPendingSyncRetry();
    state.sync.status = 'idle';
    state.sync.lastSyncedAt = null;
    state.sync.retryDelay = SYNC_RETRY_BASE_DELAY;
    state.sync.retryCount = 0;
    state.token = null;
    state.user = null;
    state.data = null;
    localStorage.removeItem('github_token');
    localStorage.removeItem('github_user');
    elements.dashboard.classList.add('hidden');
    elements.authScreen.classList.remove('hidden');
    showToast('Logged out successfully');
}

function showDashboard() {
    elements.authScreen.classList.add('hidden');
    elements.dashboard.classList.remove('hidden');
    elements.userAvatar.src = state.user.avatar_url;
    elements.currentDate.textContent = formatDate(new Date());

    const now = new Date();
    elements.exportMonth.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// ============================================
// DATA MANAGEMENT
// ============================================

async function loadData() {
    showLoading();
    try {
        const response = await fetch(
            `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/contents/${CONFIG.dataFile}?ref=${CONFIG.branch}`,
            {
                headers: { Authorization: `token ${state.token}` }
            }
        );

        if (response.ok) {
            const fileData = await response.json();
            state.fileSha = fileData.sha;

            let jsonString;
            if (fileData.content) {
                // Strip newlines GitHub wraps base64 with, then decode UTF-8
                const binaryStr = atob(fileData.content.replace(/\s/g, ''));
                const bytes = Uint8Array.from(binaryStr, c => c.charCodeAt(0));
                jsonString = new TextDecoder('utf-8').decode(bytes);
            } else if (fileData.download_url) {
                // File exceeds GitHub's 1MB Contents API limit — fetch raw
                const dlResponse = await fetch(fileData.download_url, {
                    headers: { Authorization: `token ${state.token}` }
                });
                if (!dlResponse.ok) throw new Error(`Raw download failed: ${dlResponse.status}`);
                jsonString = await dlResponse.text();
            } else {
                throw new Error('No content available from GitHub');
            }
            state.data = JSON.parse(jsonString);
            migrateDataStructure();
            state.sync.lastSyncedAt = new Date();
            setSyncStatus('synced');
        } else if (response.status === 404) {
            state.data = createInitialData();
            await saveData();
        } else {
            throw new Error('Failed to load data');
        }

        renderAllViews();
    } catch (error) {
        console.error('Load data error:', error);
        showToast('Failed to load data from GitHub', 'error');
        // Note: we deliberately don't auto-retry a load failure by pushing local
        // fallback data to GitHub — it could be stale relative to another device's
        // writes. The user can force a re-sync via the status indicator, and any
        // real edit they make will trigger a normal save (with its own retry).
        setSyncStatus('error');

        const localData = localStorage.getItem('dashboard_data');
        let parsedLocalData = null;
        if (localData) {
            try {
                parsedLocalData = JSON.parse(localData);
            } catch (parseError) {
                console.error('Local data cache was corrupted, starting fresh:', parseError);
            }
        }

        if (parsedLocalData) {
            state.data = parsedLocalData;
            migrateDataStructure();
            renderAllViews();
        } else {
            state.data = createInitialData();
            renderAllViews();
        }
    }
    hideLoading();
}

function migrateDataStructure() {
    if (!state.data.scheduledItems) {
        state.data.scheduledItems = {};
    }
    if (!state.data.dailyLists) {
        state.data.dailyLists = {};
    }
    if (!state.data.completedTasks) {
        state.data.completedTasks = [];
    }
    if (!state.data.dailyNotes) {
        state.data.dailyNotes = {};
    }
    if (!state.data.taskOrder) {
        state.data.taskOrder = {};
    }
    if (!state.data.dailySummaries) {
        state.data.dailySummaries = {};
    }
    if (!state.data.weeklySummaries) {
        state.data.weeklySummaries = {};
    }
    if (!state.data.archivedYears) {
        state.data.archivedYears = [];
    }
}

// saveData() can be called from several places in quick succession (e.g. two
// drag-reorders back to back). Two overlapping PUTs would both read the same
// state.fileSha - GitHub accepts the first and rejects the second as a stale-
// sha conflict, which (without the fix below) then retries forever with the
// now-wrong sha. Coalescing concurrent calls into one in-flight request, plus
// a guaranteed follow-up save if something changed while it was running,
// avoids ever firing two overlapping writes.
let saveInFlightPromise = null;
let saveQueuedWhileInFlight = false;

async function saveData() {
    if (saveInFlightPromise) {
        saveQueuedWhileInFlight = true;
        return saveInFlightPromise;
    }
    saveInFlightPromise = performSave();
    try {
        return await saveInFlightPromise;
    } finally {
        saveInFlightPromise = null;
        if (saveQueuedWhileInFlight) {
            saveQueuedWhileInFlight = false;
            saveData();
        }
    }
}

// Re-fetches the file's current sha from GitHub without downloading its full
// content (the Contents API always returns sha, even for files over the 1MB
// content-inlining limit - see loadData's download_url fallback). Called on
// every failed save so a stale sha - from another tab/device, or from the
// conflict this same bug used to cause - doesn't make every subsequent retry
// fail forever with that same wrong sha.
async function refreshFileSha() {
    try {
        const response = await fetch(
            `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/contents/${CONFIG.dataFile}?ref=${CONFIG.branch}`,
            { headers: { Authorization: `token ${state.token}` } }
        );
        if (response.ok) {
            const fileData = await response.json();
            state.fileSha = fileData.sha;
            return true;
        }
    } catch (error) {
        console.error('Could not refresh file sha:', error);
    }
    return false;
}

async function performSave() {
    // Always try to archive old data so data.json never grows unboundedly.
    // archiveOldData() exits immediately if nothing is old enough to move.
    // Wrapped so an archiving failure can never block the main data.json save below.
    if (state.token) {
        try {
            await archiveOldData();
        } catch (error) {
            console.error('Archive step failed, continuing with main save:', error);
        }
    }

    localStorage.setItem('dashboard_data', JSON.stringify(state.data));

    // A fresh save attempt supersedes any pending backoff retry.
    cancelPendingSyncRetry();
    setSyncStatus('syncing');

    try {
        const jsonString = JSON.stringify(state.data, null, 2);
        const content = btoa(encodeURIComponent(jsonString).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16))));

        const body = {
            message: `Update productivity data - ${new Date().toISOString()}`,
            content: content,
            branch: CONFIG.branch
        };

        if (state.fileSha) {
            body.sha = state.fileSha;
        }

        const response = await fetch(
            `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/contents/${CONFIG.dataFile}`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `token ${state.token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            }
        );

        if (response.ok) {
            const result = await response.json();
            state.fileSha = result.content.sha;
            state.sync.lastSyncedAt = new Date();
            state.sync.retryDelay = SYNC_RETRY_BASE_DELAY;
            state.sync.retryCount = 0;
            setSyncStatus('synced');
            return true;
        } else {
            throw new Error('Failed to save data');
        }
    } catch (error) {
        console.error('Save data error:', error);
        const isFirstFailure = state.sync.retryCount === 0;
        scheduleSyncRetry();
        setSyncStatus('error');
        if (isFirstFailure) {
            showToast('Changes saved locally. Will retry syncing automatically.', 'error');
        }
        return false;
    }
}

// ============================================
// ARCHIVE SYSTEM
// Data older than 6 months is rolled into per-year
// logs/YYYY.json files to keep data.json small.
// Archive files are loaded on demand when browsing history.
// ============================================

// Returns the data object containing log data for this date.
// Recent dates (within 90 days) are always in state.data.
// Older dates may have been archived to state.archiveCache[year].
function getDataForDate(dateStr) {
    if (!dateStr) return state.data;
    const year = parseInt(dateStr.substring(0, 4));
    // If an archive for this year is loaded and contains this date, use it.
    // state.data is the fallback (covers the case where the archive hasn't been loaded yet).
    const cached = state.archiveCache[year];
    if (cached) {
        // Check any key to see if the date lives in the archive
        if (cached.dailySummaries?.[dateStr] !== undefined ||
            cached.dailyNotes?.[dateStr] !== undefined ||
            cached.scheduledItems?.[dateStr] !== undefined ||
            cached.dailyLists?.[dateStr] !== undefined) {
            return cached;
        }
    }
    return state.data;
}

// Weekly summaries are archived the same way daily data is - once a week's
// start date is old enough (archiveOldData's weeklySummaries sweep), the
// entry may only exist in state.archiveCache, not state.data. Callers should
// await ensureYearLoaded (or ensureYearsLoadedForRange) for the week's year
// before relying on this, the same way getDataForDate's callers do.
function getWeeklySummaryEntry(weekKey) {
    const year = parseInt(weekKey.substring(0, 4));
    const cached = state.archiveCache[year];
    if (cached?.weeklySummaries?.[weekKey] !== undefined) {
        return cached.weeklySummaries[weekKey];
    }
    return state.data.weeklySummaries?.[weekKey];
}

// Returns completedTasks from all loaded sources (main + any cached archives) for a date range.
function getAllCompletedTasksInRange(startDate, endDate) {
    const results = [];

    (state.data.completedTasks || []).forEach(task => {
        const d = new Date(task.completedAt);
        if (d >= startDate && d <= endDate) results.push(task);
    });

    const startYear = startDate.getFullYear();
    const endYear = endDate.getFullYear();
    for (let y = startYear; y <= endYear; y++) {
        const cached = state.archiveCache[y];
        if (cached?.completedTasks) {
            cached.completedTasks.forEach(task => {
                const d = new Date(task.completedAt);
                if (d >= startDate && d <= endDate) results.push(task);
            });
        }
    }
    return results;
}

// Loads the archive file for the given year if it exists and isn't already cached.
async function ensureYearLoaded(year) {
    if (!state.token) return;
    if (!(state.data.archivedYears || []).includes(year)) return; // no archive for this year
    if (state.archiveCache[year] !== undefined) return; // already loaded (or attempted)

    try {
        const response = await fetch(
            `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/contents/logs/${year}.json?ref=${CONFIG.branch}`,
            { headers: { Authorization: `token ${state.token}` } }
        );
        if (!response.ok) {
            state.archiveCache[year] = null; // mark as attempted so we don't retry
            return;
        }
        const fileData = await response.json();
        state.archiveFileShas[year] = fileData.sha;

        let jsonString;
        if (fileData.content) {
            const binaryStr = atob(fileData.content.replace(/\s/g, ''));
            const bytes = Uint8Array.from(binaryStr, c => c.charCodeAt(0));
            jsonString = new TextDecoder('utf-8').decode(bytes);
        } else if (fileData.download_url) {
            const dlResponse = await fetch(fileData.download_url, {
                headers: { Authorization: `token ${state.token}` }
            });
            if (!dlResponse.ok) throw new Error(`Raw download failed: ${dlResponse.status}`);
            jsonString = await dlResponse.text();
        }

        if (jsonString) {
            state.archiveCache[year] = JSON.parse(jsonString);
        }
    } catch (e) {
        console.error('Failed to load archive for year', year, e);
        state.archiveCache[year] = null;
    }
}

// Ensures every year in [startYear, endYear] has its archive loaded (if one
// exists) before anything reads state.archiveCache for that range. Without
// this, a fresh session that hasn't browsed the calendar to an old year yet
// would silently see an empty/incomplete archive for that year in any report,
// export, or other date-range lookup — ensureYearLoaded is a no-op for years
// with no archive or already cached, so calling it defensively is cheap.
async function ensureYearsLoadedForRange(startYear, endYear) {
    const years = [];
    for (let y = startYear; y <= endYear; y++) years.push(y);
    await Promise.all(years.map(y => ensureYearLoaded(y)));
}

// Moves log data older than 90 days out of state.data and into per-year archive files.
// Only archives specific dates, never data for the current rolling 90-day window.
async function archiveOldData() {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 90);
    const cutoffStr = cutoff.toISOString().substring(0, 10);

    // Identify which years have data that needs archiving
    const yearBuckets = {}; // year -> Set of old dates

    ['dailySummaries', 'dailyNotes', 'dailyLists', 'scheduledItems', 'taskOrder'].forEach(key => {
        Object.keys(state.data[key] || {}).forEach(date => {
            if (date < cutoffStr) {
                const y = parseInt(date.substring(0, 4));
                if (!yearBuckets[y]) yearBuckets[y] = new Set();
                yearBuckets[y].add(date);
            }
        });
    });
    (state.data.completedTasks || []).forEach(task => {
        const date = (task.completedAt || '').substring(0, 10);
        if (date && date < cutoffStr) {
            const y = parseInt(date.substring(0, 4));
            if (!yearBuckets[y]) yearBuckets[y] = new Set();
            yearBuckets[y].add(date);
        }
    });

    if (Object.keys(yearBuckets).length === 0) return;

    for (const [yearStr, oldDates] of Object.entries(yearBuckets)) {
        const year = parseInt(yearStr);
        const baseArchive = state.archiveCache[year] || {
            dailySummaries: {}, dailyNotes: {}, dailyLists: {},
            scheduledItems: {}, taskOrder: {}, weeklySummaries: {}, completedTasks: []
        };
        // Build the archive addition on a copy first — nothing is removed from
        // state.data until the write to GitHub is confirmed successful, so a
        // failed save can't silently delete data that was never actually archived.
        const archive = {
            dailySummaries: { ...baseArchive.dailySummaries },
            dailyNotes: { ...baseArchive.dailyNotes },
            dailyLists: { ...baseArchive.dailyLists },
            scheduledItems: { ...baseArchive.scheduledItems },
            taskOrder: { ...baseArchive.taskOrder },
            weeklySummaries: { ...baseArchive.weeklySummaries },
            completedTasks: [...baseArchive.completedTasks]
        };

        ['dailySummaries', 'dailyNotes', 'dailyLists', 'scheduledItems', 'taskOrder'].forEach(key => {
            oldDates.forEach(date => {
                if (state.data[key]?.[date] !== undefined) {
                    archive[key][date] = state.data[key][date];
                }
            });
        });

        Object.keys(state.data.weeklySummaries || {}).forEach(weekKey => {
            if (weekKey < cutoffStr) {
                archive.weeklySummaries[weekKey] = state.data.weeklySummaries[weekKey];
            }
        });

        (state.data.completedTasks || []).forEach(task => {
            const taskDate = (task.completedAt || '').substring(0, 10);
            if (taskDate < cutoffStr && taskDate.startsWith(yearStr)) {
                archive.completedTasks.push(task);
            }
        });

        const saved = await saveArchiveYear(year, archive);
        if (!saved) {
            console.error(`Skipping removal of ${year} data from data.json — archive write failed, will retry next save.`);
            continue;
        }

        // Only now that the archive file is confirmed written do we remove
        // the data from state.data and mark the year as archived.
        state.archiveCache[year] = archive;

        ['dailySummaries', 'dailyNotes', 'dailyLists', 'scheduledItems', 'taskOrder'].forEach(key => {
            oldDates.forEach(date => {
                delete state.data[key]?.[date];
            });
        });
        Object.keys(state.data.weeklySummaries || {}).forEach(weekKey => {
            if (weekKey < cutoffStr) {
                delete state.data.weeklySummaries[weekKey];
            }
        });
        state.data.completedTasks = (state.data.completedTasks || []).filter(task => {
            const taskDate = (task.completedAt || '').substring(0, 10);
            return !(taskDate < cutoffStr && taskDate.startsWith(yearStr));
        });

        if (!state.data.archivedYears.includes(year)) {
            state.data.archivedYears.push(year);
        }
    }
}

async function saveArchiveYear(year, archiveData) {
    try {
        const jsonString = JSON.stringify(archiveData, null, 2);
        const content = btoa(encodeURIComponent(jsonString).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16))));

        const body = {
            message: `Archive ${year} productivity logs`,
            content,
            branch: CONFIG.branch
        };
        if (state.archiveFileShas[year]) {
            body.sha = state.archiveFileShas[year];
        }

        const response = await fetch(
            `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/contents/logs/${year}.json`,
            {
                method: 'PUT',
                headers: {
                    Authorization: `token ${state.token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            }
        );

        if (response.ok) {
            const result = await response.json();
            state.archiveFileShas[year] = result.content.sha;
            console.log(`Archived ${year} data to logs/${year}.json`);
            return true;
        } else {
            console.error('Failed to save archive for year', year, response.status);
            return false;
        }
    } catch (e) {
        console.error('Archive save error for year', year, e);
        return false;
    }
}

function createInitialData() {
    return {
        projects: [],
        dailyLists: {},
        scheduledItems: {},
        completedTasks: [],
        lastUpdated: new Date().toISOString(),
        archivedYears: []
    };
}

// ============================================
// TASK DATA HELPERS
// ============================================

function getTaskFromProject(projectId, taskId, subtaskId = null) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return null;

    const task = project.tasks.find(t => t.id === taskId);
    if (!task) return null;

    if (subtaskId) {
        const subtask = (task.subtasks || []).find(st => st.id === subtaskId);
        if (!subtask) return null;
        return {
            ...subtask,
            parentTask: task,
            project: project,
            projectId: project.id,
            projectName: project.name,
            projectColor: project.color,
            taskId: task.id,
            subtaskId: subtask.id,
            isSubtask: true
        };
    }

    return {
        ...task,
        project: project,
        projectId: project.id,
        projectName: project.name,
        projectColor: project.color,
        isSubtask: false
    };
}

function getTasksForDate(date, includeCompleted = true) {
    const tasks = [];

    // Get scheduled project tasks for this date
    const src = getDataForDate(date);
    const scheduledRefs = (src.scheduledItems || {})[date] || [];
    scheduledRefs.forEach(ref => {
        const task = getTaskFromProject(ref.projectId, ref.taskId, ref.subtaskId);
        if (task) {
            const taskWithStatus = {
                ...task,
                completedOnDay: ref.completedOnDay,
                completionNotes: ref.completionNotes,
                completionLinks: ref.completionLinks,
                scheduledRef: ref
            };
            if (includeCompleted || !ref.completedOnDay) {
                tasks.push(taskWithStatus);
            }
        }
    });

    // Get standalone tasks for this date
    const standaloneTasks = (src.dailyLists || {})[date] || [];
    standaloneTasks.forEach(task => {
        if (includeCompleted || !task.completed) {
            tasks.push({ ...task, isStandalone: true });
        }
    });

    // Get saved order for this date
    const savedOrder = getTaskOrder(date);

    // Sort tasks: saved order first, then timed items (chronological), then untimed (incomplete first, then priority)
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    tasks.sort((a, b) => {
        const aKey = getTaskKey(a);
        const bKey = getTaskKey(b);
        const aIndex = savedOrder.indexOf(aKey);
        const bIndex = savedOrder.indexOf(bKey);

        // If both have saved positions, use those
        if (aIndex !== -1 && bIndex !== -1) {
            return aIndex - bIndex;
        }
        // If only one has saved position, it comes first
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;

        // Timed items come before untimed
        const aTime = getTaskTime(a);
        const bTime = getTaskTime(b);
        if (aTime && !bTime) return -1;
        if (!aTime && bTime) return 1;
        // Both timed: sort chronologically
        if (aTime && bTime) return aTime.localeCompare(bTime);

        // Both untimed: incomplete first, then by priority
        const aCompleted = a.completedOnDay || a.completed;
        const bCompleted = b.completedOnDay || b.completed;
        if (aCompleted !== bCompleted) return aCompleted ? 1 : -1;
        // priorityOrder.high is 0, which `|| 1` treats as missing and
        // collapses to the same weight as medium - use ?? so high actually
        // sorts above medium/low instead of tying with medium.
        return (priorityOrder[a.priority] ?? 1) - (priorityOrder[b.priority] ?? 1);
    });

    return tasks;
}

function getScheduledDatesForTask(projectId, taskId, subtaskId = null) {
    const dates = [];
    Object.entries(state.data.scheduledItems || {}).forEach(([date, items]) => {
        items.forEach(ref => {
            if (ref.projectId === projectId && ref.taskId === taskId) {
                if (subtaskId === null || ref.subtaskId === subtaskId) {
                    dates.push(date);
                }
            }
        });
    });
    return dates.sort();
}

// Get date status for calendar indicators
function getDateStatus(date) {
    const today = getToday();
    const tasks = getTasksForDate(date, true);

    if (tasks.length === 0) return null;

    const completed = tasks.filter(t => t.completedOnDay || t.completed).length;
    const incomplete = tasks.length - completed;

    if (date < today) {
        // Past date
        if (incomplete > 0) return 'past-incomplete';
        return 'past-complete';
    } else if (date === today) {
        return 'today';
    } else {
        // Future date
        return 'future';
    }
}

// ============================================
// VIEW RENDERING
// ============================================

function renderAllViews() {
    renderOverviewView();
    renderTodayView();
    renderPreviousView();
    renderScheduledView();
    renderProjectsView();
    renderArchiveView();
    renderCalendarView();
    updateProjectSelector();
    updateCalendarProjectFilter();
    if (typeof renderGoalsAfterDataChange === 'function') renderGoalsAfterDataChange();
}

function renderTodayView() {
    const today = getToday();
    const tasks = getTasksForDate(today, true); // Include completed tasks

    elements.todayTasks.innerHTML = '';

    const visibleTasks = state.showCompleted ? tasks : tasks.filter(t => !(t.completedOnDay || t.completed));
    elements.todayEmpty.classList.toggle('hidden', visibleTasks.length > 0);

    visibleTasks.forEach(task => {
        elements.todayTasks.appendChild(createDailyTaskElement(task, today));
    });

    // Load daily notes for today
    const todayNotes = state.data.dailyNotes?.[today] || '';
    if (elements.todayNotes) {
        elements.todayNotes.value = todayNotes;
    }
    if (elements.todayNotesPreview) {
        elements.todayNotesPreview.innerHTML = todayNotes ? formatNotesWithLinks(todayNotes) : '';
    }
    refreshEodButtons();
}

async function renderPreviousView() {
    // Default to yesterday if no date selected
    if (!state.selectedPreviousDate) {
        state.selectedPreviousDate = getYesterday();
    }

    const date = state.selectedPreviousDate;
    await ensureYearLoaded(parseInt(date.substring(0, 4)));
    const tasks = getTasksForDate(date, true);

    // Update title and date picker
    elements.previousViewTitle.textContent = formatDate(date);
    if (elements.previousDateInput) {
        elements.previousDateInput.value = date;
        // Limit date picker to past dates
        elements.previousDateInput.max = getYesterday();
    }

    elements.previousTasks.innerHTML = '';
    elements.previousEmpty.classList.toggle('hidden', tasks.length > 0);

    tasks.forEach(task => {
        elements.previousTasks.appendChild(createDailyTaskElement(task, date, true));
    });

    // Load daily notes for the selected previous date
    const previousNotes = getDataForDate(date).dailyNotes?.[date] || '';
    if (elements.previousNotes) {
        elements.previousNotes.value = previousNotes;
    }
    if (elements.previousNotesPreview) {
        elements.previousNotesPreview.innerHTML = previousNotes ? formatNotesWithLinks(previousNotes) : '';
    }
    refreshEodButtons();
}

function navigatePreviousDate(direction) {
    const currentDate = getDateFromString(state.selectedPreviousDate || getYesterday());
    currentDate.setDate(currentDate.getDate() + direction);
    const newDate = getLocalDateString(currentDate);

    // Don't go into the future (beyond yesterday)
    const yesterday = getYesterday();
    if (newDate > yesterday) {
        showToast('Cannot view future dates in Previous view', 'error');
        return;
    }

    state.selectedPreviousDate = newDate;
    renderPreviousView();
}

function selectPreviousDate(dateStr) {
    const yesterday = getYesterday();
    if (dateStr > yesterday) {
        showToast('Cannot view future dates in Previous view', 'error');
        return;
    }

    state.selectedPreviousDate = dateStr;
    renderPreviousView();
}

function renderScheduledView() {
    const today = getToday();
    const scheduled = {};

    // Get scheduled project tasks
    Object.entries(state.data.scheduledItems || {}).forEach(([date, items]) => {
        if (date > today) {
            items.forEach(ref => {
                const task = getTaskFromProject(ref.projectId, ref.taskId, ref.subtaskId);
                if (task && !ref.completedOnDay) {
                    if (!scheduled[date]) scheduled[date] = [];
                    scheduled[date].push({ ...task, scheduledRef: ref });
                }
            });
        }
    });

    // Get standalone scheduled tasks
    Object.entries(state.data.dailyLists || {}).forEach(([date, tasks]) => {
        if (date > today) {
            tasks.forEach(task => {
                if (!task.completed) {
                    if (!scheduled[date]) scheduled[date] = [];
                    scheduled[date].push({ ...task, isStandalone: true });
                }
            });
        }
    });

    elements.scheduledTasks.innerHTML = '';
    const dates = Object.keys(scheduled).sort();

    elements.scheduledEmpty.classList.toggle('hidden', dates.length > 0);

    dates.forEach(date => {
        const group = document.createElement('div');
        group.className = 'scheduled-group';
        group.innerHTML = `
            <div class="scheduled-group-header">${formatDate(date)}</div>
            <div class="scheduled-group-tasks"></div>
        `;

        const tasksContainer = group.querySelector('.scheduled-group-tasks');
        scheduled[date].forEach(task => {
            tasksContainer.appendChild(createDailyTaskElement(task, date));
        });

        elements.scheduledTasks.appendChild(group);
    });
}

function renderProjectsView() {
    const activeProjects = state.data.projects.filter(p => !p.archived);

    elements.projectsList.innerHTML = '';
    elements.projectsEmpty.classList.toggle('hidden', activeProjects.length > 0);

    activeProjects.forEach(project => {
        elements.projectsList.appendChild(createProjectCard(project));
    });
}

function renderArchiveView() {
    const archivedProjects = state.data.projects.filter(p => p.archived);

    elements.archiveList.innerHTML = '';
    elements.archiveEmpty.classList.toggle('hidden', archivedProjects.length > 0);

    archivedProjects.forEach(project => {
        elements.archiveList.appendChild(createProjectCard(project, true));
    });
}

// ============================================
// OVERVIEW VIEW (birds-eye landing page)
// ============================================

// Next N upcoming project tasks/subtasks that are firmly scheduled (not tentative)
function getUpcomingOverviewItems(maxItems = 6) {
    const today = getToday();
    const items = [];

    Object.entries(state.data.scheduledItems || {})
        .filter(([date]) => date > today)
        .sort(([a], [b]) => a.localeCompare(b))
        .forEach(([date, refs]) => {
            refs.forEach(ref => {
                if (ref.completedOnDay) return;
                const task = getTaskFromProject(ref.projectId, ref.taskId, ref.subtaskId);
                if (task) items.push({ date, task });
            });
        });

    return items.slice(0, maxItems);
}

// All active (incomplete) tasks that currently have a pencil-in window
function getTentativeOverviewItems() {
    const items = [];

    (state.data.projects || []).forEach(project => {
        if (project.archived) return;
        (project.tasks || []).forEach(task => {
            if (task.tentativeWindow && !task.completed) {
                items.push({ project, task });
            }
        });
    });

    items.sort((a, b) => a.task.tentativeWindow.start.localeCompare(b.task.tentativeWindow.start));
    return items;
}

// Format a tentative window as e.g. "Oct 4 – 8" or "Oct 28 – Nov 2"
function formatTentativeRange(window) {
    const start = getDateFromString(window.start);
    const end = getDateFromString(window.end);
    const startStr = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    if (window.start === window.end) return startStr;

    const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
    const endStr = sameMonth
        ? end.toLocaleDateString('en-US', { day: 'numeric' })
        : end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    return `${startStr} – ${endStr}`;
}

function createOverviewListItem({ colorHex, title, meta, projectId }) {
    const div = document.createElement('div');
    div.className = 'overview-list-item';
    div.innerHTML = `
        <span class="overview-item-color" style="background: ${colorHex}"></span>
        <div class="overview-item-body">
            <span class="overview-item-title">${escapeHtml(title)}</span>
            <span class="overview-item-meta">${escapeHtml(meta)}</span>
        </div>
    `;
    if (projectId) {
        div.addEventListener('click', () => renderProjectDetail(projectId));
    }
    return div;
}

function renderOverviewView() {
    if (!elements.overviewProjectsList) return;

    const activeProjects = state.data.projects.filter(p => !p.archived);
    elements.overviewProjectsList.innerHTML = '';
    elements.overviewProjectsEmpty.classList.toggle('hidden', activeProjects.length > 0);
    activeProjects.forEach(project => {
        elements.overviewProjectsList.appendChild(createProjectCard(project));
    });

    // Upcoming
    const upcoming = getUpcomingOverviewItems(6);
    elements.overviewUpcoming.innerHTML = '';
    if (upcoming.length === 0) {
        elements.overviewUpcoming.innerHTML = '<p class="empty-state-small">Nothing scheduled yet</p>';
    } else {
        upcoming.forEach(({ date, task }) => {
            elements.overviewUpcoming.appendChild(createOverviewListItem({
                colorHex: task.projectColor || 'var(--color-primary)',
                title: task.title,
                meta: `${task.projectName} · ${formatShortDate(date)}`,
                projectId: task.projectId
            }));
        });
    }

    // Tentative
    const tentative = getTentativeOverviewItems();
    elements.overviewTentative.innerHTML = '';
    if (tentative.length === 0) {
        elements.overviewTentative.innerHTML = '<p class="empty-state-small">No tentative windows</p>';
    } else {
        tentative.forEach(({ project, task }) => {
            elements.overviewTentative.appendChild(createOverviewListItem({
                colorHex: project.color,
                title: task.title,
                meta: `${project.name} · ${formatTentativeRange(task.tentativeWindow)}`,
                projectId: project.id
            }));
        });
    }
}

// ============================================
// PENCIL IN (tentative task windows)
// ============================================

// A task is "fully scheduled" once every subtask (or the task itself, if it has none)
// has a firm scheduled date -- at that point its pencil-in window is no longer needed.
function isTaskFullyScheduled(project, task) {
    if (task.subtasks && task.subtasks.length > 0) {
        return task.subtasks.every(st =>
            st.completed || getScheduledDatesForTask(project.id, task.id, st.id).length > 0
        );
    }
    return getScheduledDatesForTask(project.id, task.id).length > 0;
}

// Clears a task's tentative window once it's been completed or fully scheduled.
// Called after any action that schedules or completes work on a task.
function maybeResolveTentativeWindow(projectId, taskId) {
    const project = state.data.projects.find(p => p.id === projectId);
    const task = project?.tasks.find(t => t.id === taskId);
    if (!task || !task.tentativeWindow) return;

    if (task.completed || isTaskFullyScheduled(project, task)) {
        task.tentativeWindow = null;
    }
}

function openPencilInModal(projectId, taskId, taskTitle, existingWindow) {
    if (!elements.pencilInModal) return;

    elements.pencilInProjectId.value = projectId;
    elements.pencilInTaskId.value = taskId;
    elements.pencilInTaskTitle.textContent = taskTitle;
    elements.pencilInStart.value = existingWindow?.start || '';
    elements.pencilInEnd.value = existingWindow?.end || getTomorrow();
    elements.pencilInClearBtn.classList.toggle('hidden', !existingWindow);

    elements.pencilInModal.classList.remove('hidden');
}

async function savePencilInWindow(e) {
    e.preventDefault();

    const projectId = elements.pencilInProjectId.value;
    const taskId = elements.pencilInTaskId.value;
    const start = elements.pencilInStart.value;
    const end = elements.pencilInEnd.value;

    if (!start || !end) {
        showToast('Please pick both dates', 'error');
        return;
    }
    if (end < start) {
        showToast('End date must be on or after the start date', 'error');
        return;
    }

    const project = state.data.projects.find(p => p.id === projectId);
    const task = project?.tasks.find(t => t.id === taskId);
    if (!task) return;

    task.tentativeWindow = { start, end };

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    closeAllModals();
    renderAllViews();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }

    if (saveOk) showToast('Tentative window set', 'success');
}

async function clearPencilInWindow() {
    const projectId = elements.pencilInProjectId.value;
    const taskId = elements.pencilInTaskId.value;

    const project = state.data.projects.find(p => p.id === projectId);
    const task = project?.tasks.find(t => t.id === taskId);
    if (task) task.tentativeWindow = null;

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    closeAllModals();
    renderAllViews();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }

    if (saveOk) showToast('Tentative window cleared', 'success');
}

function renderProjectDetail(projectId) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    state.currentProject = projectId;
    elements.projectDetailTitle.textContent = project.name;

    // Get saved task order for this project
    const savedOrder = getProjectTaskOrder(projectId);

    // Sort tasks by saved order, with unsaved tasks at the end
    const sortByOrder = (tasks) => {
        return tasks.sort((a, b) => {
            const aIndex = savedOrder.indexOf(a.id);
            const bIndex = savedOrder.indexOf(b.id);
            if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
            if (aIndex !== -1) return -1;
            if (bIndex !== -1) return 1;
            return 0; // Keep original order for unsaved tasks
        });
    };

    // Split tasks into active and completed
    const activeTasks = [];
    const completedTasks = [];

    project.tasks.forEach(task => {
        // Task is completed if:
        // 1. The task itself is marked complete, OR
        // 2. All subtasks are complete (if it has subtasks)
        const hasSubtasks = task.subtasks && task.subtasks.length > 0;
        const allSubtasksComplete = hasSubtasks && task.subtasks.every(st => st.completed);
        const isCompleted = task.completed || allSubtasksComplete;

        if (isCompleted) {
            completedTasks.push(task);
        } else {
            activeTasks.push(task);
        }
    });

    // Sort active tasks by saved order
    sortByOrder(activeTasks);

    // Sort completed tasks by completion date (most recent first)
    completedTasks.sort((a, b) => {
        const dateA = a.completedAt ? new Date(a.completedAt) : new Date(0);
        const dateB = b.completedAt ? new Date(b.completedAt) : new Date(0);
        return dateB - dateA; // Most recent first
    });

    elements.projectTasks.innerHTML = '';

    // Active Tasks Section
    if (activeTasks.length > 0 || completedTasks.length > 0) {
        const activeHeader = document.createElement('div');
        activeHeader.className = 'project-tasks-section-header';
        activeHeader.innerHTML = `<h4>Active Tasks (${activeTasks.length})</h4>`;
        elements.projectTasks.appendChild(activeHeader);
    }

    if (activeTasks.length > 0) {
        activeTasks.forEach(task => {
            elements.projectTasks.appendChild(createProjectTaskElement(task, project));
        });
    } else if (project.tasks.length > 0) {
        const emptyActive = document.createElement('p');
        emptyActive.className = 'empty-state-small';
        emptyActive.textContent = 'All tasks completed';
        elements.projectTasks.appendChild(emptyActive);
    }

    // Completed Tasks Section - grouped by week
    if (completedTasks.length > 0) {
        const completedHeader = document.createElement('div');
        completedHeader.className = 'project-tasks-section-header completed-section';
        completedHeader.innerHTML = `<h4>Completed Tasks (${completedTasks.length})</h4>`;
        elements.projectTasks.appendChild(completedHeader);

        // Group tasks by week
        const tasksByWeek = new Map();
        completedTasks.forEach(task => {
            const completedDate = task.completedAt ? new Date(task.completedAt) : new Date(0);
            const weekStart = getWeekStart(completedDate);
            const weekKey = weekStart.toISOString().split('T')[0];

            if (!tasksByWeek.has(weekKey)) {
                tasksByWeek.set(weekKey, { weekStart, tasks: [] });
            }
            tasksByWeek.get(weekKey).tasks.push(task);
        });

        // Render each week group
        tasksByWeek.forEach(({ weekStart, tasks }) => {
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);

            const weekStartStr = weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            const weekEndStr = weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

            const weekHeader = document.createElement('div');
            weekHeader.className = 'completed-week-header';
            weekHeader.textContent = `Week of ${weekStartStr} - ${weekEndStr}`;
            elements.projectTasks.appendChild(weekHeader);

            tasks.forEach(task => {
                elements.projectTasks.appendChild(createProjectTaskElement(task, project));
            });
        });
    }

    if (project.tasks.length === 0) {
        elements.projectTasks.innerHTML = '<p class="empty-state">No tasks yet</p>';
    }

    elements.projectProgress.innerHTML = '';
    const updates = (project.progressUpdates || []).slice().reverse();
    updates.forEach(update => {
        const item = document.createElement('div');
        item.className = 'progress-item';
        item.innerHTML = `
            <div class="progress-item-date">${formatDate(update.date)}</div>
            <div>${update.text}</div>
        `;
        elements.projectProgress.appendChild(item);
    });

    if (updates.length === 0) {
        elements.projectProgress.innerHTML = '<p class="empty-state">No updates yet</p>';
    }

    const archiveBtn = document.getElementById('archive-project-btn');
    archiveBtn.textContent = project.archived ? 'Unarchive' : 'Archive';

    switchView('project-detail');
}

// ============================================
// CALENDAR VIEW
// ============================================

// Helper: Render day cell content (simple view)
// Active (non-archived) tasks with a pencil-in window covering this date,
// respecting the current calendar project/task filter.
function getTentativeItemsForDate(dateStr) {
    const items = [];
    (state.data.projects || []).forEach(project => {
        if (project.archived) return;
        if (state.calendarFilter.projectId && project.id !== state.calendarFilter.projectId) return;
        (project.tasks || []).forEach(task => {
            const w = task.tentativeWindow;
            if (!w || task.completed || dateStr < w.start || dateStr > w.end) return;
            if (state.calendarFilter.taskId && task.id !== state.calendarFilter.taskId) return;
            items.push({ project, task });
        });
    });
    return items;
}

function renderDayContent(dateStr, dayNum, isOtherMonth) {
    const tasks = getFilteredTasksForDate(dateStr, true);
    const status = getFilteredDateStatus(dateStr);
    const today = getToday();
    const isToday = dateStr === today;
    const tentativeItems = getTentativeItemsForDate(dateStr);

    let classes = 'calendar-day';
    if (isOtherMonth) classes += ' other-month';
    if (isToday) classes += ' today';
    if (status) classes += ' has-tasks';
    if (tentativeItems.length > 0) classes += ' has-tentative';

    const hasSummary = !!getDataForDate(dateStr)?.dailySummaries?.[dateStr]?.summary;
    const tentativeTitle = tentativeItems.map(i => escapeHtml(i.task.title)).join(', ');
    return `<div class="${classes}" data-date="${dateStr}">
        <span class="day-number">${dayNum}</span>
        ${tasks.length > 0 ? `<span class="day-indicator ${status}" title="${tasks.length} task${tasks.length > 1 ? 's' : ''}">${tasks.length}</span>` : ''}
        ${hasSummary ? '<span class="day-summary-dot" title="Has daily summary"></span>' : ''}
        ${tentativeItems.length > 0 ? `<span class="day-tentative-marker" style="--tentative-color: ${tentativeItems[0].project.color}" title="Pencilled in: ${tentativeTitle}"></span>` : ''}
    </div>`;
}

function renderCalendar() {
    if (!elements.calendarGrid || !elements.calendarMonthYear) return;

    const year = state.calendarDate.getFullYear();
    const month = state.calendarDate.getMonth();

    // Update header
    elements.calendarMonthYear.textContent = new Date(year, month, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric'
    });

    // Get first day of month and total days
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    // Build calendar grid
    let html = `
        <div class="calendar-header-row">
            <div class="calendar-day-name">Sun</div>
            <div class="calendar-day-name">Mon</div>
            <div class="calendar-day-name">Tue</div>
            <div class="calendar-day-name">Wed</div>
            <div class="calendar-day-name">Thu</div>
            <div class="calendar-day-name">Fri</div>
            <div class="calendar-day-name">Sat</div>
        </div>
        <div class="calendar-days">
    `;

    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
        const day = daysInPrevMonth - i;
        const prevMonth = month === 0 ? 11 : month - 1;
        const prevYear = month === 0 ? year - 1 : year;
        const dateStr = getLocalDateString(new Date(prevYear, prevMonth, day));
        html += renderDayContent(dateStr, day, true);
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = getLocalDateString(new Date(year, month, day));
        html += renderDayContent(dateStr, day, false);
    }

    // Next month days
    const totalCells = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    const remainingCells = totalCells - (firstDay + daysInMonth);
    for (let day = 1; day <= remainingCells; day++) {
        const nextMonth = month === 11 ? 0 : month + 1;
        const nextYear = month === 11 ? year + 1 : year;
        const dateStr = getLocalDateString(new Date(nextYear, nextMonth, day));
        html += renderDayContent(dateStr, day, true);
    }

    html += '</div>';
    elements.calendarGrid.innerHTML = html;

    // Add click handlers
    elements.calendarGrid.querySelectorAll('.calendar-day').forEach(dayEl => {
        dayEl.addEventListener('click', () => {
            const date = dayEl.dataset.date;
            openDayDetail(date);
        });
    });
}

// ============================================
// WEEK VIEW
// ============================================

// Get Sunday of the week containing the given date
function getWeekStart(date) {
    const d = new Date(date);
    const day = d.getDay();
    d.setDate(d.getDate() - day);
    return d;
}

// Get array of 7 date strings for the week
function getWeekDates(startDate) {
    const dates = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        dates.push(getLocalDateString(d));
    }
    return dates;
}

// Main render function for week view
function renderWeekView() {
    const weekContainer = document.getElementById('week-view-grid');
    if (!weekContainer) return;

    // Initialize weekStartDate if not set
    if (!state.weekStartDate) {
        state.weekStartDate = getWeekStart(state.calendarDate);
    }

    const weekDates = getWeekDates(state.weekStartDate);
    const today = getToday();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Update month/year display to show week range
    const startDate = new Date(weekDates[0]);
    const endDate = new Date(weekDates[6]);
    const startMonth = startDate.toLocaleDateString('en-US', { month: 'short' });
    const endMonth = endDate.toLocaleDateString('en-US', { month: 'short' });
    const year = startDate.getFullYear();

    if (startMonth === endMonth) {
        elements.calendarMonthYear.textContent = `${startMonth} ${startDate.getDate()} - ${endDate.getDate()}, ${year}`;
    } else {
        elements.calendarMonthYear.textContent = `${startMonth} ${startDate.getDate()} - ${endMonth} ${endDate.getDate()}, ${year}`;
    }

    let html = '<div class="week-view-grid">';

    // Combined header + column for each day
    weekDates.forEach((dateStr, i) => {
        const d = new Date(dateStr);
        const isToday = dateStr === today;
        const dayNum = d.getDate();
        const tasks = getFilteredTasksForDate(dateStr, true);
        const tentativeItems = getTentativeItemsForDate(dateStr);
        const tentativeBar = tentativeItems.length > 0 ? `
            <div class="week-tentative-bar" title="Pencilled in: ${tentativeItems.map(i => escapeHtml(i.task.title)).join(', ')}">
                ${tentativeItems.map(i => `<span class="week-tentative-chip" style="--tentative-color: ${i.project.color}">${escapeHtml(i.task.title)}</span>`).join('')}
            </div>
        ` : '';

        html += `<div class="week-day-wrapper${isToday ? ' today' : ''}" data-date="${dateStr}">
            <div class="week-day-header" data-date="${dateStr}">
                <span class="week-day-name">${dayNames[i]}</span>
                <span class="week-day-number">${dayNum}</span>
            </div>
            ${tentativeBar}
            <div class="week-day-tasks" data-date="${dateStr}">`;

        tasks.forEach(task => {
            html += createWeekTaskItemHTML(task, dateStr);
        });

        html += `</div>
            <button class="week-add-task-btn" data-date="${dateStr}" title="Add task">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
            </button>
        </div>`;
    });

    html += '</div>';

    weekContainer.innerHTML = html;
    bindWeekViewEvents();
}

// Create HTML for a task item in week view
function createWeekTaskItemHTML(task, date) {
    const isCompleted = task.completedOnDay || task.completed;
    const color = task.projectColor || 'var(--color-primary)';
    const taskKey = getTaskKey(task);
    const taskTime = getTaskTime(task);
    const timePrefix = taskTime ? `<span class="week-task-time">${formatTime(taskTime)}</span>` : '';

    return `<div class="week-task-item${isCompleted ? ' completed' : ''}"
        draggable="true"
        data-task-key="${taskKey}"
        data-date="${date}"
        style="--task-color: ${color}">
        ${timePrefix}
        <span class="week-task-title">${escapeHtml(task.title)}</span>
    </div>`;
}

// Bind events for week view interactions
function bindWeekViewEvents() {
    const weekContainer = document.getElementById('week-view-grid');
    if (!weekContainer) return;

    // Click on day header to open day detail
    weekContainer.querySelectorAll('.week-day-header').forEach(header => {
        header.addEventListener('click', () => {
            openDayDetail(header.dataset.date);
        });
    });

    // Click on task to view details
    weekContainer.querySelectorAll('.week-task-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (e.target.closest('.week-task-item').classList.contains('dragging')) return;
            const taskKey = item.dataset.taskKey;
            const date = item.dataset.date;
            const task = findTaskByKey(taskKey, date);
            if (task) {
                openTaskDetailModal(task, date);
            }
        });
    });

    // Click add button to open day detail for adding tasks
    weekContainer.querySelectorAll('.week-add-task-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            openDayDetail(btn.dataset.date);
        });
    });

    // Drag and drop handlers
    weekContainer.querySelectorAll('.week-task-item').forEach(item => {
        item.addEventListener('dragstart', (e) => {
            state.draggedTaskKey = item.dataset.taskKey;
            state.draggedTaskDate = item.dataset.date;
            item.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
        });

        item.addEventListener('dragend', () => {
            item.classList.remove('dragging');
            state.draggedTaskKey = null;
            state.draggedTaskDate = null;
            // Remove all drop-target classes
            weekContainer.querySelectorAll('.drop-target').forEach(el => {
                el.classList.remove('drop-target');
            });
        });
    });

    // Drop zones
    weekContainer.querySelectorAll('.week-day-tasks').forEach(zone => {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            zone.classList.add('drop-target');
        });

        zone.addEventListener('dragleave', (e) => {
            // Only remove if leaving the zone entirely
            if (!zone.contains(e.relatedTarget)) {
                zone.classList.remove('drop-target');
            }
        });

        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('drop-target');

            const targetDate = zone.dataset.date;
            const sourceDate = state.draggedTaskDate;
            const taskKey = state.draggedTaskKey;

            if (taskKey && sourceDate !== targetDate) {
                rescheduleTaskByKey(taskKey, sourceDate, targetDate);
            }
        });
    });
}

// Find task by key from a specific date
function findTaskByKey(taskKey, date) {
    const tasks = getFilteredTasksForDate(date, true);
    return tasks.find(t => getTaskKey(t) === taskKey);
}

// Reschedule a task from one date to another
async function rescheduleTaskByKey(taskKey, fromDate, toDate) {
    // Parse the task key
    const parts = taskKey.split(':');
    const taskType = parts[0];

    if (taskType === 'standalone') {
        // Handle standalone task
        const taskId = parts[1];
        const fromList = state.data.dailyLists[fromDate] || [];
        const taskIndex = fromList.findIndex(t => t.id === taskId && t.isStandalone);

        if (taskIndex === -1) return;

        const task = fromList.splice(taskIndex, 1)[0];

        if (!state.data.dailyLists[toDate]) {
            state.data.dailyLists[toDate] = [];
        }
        state.data.dailyLists[toDate].push(task);

    } else if (taskType === 'project') {
        // Handle project task or subtask
        const projectId = parts[1];
        const taskId = parts[2];
        const subtaskId = parts[3] || null;

        // Remove from source date's scheduled items
        const fromItems = state.data.scheduledItems[fromDate] || [];
        const itemIndex = fromItems.findIndex(item => {
            if (subtaskId) {
                return item.projectId === projectId && item.taskId === taskId && item.subtaskId === subtaskId;
            }
            return item.projectId === projectId && item.taskId === taskId && !item.subtaskId;
        });

        if (itemIndex === -1) return;

        const item = fromItems.splice(itemIndex, 1)[0];

        // Add to target date's scheduled items
        if (!state.data.scheduledItems[toDate]) {
            state.data.scheduledItems[toDate] = [];
        }
        state.data.scheduledItems[toDate].push(item);
    }

    // Save and re-render
    const saveOk = await saveData();
    renderCalendarView();
    if (saveOk) showToast('Task rescheduled', 'success');
}

// View switching functions
function setCalendarViewMode(mode) {
    if (mode !== 'month' && mode !== 'week') return;

    state.calendarViewMode = mode;

    // Update toggle buttons
    document.getElementById('calendar-view-month')?.classList.toggle('active', mode === 'month');
    document.getElementById('calendar-view-week')?.classList.toggle('active', mode === 'week');

    // Show/hide appropriate containers
    const monthGrid = elements.calendarGrid;
    const weekGrid = document.getElementById('week-view-grid');

    if (monthGrid) monthGrid.classList.toggle('hidden', mode === 'week');
    if (weekGrid) weekGrid.classList.toggle('hidden', mode === 'month');

    // Sync week start date with current calendar date
    if (mode === 'week') {
        state.weekStartDate = getWeekStart(state.calendarDate);
    }

    renderCalendarView();
}

// Dispatcher that renders the correct view
function renderCalendarView() {
    if (state.calendarViewMode === 'week') {
        renderWeekView();
    } else {
        renderCalendar();
    }
}

async function navigateCalendar(direction) {
    if (state.calendarViewMode === 'week') {
        // Navigate by week
        const newDate = new Date(state.weekStartDate);
        newDate.setDate(newDate.getDate() + (direction * 7));
        state.weekStartDate = newDate;
        state.calendarDate = new Date(newDate);
    } else {
        // Navigate by month
        const newDate = new Date(state.calendarDate);
        newDate.setMonth(newDate.getMonth() + direction);
        state.calendarDate = newDate;
    }
    await ensureYearLoaded(state.calendarDate.getFullYear());
    renderCalendarView();
}

function jumpToToday() {
    state.calendarDate = new Date();
    if (state.calendarViewMode === 'week') {
        state.weekStartDate = getWeekStart(state.calendarDate);
    }
    renderCalendarView();
}

// ============================================
// CALENDAR FILTERS
// ============================================

function updateCalendarProjectFilter() {
    if (!elements.calendarProjectFilter) return;

    const currentValue = state.calendarFilter.projectId;
    elements.calendarProjectFilter.innerHTML = '<option value="">All Projects</option>';

    state.data.projects
        .filter(p => !p.archived)
        .forEach(project => {
            const option = document.createElement('option');
            option.value = project.id;
            option.textContent = project.name;
            if (project.id === currentValue) option.selected = true;
            elements.calendarProjectFilter.appendChild(option);
        });
}

function updateCalendarTaskFilter() {
    if (!elements.calendarTaskFilter) return;

    const projectId = state.calendarFilter.projectId;
    elements.calendarTaskFilter.innerHTML = '<option value="">All Tasks</option>';

    if (!projectId) {
        elements.calendarTaskFilter.classList.add('hidden');
        return;
    }

    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    elements.calendarTaskFilter.classList.remove('hidden');

    project.tasks.forEach(task => {
        const option = document.createElement('option');
        option.value = task.id;
        option.textContent = task.title;
        if (task.id === state.calendarFilter.taskId) option.selected = true;
        elements.calendarTaskFilter.appendChild(option);
    });
}

function handleCalendarProjectFilterChange() {
    const projectId = elements.calendarProjectFilter.value || null;
    state.calendarFilter.projectId = projectId;
    state.calendarFilter.taskId = null;
    updateCalendarTaskFilter();
    updateCalendarFilterResetBtn();
    renderCalendarView();

    // Also update day detail if open
    if (state.selectedDate && !elements.dayDetailModal?.classList.contains('hidden')) {
        renderDayDetailTasks(state.selectedDate);
    }
}

function handleCalendarTaskFilterChange() {
    const taskId = elements.calendarTaskFilter.value || null;
    state.calendarFilter.taskId = taskId;
    updateCalendarFilterResetBtn();
    renderCalendarView();

    // Also update day detail if open
    if (state.selectedDate && !elements.dayDetailModal?.classList.contains('hidden')) {
        renderDayDetailTasks(state.selectedDate);
    }
}

function resetCalendarFilter() {
    state.calendarFilter.projectId = null;
    state.calendarFilter.taskId = null;
    elements.calendarProjectFilter.value = '';
    elements.calendarTaskFilter.value = '';
    elements.calendarTaskFilter.classList.add('hidden');
    updateCalendarFilterResetBtn();
    renderCalendarView();

    if (state.selectedDate && !elements.dayDetailModal?.classList.contains('hidden')) {
        renderDayDetailTasks(state.selectedDate);
    }
}

function updateCalendarFilterResetBtn() {
    if (!elements.calendarFilterReset) return;
    const hasFilter = state.calendarFilter.projectId || state.calendarFilter.taskId;
    elements.calendarFilterReset.classList.toggle('hidden', !hasFilter);
}

function getFilteredTasksForDate(date, includeCompleted = true) {
    let tasks = getTasksForDate(date, includeCompleted);

    // Apply calendar filter
    if (state.calendarFilter.projectId) {
        tasks = tasks.filter(t => t.projectId === state.calendarFilter.projectId);
    }

    if (state.calendarFilter.taskId) {
        tasks = tasks.filter(t => {
            // Match parent task or subtask of the selected task
            const taskId = t.taskId || t.id;
            return taskId === state.calendarFilter.taskId ||
                   (t.isSubtask && t.taskId === state.calendarFilter.taskId);
        });
    }

    return tasks;
}

// Get date status for filtered calendar indicators
function getFilteredDateStatus(date) {
    const today = getToday();
    const tasks = getFilteredTasksForDate(date, true);

    if (tasks.length === 0) return null;

    const completed = tasks.filter(t => t.completedOnDay || t.completed).length;
    const incomplete = tasks.length - completed;

    if (date < today) {
        if (incomplete > 0) return 'past-incomplete';
        return 'past-complete';
    } else if (date === today) {
        return 'today';
    } else {
        return 'future';
    }
}

// ============================================
// DAY DETAIL MODAL
// ============================================

async function openDayDetail(date) {
    state.selectedDate = date;

    if (!elements.dayDetailModal) return;

    await ensureYearLoaded(parseInt(date.substring(0, 4)));

    elements.dayDetailDate.textContent = formatDate(date);
    renderDayDetailTasks(date);

    // Load daily notes
    const notes = (getDataForDate(date).dailyNotes || {})[date] || '';
    if (elements.dayDetailNotes) {
        elements.dayDetailNotes.value = notes;
    }

    renderDayDetailSummary(date);
    elements.dayDetailModal.classList.remove('hidden');
}

function renderDayDetailSummary(date) {
    const summary = getDataForDate(date).dailySummaries?.[date]?.summary;
    if (!elements.dayDetailSummarySection) return;

    if (summary) {
        elements.dayDetailSummaryText.textContent = summary;
        elements.dayDetailSummarySection.classList.remove('hidden');
    } else {
        elements.dayDetailSummarySection.classList.add('hidden');
    }
}

function renderDayDetailTasks(date) {
    const tasks = getFilteredTasksForDate(date, true);

    elements.dayDetailTasks.innerHTML = '';

    if (tasks.length === 0) {
        elements.dayDetailTasks.innerHTML = '<p class="empty-state">No tasks scheduled for this day</p>';
        return;
    }

    tasks.forEach(task => {
        // Enable reschedule for all calendar day views (FEATURE 1)
        elements.dayDetailTasks.appendChild(createDailyTaskElement(task, date, true));
    });
}

async function navigateDayDetail(direction) {
    const currentDate = getDateFromString(state.selectedDate);
    currentDate.setDate(currentDate.getDate() + direction);
    const newDate = getLocalDateString(currentDate);
    state.selectedDate = newDate;

    await ensureYearLoaded(parseInt(newDate.substring(0, 4)));

    elements.dayDetailDate.textContent = formatDate(newDate);
    renderDayDetailTasks(newDate);

    // Load notes for new date
    const notes = (getDataForDate(newDate).dailyNotes || {})[newDate] || '';
    if (elements.dayDetailNotes) {
        elements.dayDetailNotes.value = notes;
    }

    renderDayDetailSummary(newDate);
}

async function saveDailyNotes() {
    if (!state.selectedDate) return;

    const notes = elements.dayDetailNotes?.value?.trim() || '';

    if (!state.data.dailyNotes) {
        state.data.dailyNotes = {};
    }

    if (notes) {
        state.data.dailyNotes[state.selectedDate] = notes;
    } else {
        // Remove empty notes entry
        delete state.data.dailyNotes[state.selectedDate];
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    if (saveOk) showToast('Notes saved', 'success');
}

async function saveTodayNotes() {
    const today = getToday();
    const notes = elements.todayNotes?.value?.trim() || '';

    if (!state.data.dailyNotes) {
        state.data.dailyNotes = {};
    }

    if (notes) {
        state.data.dailyNotes[today] = notes;
    } else {
        delete state.data.dailyNotes[today];
    }

    // Update preview
    if (elements.todayNotesPreview) {
        elements.todayNotesPreview.innerHTML = notes ? formatNotesWithLinks(notes) : '';
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    if (saveOk) showToast('Notes saved', 'success');
}

async function savePreviousNotes() {
    const date = state.selectedPreviousDate || getYesterday();
    const notes = elements.previousNotes?.value?.trim() || '';

    if (!state.data.dailyNotes) {
        state.data.dailyNotes = {};
    }

    if (notes) {
        state.data.dailyNotes[date] = notes;
    } else {
        delete state.data.dailyNotes[date];
    }

    // Update preview
    if (elements.previousNotesPreview) {
        elements.previousNotesPreview.innerHTML = notes ? formatNotesWithLinks(notes) : '';
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    if (saveOk) showToast('Notes saved', 'success');
}

// ============================================
// TEXT FORMATTING HELPERS
// ============================================

function linkifyText(text) {
    if (!text) return '';

    // First, handle markdown links: [text](url)
    let result = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer" class="linked-url">$1</a>');

    // Then, handle bare URLs (that are not already part of an anchor tag)
    const urlPattern = /(?<!href="|>)(https?:\/\/[^\s<\)]+)/g;
    result = result.replace(urlPattern,
        '<a href="$1" target="_blank" rel="noopener noreferrer" class="linked-url">$1</a>');

    return result;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatNotesWithLinks(text) {
    if (!text) return '';
    // First escape HTML to prevent XSS, then linkify
    const escaped = escapeHtml(text);
    return linkifyText(escaped);
}

// ============================================
// TASK ELEMENT CREATION
// ============================================

function createDailyTaskElement(task, date, allowReschedule = true) {
    const div = document.createElement('div');
    const isCompleted = task.completedOnDay || task.completed;
    div.className = `task-item ${isCompleted ? 'completed' : ''} priority-${task.priority || 'medium'}`;

    // Add draggable for reordering
    div.draggable = true;
    div.dataset.taskKey = getTaskKey(task);
    div.dataset.date = date;

    const projectTag = task.projectName ? `
        <span class="task-project-tag" style="background: ${task.projectColor}20; color: ${task.projectColor}">
            ${escapeHtml(task.projectName)}
        </span>
    ` : '';

    const subtaskIndicator = task.isSubtask ? `
        <span class="task-project-tag" style="background: #64748b20; color: #64748b">
            Subtask of: ${escapeHtml(task.parentTask?.title || 'Unknown')}
        </span>
    ` : '';

    const priorityBadge = `
        <span class="task-priority">
            <span class="priority-dot"></span>
            ${task.priority || 'medium'}
        </span>
    `;

    const taskTime = getTaskTime(task);
    const formattedTime = taskTime ? formatTime(taskTime) : '';
    const timeBadge = formattedTime ? `
        <span class="task-time-badge">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
            </svg>
            ${formattedTime}
        </span>
    ` : '';
    const timePrefix = formattedTime ? `<span class="task-time-prefix">${formattedTime}</span> ` : '';

    const completionInfo = isCompleted && (task.completionNotes || task.completionLinks) ? `
        <div class="task-completion-info">
            ${task.completionNotes ? `<span class="completion-note">${escapeHtml(task.completionNotes)}</span>` : ''}
            ${task.completionLinks ? `<a href="${escapeHtml(task.completionLinks)}" target="_blank" class="completion-link">${escapeHtml(task.completionLinks)}</a>` : ''}
        </div>
    ` : '';

    div.innerHTML = `
        <div class="task-checkbox ${isCompleted ? 'checked' : ''}" data-date="${date}"></div>
        <div class="task-content" data-action="view-details">
            <div class="task-title">${timePrefix}${escapeHtml(task.title)}</div>
            <div class="task-meta">
                ${timeBadge}
                ${projectTag}
                ${subtaskIndicator}
                ${priorityBadge}
            </div>
            ${completionInfo}
        </div>
        <div class="task-actions">
            <button class="task-action-btn" data-action="view-details" title="View Details">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                </svg>
            </button>
            ${allowReschedule ? `
                <button class="task-action-btn" data-action="reschedule" title="Reschedule">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                        <line x1="16" y1="2" x2="16" y2="6"/>
                        <line x1="8" y1="2" x2="8" y2="6"/>
                        <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                </button>
            ` : ''}
            <button class="task-action-btn" data-action="remove-from-day" title="Remove from this day">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        </div>
    `;

    // Checkbox click handler
    const checkbox = div.querySelector('.task-checkbox');
    checkbox.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!isCompleted) {
            openCompleteModal(task, date);
        } else {
            await toggleDailyTaskComplete(task, date, false);
        }
    });

    // Action buttons
    div.querySelectorAll('.task-action-btn').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.stopPropagation();
            const action = btn.dataset.action;
            if (action === 'remove-from-day') {
                await removeTaskFromDay(task, date);
            } else if (action === 'reschedule') {
                openRescheduleModal(task, date);
            } else if (action === 'view-details') {
                openTaskDetailModal(task, date);
            }
        });
    });

    // Make task content clickable to open details
    const taskContent = div.querySelector('.task-content');
    taskContent.addEventListener('click', (e) => {
        e.stopPropagation();
        openTaskDetailModal(task, date);
    });
    taskContent.style.cursor = 'pointer';

    // Drag and drop handlers
    div.addEventListener('dragstart', (e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', getTaskKey(task));
        div.classList.add('dragging');
        state.draggedTaskKey = getTaskKey(task);
        state.draggedTaskDate = date;
    });

    div.addEventListener('dragend', () => {
        div.classList.remove('dragging');
        state.draggedTaskKey = null;
        state.draggedTaskDate = null;
        // Remove all drag-over classes
        document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });

    div.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        // Only show drop indicator if dragging within same date
        if (state.draggedTaskDate === date && state.draggedTaskKey !== getTaskKey(task)) {
            div.classList.add('drag-over');
        }
    });

    div.addEventListener('dragleave', () => {
        div.classList.remove('drag-over');
    });

    div.addEventListener('drop', async (e) => {
        e.preventDefault();
        div.classList.remove('drag-over');

        if (!state.draggedTaskKey || state.draggedTaskDate !== date) return;
        if (state.draggedTaskKey === getTaskKey(task)) return;

        // Reorder tasks
        await reorderTasks(date, state.draggedTaskKey, getTaskKey(task));
    });

    return div;
}

// Reorder tasks within a day
async function reorderTasks(date, draggedKey, targetKey) {
    const tasks = getTasksForDate(date, true);
    const currentOrder = tasks.map(t => getTaskKey(t));

    const draggedIndex = currentOrder.indexOf(draggedKey);
    const targetIndex = currentOrder.indexOf(targetKey);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Remove dragged item and insert at target position
    currentOrder.splice(draggedIndex, 1);
    currentOrder.splice(targetIndex, 0, draggedKey);

    // Save new order
    setTaskOrder(date, currentOrder);

    state.data.lastUpdated = new Date().toISOString();
    await saveData();
    renderAllViews();

    // Re-render day detail if open
    if (state.selectedDate === date) {
        renderDayDetailTasks(date);
    }
}

function createProjectTaskElement(task, project) {
    const div = document.createElement('div');
    div.className = `task-item ${task.completed ? 'completed' : ''} priority-${task.priority || 'medium'}`;
    div.dataset.taskId = task.id;
    div.dataset.projectId = project.id;
    div.draggable = true;

    const scheduledDates = getScheduledDatesForTask(project.id, task.id);
    const scheduledBadge = scheduledDates.length > 0 ? `
        <div class="task-scheduled-dates">
            ${scheduledDates.map(d => `<span class="task-scheduled-badge">${formatShortDate(d)}</span>`).join('')}
        </div>
    ` : '';

    const tentativeBadge = task.completed ? '' : (task.tentativeWindow ? `
        <div class="task-tentative-badge" data-action="pencil-in" title="Click to change or clear this window">
            Pencilled in: ${formatTentativeRange(task.tentativeWindow)}
        </div>
    ` : `
        <div class="task-tentative-badge task-tentative-badge-empty" data-action="pencil-in" title="Loosely hold a date range for this task">
            + Pencil in a window
        </div>
    `);

    const hasSubtasks = task.subtasks && task.subtasks.length > 0;
    const completedSubtasks = hasSubtasks ? task.subtasks.filter(st => st.completed).length : 0;

    // Sort subtasks by saved order
    let sortedSubtasks = [];
    if (hasSubtasks) {
        const savedSubtaskOrder = getSubtaskOrder(project.id, task.id);
        sortedSubtasks = [...task.subtasks].sort((a, b) => {
            const aIndex = savedSubtaskOrder.indexOf(a.id);
            const bIndex = savedSubtaskOrder.indexOf(b.id);
            if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
            if (aIndex !== -1) return -1;
            if (bIndex !== -1) return 1;
            return 0;
        });
    }

    div.innerHTML = `
        <div class="task-checkbox ${task.completed ? 'checked' : ''}" data-task-id="${task.id}"></div>
        <div class="task-content">
            <div class="task-title">${escapeHtml(task.title)}</div>
            <div class="task-meta">
                <span class="task-priority">
                    <span class="priority-dot"></span>
                    ${task.priority || 'medium'}
                </span>
                ${hasSubtasks ? `<span>${completedSubtasks}/${task.subtasks.length} subtasks</span>` : ''}
                ${typeof goalMilestoneChipHTML === 'function' ? goalMilestoneChipHTML(task) : ''}
            </div>
            ${scheduledBadge}
            ${tentativeBadge}
            ${hasSubtasks ? `
                <div class="subtasks">
                    ${sortedSubtasks.map(st => createSubtaskHTML(st, task, project)).join('')}
                </div>
            ` : ''}
        </div>
        <div class="task-actions">
            <button class="task-action-btn" data-action="view-details" title="View Details">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                </svg>
            </button>
            <button class="task-action-btn" data-action="schedule" title="Add to Day">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                    <line x1="16" y1="2" x2="16" y2="6"/>
                    <line x1="8" y1="2" x2="8" y2="6"/>
                    <line x1="3" y1="10" x2="21" y2="10"/>
                    <line x1="12" y1="14" x2="12" y2="18"/>
                    <line x1="10" y1="16" x2="14" y2="16"/>
                </svg>
            </button>
            <button class="task-action-btn" data-action="add-subtask" title="Add Subtask">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="12" y1="5" x2="12" y2="19"/>
                    <line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
            </button>
            <button class="task-action-btn" data-action="edit" title="Edit">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                </svg>
            </button>
            <button class="task-action-btn" data-action="delete" title="Delete">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
            </button>
        </div>
    `;

    // Checkbox handler
    const checkbox = div.querySelector('.task-checkbox');
    checkbox.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (!task.completed) {
            openCompleteModal({ ...task, projectId: project.id }, null, true);
        } else {
            await toggleProjectTaskComplete(project.id, task.id, false);
        }
    });

    // Subtask checkbox handlers
    div.querySelectorAll('.subtask-item .task-checkbox').forEach(cb => {
        cb.addEventListener('click', async (e) => {
            e.stopPropagation();
            const subtaskId = cb.dataset.subtaskId;
            await toggleSubtaskComplete(project.id, task.id, subtaskId);
        });
    });

    // Subtask schedule buttons
    div.querySelectorAll('.subtask-schedule-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const subtaskId = btn.dataset.subtaskId;
            const subtask = task.subtasks.find(st => st.id === subtaskId);
            if (subtask) {
                openScheduleModal(project.id, task.id, subtaskId, subtask.title);
            }
        });
    });

    // Subtask view details buttons and title click
    div.querySelectorAll('.subtask-view-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const subtaskId = btn.dataset.subtaskId;
            const subtask = task.subtasks.find(st => st.id === subtaskId);
            if (subtask) {
                openTaskDetailModal({
                    ...subtask,
                    projectId: project.id,
                    projectName: project.name,
                    projectColor: project.color,
                    taskId: task.id,
                    subtaskId: subtask.id,
                    isSubtask: true
                }, null);
            }
        });
    });

    // Make subtask titles clickable
    div.querySelectorAll('.subtask-title').forEach(title => {
        title.style.cursor = 'pointer';
        title.addEventListener('click', (e) => {
            e.stopPropagation();
            const subtaskItem = title.closest('.subtask-item');
            const subtaskId = subtaskItem.dataset.subtaskId;
            const subtask = task.subtasks.find(st => st.id === subtaskId);
            if (subtask) {
                openTaskDetailModal({
                    ...subtask,
                    projectId: project.id,
                    projectName: project.name,
                    projectColor: project.color,
                    taskId: task.id,
                    subtaskId: subtask.id,
                    isSubtask: true
                }, null);
            }
        });
    });

    // Subtask drag and drop handlers
    div.querySelectorAll('.subtask-item').forEach(subtaskEl => {
        const subtaskId = subtaskEl.dataset.subtaskId;

        subtaskEl.addEventListener('dragstart', (e) => {
            e.stopPropagation(); // Prevent parent task drag
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', subtaskId);
            subtaskEl.classList.add('dragging');
            state.draggedProjectId = project.id;
            state.draggedProjectTaskId = task.id;
            state.draggedSubtaskId = subtaskId;
        });

        subtaskEl.addEventListener('dragend', (e) => {
            e.stopPropagation();
            subtaskEl.classList.remove('dragging');
            state.draggedProjectId = null;
            state.draggedProjectTaskId = null;
            state.draggedSubtaskId = null;
            document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
        });

        subtaskEl.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = 'move';
            // Only show drop indicator if dragging subtask within same task
            if (state.draggedSubtaskId &&
                state.draggedProjectTaskId === task.id &&
                state.draggedSubtaskId !== subtaskId) {
                subtaskEl.classList.add('drag-over');
            }
        });

        subtaskEl.addEventListener('dragleave', (e) => {
            e.stopPropagation();
            subtaskEl.classList.remove('drag-over');
        });

        subtaskEl.addEventListener('drop', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            subtaskEl.classList.remove('drag-over');

            if (!state.draggedSubtaskId || state.draggedProjectTaskId !== task.id) return;
            if (state.draggedSubtaskId === subtaskId) return;

            await reorderSubtasks(project.id, task.id, state.draggedSubtaskId, subtaskId);
        });
    });

    // Action buttons
    div.querySelectorAll('.task-actions > .task-action-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const action = btn.dataset.action;
            handleProjectTaskAction(action, task, project);
        });
    });

    // Pencil-in chip (always visible, not gated behind hover)
    div.querySelector('.task-tentative-badge')?.addEventListener('click', (e) => {
        e.stopPropagation();
        handleProjectTaskAction('pencil-in', task, project);
    });

    // Drag and drop handlers for task reordering
    div.addEventListener('dragstart', (e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
        div.classList.add('dragging');
        state.draggedProjectTaskId = task.id;
        state.draggedProjectId = project.id;
        state.draggedSubtaskId = null;
    });

    div.addEventListener('dragend', () => {
        div.classList.remove('dragging');
        state.draggedProjectTaskId = null;
        state.draggedProjectId = null;
        state.draggedSubtaskId = null;
        document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
    });

    div.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        // Only show drop indicator if dragging within same project and not same task
        if (state.draggedProjectId === project.id &&
            state.draggedProjectTaskId !== task.id &&
            !state.draggedSubtaskId) {
            div.classList.add('drag-over');
        }
    });

    div.addEventListener('dragleave', () => {
        div.classList.remove('drag-over');
    });

    div.addEventListener('drop', async (e) => {
        e.preventDefault();
        div.classList.remove('drag-over');

        if (!state.draggedProjectTaskId || state.draggedProjectId !== project.id) return;
        if (state.draggedProjectTaskId === task.id) return;
        if (state.draggedSubtaskId) return; // Don't drop subtasks on tasks

        await reorderProjectTasks(project.id, state.draggedProjectTaskId, task.id);
    });

    return div;
}

function createSubtaskHTML(subtask, parentTask, project) {
    const scheduledDates = getScheduledDatesForTask(project.id, parentTask.id, subtask.id);
    const scheduledBadges = scheduledDates.map(d =>
        `<span class="task-scheduled-badge">${formatShortDate(d)}</span>`
    ).join('');

    return `
        <div class="subtask-item" draggable="true" data-subtask-id="${subtask.id}" data-task-id="${parentTask.id}" data-project-id="${project.id}">
            <div class="task-checkbox ${subtask.completed ? 'checked' : ''}" data-subtask-id="${subtask.id}"></div>
            <span class="subtask-title" style="${subtask.completed ? 'text-decoration: line-through; opacity: 0.6' : ''}">${escapeHtml(subtask.title)}</span>
            ${scheduledBadges}
            <div class="subtask-actions">
                <button class="subtask-view-btn" data-subtask-id="${subtask.id}" title="View Details">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                    </svg>
                </button>
                <button class="subtask-schedule-btn" data-subtask-id="${subtask.id}" title="Add to Day">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                        <line x1="16" y1="2" x2="16" y2="6"/>
                        <line x1="8" y1="2" x2="8" y2="6"/>
                        <line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                </button>
            </div>
        </div>
    `;
}

function createProjectCard(project, archived = false) {
    const div = document.createElement('div');
    div.className = 'project-card';
    div.dataset.projectId = project.id;

    const totalTasks = project.tasks.length;
    const completedTasks = project.tasks.filter(t => t.completed).length;

    div.innerHTML = `
        <div class="project-card-header">
            <div>
                <h3>${project.name}</h3>
                <p class="project-card-description">${project.description || 'No description'}</p>
            </div>
            <div class="project-color-indicator" style="background: ${project.color}"></div>
        </div>
        <div class="project-card-stats">
            <span class="project-stat">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                    <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
                ${completedTasks}/${totalTasks} tasks
            </span>
            ${project.progressUpdates?.length > 0 ? `
                <span class="project-stat">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="20" x2="18" y2="10"/>
                        <line x1="12" y1="20" x2="12" y2="4"/>
                        <line x1="6" y1="20" x2="6" y2="14"/>
                    </svg>
                    ${project.progressUpdates.length} updates
                </span>
            ` : ''}
        </div>
    `;

    div.addEventListener('click', () => renderProjectDetail(project.id));

    return div;
}

function updateProjectSelector() {
    const select = elements.taskProject;
    if (!select) return;

    select.innerHTML = '<option value="">No Project</option>';

    state.data.projects
        .filter(p => !p.archived)
        .forEach(project => {
            const option = document.createElement('option');
            option.value = project.id;
            option.textContent = project.name;
            select.appendChild(option);
        });
}

// ============================================
// NAVIGATION
// ============================================

function switchView(viewName) {
    state.currentView = viewName;

    elements.navItems.forEach(item => {
        item.classList.toggle('active', item.dataset.view === viewName);
    });

    elements.views.forEach(view => {
        view.classList.toggle('active', view.id === `view-${viewName}`);
    });

    // Render specific views when switching
    if (viewName === 'calendar') {
        renderCalendarView();
    } else if (viewName === 'previous') {
        renderPreviousView();
    }

    if (typeof onGoalsViewSwitch === 'function') onGoalsViewSwitch(viewName);
}

// ============================================
// SCHEDULE MODAL
// ============================================

function openScheduleModal(projectId, taskId, subtaskId = null, taskTitle = '') {
    elements.scheduleProjectId.value = projectId;
    elements.scheduleTaskId.value = taskId;
    elements.scheduleSubtaskId.value = subtaskId || '';
    elements.scheduleTaskTitle.textContent = taskTitle;
    elements.scheduleCustomDate.value = getTomorrow();

    const project = state.data.projects.find(p => p.id === projectId);
    const task = project?.tasks.find(t => t.id === taskId);
    const hasSubtasks = task?.subtasks && task.subtasks.length > 0 && !subtaskId;

    elements.scheduleSubtasksOption.classList.toggle('hidden', !hasSubtasks);
    if (hasSubtasks) {
        elements.scheduleIncludeSubtasks.checked = true;
    }

    elements.scheduleModal.classList.remove('hidden');
}

// Helper: Compare subtaskId handling null/undefined equivalence
function subtaskIdMatches(a, b) {
    const normalizeId = (id) => (id === null || id === undefined || id === '') ? null : id;
    return normalizeId(a) === normalizeId(b);
}

// Helper: Generate unique key for a task for drag-and-drop
function getTaskKey(task) {
    if (task.isStandalone) {
        return `standalone:${task.id}`;
    }
    const subtaskPart = task.subtaskId ? `:${task.subtaskId}` : '';
    return `project:${task.projectId}:${task.taskId || task.id}${subtaskPart}`;
}

// Helper: Get task order for a date, initializing if needed
function getTaskOrder(date) {
    if (!state.data.taskOrder) {
        state.data.taskOrder = {};
    }
    return state.data.taskOrder[date] || [];
}

// Helper: Set task order for a date
function setTaskOrder(date, order) {
    if (!state.data.taskOrder) {
        state.data.taskOrder = {};
    }
    state.data.taskOrder[date] = order;
}

// Helper: Get task order for a project
function getProjectTaskOrder(projectId) {
    if (!state.data.projectTaskOrder) {
        state.data.projectTaskOrder = {};
    }
    return state.data.projectTaskOrder[projectId] || [];
}

// Helper: Set task order for a project
function setProjectTaskOrder(projectId, order) {
    if (!state.data.projectTaskOrder) {
        state.data.projectTaskOrder = {};
    }
    state.data.projectTaskOrder[projectId] = order;
}

// Helper: Get subtask order for a task within a project
function getSubtaskOrder(projectId, taskId) {
    if (!state.data.subtaskOrder) {
        state.data.subtaskOrder = {};
    }
    const key = `${projectId}:${taskId}`;
    return state.data.subtaskOrder[key] || [];
}

// Helper: Set subtask order for a task within a project
function setSubtaskOrder(projectId, taskId, order) {
    if (!state.data.subtaskOrder) {
        state.data.subtaskOrder = {};
    }
    const key = `${projectId}:${taskId}`;
    state.data.subtaskOrder[key] = order;
}

// Reorder tasks within a project
async function reorderProjectTasks(projectId, draggedTaskId, targetTaskId) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    const taskIds = project.tasks.map(t => t.id);
    const currentOrder = getProjectTaskOrder(projectId);

    // Build ordered list: use saved order where available, fall back to current order
    let orderedIds;
    if (currentOrder.length > 0) {
        orderedIds = currentOrder.filter(id => taskIds.includes(id));
        // Add any new tasks not in saved order
        taskIds.forEach(id => {
            if (!orderedIds.includes(id)) orderedIds.push(id);
        });
    } else {
        orderedIds = [...taskIds];
    }

    const draggedIndex = orderedIds.indexOf(draggedTaskId);
    const targetIndex = orderedIds.indexOf(targetTaskId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Remove dragged item and insert at target position
    orderedIds.splice(draggedIndex, 1);
    orderedIds.splice(targetIndex, 0, draggedTaskId);

    // Save new order
    setProjectTaskOrder(projectId, orderedIds);

    state.data.lastUpdated = new Date().toISOString();
    await saveData();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }
}

// Reorder subtasks within a task
async function reorderSubtasks(projectId, taskId, draggedSubtaskId, targetSubtaskId) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    const task = project.tasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    const subtaskIds = task.subtasks.map(st => st.id);
    const currentOrder = getSubtaskOrder(projectId, taskId);

    // Build ordered list
    let orderedIds;
    if (currentOrder.length > 0) {
        orderedIds = currentOrder.filter(id => subtaskIds.includes(id));
        subtaskIds.forEach(id => {
            if (!orderedIds.includes(id)) orderedIds.push(id);
        });
    } else {
        orderedIds = [...subtaskIds];
    }

    const draggedIndex = orderedIds.indexOf(draggedSubtaskId);
    const targetIndex = orderedIds.indexOf(targetSubtaskId);

    if (draggedIndex === -1 || targetIndex === -1) return;

    // Remove dragged item and insert at target position
    orderedIds.splice(draggedIndex, 1);
    orderedIds.splice(targetIndex, 0, draggedSubtaskId);

    // Save new order
    setSubtaskOrder(projectId, taskId, orderedIds);

    state.data.lastUpdated = new Date().toISOString();
    await saveData();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }
}

// Helper: Remove a specific task/subtask from ALL scheduled dates
function removeFromAllScheduledDates(projectId, taskId, subtaskId) {
    Object.keys(state.data.scheduledItems).forEach(date => {
        state.data.scheduledItems[date] = state.data.scheduledItems[date].filter(ref =>
            !(ref.projectId === projectId &&
              ref.taskId === taskId &&
              subtaskIdMatches(ref.subtaskId, subtaskId))
        );
        // Clean up empty date arrays
        if (state.data.scheduledItems[date].length === 0) {
            delete state.data.scheduledItems[date];
        }
    });
}

async function scheduleTaskForDate(date) {
    const projectId = elements.scheduleProjectId.value;
    const taskId = elements.scheduleTaskId.value;
    const subtaskId = elements.scheduleSubtaskId.value || null;
    const includeSubtasks = elements.scheduleIncludeSubtasks?.checked;
    const scheduleTime = (elements.scheduleTimeToggle?.checked && elements.scheduleTime?.value) || null;

    // BUG 1 FIX: Remove from ALL other dates first (single-source-of-truth)
    removeFromAllScheduledDates(projectId, taskId, subtaskId);

    // Ensure the date array exists
    if (!state.data.scheduledItems[date]) {
        state.data.scheduledItems[date] = [];
    }

    // Add to new date
    state.data.scheduledItems[date].push({
        projectId,
        taskId,
        subtaskId,
        time: scheduleTime,
        scheduledAt: new Date().toISOString(),
        completedOnDay: false
    });

    // Handle subtasks if requested (subtasks do NOT inherit time)
    if (includeSubtasks && !subtaskId) {
        const project = state.data.projects.find(p => p.id === projectId);
        const task = project?.tasks.find(t => t.id === taskId);
        if (task?.subtasks) {
            task.subtasks.forEach(st => {
                // Remove subtask from all other dates first
                removeFromAllScheduledDates(projectId, taskId, st.id);
                // Add to new date
                state.data.scheduledItems[date].push({
                    projectId,
                    taskId,
                    subtaskId: st.id,
                    time: null,
                    scheduledAt: new Date().toISOString(),
                    completedOnDay: false
                });
            });
        }
    }

    maybeResolveTentativeWindow(projectId, taskId);

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    closeAllModals();
    renderAllViews();

    // Re-render project detail if open
    if (state.currentProject) {
        renderProjectDetail(state.currentProject);
    }

    if (saveOk) showToast(`Task scheduled for ${formatShortDate(date)}`, 'success');
}

// ============================================
// RESCHEDULE MODAL
// ============================================

let rescheduleTask = null;
let rescheduleFromDate = null;

function openRescheduleModal(task, fromDate) {
    rescheduleTask = task;
    rescheduleFromDate = fromDate;

    if (!elements.rescheduleModal) return;

    elements.rescheduleTaskInfo.textContent = task.title;
    elements.rescheduleCustomDate.value = getTomorrow();

    // Pre-populate time from existing task
    const existingTime = getTaskTime(task);
    if (existingTime) {
        elements.rescheduleTimeToggle.checked = true;
        elements.rescheduleTime.classList.remove('hidden');
        elements.rescheduleTime.value = existingTime;
    } else {
        elements.rescheduleTimeToggle.checked = false;
        elements.rescheduleTime.classList.add('hidden');
        elements.rescheduleTime.value = '';
    }

    elements.rescheduleModal.classList.remove('hidden');
}

async function rescheduleTaskToDate(newDate) {
    if (!rescheduleTask || !rescheduleFromDate) return;

    const projectId = rescheduleTask.projectId;
    const taskId = rescheduleTask.taskId || rescheduleTask.id;
    const subtaskId = rescheduleTask.subtaskId || null;
    const rescheduleTime = (elements.rescheduleTimeToggle?.checked && elements.rescheduleTime?.value) || null;

    if (rescheduleTask.isStandalone) {
        // Remove standalone task from old date
        if (state.data.dailyLists[rescheduleFromDate]) {
            state.data.dailyLists[rescheduleFromDate] = state.data.dailyLists[rescheduleFromDate].filter(
                t => t.id !== rescheduleTask.id
            );
            if (state.data.dailyLists[rescheduleFromDate].length === 0) {
                delete state.data.dailyLists[rescheduleFromDate];
            }
        }
        // Add to new date
        if (!state.data.dailyLists[newDate]) {
            state.data.dailyLists[newDate] = [];
        }
        // Create clean task object for new date
        const newTask = {
            id: rescheduleTask.id,
            title: rescheduleTask.title,
            description: rescheduleTask.description || '',
            priority: rescheduleTask.priority || 'medium',
            completed: false,
            completedAt: null,
            time: rescheduleTime,
            createdAt: rescheduleTask.createdAt || new Date().toISOString()
        };
        state.data.dailyLists[newDate].push(newTask);
    } else {
        // Project task: Remove from ALL dates (single-source-of-truth), then add to new date
        removeFromAllScheduledDates(projectId, taskId, subtaskId);

        if (!state.data.scheduledItems[newDate]) {
            state.data.scheduledItems[newDate] = [];
        }
        state.data.scheduledItems[newDate].push({
            projectId,
            taskId,
            subtaskId,
            time: rescheduleTime,
            scheduledAt: new Date().toISOString(),
            completedOnDay: false
        });
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    closeAllModals();
    renderAllViews();

    // Update day detail if open
    if (state.selectedDate) {
        renderDayDetailTasks(state.selectedDate);
    }

    if (saveOk) showToast(`Task rescheduled to ${formatShortDate(newDate)}`, 'success');

    rescheduleTask = null;
    rescheduleFromDate = null;
}

// ============================================
// TASK DETAIL MODAL
// ============================================

let taskDetailTask = null;
let taskDetailDate = null;

function openTaskDetailModal(task, date) {
    taskDetailTask = task;
    taskDetailDate = date;

    if (!elements.taskDetailModal) return;

    // Set title
    elements.taskDetailTitle.textContent = task.title;

    // Set project tag
    if (task.projectName) {
        elements.taskDetailProject.textContent = task.projectName;
        elements.taskDetailProject.style.background = `${task.projectColor}20`;
        elements.taskDetailProject.style.color = task.projectColor;
        elements.taskDetailProject.classList.remove('hidden');
    } else {
        elements.taskDetailProject.classList.add('hidden');
    }

    // Set priority
    elements.taskDetailPriority.className = `task-priority priority-${task.priority || 'medium'}`;
    elements.taskDetailPriorityText.textContent = task.priority || 'medium';

    // Set description (with clickable links)
    elements.taskDetailDescription.innerHTML = formatNotesWithLinks(task.description || '');

    // Set notes and links from the actual task in the project
    let notes = '';
    let links = '';

    if (task.projectId && !task.isStandalone) {
        const actualTask = getActualTaskData(task);
        if (actualTask) {
            notes = actualTask.notes || '';
            links = actualTask.links || '';
        }
    } else if (task.isStandalone) {
        notes = task.notes || '';
        links = task.links || '';
    }

    elements.taskDetailNotes.value = notes;
    elements.taskDetailLinks.value = links;

    // Populate preview elements
    if (notes) {
        elements.taskDetailNotesPreview.innerHTML = formatNotesWithLinks(notes);
    } else {
        elements.taskDetailNotesPreview.innerHTML = '';
    }

    if (links) {
        const linkDomain = (() => {
            try {
                return new URL(links).hostname;
            } catch {
                return links;
            }
        })();
        elements.taskDetailLinkPreview.innerHTML = `
            <a href="${escapeHtml(links)}" target="_blank" rel="noopener noreferrer">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                    <polyline points="15 3 21 3 21 9"/>
                    <line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
                ${escapeHtml(linkDomain)}
            </a>
        `;
    } else {
        elements.taskDetailLinkPreview.innerHTML = '';
    }

    // Show completion info if completed
    // Get actual task data to retrieve completion notes from the project data
    const actualTaskForCompletion = task.projectId && !task.isStandalone ? getActualTaskData(task) : task;
    const isCompleted = task.completedOnDay || task.completed || actualTaskForCompletion?.completed;
    if (isCompleted) {
        elements.taskDetailCompletionInfo.classList.remove('hidden');
        const completedAt = task.completedAt || task.completionAt || actualTaskForCompletion?.completedAt;
        elements.taskDetailCompletedAt.textContent = completedAt ?
            `Completed: ${formatDate(completedAt)}` : 'Completed';

        // Get completion notes from multiple sources:
        // 1. Passed task object (from daily view with scheduledRef data)
        // 2. Actual task/subtask data from project
        // 3. completedTasks array as fallback
        // 4. scheduledItems as fallback
        let compNotes = task.completionNotes || actualTaskForCompletion?.completionNotes || '';
        let compLinks = task.completionLinks || actualTaskForCompletion?.completionLinks || '';

        const taskId = task.taskId || task.id;
        const subtaskId = task.subtaskId;

        // If not found, try completedTasks array
        if (!compNotes || !compLinks) {
            const completedEntry = (state.data.completedTasks || []).find(ct =>
                ct.projectId === task.projectId &&
                ct.taskId === taskId &&
                (subtaskId ? ct.subtaskId === subtaskId : !ct.subtaskId)
            );
            if (completedEntry) {
                compNotes = compNotes || completedEntry.completionNotes || '';
                compLinks = compLinks || completedEntry.completionLinks || '';
            }
        }

        // Also check scheduledItems for completion notes (most recent entry)
        if (!compNotes || !compLinks) {
            const allScheduledItems = Object.values(state.data.scheduledItems || {}).flat();
            const scheduledRef = allScheduledItems.find(ref =>
                ref.projectId === task.projectId &&
                ref.taskId === taskId &&
                (subtaskId ? ref.subtaskId === subtaskId : !ref.subtaskId) &&
                ref.completedOnDay
            );
            if (scheduledRef) {
                compNotes = compNotes || scheduledRef.completionNotes || '';
                compLinks = compLinks || scheduledRef.completionLinks || '';
            }
        }
        let completionContent = '';
        if (compNotes) {
            completionContent += `<div class="completion-note-text">${formatNotesWithLinks(compNotes)}</div>`;
        }
        if (compLinks) {
            completionContent += `<a href="${escapeHtml(compLinks)}" target="_blank" rel="noopener noreferrer" class="completion-link">${escapeHtml(compLinks)}</a>`;
        }
        elements.taskDetailCompletionNotes.innerHTML = completionContent;
    } else {
        elements.taskDetailCompletionInfo.classList.add('hidden');
    }

    // Store task data for saving
    elements.taskDetailData.value = JSON.stringify({
        projectId: task.projectId,
        taskId: task.taskId || task.id,
        subtaskId: task.subtaskId,
        isStandalone: task.isStandalone,
        date: date
    });

    elements.taskDetailModal.classList.remove('hidden');
}

function getActualTaskData(task) {
    if (!task.projectId) return null;

    const project = state.data.projects.find(p => p.id === task.projectId);
    if (!project) return null;

    const taskId = task.taskId || task.id;
    const actualTask = project.tasks.find(t => t.id === taskId);
    if (!actualTask) return null;

    if (task.subtaskId) {
        return (actualTask.subtasks || []).find(st => st.id === task.subtaskId);
    }

    return actualTask;
}

async function saveTaskNotes() {
    if (!taskDetailTask) return;

    const taskData = JSON.parse(elements.taskDetailData.value);
    const notes = elements.taskDetailNotes.value;
    const links = elements.taskDetailLinks.value;

    if (taskData.isStandalone) {
        // Update standalone task
        const dailyList = state.data.dailyLists[taskData.date] || [];
        const task = dailyList.find(t => t.id === taskData.taskId);
        if (task) {
            task.notes = notes;
            task.links = links;
        }
    } else {
        // Update project task
        const project = state.data.projects.find(p => p.id === taskData.projectId);
        if (project) {
            const task = project.tasks.find(t => t.id === taskData.taskId);
            if (task) {
                if (taskData.subtaskId) {
                    const subtask = (task.subtasks || []).find(st => st.id === taskData.subtaskId);
                    if (subtask) {
                        subtask.notes = notes;
                        subtask.links = links;
                    }
                } else {
                    task.notes = notes;
                    task.links = links;
                }
            }
        }
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    closeAllModals();
    renderAllViews();

    if (state.currentProject) {
        renderProjectDetail(state.currentProject);
    }

    if (state.selectedDate) {
        renderDayDetailTasks(state.selectedDate);
    }

    if (saveOk) showToast('Notes saved', 'success');

    taskDetailTask = null;
    taskDetailDate = null;
}

async function removeTaskFromDay(task, date, silent = false) {
    if (task.isStandalone) {
        // Remove standalone task from this specific date
        if (state.data.dailyLists[date]) {
            state.data.dailyLists[date] = state.data.dailyLists[date].filter(t => t.id !== task.id);

            // Clean up empty arrays
            if (state.data.dailyLists[date].length === 0) {
                delete state.data.dailyLists[date];
            }
        }
    } else {
        // Project task: Remove from this specific date only
        const projectId = task.projectId;
        const taskId = task.taskId || task.id;
        const subtaskId = task.subtaskId;

        if (state.data.scheduledItems[date]) {
            const before = state.data.scheduledItems[date].length;
            state.data.scheduledItems[date] = state.data.scheduledItems[date].filter(ref => {
                return !(ref.projectId === projectId &&
                         ref.taskId === taskId &&
                         subtaskIdMatches(ref.subtaskId, subtaskId));
            });

            // Clean up empty arrays
            if (state.data.scheduledItems[date].length === 0) {
                delete state.data.scheduledItems[date];
            }
        }
    }

    if (!silent) {
        state.data.lastUpdated = new Date().toISOString();
        const saveOk = await saveData();
        renderAllViews();

        if (state.selectedDate) {
            renderDayDetailTasks(state.selectedDate);
        }

        if (saveOk) showToast('Task removed from day', 'success');
    }
}

// ============================================
// TASK ACTIONS
// ============================================

function handleProjectTaskAction(action, task, project) {
    switch (action) {
        case 'view-details':
            openTaskDetailModal({
                ...task,
                projectId: project.id,
                projectName: project.name,
                projectColor: project.color
            }, null);
            break;
        case 'schedule':
            openScheduleModal(project.id, task.id, null, task.title);
            break;
        case 'pencil-in':
            openPencilInModal(project.id, task.id, task.title, task.tentativeWindow);
            break;
        case 'edit':
            openTaskModal(task, project.id);
            break;
        case 'add-subtask':
            openSubtaskModal(task, project.id);
            break;
        case 'delete':
            if (confirm('Delete this task?')) {
                deleteProjectTask(project.id, task.id);
            }
            break;
    }
}

function openTaskModal(task = null, projectId = null) {
    elements.taskModalTitle.textContent = task ? 'Edit Task' : 'Add Task';
    elements.taskForm.reset();
    elements.customDateGroup.classList.add('hidden');
    elements.taskParentId.value = '';
    elements.taskProject.disabled = false;

    if (task) {
        elements.taskId.value = task.id;
        elements.taskProjectId.value = projectId || '';
        elements.taskTitle.value = task.title;
        elements.taskDescription.value = task.description || '';
        elements.taskProject.value = projectId || '';
        elements.taskPriority.value = task.priority || 'medium';
        elements.taskSchedule.value = 'none';
        // Time group hidden when schedule is 'none'
        elements.taskTimeGroup?.classList.add('hidden');
        elements.taskTimeToggle.checked = false;
        elements.taskTime.classList.add('hidden');
        elements.taskTime.value = '';
    } else {
        elements.taskId.value = '';
        elements.taskProjectId.value = projectId || '';
        elements.taskProject.value = projectId || '';
        elements.taskSchedule.value = 'today';
        // Show time group since schedule defaults to 'today'
        elements.taskTimeGroup?.classList.remove('hidden');
        elements.taskTimeToggle.checked = false;
        elements.taskTime.classList.add('hidden');
        elements.taskTime.value = '';
    }

    if (typeof populateTaskMilestoneSelect === 'function') {
        populateTaskMilestoneSelect(projectId, task?.milestoneId || null);
    }

    elements.taskModal.classList.remove('hidden');
}

function openSubtaskModal(parentTask, projectId) {
    elements.taskModalTitle.textContent = 'Add Subtask';
    elements.taskForm.reset();
    elements.customDateGroup.classList.add('hidden');

    elements.taskId.value = '';
    elements.taskProjectId.value = projectId;
    elements.taskParentId.value = parentTask.id;
    elements.taskProject.value = projectId;
    elements.taskProject.disabled = true;
    elements.taskSchedule.value = 'none';

    if (typeof populateTaskMilestoneSelect === 'function') {
        populateTaskMilestoneSelect(projectId, null, { isSubtask: true });
    }

    elements.taskModal.classList.remove('hidden');
}

function openCompleteModal(task, date = null, isProjectTask = false) {
    elements.completeTaskId.value = JSON.stringify({
        id: task.id,
        projectId: task.projectId,
        taskId: task.taskId || task.id,
        subtaskId: task.subtaskId,
        date: date,
        isStandalone: task.isStandalone,
        isProjectTask: isProjectTask,
        isSubtask: task.isSubtask
    });
    elements.completeNotes.value = '';
    elements.completeLinks.value = '';
    elements.completeModal.classList.remove('hidden');
}

function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.add('hidden');
    });
    if (elements.taskProject) {
        elements.taskProject.disabled = false;
    }
    if (elements.taskParentId) {
        elements.taskParentId.value = '';
    }
    // Reset time fields
    if (elements.taskTimeToggle) {
        elements.taskTimeToggle.checked = false;
        elements.taskTime.classList.add('hidden');
        elements.taskTime.value = '';
        elements.taskTimeGroup.classList.add('hidden');
    }
    if (elements.scheduleTimeToggle) {
        elements.scheduleTimeToggle.checked = false;
        elements.scheduleTime.classList.add('hidden');
        elements.scheduleTime.value = '';
    }
    if (elements.rescheduleTimeToggle) {
        elements.rescheduleTimeToggle.checked = false;
        elements.rescheduleTime.classList.add('hidden');
        elements.rescheduleTime.value = '';
    }
}

async function saveTask(e) {
    e.preventDefault();

    // Prevent duplicate submission
    if (state.isSubmitting) return;
    state.isSubmitting = true;

    try {
        await saveTaskInternal();
    } finally {
        state.isSubmitting = false;
    }
}

async function saveTaskInternal() {
    const taskId = elements.taskId.value || generateId();
    const projectId = elements.taskProjectId.value || elements.taskProject.value;
    const parentId = elements.taskParentId.value;

    let scheduledDate = null;
    switch (elements.taskSchedule.value) {
        case 'today':
            scheduledDate = getToday();
            break;
        case 'tomorrow':
            scheduledDate = getTomorrow();
            break;
        case 'next-week':
            scheduledDate = getNextWeek();
            break;
        case 'custom':
            scheduledDate = elements.taskCustomDate.value;
            break;
    }

    const taskTime = (elements.taskTimeToggle?.checked && elements.taskTime?.value) || null;

    const taskData = {
        id: taskId,
        title: elements.taskTitle.value,
        description: elements.taskDescription.value,
        priority: elements.taskPriority.value,
        completed: false,
        createdAt: new Date().toISOString()
    };

    if (parentId && projectId) {
        const project = state.data.projects.find(p => p.id === projectId);
        if (project) {
            const parentTask = project.tasks.find(t => t.id === parentId);
            if (parentTask) {
                if (!parentTask.subtasks) parentTask.subtasks = [];
                parentTask.subtasks.push(taskData);

                if (scheduledDate) {
                    // BUG 2 FIX: Remove subtask from all other dates first
                    removeFromAllScheduledDates(projectId, parentId, taskId);

                    if (!state.data.scheduledItems[scheduledDate]) {
                        state.data.scheduledItems[scheduledDate] = [];
                    }
                    state.data.scheduledItems[scheduledDate].push({
                        projectId,
                        taskId: parentId,
                        subtaskId: taskId,
                        time: taskTime,
                        scheduledAt: new Date().toISOString(),
                        completedOnDay: false
                    });
                }
            }
        }
    } else if (projectId) {
        // Optional link to a goal milestone (goals.js). undefined = picker not
        // shown, so leave any existing link untouched.
        const milestoneId = typeof readTaskMilestoneSelection === 'function' ? readTaskMilestoneSelection() : undefined;
        if (milestoneId !== undefined) taskData.milestoneId = milestoneId;

        const project = state.data.projects.find(p => p.id === projectId);
        if (project) {
            const existingIndex = project.tasks.findIndex(t => t.id === taskId);
            if (existingIndex >= 0) {
                const existing = project.tasks[existingIndex];
                // Editing must not reset completion state or creation date -
                // taskData carries new-task defaults (completed: false, createdAt: now).
                project.tasks[existingIndex] = {
                    ...existing,
                    ...taskData,
                    completed: !!existing.completed,
                    createdAt: existing.createdAt || taskData.createdAt,
                    subtasks: existing.subtasks
                };
            } else {
                taskData.subtasks = [];
                project.tasks.push(taskData);
            }

            if (scheduledDate && existingIndex < 0) {
                // BUG 2 FIX: Remove from all other dates first (single day only)
                removeFromAllScheduledDates(projectId, taskId, null);

                if (!state.data.scheduledItems[scheduledDate]) {
                    state.data.scheduledItems[scheduledDate] = [];
                }
                state.data.scheduledItems[scheduledDate].push({
                    projectId,
                    taskId,
                    subtaskId: null,
                    time: taskTime,
                    scheduledAt: new Date().toISOString(),
                    completedOnDay: false
                });
            }
        }
    } else if (scheduledDate) {
        if (!state.data.dailyLists[scheduledDate]) {
            state.data.dailyLists[scheduledDate] = [];
        }
        const standaloneData = { ...taskData, time: taskTime };
        const existingIndex = state.data.dailyLists[scheduledDate].findIndex(t => t.id === taskId);
        if (existingIndex >= 0) {
            const existing = state.data.dailyLists[scheduledDate][existingIndex];
            state.data.dailyLists[scheduledDate][existingIndex] = {
                ...existing,
                ...standaloneData,
                completed: !!existing.completed,
                createdAt: existing.createdAt || standaloneData.createdAt
            };
        } else {
            state.data.dailyLists[scheduledDate].push(standaloneData);
        }
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();

    // Close task modal but keep day detail modal open if it was showing
    const dayDetailWasOpen = state.selectedDate && !elements.dayDetailModal?.classList.contains('hidden');

    closeAllModals();
    renderAllViews();

    if (state.currentProject) {
        renderProjectDetail(state.currentProject);
    }

    // Reopen day detail if it was open when we started
    if (dayDetailWasOpen) {
        openDayDetail(state.selectedDate);
    }

    if (saveOk) showToast('Task saved', 'success');
}

async function completeTask(e) {
    e.preventDefault();

    // Prevent duplicate submission
    if (state.isSubmitting) return;
    state.isSubmitting = true;

    try {
        const taskInfo = JSON.parse(elements.completeTaskId.value);
        const notes = elements.completeNotes.value;
        const links = elements.completeLinks.value;

        if (taskInfo.isProjectTask) {
            await toggleProjectTaskComplete(taskInfo.projectId, taskInfo.id, true, notes, links);
        } else if (taskInfo.isStandalone) {
            await toggleStandaloneTaskComplete(taskInfo.id, taskInfo.date, true, notes, links);
        } else {
            await toggleDailyTaskComplete(taskInfo, taskInfo.date, true, notes, links);
        }

        closeAllModals();
    } finally {
        state.isSubmitting = false;
    }
}

async function toggleDailyTaskComplete(task, date, completed, notes = '', links = '') {
    if (task.isStandalone) {
        await toggleStandaloneTaskComplete(task.id, date, completed, notes, links);
        return;
    }

    const projectId = task.projectId;
    const taskId = task.taskId || task.id;
    const subtaskId = task.subtaskId;

    const scheduledItems = state.data.scheduledItems[date] || [];
    const ref = scheduledItems.find(r =>
        r.projectId === projectId &&
        r.taskId === taskId &&
        subtaskIdMatches(r.subtaskId, subtaskId)
    );

    if (ref) {
        ref.completedOnDay = completed;
        if (completed) {
            ref.completedAt = new Date().toISOString();
            ref.completionNotes = notes;
            ref.completionLinks = links;

            if (task.isSubtask || subtaskId) {
                await markSubtaskCompleteInProject(projectId, taskId, subtaskId, completed, notes, links);
            } else {
                await markTaskCompleteInProject(projectId, taskId, completed, notes, links);
            }

            state.data.completedTasks.push({
                projectId,
                taskId,
                subtaskId,
                title: task.title,
                completedAt: new Date().toISOString(),
                completionNotes: notes,
                completionLinks: links,
                date: date
            });
        } else {
            ref.completedAt = null;
            ref.completionNotes = null;
            ref.completionLinks = null;

            if (task.isSubtask || subtaskId) {
                await markSubtaskCompleteInProject(projectId, taskId, subtaskId, false);
            } else {
                await markTaskCompleteInProject(projectId, taskId, false);
            }
        }
    } else {
        // Task not found in scheduledItems - complete via project directly
        if (task.isSubtask || subtaskId) {
            await markSubtaskCompleteInProject(projectId, taskId, subtaskId, completed, notes, links);
        } else {
            await markTaskCompleteInProject(projectId, taskId, completed, notes, links);
        }

        if (completed) {
            state.data.completedTasks.push({
                projectId,
                taskId,
                subtaskId,
                title: task.title,
                completedAt: new Date().toISOString(),
                completionNotes: notes,
                completionLinks: links,
                date: date
            });
        }
    }

    maybeResolveTentativeWindow(projectId, taskId);

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    renderAllViews();

    if (state.selectedDate) {
        renderDayDetailTasks(state.selectedDate);
    }

    if (saveOk) showToast(completed ? 'Task completed!' : 'Task reopened', 'success');
}

async function toggleStandaloneTaskComplete(taskId, date, completed, notes = '', links = '') {
    const dailyList = state.data.dailyLists[date] || [];
    const task = dailyList.find(t => t.id === taskId);

    if (task) {
        task.completed = completed;
        if (completed) {
            task.completedAt = new Date().toISOString();
            task.completionNotes = notes;
            task.completionLinks = links;

            state.data.completedTasks.push({
                id: taskId,
                title: task.title,
                completedAt: new Date().toISOString(),
                completionNotes: notes,
                completionLinks: links,
                date: date
            });
        } else {
            task.completedAt = null;
            task.completionNotes = null;
            task.completionLinks = null;
        }
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    renderAllViews();

    if (state.selectedDate) {
        renderDayDetailTasks(state.selectedDate);
    }

    if (saveOk) showToast(completed ? 'Task completed!' : 'Task reopened', 'success');
}

async function toggleProjectTaskComplete(projectId, taskId, completed, notes = '', links = '') {
    // Capture which subtasks are incomplete *before* markTaskCompleteInProject
    // runs, since completing the parent auto-completes all of them in place -
    // afterward there's no way to tell which ones actually just transitioned.
    const projectBefore = state.data.projects.find(p => p.id === projectId);
    const taskBefore = projectBefore?.tasks.find(t => t.id === taskId);
    const newlyCompletedSubtaskIds = completed
        ? (taskBefore?.subtasks || []).filter(st => !st.completed).map(st => st.id)
        : [];

    await markTaskCompleteInProject(projectId, taskId, completed, notes, links);

    if (completed) {
        const project = state.data.projects.find(p => p.id === projectId);
        const task = project?.tasks.find(t => t.id === taskId);

        state.data.completedTasks.push({
            projectId,
            taskId,
            subtaskId: null,
            title: task?.title || 'Unknown task',
            completedAt: new Date().toISOString(),
            completionNotes: notes,
            completionLinks: links
        });

        // markTaskCompleteInProject auto-completes every subtask when its
        // parent completes, but only in memory. Mirror what
        // toggleSubtaskComplete does for each subtask that actually just
        // transitioned - otherwise its scheduledItems ref keeps showing
        // "open" forever and it never appears in completedTasks, so it's
        // silently excluded from monthly/weekly reports and exports despite
        // being marked done.
        newlyCompletedSubtaskIds.forEach(subtaskId => {
            const subtask = task?.subtasks?.find(st => st.id === subtaskId);
            if (!subtask) return;
            state.data.completedTasks.push({
                projectId,
                taskId,
                subtaskId,
                title: subtask.title,
                completedAt: subtask.completedAt || new Date().toISOString()
            });
        });
    }

    // Also update any scheduled references for this task (not subtasks)
    Object.entries(state.data.scheduledItems || {}).forEach(([date, items]) => {
        items.forEach(ref => {
            if (ref.projectId === projectId && ref.taskId === taskId && subtaskIdMatches(ref.subtaskId, null)) {
                ref.completedOnDay = completed;
                if (completed) {
                    ref.completedAt = new Date().toISOString();
                    ref.completionNotes = notes;
                    ref.completionLinks = links;
                } else {
                    ref.completedAt = null;
                    ref.completionNotes = null;
                    ref.completionLinks = null;
                }
            } else if (completed && ref.projectId === projectId && ref.taskId === taskId &&
                       newlyCompletedSubtaskIds.includes(ref.subtaskId)) {
                // Scheduled reference for one of the subtasks that just got
                // cascaded to completed above.
                ref.completedOnDay = true;
                ref.completedAt = new Date().toISOString();
            }
        });
    });

    maybeResolveTentativeWindow(projectId, taskId);

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    renderAllViews();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }

    if (saveOk) showToast(completed ? 'Task completed!' : 'Task reopened', 'success');
}

async function markTaskCompleteInProject(projectId, taskId, completed, notes = '', links = '') {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    const task = project.tasks.find(t => t.id === taskId);
    if (!task) return;

    task.completed = completed;
    if (completed) {
        task.completedAt = new Date().toISOString();
        task.completionNotes = notes;
        task.completionLinks = links;

        if (task.subtasks) {
            task.subtasks.forEach(st => {
                st.completed = true;
                st.completedAt = new Date().toISOString();
            });
        }
    } else {
        task.completedAt = null;
        task.completionNotes = null;
        task.completionLinks = null;
    }
}

async function markSubtaskCompleteInProject(projectId, taskId, subtaskId, completed, notes = '', links = '') {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    const task = project.tasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    const subtask = task.subtasks.find(st => st.id === subtaskId);
    if (!subtask) return;

    subtask.completed = completed;
    subtask.completedAt = completed ? new Date().toISOString() : null;

    if (completed) {
        subtask.completionNotes = notes;
        subtask.completionLinks = links;
    } else {
        subtask.completionNotes = null;
        subtask.completionLinks = null;
    }

    // Note: Parent task completion is now handled separately - no auto-complete
}

async function toggleSubtaskComplete(projectId, taskId, subtaskId) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return;

    const task = project.tasks.find(t => t.id === taskId);
    if (!task || !task.subtasks) return;

    const subtask = task.subtasks.find(st => st.id === subtaskId);
    if (!subtask) return;

    const newCompleted = !subtask.completed;
    await markSubtaskCompleteInProject(projectId, taskId, subtaskId, newCompleted);

    // Update all scheduled references for this subtask
    Object.values(state.data.scheduledItems || {}).forEach(items => {
        items.forEach(ref => {
            if (ref.projectId === projectId && ref.taskId === taskId && subtaskIdMatches(ref.subtaskId, subtaskId)) {
                ref.completedOnDay = newCompleted;
                if (newCompleted) {
                    ref.completedAt = new Date().toISOString();
                } else {
                    ref.completedAt = null;
                }
            }
        });
    });

    if (newCompleted) {
        state.data.completedTasks.push({
            projectId,
            taskId,
            subtaskId,
            title: subtask.title,
            completedAt: new Date().toISOString()
        });
    }

    maybeResolveTentativeWindow(projectId, taskId);

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    renderAllViews();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }

    if (saveOk) showToast(newCompleted ? 'Subtask completed!' : 'Subtask reopened', 'success');
}

async function deleteProjectTask(projectId, taskId) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (project) {
        project.tasks = project.tasks.filter(t => t.id !== taskId);

        Object.keys(state.data.scheduledItems).forEach(date => {
            state.data.scheduledItems[date] = state.data.scheduledItems[date].filter(ref =>
                !(ref.projectId === projectId && ref.taskId === taskId)
            );
        });
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    renderAllViews();

    if (state.currentProject === projectId) {
        renderProjectDetail(projectId);
    }

    if (saveOk) showToast('Task deleted', 'success');
}

// ============================================
// PROJECT ACTIONS
// ============================================

function openProjectModal(project = null) {
    elements.projectModalTitle.textContent = project ? 'Edit Project' : 'New Project';
    elements.projectForm.reset();

    if (project) {
        elements.projectId.value = project.id;
        elements.projectName.value = project.name;
        elements.projectDescription.value = project.description || '';

        const colorInput = document.querySelector(`input[name="project-color"][value="${project.color}"]`);
        if (colorInput) colorInput.checked = true;
    } else {
        elements.projectId.value = '';
    }

    elements.projectModal.classList.remove('hidden');
}

async function saveProject(e) {
    e.preventDefault();

    const projectId = elements.projectId.value || generateId();
    const colorInput = document.querySelector('input[name="project-color"]:checked');

    const projectData = {
        id: projectId,
        name: elements.projectName.value,
        description: elements.projectDescription.value,
        color: colorInput?.value || '#3b82f6',
        createdAt: new Date().toISOString(),
        tasks: [],
        progressUpdates: [],
        archived: false
    };

    const existingIndex = state.data.projects.findIndex(p => p.id === projectId);
    if (existingIndex >= 0) {
        projectData.tasks = state.data.projects[existingIndex].tasks;
        projectData.progressUpdates = state.data.projects[existingIndex].progressUpdates;
        projectData.archived = state.data.projects[existingIndex].archived;
        state.data.projects[existingIndex] = projectData;
    } else {
        state.data.projects.push(projectData);
    }

    state.data.lastUpdated = new Date().toISOString();
    const saveOk = await saveData();
    closeAllModals();
    renderAllViews();
    if (saveOk) showToast('Project saved', 'success');
}

async function archiveProject() {
    if (!state.currentProject) return;

    const project = state.data.projects.find(p => p.id === state.currentProject);
    if (project) {
        project.archived = !project.archived;
        state.data.lastUpdated = new Date().toISOString();
        const saveOk = await saveData();
        renderAllViews();
        switchView('projects');
        if (saveOk) showToast(project.archived ? 'Project archived' : 'Project restored', 'success');
    }
}

function openProgressModal() {
    if (!state.currentProject) return;

    elements.progressProjectId.value = state.currentProject;
    elements.progressText.value = '';
    elements.progressModal.classList.remove('hidden');
}

async function saveProgress(e) {
    e.preventDefault();

    const projectId = elements.progressProjectId.value;
    const project = state.data.projects.find(p => p.id === projectId);

    if (project) {
        if (!project.progressUpdates) project.progressUpdates = [];
        project.progressUpdates.push({
            id: generateId(),
            text: elements.progressText.value,
            date: new Date().toISOString()
        });

        state.data.lastUpdated = new Date().toISOString();
        const saveOk = await saveData();
        closeAllModals();
        renderProjectDetail(projectId);
        if (saveOk) showToast('Progress update added', 'success');
    }
}

async function saveProjectDirections(projectId, year, month, directions) {
    const project = state.data.projects.find(p => p.id === projectId);
    if (!project) return false;

    if (!project.monthlyDirections) {
        project.monthlyDirections = {};
    }

    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    project.monthlyDirections[monthKey] = directions;

    state.data.lastUpdated = new Date().toISOString();
    return await saveData();
}

function getProjectDirections(projectId, year, month) {
    const project = state.data.projects?.find(p => p.id === projectId);
    if (!project || !project.monthlyDirections) return '';

    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    return project.monthlyDirections[monthKey] || '';
}

// ============================================
// AI SUMMARY
// ============================================

let currentAiSummary = null;

function initAiSummary() {
    const storedKey = localStorage.getItem('anthropic_api_key');
    if (storedKey) {
        updateAiStatus('ready', 'API key configured');
        elements.generateAiSummaryBtn.disabled = false;
    }
}

function updateAiStatus(status, text) {
    elements.aiSummaryStatus.className = 'ai-summary-status ' + status;
    elements.aiStatusText.textContent = text;
}

function toggleAiSettings() {
    elements.aiSettingsPanel.classList.toggle('hidden');
    const storedKey = localStorage.getItem('anthropic_api_key');
    if (storedKey) {
        elements.anthropicApiKey.value = storedKey;
    }
}

function saveAnthropicApiKey() {
    const key = elements.anthropicApiKey.value.trim();
    if (key) {
        localStorage.setItem('anthropic_api_key', key);
        updateAiStatus('ready', 'API key saved');
        elements.generateAiSummaryBtn.disabled = false;
        elements.aiSettingsPanel.classList.add('hidden');
        showToast('API key saved', 'success');
    } else {
        localStorage.removeItem('anthropic_api_key');
        updateAiStatus('', 'No API key configured');
        elements.generateAiSummaryBtn.disabled = true;
        showToast('API key removed', 'info');
    }
}

async function generateAiSummary() {
    const apiKey = localStorage.getItem('anthropic_api_key');
    if (!apiKey) {
        showToast('Please configure your Anthropic API key first', 'error');
        return;
    }

    const monthStr = elements.exportMonth.value;
    const [year, month] = monthStr.split('-').map(Number);

    const options = {
        includeSubtasks: true,
        includeDailyAppendix: true,
        includeIncomplete: true,
        includePlanned: true
    };

    await ensureYearsLoadedForRange(year, year);
    const reportData = gatherMonthlyReportData(year, month, options);

    if (reportData.totalCount === 0 && (!reportData.dailyBreakdown || reportData.dailyBreakdown.length === 0)) {
        showToast('No data available for this month', 'error');
        return;
    }

    updateAiStatus('loading', 'Generating summary...');
    elements.generateAiSummaryBtn.disabled = true;

    try {
        const prompt = buildAiPrompt(reportData);
        const summary = await callClaudeApi(apiKey, prompt);

        currentAiSummary = summary;
        elements.aiSummaryText.textContent = summary;
        elements.aiSummaryContent.classList.remove('hidden');
        updateAiStatus('ready', 'Summary generated');
        elements.generateAiSummaryBtn.disabled = false;
        showToast('AI summary generated', 'success');
    } catch (error) {
        console.error('AI summary error:', error);
        updateAiStatus('error', 'Failed to generate summary');
        elements.generateAiSummaryBtn.disabled = false;
        showToast(error.message || 'Failed to generate summary', 'error');
    }
}

function buildAiPrompt(reportData) {
    let dataContext = `# Monthly Productivity Report Data for ${reportData.monthName}\n\n`;

    dataContext += `## Summary Statistics\n`;
    dataContext += `- Tasks Completed: ${reportData.taskCount}\n`;
    dataContext += `- Subtasks Completed: ${reportData.subtaskCount}\n`;
    dataContext += `- Total Items: ${reportData.totalCount}\n`;
    dataContext += `- Active Projects: ${reportData.projectCount}\n\n`;

    if (reportData.projectSummaries && reportData.projectSummaries.length > 0) {
        dataContext += `## Project Activity\n`;
        reportData.projectSummaries.forEach(project => {
            dataContext += `\n### ${project.name}\n`;
            dataContext += `- Tasks: ${project.tasks.length}, Subtasks: ${project.subtasks.length}\n`;

            if (project.progressUpdates.length > 0) {
                dataContext += `- Progress Updates:\n`;
                project.progressUpdates.forEach(update => {
                    dataContext += `  - ${update.text}\n`;
                });
            }

            if (project.tasks.length > 0) {
                dataContext += `- Completed Tasks:\n`;
                project.tasks.forEach(task => {
                    const date = new Date(task.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    dataContext += `  - ${task.title} (${date})`;
                    if (task.completionNotes) {
                        dataContext += ` - Notes: ${task.completionNotes}`;
                    }
                    dataContext += `\n`;
                });
            }
        });
    }

    if (reportData.dailyBreakdown && reportData.dailyBreakdown.length > 0) {
        dataContext += `\n## Daily Activity Patterns\n`;
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const activityByDay = {};

        reportData.dailyBreakdown.forEach(day => {
            const date = new Date(day.date + 'T00:00:00');
            const dayName = dayNames[date.getDay()];
            activityByDay[dayName] = (activityByDay[dayName] || 0) + day.items.length;

            if (day.notes) {
                dataContext += `- ${day.date}: Notes: "${day.notes}"\n`;
            }
        });

        dataContext += `\nActivity by day of week:\n`;
        Object.entries(activityByDay).forEach(([day, count]) => {
            dataContext += `- ${day}: ${count} items\n`;
        });
    }

    if (reportData.incompleteScheduled && reportData.incompleteScheduled.length > 0) {
        dataContext += `\n## Incomplete Items (carried over)\n`;
        reportData.incompleteScheduled.forEach(item => {
            dataContext += `- ${item.title} (scheduled: ${item.scheduledDate})\n`;
        });
    }

    if (reportData.plannedNextMonth && reportData.plannedNextMonth.length > 0) {
        dataContext += `\n## Planned for Next Month\n`;
        reportData.plannedNextMonth.forEach(item => {
            dataContext += `- ${item.title} (${item.scheduledDate})\n`;
        });
    }

    return `You are a productivity coach analyzing a user's monthly work data. Based on the following data, provide a concise but insightful monthly summary that:

1. Highlights key accomplishments and patterns
2. Notes which projects received the most attention
3. Identifies productive days/patterns if visible
4. Offers 1-2 brief, actionable suggestions for the next month
5. Keeps an encouraging but professional tone

Keep the summary to about 150-200 words. Focus on insights, not just restating the data.

${dataContext}

Write the summary now:`;
}

function buildProjectAiPrompt(projectData) {
    let dataContext = `# Project Report: ${projectData.projectName}\n`;
    dataContext += `Month: ${projectData.monthName}\n\n`;

    if (projectData.projectDescription) {
        dataContext += `## Project Goals/Description\n${projectData.projectDescription}\n\n`;
    }

    // Summary stats
    const totalCompleted = projectData.completedTasks.length + projectData.completedSubtasks.length;
    dataContext += `## Summary\n`;
    dataContext += `- Tasks Completed: ${projectData.completedTasks.length}\n`;
    dataContext += `- Subtasks Completed: ${projectData.completedSubtasks.length}\n`;
    dataContext += `- Total Items: ${totalCompleted}\n`;
    dataContext += `- Progress Updates: ${projectData.progressUpdates.length}\n`;
    dataContext += `- Upcoming Tasks: ${projectData.upcomingTasks.length}\n\n`;

    // Progress updates
    if (projectData.progressUpdates.length > 0) {
        dataContext += `## Progress Updates\n`;
        projectData.progressUpdates.forEach(update => {
            const date = new Date(update.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            dataContext += `- ${date}: ${update.text}\n`;
        });
        dataContext += '\n';
    }

    // Completed tasks
    if (projectData.completedTasks.length > 0) {
        dataContext += `## Completed Tasks\n`;
        projectData.completedTasks.forEach(task => {
            const date = new Date(task.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            dataContext += `- ${task.title} (${date})`;
            if (task.completionNotes) {
                dataContext += ` - Notes: ${task.completionNotes}`;
            }
            dataContext += '\n';
        });
        dataContext += '\n';
    }

    // Work cadence from scheduled dates
    const scheduledDays = Object.keys(projectData.scheduledDates);
    if (scheduledDays.length > 0) {
        dataContext += `## Work Cadence\n`;
        dataContext += `- Days with scheduled work: ${scheduledDays.length}\n`;
        const totalScheduled = Object.values(projectData.scheduledDates).reduce((sum, d) => sum + d.count, 0);
        dataContext += `- Total scheduled items: ${totalScheduled}\n\n`;
    }

    // Upcoming work
    if (projectData.upcomingTasks.length > 0) {
        dataContext += `## Upcoming Tasks\n`;
        projectData.upcomingTasks.slice(0, 5).forEach(task => {
            dataContext += `- ${task.title}`;
            if (task.subtasks?.length > 0) {
                dataContext += ` (${task.subtasks.length} subtasks remaining)`;
            }
            dataContext += '\n';
        });
        if (projectData.upcomingTasks.length > 5) {
            dataContext += `- ... and ${projectData.upcomingTasks.length - 5} more\n`;
        }
        dataContext += '\n';
    }

    // Directions if present
    if (projectData.directions) {
        dataContext += `## Forward-Looking Notes\n${projectData.directions}\n\n`;
    }

    return `You are a productivity coach analyzing a user's monthly progress on a specific project. Based on the following data, provide a concise but insightful project summary that:

1. Evaluates progress toward project goals (if goals/description provided)
2. Highlights key accomplishments this month
3. Notes work patterns and cadence
4. Identifies what remains to be done
5. Offers 1-2 specific, actionable suggestions for next month

Keep the summary to about 100-150 words. Focus on project-specific insights.

${dataContext}

Write the project summary now:`;
}

// Storage for per-project AI summaries
let projectAiSummaries = {};

async function generateProjectAiSummary(projectId) {
    const apiKey = localStorage.getItem('anthropic_api_key');
    if (!apiKey) {
        showToast('Please configure your Anthropic API key first', 'error');
        return null;
    }

    const monthStr = elements.exportMonth.value;
    const [year, month] = monthStr.split('-').map(Number);

    const projectData = gatherProjectMonthlyData(projectId, year, month);
    if (!projectData) {
        showToast('No project data available', 'error');
        return null;
    }

    const btn = document.querySelector(`[data-project-ai-btn="${projectId}"]`);
    if (btn) btn.disabled = true;

    try {
        const prompt = buildProjectAiPrompt(projectData);
        const summary = await callClaudeApi(apiKey, prompt);

        projectAiSummaries[projectId] = summary;

        // Update UI
        const summaryEl = document.querySelector(`[data-project-ai-summary="${projectId}"]`);
        if (summaryEl) {
            summaryEl.textContent = summary;
            summaryEl.parentElement.classList.remove('hidden');
        }

        if (btn) btn.disabled = false;
        showToast(`AI summary generated for ${projectData.projectName}`, 'success');
        return summary;
    } catch (error) {
        console.error('Project AI summary error:', error);
        if (btn) btn.disabled = false;
        showToast(error.message || 'Failed to generate summary', 'error');
        return null;
    }
}

async function generateAllProjectAiSummaries() {
    const apiKey = localStorage.getItem('anthropic_api_key');
    if (!apiKey) {
        showToast('Please configure your Anthropic API key first', 'error');
        return;
    }

    const monthStr = elements.exportMonth.value;
    const [year, month] = monthStr.split('-').map(Number);
    const options = { includeSubtasks: true };

    await ensureYearsLoadedForRange(year, year);
    const reportData = gatherMonthlyReportData(year, month, options);
    if (!reportData.projectReports || reportData.projectReports.length === 0) {
        showToast('No projects with activity this month', 'error');
        return;
    }

    const btn = elements.generateAllProjectAiBtn;
    if (btn) btn.disabled = true;

    let successCount = 0;
    for (const projectReport of reportData.projectReports) {
        try {
            const prompt = buildProjectAiPrompt(projectReport);
            const summary = await callClaudeApi(apiKey, prompt);
            projectAiSummaries[projectReport.projectId] = summary;

            // Update UI
            const summaryEl = document.querySelector(`[data-project-ai-summary="${projectReport.projectId}"]`);
            if (summaryEl) {
                summaryEl.textContent = summary;
                summaryEl.parentElement.classList.remove('hidden');
            }
            successCount++;
        } catch (error) {
            console.error(`Error generating summary for ${projectReport.projectName}:`, error);
        }
    }

    if (btn) btn.disabled = false;
    showToast(`Generated ${successCount} of ${reportData.projectReports.length} project summaries`, 'success');
}

function resetProjectAiSummaries() {
    projectAiSummaries = {};
}

async function callClaudeApi(apiKey, prompt) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 1024,
            messages: [
                {
                    role: 'user',
                    content: prompt
                }
            ]
        })
    });

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        if (response.status === 401) {
            throw new Error('Invalid API key. Please check your Anthropic API key.');
        } else if (response.status === 429) {
            throw new Error('Rate limited. Please try again in a moment.');
        } else {
            throw new Error(error.error?.message || `API error: ${response.status}`);
        }
    }

    const data = await response.json();
    return data.content[0].text;
}

function resetAiSummary() {
    currentAiSummary = null;
    elements.aiSummaryContent.classList.add('hidden');
    elements.aiSummaryText.textContent = '';
}

// ============================================
// EXPORT
// ============================================

function openExportModal() {
    resetAiSummary();
    resetProjectAiSummaries();
    elements.aiSettingsPanel?.classList.add('hidden');
    elements.exportModal.classList.remove('hidden');
    populateProjectReportTabs();
}

async function populateProjectReportTabs() {
    const monthStr = elements.exportMonth.value;
    if (!monthStr) return;

    const [year, month] = monthStr.split('-').map(Number);
    const options = { includeSubtasks: true };
    await ensureYearsLoadedForRange(year, year);
    const reportData = gatherMonthlyReportData(year, month, options);

    const projectReports = reportData.projectReports || [];
    const tabsContainer = elements.projectReportTabs;
    const contentContainer = elements.projectReportContent;

    if (!tabsContainer || !contentContainer) return;

    // Clear existing content
    tabsContainer.innerHTML = '';
    contentContainer.innerHTML = '';

    if (projectReports.length === 0) {
        contentContainer.innerHTML = `<div class="no-projects-message">No projects with activity for this month.</div>`;
        elements.generateAllProjectAiBtn?.classList.add('hidden');
        return;
    }

    elements.generateAllProjectAiBtn?.classList.remove('hidden');

    // Create tabs
    projectReports.forEach((project, index) => {
        const tab = document.createElement('div');
        tab.className = `project-report-tab${index === 0 ? ' active' : ''}`;
        tab.dataset.projectId = project.projectId;
        tab.innerHTML = `
            <span class="tab-color-dot" style="background: ${project.projectColor}"></span>
            <span>${project.projectName}</span>
        `;
        tab.addEventListener('click', () => switchProjectTab(project.projectId));
        tabsContainer.appendChild(tab);
    });

    // Create panels
    projectReports.forEach((project, index) => {
        const panel = document.createElement('div');
        panel.className = `project-report-panel${index === 0 ? ' active' : ''}`;
        panel.dataset.projectId = project.projectId;

        const totalCompleted = project.completedTasks.length + project.completedSubtasks.length;
        const aiSummary = projectAiSummaries[project.projectId] || '';

        panel.innerHTML = `
            <div class="project-header">
                <div class="project-color-bar" style="background: ${project.projectColor}"></div>
                <div class="project-info">
                    <h4>${project.projectName}</h4>
                    ${project.projectDescription ? `<p>${project.projectDescription}</p>` : ''}
                </div>
            </div>

            <div class="project-stats">
                <div class="stat-item">
                    <div class="stat-value">${project.completedTasks.length}</div>
                    <div class="stat-label">Tasks</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${project.completedSubtasks.length}</div>
                    <div class="stat-label">Subtasks</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${project.upcomingTasks.length}</div>
                    <div class="stat-label">Upcoming</div>
                </div>
                <div class="stat-item">
                    <div class="stat-value">${Object.keys(project.scheduledDates).length}</div>
                    <div class="stat-label">Work Days</div>
                </div>
            </div>

            <div class="project-ai-section">
                <button type="button" class="btn btn-secondary btn-sm" data-project-ai-btn="${project.projectId}" onclick="generateProjectAiSummary('${project.projectId}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
                    </svg>
                    Generate AI Summary
                </button>
                <div class="project-ai-summary-container ${aiSummary ? '' : 'hidden'}">
                    <div class="project-ai-summary-content" data-project-ai-summary="${project.projectId}">${aiSummary}</div>
                </div>
            </div>

            <div class="directions-section">
                <label>Forward-Looking Notes / Directions for Next Month</label>
                <textarea
                    class="directions-textarea"
                    data-project-directions="${project.projectId}"
                    placeholder="What should be the focus for this project next month?"
                >${project.directions || ''}</textarea>
            </div>
        `;

        contentContainer.appendChild(panel);
    });

    // Add event listeners for directions textareas
    contentContainer.querySelectorAll('.directions-textarea').forEach(textarea => {
        textarea.addEventListener('blur', handleDirectionsSave);
    });
}

function switchProjectTab(projectId) {
    // Update tabs
    document.querySelectorAll('.project-report-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.projectId === projectId);
    });

    // Update panels
    document.querySelectorAll('.project-report-panel').forEach(panel => {
        panel.classList.toggle('active', panel.dataset.projectId === projectId);
    });
}

async function handleDirectionsSave(e) {
    const textarea = e.target;
    const projectId = textarea.dataset.projectDirections;
    const directions = textarea.value.trim();

    const monthStr = elements.exportMonth.value;
    if (!monthStr || !projectId) return;

    const [year, month] = monthStr.split('-').map(Number);
    const saved = await saveProjectDirections(projectId, year, month, directions);

    if (saved) {
        showToast('Directions saved', 'success');
    }
}

// Data gathering functions for monthly report

function getCompletedItemsForMonth(startDate, endDate) {
    return getAllCompletedTasksInRange(startDate, endDate);
}

function getProgressUpdatesForMonth(startDate, endDate) {
    const updates = [];
    if (!state.data.projects) return updates;

    state.data.projects.forEach(project => {
        if (project.progressUpdates) {
            project.progressUpdates.forEach(update => {
                const updateDate = new Date(update.date);
                if (updateDate >= startDate && updateDate <= endDate) {
                    updates.push({
                        ...update,
                        projectId: project.id,
                        projectName: project.name
                    });
                }
            });
        }
    });
    return updates;
}

function buildProjectSummaries(completedItems, progressUpdates) {
    const projectMap = {};

    // Add completed items
    completedItems.forEach(item => {
        const projectId = item.projectId || 'standalone';
        if (!projectMap[projectId]) {
            const project = state.data.projects?.find(p => p.id === projectId);
            projectMap[projectId] = {
                id: projectId,
                name: project?.name || 'Standalone Tasks',
                tasks: [],
                subtasks: [],
                progressUpdates: [],
                totalItems: 0
            };
        }
        if (item.subtaskId) {
            projectMap[projectId].subtasks.push(item);
        } else {
            projectMap[projectId].tasks.push(item);
        }
        projectMap[projectId].totalItems++;
    });

    // Add progress updates
    progressUpdates.forEach(update => {
        const projectId = update.projectId;
        if (!projectMap[projectId]) {
            projectMap[projectId] = {
                id: projectId,
                name: update.projectName,
                tasks: [],
                subtasks: [],
                progressUpdates: [],
                totalItems: 0
            };
        }
        projectMap[projectId].progressUpdates.push(update);
    });

    // Sort by activity volume
    return Object.values(projectMap).sort((a, b) => b.totalItems - a.totalItems);
}

function buildDailyBreakdown(completedItems, dailyNotes, startDate, endDate) {
    const days = {};

    // Group completed items by date
    completedItems.forEach(item => {
        const dateStr = new Date(item.completedAt).toISOString().split('T')[0];
        if (!days[dateStr]) {
            days[dateStr] = { items: [], notes: null };
        }
        days[dateStr].items.push(item);
    });

    // Add daily notes
    if (dailyNotes) {
        Object.entries(dailyNotes).forEach(([date, notes]) => {
            const noteDate = getDateFromString(date);
            if (noteDate >= startDate && noteDate <= endDate) {
                if (!days[date]) {
                    days[date] = { items: [], notes: null };
                }
                days[date].notes = notes;
            }
        });
    }

    // Sort by date
    return Object.entries(days)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, data]) => ({ date, ...data }));
}

function getIncompleteScheduledForMonth(startDate, endDate) {
    const incomplete = [];
    if (!state.data.scheduledItems) return incomplete;

    Object.entries(state.data.scheduledItems).forEach(([date, items]) => {
        const scheduleDate = getDateFromString(date);
        if (scheduleDate >= startDate && scheduleDate <= endDate) {
            items.forEach(item => {
                // Check if task is still incomplete
                const project = state.data.projects?.find(p => p.id === item.projectId);
                if (project) {
                    const task = project.tasks?.find(t => t.id === item.taskId);
                    if (task && !task.completed) {
                        incomplete.push({
                            ...item,
                            scheduledDate: date,
                            title: task.title,
                            projectName: project.name
                        });
                    }
                }
            });
        }
    });
    return incomplete;
}

function getPlannedForNextMonth(nextMonthStart, nextMonthEnd) {
    const planned = [];
    if (!state.data.scheduledItems) return planned;

    Object.entries(state.data.scheduledItems).forEach(([date, items]) => {
        const scheduleDate = getDateFromString(date);
        if (scheduleDate >= nextMonthStart && scheduleDate <= nextMonthEnd) {
            items.forEach(item => {
                const project = state.data.projects?.find(p => p.id === item.projectId);
                if (project) {
                    const task = project.tasks?.find(t => t.id === item.taskId);
                    if (task && !task.completed) {
                        planned.push({
                            ...item,
                            scheduledDate: date,
                            title: task.title,
                            projectName: project.name
                        });
                    }
                }
            });
        }
    });
    return planned;
}

function getProjectScheduledDatesForMonth(projectId, startDate, endDate) {
    const scheduledDates = {};
    if (!state.data.scheduledItems) return scheduledDates;

    Object.entries(state.data.scheduledItems).forEach(([date, items]) => {
        const scheduleDate = getDateFromString(date);
        if (scheduleDate >= startDate && scheduleDate <= endDate) {
            const projectItems = items.filter(item => item.projectId === projectId);
            if (projectItems.length > 0) {
                const completedCount = projectItems.filter(item => {
                    const project = state.data.projects?.find(p => p.id === item.projectId);
                    const task = project?.tasks?.find(t => t.id === item.taskId);
                    return task?.completed;
                }).length;

                scheduledDates[date] = {
                    count: projectItems.length,
                    completed: completedCount,
                    items: projectItems
                };
            }
        }
    });
    return scheduledDates;
}

function getProjectUpcomingTasks(projectId) {
    const project = state.data.projects?.find(p => p.id === projectId);
    if (!project || !project.tasks) return [];

    return project.tasks
        .filter(task => !task.completed)
        .map(task => ({
            id: task.id,
            title: task.title,
            priority: task.priority,
            projectId: projectId,
            subtasks: task.subtasks?.filter(st => !st.completed) || []
        }));
}

function getProjectCompletedItemsForMonth(projectId, startDate, endDate) {
    const items = getAllCompletedTasksInRange(startDate, endDate).filter(task => task.projectId === projectId);

    return {
        tasks: items.filter(i => !i.subtaskId),
        subtasks: items.filter(i => i.subtaskId)
    };
}

function getProjectProgressUpdatesForMonth(projectId, startDate, endDate) {
    const project = state.data.projects?.find(p => p.id === projectId);
    if (!project || !project.progressUpdates) return [];

    return project.progressUpdates.filter(update => {
        const updateDate = new Date(update.date);
        return updateDate >= startDate && updateDate <= endDate;
    });
}

function gatherProjectMonthlyData(projectId, year, month, options = {}) {
    const project = state.data.projects?.find(p => p.id === projectId);
    if (!project) return null;

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);
    const monthName = startDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const completedItems = getProjectCompletedItemsForMonth(projectId, startDate, endDate);
    const progressUpdates = getProjectProgressUpdatesForMonth(projectId, startDate, endDate);
    const scheduledDates = getProjectScheduledDatesForMonth(projectId, startDate, endDate);
    const upcomingTasks = getProjectUpcomingTasks(projectId);
    const directions = getProjectDirections(projectId, year, month);

    return {
        projectId,
        projectName: project.name,
        projectDescription: project.description || '',
        projectColor: project.color || '#3b82f6',
        monthName,
        completedTasks: completedItems.tasks,
        completedSubtasks: completedItems.subtasks,
        progressUpdates,
        scheduledDates,
        upcomingTasks,
        directions
    };
}

function gatherMonthlyReportData(year, month, options) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);
    const nextMonthStart = new Date(year, month, 1);
    const nextMonthEnd = new Date(year, month + 1, 0, 23, 59, 59);

    const completedItems = getCompletedItemsForMonth(startDate, endDate);
    const progressUpdates = getProgressUpdatesForMonth(startDate, endDate);
    const projectSummaries = buildProjectSummaries(completedItems, progressUpdates);

    const taskCount = completedItems.filter(i => !i.subtaskId).length;
    const subtaskCount = completedItems.filter(i => i.subtaskId).length;

    // Build per-project reports
    const projectReports = [];
    const projectsWithActivity = new Set();

    // Find all projects with completed items this month
    completedItems.forEach(item => {
        if (item.projectId && item.projectId !== 'standalone') {
            projectsWithActivity.add(item.projectId);
        }
    });

    // Also include projects with progress updates
    progressUpdates.forEach(update => {
        if (update.projectId) {
            projectsWithActivity.add(update.projectId);
        }
    });

    // Generate detailed report for each active project
    projectsWithActivity.forEach(projectId => {
        const projectData = gatherProjectMonthlyData(projectId, year, month, options);
        if (projectData) {
            projectReports.push(projectData);
        }
    });

    // Sort by total activity (completed tasks + subtasks + progress updates)
    projectReports.sort((a, b) => {
        const aTotal = a.completedTasks.length + a.completedSubtasks.length + a.progressUpdates.length;
        const bTotal = b.completedTasks.length + b.completedSubtasks.length + b.progressUpdates.length;
        return bTotal - aTotal;
    });

    // Get standalone tasks (completed items without a project)
    const standaloneTasks = completedItems.filter(item => !item.projectId || item.projectId === 'standalone');

    const data = {
        year,
        month,
        monthName: startDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        startDate,
        endDate,
        taskCount,
        subtaskCount,
        totalCount: completedItems.length,
        projectCount: projectSummaries.filter(p => p.id !== 'standalone').length,
        projectSummaries,
        projectReports,
        standaloneTasks
    };

    if (options.includeDailyAppendix) {
        data.dailyBreakdown = buildDailyBreakdown(
            completedItems,
            state.data.dailyNotes,
            startDate,
            endDate
        );
    }

    if (options.includeIncomplete) {
        data.incompleteScheduled = getIncompleteScheduledForMonth(startDate, endDate);
    }

    if (options.includePlanned) {
        data.plannedNextMonth = getPlannedForNextMonth(nextMonthStart, nextMonthEnd);
    }

    return data;
}

// Report generation functions

function formatTaskMarkdown(task) {
    const date = new Date(task.completedAt).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
    });
    let line = `- [x] ${task.title} *(${date})*\n`;
    if (task.completionNotes) {
        line += `  - Notes: ${task.completionNotes}\n`;
    }
    if (task.completionLinks) {
        const links = task.completionLinks.split('\n').filter(l => l.trim());
        links.forEach(link => {
            line += `  - Link: [${link.trim()}](${link.trim()})\n`;
        });
    }
    return line;
}

function formatSubtaskMarkdown(subtask) {
    const date = new Date(subtask.completedAt).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric'
    });
    const parentTask = findTaskById(subtask.projectId, subtask.taskId);
    const parentTitle = parentTask?.title || 'Unknown Task';
    let line = `- [x] ${parentTitle} > ${subtask.title} *(${date})*\n`;
    if (subtask.completionNotes) {
        line += `  - Notes: ${subtask.completionNotes}\n`;
    }
    return line;
}

function findTaskById(projectId, taskId) {
    const project = state.data.projects?.find(p => p.id === projectId);
    return project?.tasks?.find(t => t.id === taskId);
}

function generateMarkdownReport(reportData, options) {
    let md = `# Monthly Report - ${reportData.monthName}\n\n`;

    // AI Summary (if available)
    if (options.includeAiSummary && options.aiSummary) {
        md += `## AI-Generated Summary\n\n`;
        md += `${options.aiSummary}\n\n`;
        md += `---\n\n`;
    }

    // Executive Summary
    md += `## Executive Summary\n\n`;
    md += `- Tasks Completed: ${reportData.taskCount}\n`;
    if (options.includeSubtasks) {
        md += `- Subtasks Completed: ${reportData.subtaskCount}\n`;
    }
    md += `- Projects with Activity: ${reportData.projectCount}\n\n`;

    // Top projects by activity
    if (reportData.projectSummaries.length > 0) {
        md += `### Top Projects by Activity\n\n`;
        reportData.projectSummaries.slice(0, 5).forEach((project, index) => {
            if (project.id !== 'standalone') {
                md += `${index + 1}. ${project.name} - ${project.totalItems} items\n`;
            }
        });
        md += '\n';
    }

    // Project Progress sections
    md += `## Project Progress\n\n`;

    reportData.projectSummaries.forEach(project => {
        md += `### ${project.name}\n\n`;

        // Progress updates
        if (project.progressUpdates.length > 0) {
            md += `**Summary:**\n`;
            project.progressUpdates.forEach(update => {
                md += `- ${update.text}\n`;
            });
            md += '\n';
        }

        // Completed items
        if (project.tasks.length > 0 || (options.includeSubtasks && project.subtasks.length > 0)) {
            md += `**Completed Items:**\n`;
            project.tasks.forEach(task => {
                md += formatTaskMarkdown(task);
            });
            if (options.includeSubtasks) {
                project.subtasks.forEach(subtask => {
                    md += formatSubtaskMarkdown(subtask);
                });
            }
            md += '\n';
        }
    });

    // Helper to get safe title
    const getSafeTitle = (item) => {
        if (item.title) return item.title;
        if (item.projectId && item.taskId) {
            const project = state.data.projects?.find(p => p.id === item.projectId);
            const task = project?.tasks?.find(t => t.id === item.taskId);
            if (task?.title) return task.title;
        }
        return 'Untitled Task';
    };

    // Weekly Log (replaces Daily Log Appendix)
    if (options.includeDailyAppendix && reportData.dailyBreakdown) {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        // Group by week
        const weeks = {};
        reportData.dailyBreakdown.forEach(day => {
            const date = new Date(day.date + 'T00:00:00');
            const weekNum = Math.ceil((date.getDate() + new Date(date.getFullYear(), date.getMonth(), 1).getDay()) / 7);
            if (!weeks[weekNum]) weeks[weekNum] = [];
            weeks[weekNum].push(day);
        });

        md += `## Weekly Activity Log\n\n`;

        Object.entries(weeks).sort(([a], [b]) => Number(a) - Number(b)).forEach(([weekNum, days]) => {
            md += `# Week ${weekNum}\n\n`;

            days.forEach(day => {
                const dayDate = new Date(day.date + 'T00:00:00');
                const dayName = dayNames[dayDate.getDay()];
                const dateStr = dayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

                md += `## ${dayName}, ${dateStr}\n\n`;

                day.items.forEach(item => {
                    const title = getSafeTitle(item);
                    const project = state.data.projects?.find(p => p.id === item.projectId);
                    const projectName = project?.name || '';
                    const projectSuffix = projectName ? ` *(${projectName})*` : '';

                    md += `- ${title}${projectSuffix}\n`;

                    if (item.completionNotes) {
                        md += `  - ${item.completionNotes}\n`;
                    }
                    if (item.completionLinks) {
                        const links = item.completionLinks.split('\n').filter(l => l.trim());
                        links.forEach(link => {
                            md += `  - [${link.trim()}](${link.trim()})\n`;
                        });
                    }
                });

                if (day.notes) {
                    md += `\n> **Notes:** ${day.notes}\n`;
                }
                md += '\n';
            });
        });
    }

    // Incomplete Scheduled Items
    if (options.includeIncomplete && reportData.incompleteScheduled?.length > 0) {
        md += `## Incomplete Scheduled Items\n\n`;
        reportData.incompleteScheduled.forEach(item => {
            md += `- [ ] ${getSafeTitle(item)} (scheduled: ${formatDate(item.scheduledDate)})\n`;
        });
        md += '\n';
    }

    // Planned for Next Month
    if (options.includePlanned && reportData.plannedNextMonth?.length > 0) {
        md += `## Planned for Next Month\n\n`;
        reportData.plannedNextMonth.forEach(item => {
            md += `- ${getSafeTitle(item)} (${formatDate(item.scheduledDate)})\n`;
        });
        md += '\n';
    }

    return md;
}

function generateTabbedMarkdownReport(reportData, options) {
    const formatShortDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    let md = `# Monthly Report - ${reportData.monthName}\n\n`;

    // Overall AI Summary
    if (options.includeAiSummary && options.aiSummary) {
        md += `## AI-Generated Summary\n\n`;
        md += `${options.aiSummary}\n\n`;
        md += `---\n\n`;
    }

    // Executive Summary
    md += `## Executive Summary\n\n`;
    md += `- Tasks Completed: ${reportData.taskCount}\n`;
    if (options.includeSubtasks) {
        md += `- Subtasks Completed: ${reportData.subtaskCount}\n`;
    }
    md += `- Projects with Activity: ${reportData.projectCount}\n\n`;

    // Project overview list
    const projectReports = reportData.projectReports || [];
    if (projectReports.length > 0) {
        md += `### Project Activity Summary\n\n`;
        projectReports.forEach(project => {
            const totalCompleted = project.completedTasks.length + project.completedSubtasks.length;
            md += `- **${project.projectName}**: ${totalCompleted} items completed`;
            if (project.upcomingTasks.length > 0) {
                md += `, ${project.upcomingTasks.length} upcoming`;
            }
            md += `\n`;
        });
        md += `\n`;
    }

    // Standalone tasks
    if (reportData.standaloneTasks && reportData.standaloneTasks.length > 0) {
        md += `## Standalone Tasks\n\n`;
        reportData.standaloneTasks.forEach(task => {
            const date = formatShortDate(task.completedAt);
            md += `- [x] ${task.title} *(${date})*\n`;
            if (task.completionNotes) {
                md += `  - Notes: ${task.completionNotes}\n`;
            }
        });
        md += `\n`;
    }

    md += `---\n\n`;
    md += `# Project Reports\n\n`;

    // Individual project sections
    projectReports.forEach(project => {
        md += `## ${project.projectName}\n\n`;

        if (project.projectDescription) {
            md += `*${project.projectDescription}*\n\n`;
        }

        // Project AI Summary
        const projectAiSummary = options.projectAiSummaries?.[project.projectId];
        if (projectAiSummary) {
            md += `### AI Summary\n\n`;
            md += `${projectAiSummary}\n\n`;
        }

        // Progress updates
        if (project.progressUpdates.length > 0) {
            md += `### Progress Notes\n\n`;
            project.progressUpdates.forEach(update => {
                const date = formatShortDate(update.date);
                md += `- ${date}: ${update.text}\n`;
            });
            md += `\n`;
        }

        // Completed tasks
        if (project.completedTasks.length > 0 || project.completedSubtasks.length > 0) {
            md += `### Completed This Month\n\n`;
            project.completedTasks.forEach(task => {
                const date = formatShortDate(task.completedAt);
                md += `- [x] ${task.title} *(${date})*\n`;
                if (task.completionNotes) {
                    md += `  - Notes: ${task.completionNotes}\n`;
                }
                if (task.completionLinks) {
                    const links = task.completionLinks.split('\n').filter(l => l.trim());
                    links.forEach(link => {
                        md += `  - Link: [${link.trim()}](${link.trim()})\n`;
                    });
                }
            });

            if (options.includeSubtasks && project.completedSubtasks.length > 0) {
                project.completedSubtasks.forEach(subtask => {
                    const date = formatShortDate(subtask.completedAt);
                    md += `- [x] *(subtask)* ${subtask.title} *(${date})*\n`;
                });
            }
            md += `\n`;
        }

        // Work calendar summary
        const scheduledDays = Object.keys(project.scheduledDates);
        if (scheduledDays.length > 0) {
            md += `### Work Cadence\n\n`;
            md += `- Days with scheduled work: ${scheduledDays.length}\n`;
            const totalScheduled = Object.values(project.scheduledDates).reduce((sum, d) => sum + d.count, 0);
            md += `- Total scheduled items: ${totalScheduled}\n\n`;
        }

        // Upcoming tasks
        if (project.upcomingTasks.length > 0) {
            md += `### Upcoming Work\n\n`;
            project.upcomingTasks.slice(0, 8).forEach(task => {
                md += `- [ ] ${task.title}`;
                if (task.subtasks?.length > 0) {
                    md += ` *(${task.subtasks.length} subtasks)*`;
                }
                md += `\n`;
            });
            if (project.upcomingTasks.length > 8) {
                md += `- ... and ${project.upcomingTasks.length - 8} more\n`;
            }
            md += `\n`;
        }

        // Directions
        if (project.directions) {
            md += `### Forward-Looking Notes\n\n`;
            md += `> ${project.directions.replace(/\n/g, '\n> ')}\n\n`;
        }

        md += `---\n\n`;
    });

    return md;
}

function generateHtmlReport(reportData, options) {
    // Format generation date
    const genDate = new Date();
    const genDateStr = genDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    // Calculate max items for progress bar scaling
    const maxItems = Math.max(...reportData.projectSummaries.map(p => p.totalItems), 1);

    // Helper to format short date
    const shortDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    // Helper to create ASCII progress bar
    const createProgressBar = (value, max, width = 20) => {
        const filled = Math.round((value / max) * width);
        return '▓'.repeat(filled) + '░'.repeat(width - filled);
    };

    // Helper to get week number within month
    const getWeekOfMonth = (date) => {
        const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
        const dayOfMonth = date.getDate();
        const firstDayOfWeek = firstDay.getDay();
        return Math.ceil((dayOfMonth + firstDayOfWeek) / 7);
    };

    // Helper to get safe title (prevent undefined)
    const safeTitle = (item) => {
        if (item.title) return item.title;
        // Try to find the task title from projects
        if (item.projectId && item.taskId) {
            const project = state.data.projects?.find(p => p.id === item.projectId);
            const task = project?.tasks?.find(t => t.id === item.taskId);
            if (task?.title) return task.title;
        }
        return 'Untitled Task';
    };

    // Helper to get project name
    const getProjectName = (item) => {
        if (item.projectName) return item.projectName;
        if (item.projectId) {
            const project = state.data.projects?.find(p => p.id === item.projectId);
            return project?.name || null;
        }
        return null;
    };

    // Build weekly breakdown from daily data
    const buildWeeklyBreakdown = () => {
        if (!reportData.dailyBreakdown || reportData.dailyBreakdown.length === 0) {
            return [];
        }

        const weeks = {};
        reportData.dailyBreakdown.forEach(day => {
            const date = new Date(day.date + 'T00:00:00');
            const weekNum = getWeekOfMonth(date);
            const weekStart = new Date(date);
            weekStart.setDate(date.getDate() - date.getDay());
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 6);

            const weekKey = `week-${weekNum}`;
            if (!weeks[weekKey]) {
                weeks[weekKey] = {
                    weekNum,
                    weekStart,
                    weekEnd,
                    days: []
                };
            }
            weeks[weekKey].days.push(day);
        });

        return Object.values(weeks).sort((a, b) => a.weekNum - b.weekNum);
    };

    // Build calendar data
    const buildCalendarData = () => {
        const year = reportData.year;
        const month = reportData.month - 1;
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const startPad = firstDay.getDay();
        const totalDays = lastDay.getDate();

        const activityMap = {};
        if (reportData.dailyBreakdown) {
            reportData.dailyBreakdown.forEach(day => {
                activityMap[day.date] = day.items.length;
            });
        }

        return { year, month, startPad, totalDays, activityMap };
    };

    const styles = `
        <style>
            /* Reset CSS variables to light theme values */
            :root, html, body {
                --color-bg: #ffffff !important;
                --color-surface: #f8fafc !important;
                --color-text: #0f172a !important;
                --color-text-secondary: #64748b !important;
                --color-border: #e2e8f0 !important;
            }

            * { box-sizing: border-box; margin: 0; padding: 0; color: inherit; background-color: inherit; }

            html {
                background-color: #ffffff !important;
                color: #0f172a !important;
            }

            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                max-width: 800px;
                margin: 0 auto;
                padding: 40px 30px;
                color: #0f172a !important;
                line-height: 1.5;
                background-color: #ffffff !important;
                font-size: 12px;
            }

            /* Header */
            .report-header {
                margin-bottom: 30px;
                padding-bottom: 20px;
                border-bottom: 2px solid #1e293b;
            }

            .report-title {
                font-size: 28px;
                font-weight: 700;
                color: #1e293b;
                text-transform: uppercase;
                letter-spacing: 2px;
                margin-bottom: 4px;
            }

            .report-author {
                font-size: 18px;
                color: #64748b;
                font-weight: 400;
                margin-bottom: 8px;
            }

            .report-subtitle {
                font-size: 11px;
                color: #64748b;
                text-transform: uppercase;
                letter-spacing: 1px;
            }

            .report-generated {
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 10px;
                color: #94a3b8;
                margin-top: 8px;
            }

            /* Metrics Dashboard */
            .metrics-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 15px;
                margin: 25px 0;
            }

            .metric-card {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                padding: 20px;
                text-align: center;
            }

            .metric-value {
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 32px;
                font-weight: 700;
                color: #1e293b;
                line-height: 1;
            }

            .metric-label {
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #64748b;
                margin-top: 8px;
            }

            /* Section Headers */
            .section-header {
                font-size: 14px;
                font-weight: 700;
                color: #1e293b;
                text-transform: uppercase;
                letter-spacing: 1px;
                margin: 30px 0 15px 0;
                padding-bottom: 8px;
                border-bottom: 1px solid #e2e8f0;
            }

            /* Project Breakdown Chart */
            .project-chart {
                background: #f8fafc;
                padding: 20px;
                margin: 15px 0;
            }

            .chart-row {
                display: flex;
                align-items: center;
                margin: 8px 0;
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 11px;
            }

            .chart-bar {
                color: #334155;
                margin-right: 12px;
                letter-spacing: -1px;
            }

            .chart-label {
                flex: 1;
                color: #1e293b;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .chart-count {
                color: #64748b;
                margin-left: 10px;
                white-space: nowrap;
            }

            /* Project Sections */
            .project-section {
                margin: 25px 0;
                padding: 20px;
                background: #ffffff;
                border: 1px solid #e2e8f0;
            }

            .project-name {
                font-size: 14px;
                font-weight: 700;
                color: #1e293b;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                margin-bottom: 15px;
                padding-bottom: 8px;
                border-bottom: 1px solid #e2e8f0;
            }

            .progress-notes {
                background: #f8fafc;
                border-left: 3px solid #0ea5e9;
                padding: 12px 15px;
                margin-bottom: 15px;
            }

            .progress-notes-title {
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #64748b;
                margin-bottom: 8px;
            }

            .progress-notes ul {
                list-style: none;
                padding: 0;
            }

            .progress-notes li {
                padding: 3px 0;
                color: #334155;
            }

            .progress-notes li::before {
                content: "• ";
                color: #0ea5e9;
            }

            .completed-title {
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #64748b;
                margin-bottom: 10px;
            }

            /* Task Items */
            .task-item {
                padding: 8px 0;
                border-bottom: 1px solid #f1f5f9;
                display: flex;
                flex-wrap: wrap;
                align-items: baseline;
            }

            .task-item:last-child {
                border-bottom: none;
            }

            .task-check {
                color: #16a34a;
                font-weight: 600;
                margin-right: 8px;
            }

            .task-title {
                flex: 1;
                color: #1e293b;
                font-weight: 500;
            }

            .task-date {
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 10px;
                color: #94a3b8;
                margin-left: 10px;
            }

            .task-notes-row {
                width: 100%;
                padding-left: 22px;
                margin-top: 4px;
            }

            .task-notes {
                font-size: 11px;
                color: #64748b;
                font-style: italic;
            }

            .task-link {
                font-size: 11px;
                color: #0ea5e9;
                text-decoration: none;
            }

            .task-link:hover {
                text-decoration: underline;
            }

            /* Subtask styling */
            .subtask-item {
                padding: 6px 0 6px 22px;
                border-bottom: 1px solid #f1f5f9;
                display: flex;
                flex-wrap: wrap;
                align-items: baseline;
            }

            .subtask-item:last-child {
                border-bottom: none;
            }

            .subtask-connector {
                color: #cbd5e1;
                margin-right: 8px;
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
            }

            .subtask-parent {
                color: #94a3b8;
                font-size: 11px;
            }

            /* Daily Activity Log */
            .daily-log {
                margin-top: 30px;
            }

            .daily-row {
                display: flex;
                align-items: center;
                padding: 6px 0;
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 11px;
                border-bottom: 1px solid #f1f5f9;
            }

            .daily-date {
                width: 60px;
                color: #64748b;
            }

            .daily-bar {
                color: #0ea5e9;
                margin: 0 10px;
                letter-spacing: -2px;
            }

            .daily-count {
                color: #1e293b;
            }

            .daily-detail {
                padding: 10px 0 10px 70px;
                border-bottom: 1px solid #f1f5f9;
            }

            .daily-detail ul {
                list-style: none;
                padding: 0;
            }

            .daily-detail li {
                padding: 2px 0;
                color: #64748b;
                font-size: 11px;
            }

            .daily-detail li::before {
                content: "✓ ";
                color: #16a34a;
            }

            .daily-notes-block {
                background: #f8fafc;
                border-left: 2px solid #0ea5e9;
                padding: 8px 12px;
                margin: 8px 0 8px 70px;
                font-style: italic;
                color: #64748b;
                font-size: 11px;
            }

            /* Incomplete & Planned Sections */
            .status-section {
                margin-top: 25px;
            }

            .status-header-incomplete {
                color: #d97706;
            }

            .status-header-planned {
                color: #0ea5e9;
            }

            .status-list {
                list-style: none;
                padding: 0;
            }

            .status-list li {
                padding: 6px 0;
                border-bottom: 1px solid #f1f5f9;
                display: flex;
                align-items: center;
            }

            .status-list li:last-child {
                border-bottom: none;
            }

            .status-incomplete::before {
                content: "○ ";
                color: #d97706;
                font-weight: 600;
            }

            .status-planned::before {
                content: "→ ";
                color: #0ea5e9;
                font-weight: 600;
            }

            .status-date {
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 10px;
                color: #94a3b8;
                margin-left: auto;
            }

            /* AI Summary */
            .ai-summary-box {
                margin: 25px 0;
                padding: 20px;
                background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
                border: 1px solid #7dd3fc;
                border-radius: 8px;
            }

            .ai-summary-box .section-header {
                color: #0369a1;
                border-bottom-color: #7dd3fc;
            }

            /* Weekly Structure */
            .week-section {
                margin: 30px 0;
                page-break-inside: avoid;
            }

            .week-header {
                font-size: 18px;
                font-weight: 700;
                color: #1e293b;
                padding: 12px 0;
                border-bottom: 2px solid #1e293b;
                margin-bottom: 20px;
            }

            .day-section {
                margin: 20px 0 20px 10px;
                padding-left: 15px;
                border-left: 3px solid #e2e8f0;
            }

            .day-header {
                font-size: 14px;
                font-weight: 600;
                color: #334155;
                margin-bottom: 12px;
                display: flex;
                align-items: center;
                gap: 10px;
            }

            .day-date {
                color: #64748b;
                font-weight: 400;
            }

            .day-count {
                background: #f1f5f9;
                color: #64748b;
                font-size: 11px;
                padding: 2px 8px;
                border-radius: 10px;
            }

            .task-list {
                list-style: none;
                padding: 0;
                margin: 0;
            }

            .task-list > li {
                padding: 8px 0;
                border-bottom: 1px solid #f1f5f9;
            }

            .task-list > li:last-child {
                border-bottom: none;
            }

            .task-main {
                display: flex;
                align-items: baseline;
                gap: 8px;
            }

            .task-bullet {
                color: #16a34a;
                font-weight: 600;
            }

            .task-name {
                color: #1e293b;
                font-weight: 500;
            }

            .task-project {
                color: #64748b;
                font-size: 11px;
            }

            .task-meta {
                list-style: none;
                padding: 4px 0 0 20px;
                margin: 0;
            }

            .task-meta li {
                font-size: 11px;
                color: #64748b;
                padding: 2px 0;
            }

            .task-meta li::before {
                content: "└─ ";
                color: #cbd5e1;
            }

            .task-meta a {
                color: #0ea5e9;
                text-decoration: none;
            }

            .day-notes {
                background: #f8fafc;
                border-left: 3px solid #0ea5e9;
                padding: 10px 15px;
                margin-top: 12px;
                font-size: 12px;
                color: #475569;
                font-style: italic;
            }

            .day-notes-label {
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #94a3b8;
                font-style: normal;
                margin-bottom: 4px;
            }

            /* Calendar View - Table-based for PDF compatibility */
            .calendar-section {
                margin: 40px 0;
                page-break-before: always;
            }

            .calendar-table {
                width: 100%;
                border-collapse: collapse;
                border: 1px solid #e2e8f0;
                table-layout: fixed;
            }

            .calendar-table th {
                background: #1e293b;
                color: #ffffff;
                padding: 8px 4px;
                text-align: center;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 1px;
                border: 1px solid #e2e8f0;
            }

            .calendar-table td {
                background: #ffffff;
                padding: 8px;
                height: 50px;
                vertical-align: top;
                border: 1px solid #e2e8f0;
                width: 14.28%;
            }

            .calendar-table td.empty {
                background: #f8fafc;
            }

            .calendar-day-num {
                font-size: 12px;
                font-weight: 500;
                color: #64748b;
            }

            .calendar-table td.has-activity .calendar-day-num {
                color: #1e293b;
                font-weight: 600;
            }

            .calendar-count {
                display: inline-block;
                float: right;
                background: #0ea5e9;
                color: #ffffff;
                font-size: 9px;
                font-weight: 600;
                padding: 1px 4px;
                border-radius: 3px;
            }

            .calendar-bar {
                margin-top: 4px;
                height: 4px;
                background: #e2e8f0;
                border-radius: 2px;
            }

            .calendar-bar-fill {
                height: 100%;
                background: #0ea5e9;
                border-radius: 2px;
            }

            .calendar-legend {
                text-align: center;
                margin-top: 15px;
                font-size: 11px;
                color: #64748b;
            }

            .legend-item {
                display: inline-block;
                margin: 0 10px;
            }

            .legend-dot {
                display: inline-block;
                width: 10px;
                height: 10px;
                border-radius: 2px;
                margin-right: 4px;
                vertical-align: middle;
            }

            .legend-dot.low { background: #bae6fd; }
            .legend-dot.medium { background: #38bdf8; }
            .legend-dot.high { background: #0284c7; }

            .ai-summary-content {
                font-size: 12px;
                line-height: 1.7;
                color: #334155;
            }

            /* Print styles */
            @media print {
                body {
                    padding: 20px;
                }

                .project-section {
                    break-inside: avoid;
                }
            }
        </style>
    `;

    let html = `<!DOCTYPE html>
<html lang="en" style="background-color: #ffffff !important;">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Monthly Report - ${reportData.monthName}</title>
    ${styles}
</head>
<body style="background-color: #ffffff !important; color: #0f172a !important;">
    <header class="report-header">
        <div class="report-title">${reportData.monthName}</div>
        <div class="report-author">Samuel Little</div>
        <div class="report-subtitle">Monthly Engineering Report</div>
        <div class="report-generated">Generated: ${genDateStr}</div>
    </header>

    <div class="metrics-grid">
        <div class="metric-card">
            <div class="metric-value">${reportData.taskCount}</div>
            <div class="metric-label">Tasks</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${reportData.subtaskCount || 0}</div>
            <div class="metric-label">Subtasks</div>
        </div>
        <div class="metric-card">
            <div class="metric-value">${reportData.projectCount}</div>
            <div class="metric-label">Projects</div>
        </div>
    </div>`;

    // AI Summary (if available)
    if (options.includeAiSummary && options.aiSummary) {
        html += `
        <div class="ai-summary-box">
            <div class="section-header">AI-Generated Summary</div>
            <div class="ai-summary-content">${options.aiSummary.replace(/\n/g, '<br>')}</div>
        </div>`;
    }

    // Project Breakdown Chart
    if (reportData.projectSummaries.length > 0) {
        html += `<div class="section-header">Project Breakdown</div>
        <div class="project-chart">`;

        reportData.projectSummaries.slice(0, 8).forEach(project => {
            if (project.id !== 'standalone' || project.totalItems > 0) {
                const bar = createProgressBar(project.totalItems, maxItems);
                html += `<div class="chart-row">
                    <span class="chart-bar">${bar}</span>
                    <span class="chart-label">${project.name}</span>
                    <span class="chart-count">${project.totalItems} items</span>
                </div>`;
            }
        });

        html += `</div>`;
    }

    html += `<div class="section-header">Project Details</div>`;

    // Project sections
    reportData.projectSummaries.forEach(project => {
        // Skip empty standalone projects
        if (project.id === 'standalone' && project.tasks.length === 0 && project.subtasks.length === 0) {
            return;
        }

        html += `<div class="project-section">
            <div class="project-name">${project.name}</div>`;

        if (project.progressUpdates.length > 0) {
            html += `<div class="progress-notes">
                <div class="progress-notes-title">Progress Notes</div>
                <ul>`;
            project.progressUpdates.forEach(update => {
                html += `<li>${update.text}</li>`;
            });
            html += `</ul></div>`;
        }

        if (project.tasks.length > 0 || (options.includeSubtasks && project.subtasks.length > 0)) {
            html += `<div class="completed-title">Completed</div>`;

            project.tasks.forEach(task => {
                const date = shortDate(task.completedAt);
                const title = safeTitle(task);
                html += `<div class="task-item">
                    <span class="task-check">✓</span>
                    <span class="task-title">${title}</span>
                    <span class="task-date">${date}</span>`;

                if (task.completionNotes) {
                    html += `<div class="task-notes-row">
                        <span class="task-notes">└─ ${task.completionNotes}</span>
                    </div>`;
                }

                if (task.completionLinks) {
                    const links = task.completionLinks.split('\n').filter(l => l.trim());
                    links.forEach(link => {
                        html += `<div class="task-notes-row">
                            <a href="${link.trim()}" class="task-link" target="_blank">└─ ${link.trim()}</a>
                        </div>`;
                    });
                }

                html += `</div>`;
            });

            if (options.includeSubtasks) {
                project.subtasks.forEach(subtask => {
                    const date = shortDate(subtask.completedAt);
                    const parentTask = findTaskById(subtask.projectId, subtask.taskId);
                    const parentTitle = parentTask?.title || 'Task';
                    html += `<div class="subtask-item">
                        <span class="task-check">✓</span>
                        <span class="subtask-parent">${parentTitle} ›</span>
                        <span class="task-title" style="margin-left: 5px;">${safeTitle(subtask)}</span>
                        <span class="task-date">${date}</span>`;

                    if (subtask.completionNotes) {
                        html += `<div class="task-notes-row">
                            <span class="task-notes">└─ ${subtask.completionNotes}</span>
                        </div>`;
                    }

                    html += `</div>`;
                });
            }
        }

        html += `</div>`;
    });

    // Weekly Activity Log (replaces Daily Log Appendix)
    if (options.includeDailyAppendix && reportData.dailyBreakdown && reportData.dailyBreakdown.length > 0) {
        const weeks = buildWeeklyBreakdown();
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        html += `<div class="section-header">Weekly Activity Log</div>`;

        weeks.forEach(week => {
            const weekStartStr = week.weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            const weekEndStr = week.weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

            html += `<div class="week-section">
                <div class="week-header">Week ${week.weekNum} (${weekStartStr} - ${weekEndStr})</div>`;

            week.days.forEach(day => {
                const dayDate = new Date(day.date + 'T00:00:00');
                const dayName = dayNames[dayDate.getDay()];
                const dateStr = dayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

                html += `<div class="day-section">
                    <div class="day-header">
                        <span>${dayName}</span>
                        <span class="day-date">${dateStr}</span>
                        <span class="day-count">${day.items.length} task${day.items.length !== 1 ? 's' : ''}</span>
                    </div>
                    <ul class="task-list">`;

                day.items.forEach(item => {
                    const title = safeTitle(item);
                    const projectName = getProjectName(item);

                    html += `<li>
                        <div class="task-main">
                            <span class="task-bullet">✓</span>
                            <span class="task-name">${title}</span>
                            ${projectName ? `<span class="task-project">(${projectName})</span>` : ''}
                        </div>`;

                    // Add notes and links as sub-bullets
                    if (item.completionNotes || item.completionLinks) {
                        html += `<ul class="task-meta">`;
                        if (item.completionNotes) {
                            html += `<li>${item.completionNotes}</li>`;
                        }
                        if (item.completionLinks) {
                            const links = item.completionLinks.split('\n').filter(l => l.trim());
                            links.forEach(link => {
                                html += `<li><a href="${link.trim()}" target="_blank">${link.trim()}</a></li>`;
                            });
                        }
                        html += `</ul>`;
                    }

                    html += `</li>`;
                });

                html += `</ul>`;

                // Day notes
                if (day.notes) {
                    html += `<div class="day-notes">
                        <div class="day-notes-label">Notes</div>
                        ${day.notes}
                    </div>`;
                }

                html += `</div>`;
            });

            html += `</div>`;
        });
    }

    // Calendar View (using table for PDF compatibility)
    if (options.includeDailyAppendix) {
        const cal = buildCalendarData();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                           'July', 'August', 'September', 'October', 'November', 'December'];
        const dayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

        // Find max activity for scaling
        const activityValues = Object.values(cal.activityMap);
        const maxActivity = activityValues.length > 0 ? Math.max(...activityValues, 1) : 1;

        html += `<div class="calendar-section">
            <div class="section-header">Monthly Calendar - ${monthNames[cal.month]} ${cal.year}</div>
            <table class="calendar-table">
                <thead>
                    <tr>`;

        // Day headers
        dayHeaders.forEach(day => {
            html += `<th>${day}</th>`;
        });

        html += `</tr></thead><tbody><tr>`;

        // Empty cells for padding before first day
        for (let i = 0; i < cal.startPad; i++) {
            html += `<td class="empty"></td>`;
        }

        // Days of the month
        let cellCount = cal.startPad;
        for (let day = 1; day <= cal.totalDays; day++) {
            const dateStr = `${cal.year}-${String(cal.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const activity = cal.activityMap[dateStr] || 0;
            const hasActivity = activity > 0;
            const barWidth = hasActivity ? Math.round((activity / maxActivity) * 100) : 0;

            html += `<td class="${hasActivity ? 'has-activity' : ''}">
                <span class="calendar-day-num">${day}</span>
                ${hasActivity ? `<span class="calendar-count">${activity}</span>` : ''}
                ${hasActivity ? `<div class="calendar-bar"><div class="calendar-bar-fill" style="width: ${barWidth}%"></div></div>` : ''}
            </td>`;

            cellCount++;
            // Start new row after every 7 cells
            if (cellCount % 7 === 0 && day < cal.totalDays) {
                html += `</tr><tr>`;
            }
        }

        // Pad remaining cells
        const remainingCells = (7 - (cellCount % 7)) % 7;
        for (let i = 0; i < remainingCells; i++) {
            html += `<td class="empty"></td>`;
        }

        html += `</tr></tbody></table>
            <div class="calendar-legend">
                <span class="legend-item"><span class="legend-dot low"></span> Low</span>
                <span class="legend-item"><span class="legend-dot medium"></span> Medium</span>
                <span class="legend-item"><span class="legend-dot high"></span> High</span>
            </div>
        </div>`;
    }

    // Incomplete Scheduled Items
    if (options.includeIncomplete && reportData.incompleteScheduled?.length > 0) {
        html += `<div class="status-section">
            <div class="section-header status-header-incomplete">Incomplete Scheduled Items</div>
            <ul class="status-list">`;
        reportData.incompleteScheduled.forEach(item => {
            html += `<li class="status-incomplete">
                <span>${safeTitle(item)}</span>
                <span class="status-date">${shortDate(item.scheduledDate)}</span>
            </li>`;
        });
        html += `</ul></div>`;
    }

    // Planned for Next Month
    if (options.includePlanned && reportData.plannedNextMonth?.length > 0) {
        html += `<div class="status-section">
            <div class="section-header status-header-planned">Planned for Next Month</div>
            <ul class="status-list">`;
        reportData.plannedNextMonth.forEach(item => {
            html += `<li class="status-planned">
                <span>${safeTitle(item)}</span>
                <span class="status-date">${shortDate(item.scheduledDate)}</span>
            </li>`;
        });
        html += `</ul></div>`;
    }

    html += `</body></html>`;
    return html;
}

function generateProjectHtmlSection(projectData, aiSummary, options = {}) {
    const shortDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    let html = `
    <div class="project-page" style="page-break-before: always;">
        <div class="project-page-header" style="border-left: 4px solid ${projectData.projectColor}; padding-left: 16px; margin-bottom: 24px;">
            <h2 style="font-size: 22px; font-weight: 700; color: #1e293b; margin: 0 0 4px 0;">${projectData.projectName}</h2>
            ${projectData.projectDescription ? `<p style="color: #64748b; font-size: 13px; margin: 0;">${projectData.projectDescription}</p>` : ''}
        </div>`;

    // AI Summary
    if (aiSummary) {
        html += `
        <div class="project-ai-summary" style="background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border: 1px solid #7dd3fc; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #0369a1; margin-bottom: 8px;">AI Summary</div>
            <div style="font-size: 12px; line-height: 1.6; color: #334155;">${aiSummary.replace(/\n/g, '<br>')}</div>
        </div>`;
    }

    // Progress Updates
    if (projectData.progressUpdates.length > 0) {
        html += `
        <div class="project-progress" style="margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 10px;">Progress Notes</div>
            <div style="background: #f8fafc; border-left: 3px solid #0ea5e9; padding: 12px 15px;">
                <ul style="list-style: none; padding: 0; margin: 0;">`;
        projectData.progressUpdates.forEach(update => {
            const date = new Date(update.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            html += `<li style="padding: 3px 0; color: #334155; font-size: 12px;"><span style="color: #64748b;">${date}:</span> ${update.text}</li>`;
        });
        html += `</ul></div></div>`;
    }

    // Completed Tasks
    if (projectData.completedTasks.length > 0 || projectData.completedSubtasks.length > 0) {
        html += `
        <div class="project-completed" style="margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 10px;">Completed This Month</div>`;

        projectData.completedTasks.forEach(task => {
            const date = shortDate(task.completedAt);
            html += `
            <div style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; display: flex; flex-wrap: wrap; align-items: baseline;">
                <span style="color: #16a34a; font-weight: 600; margin-right: 8px;">✓</span>
                <span style="flex: 1; color: #1e293b; font-weight: 500;">${task.title}</span>
                <span style="font-family: monospace; font-size: 10px; color: #94a3b8; margin-left: 10px;">${date}</span>`;
            if (task.completionNotes) {
                html += `<div style="width: 100%; padding-left: 22px; margin-top: 4px;"><span style="font-size: 11px; color: #64748b; font-style: italic;">└─ ${task.completionNotes}</span></div>`;
            }
            if (task.completionLinks) {
                const links = task.completionLinks.split('\n').filter(l => l.trim());
                links.forEach(link => {
                    html += `<div style="width: 100%; padding-left: 22px; margin-top: 2px;"><a href="${link.trim()}" style="font-size: 11px; color: #0ea5e9; text-decoration: none;" target="_blank">└─ ${link.trim()}</a></div>`;
                });
            }
            html += `</div>`;
        });

        if (options.includeSubtasks && projectData.completedSubtasks.length > 0) {
            projectData.completedSubtasks.forEach(subtask => {
                const date = shortDate(subtask.completedAt);
                html += `
                <div style="padding: 6px 0 6px 22px; border-bottom: 1px solid #f1f5f9; display: flex; flex-wrap: wrap; align-items: baseline;">
                    <span style="color: #16a34a; font-weight: 600; margin-right: 8px;">✓</span>
                    <span style="color: #94a3b8; font-size: 11px;">Subtask:</span>
                    <span style="flex: 1; color: #1e293b; margin-left: 5px;">${subtask.title}</span>
                    <span style="font-family: monospace; font-size: 10px; color: #94a3b8; margin-left: 10px;">${date}</span>
                </div>`;
            });
        }

        html += `</div>`;
    }

    // Mini Calendar
    const scheduledDays = Object.keys(projectData.scheduledDates);
    if (scheduledDays.length > 0) {
        const year = parseInt(projectData.monthName.split(' ')[1]) || new Date().getFullYear();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const monthIndex = monthNames.findIndex(m => projectData.monthName.includes(m));
        const firstDay = new Date(year, monthIndex, 1);
        const lastDay = new Date(year, monthIndex + 1, 0);
        const startPad = firstDay.getDay();
        const totalDays = lastDay.getDate();

        html += `
        <div class="project-calendar" style="margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 10px;">Work Calendar</div>
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
                <thead>
                    <tr>`;
        ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(d => {
            html += `<th style="padding: 4px; text-align: center; color: #64748b; font-weight: 500;">${d}</th>`;
        });
        html += `</tr></thead><tbody><tr>`;

        for (let i = 0; i < startPad; i++) {
            html += `<td style="padding: 4px;"></td>`;
        }

        let cellCount = startPad;
        for (let day = 1; day <= totalDays; day++) {
            const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const hasWork = projectData.scheduledDates[dateStr];
            const bgColor = hasWork ? projectData.projectColor : 'transparent';
            const textColor = hasWork ? '#ffffff' : '#64748b';

            html += `<td style="padding: 4px; text-align: center; background: ${bgColor}; color: ${textColor}; border-radius: 4px;">${day}</td>`;

            cellCount++;
            if (cellCount % 7 === 0 && day < totalDays) {
                html += `</tr><tr>`;
            }
        }

        const remainingCells = (7 - (cellCount % 7)) % 7;
        for (let i = 0; i < remainingCells; i++) {
            html += `<td style="padding: 4px;"></td>`;
        }

        html += `</tr></tbody></table>
            <div style="text-align: center; margin-top: 8px; font-size: 10px; color: #64748b;">
                ${scheduledDays.length} days with scheduled work
            </div>
        </div>`;
    }

    // Upcoming Tasks
    if (projectData.upcomingTasks.length > 0) {
        html += `
        <div class="project-upcoming" style="margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 10px;">Upcoming Work</div>
            <ul style="list-style: none; padding: 0; margin: 0;">`;
        projectData.upcomingTasks.slice(0, 8).forEach(task => {
            html += `<li style="padding: 6px 0; border-bottom: 1px solid #f1f5f9; color: #334155; font-size: 12px;">
                <span style="color: #d97706; margin-right: 8px;">○</span>${task.title}`;
            if (task.subtasks?.length > 0) {
                html += ` <span style="color: #94a3b8; font-size: 10px;">(${task.subtasks.length} subtasks)</span>`;
            }
            html += `</li>`;
        });
        if (projectData.upcomingTasks.length > 8) {
            html += `<li style="padding: 6px 0; color: #94a3b8; font-size: 11px;">... and ${projectData.upcomingTasks.length - 8} more</li>`;
        }
        html += `</ul></div>`;
    }

    // Directions
    if (projectData.directions) {
        html += `
        <div class="project-directions" style="margin-bottom: 20px;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 10px;">Forward-Looking Notes</div>
            <div style="background: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; padding: 12px; font-size: 12px; color: #92400e; white-space: pre-wrap;">${projectData.directions}</div>
        </div>`;
    }

    html += `</div>`;
    return html;
}

function generateTabbedHtmlReport(reportData, options = {}) {
    const genDate = new Date();
    const genDateStr = genDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const shortDate = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    const safeTitle = (item) => {
        if (item.title) return item.title;
        if (item.projectId && item.taskId) {
            const project = state.data.projects?.find(p => p.id === item.projectId);
            const task = project?.tasks?.find(t => t.id === item.taskId);
            if (task?.title) return task.title;
        }
        return 'Untitled Task';
    };

    // Get project tabs
    const projectTabs = (reportData.projectReports || []).filter(p =>
        p.completedTasks.length > 0 || p.completedSubtasks.length > 0 || p.progressUpdates.length > 0
    );

    const styles = `
        <style>
            :root, html, body {
                --color-bg: #ffffff !important;
                --color-surface: #f8fafc !important;
                --color-text: #0f172a !important;
                --color-text-secondary: #64748b !important;
                --color-border: #e2e8f0 !important;
            }

            * { box-sizing: border-box; margin: 0; padding: 0; }

            html, body {
                background-color: #ffffff !important;
                color: #0f172a !important;
            }

            body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                max-width: 800px;
                margin: 0 auto;
                padding: 40px 30px;
                line-height: 1.5;
                font-size: 12px;
            }

            .report-header {
                margin-bottom: 30px;
                padding-bottom: 20px;
                border-bottom: 2px solid #1e293b;
            }

            .report-title {
                font-size: 28px;
                font-weight: 700;
                color: #1e293b;
                text-transform: uppercase;
                letter-spacing: 2px;
                margin-bottom: 4px;
            }

            .report-tabs {
                display: flex;
                gap: 4px;
                margin-bottom: 24px;
                border-bottom: 2px solid #e2e8f0;
                flex-wrap: wrap;
            }

            .report-tab {
                padding: 10px 16px;
                font-size: 12px;
                font-weight: 500;
                color: #64748b;
                cursor: pointer;
                border-bottom: 2px solid transparent;
                margin-bottom: -2px;
                transition: all 0.15s ease;
            }

            .report-tab:hover {
                color: #1e293b;
            }

            .report-tab.active {
                color: #1e293b;
                border-bottom-color: #3b82f6;
            }

            .report-tab-panel {
                display: none;
            }

            .report-tab-panel.active {
                display: block;
            }

            .metrics-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 15px;
                margin: 25px 0;
            }

            .metric-card {
                background: #f8fafc;
                border: 1px solid #e2e8f0;
                padding: 20px;
                text-align: center;
            }

            .metric-value {
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 32px;
                font-weight: 700;
                color: #1e293b;
            }

            .metric-label {
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #64748b;
                margin-top: 8px;
            }

            .section-header {
                font-size: 14px;
                font-weight: 700;
                color: #1e293b;
                text-transform: uppercase;
                letter-spacing: 1px;
                margin: 30px 0 15px 0;
                padding-bottom: 8px;
                border-bottom: 1px solid #e2e8f0;
            }

            .ai-summary-box {
                margin: 25px 0;
                padding: 20px;
                background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
                border: 1px solid #7dd3fc;
                border-radius: 8px;
            }

            .ai-summary-box .section-header {
                color: #0369a1;
                border-bottom-color: #7dd3fc;
            }

            .standalone-section {
                margin: 20px 0;
            }

            .task-item {
                padding: 8px 0;
                border-bottom: 1px solid #f1f5f9;
                display: flex;
                flex-wrap: wrap;
                align-items: baseline;
            }

            .task-check {
                color: #16a34a;
                font-weight: 600;
                margin-right: 8px;
            }

            .task-title {
                flex: 1;
                color: #1e293b;
                font-weight: 500;
            }

            .task-date {
                font-family: 'SF Mono', 'Consolas', 'Monaco', monospace;
                font-size: 10px;
                color: #94a3b8;
                margin-left: 10px;
            }

            .project-page {
                page-break-before: always;
            }

            @media print {
                .report-tabs {
                    display: none;
                }
                .report-tab-panel {
                    display: block !important;
                }
                .project-page {
                    page-break-before: always;
                }
            }

            @media screen {
                .report-tab-panel:not(.active) {
                    display: none;
                }
            }
        </style>
    `;

    let html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Monthly Report - ${reportData.monthName}</title>
    ${styles}
</head>
<body>
    <header class="report-header">
        <div class="report-title">${reportData.monthName}</div>
        <div style="font-size: 18px; color: #64748b; margin-bottom: 8px;">Samuel Little</div>
        <div style="font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Monthly Engineering Report</div>
        <div style="font-family: monospace; font-size: 10px; color: #94a3b8; margin-top: 8px;">Generated: ${genDateStr}</div>
    </header>

    <div class="report-tabs">
        <div class="report-tab active" data-tab="overview">Overview</div>`;

    projectTabs.forEach(project => {
        html += `<div class="report-tab" data-tab="${project.projectId}" style="border-left: 3px solid ${project.projectColor};">${project.projectName}</div>`;
    });

    html += `</div>

    <!-- Overview Tab -->
    <div class="report-tab-panel active" id="tab-overview">
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-value">${reportData.taskCount}</div>
                <div class="metric-label">Tasks</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${reportData.subtaskCount || 0}</div>
                <div class="metric-label">Subtasks</div>
            </div>
            <div class="metric-card">
                <div class="metric-value">${reportData.projectCount}</div>
                <div class="metric-label">Projects</div>
            </div>
        </div>`;

    // Overall AI Summary
    if (options.includeAiSummary && options.aiSummary) {
        html += `
        <div class="ai-summary-box">
            <div class="section-header">AI-Generated Summary</div>
            <div style="font-size: 12px; line-height: 1.7; color: #334155;">${options.aiSummary.replace(/\n/g, '<br>')}</div>
        </div>`;
    }

    // Project list with quick stats
    if (projectTabs.length > 0) {
        html += `<div class="section-header">Project Activity</div>`;
        projectTabs.forEach(project => {
            const totalItems = project.completedTasks.length + project.completedSubtasks.length;
            html += `
            <div style="padding: 12px; margin-bottom: 8px; background: #f8fafc; border-left: 3px solid ${project.projectColor};">
                <div style="font-weight: 600; color: #1e293b;">${project.projectName}</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 4px;">
                    ${project.completedTasks.length} tasks, ${project.completedSubtasks.length} subtasks completed
                    ${project.upcomingTasks.length > 0 ? ` • ${project.upcomingTasks.length} upcoming` : ''}
                </div>
            </div>`;
        });
    }

    // Standalone tasks
    if (reportData.standaloneTasks && reportData.standaloneTasks.length > 0) {
        html += `<div class="section-header">Standalone Tasks</div>
        <div class="standalone-section">`;
        reportData.standaloneTasks.forEach(task => {
            const date = shortDate(task.completedAt);
            html += `<div class="task-item">
                <span class="task-check">✓</span>
                <span class="task-title">${safeTitle(task)}</span>
                <span class="task-date">${date}</span>
            </div>`;
        });
        html += `</div>`;
    }

    html += `</div>`;

    // Project Tabs
    projectTabs.forEach(projectData => {
        const projectAiSummary = options.projectAiSummaries?.[projectData.projectId] || projectAiSummaries[projectData.projectId];
        html += `<div class="report-tab-panel" id="tab-${projectData.projectId}">`;
        html += generateProjectHtmlSection(projectData, projectAiSummary, options);
        html += `</div>`;
    });

    // Tab switching script
    html += `
    <script>
        document.querySelectorAll('.report-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.report-tab-panel').forEach(p => p.classList.remove('active'));
                tab.classList.add('active');
                document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
            });
        });
    </script>
</body></html>`;

    return html;
}

// ============================================
// LINEAR EXPORT
// ============================================
// One-way snapshot export (dashboard -> Linear) for feeding into a work
// Claude session with the Linear MCP. The dashboard never reads anything
// back from Linear; matching existing issues/projects vs. creating new
// ones is left to that session's judgment, not decided here.

const LINEAR_EXPORT_HAS_RUN_KEY = 'linear_export_has_run';

const LINEAR_EXPORT_INSTRUCTIONS = [
    'This is a snapshot from my personal productivity dashboard for the date range below.',
    'Use the Linear MCP to reconcile it with Linear:',
    '- For each project in activeProjects, find a matching Linear project/team, or ask me before creating a new one.',
    '- For each task/subtask, search Linear for an existing issue first (match on title, and check the issue description for a "dash:<id>" marker from a previous export) before creating a new one.',
    '- completedInRange items should be marked Done on their Linear issue, with a comment carrying over completedAt/completionNotes/completionLinks.',
    '- scheduledInRange items are upcoming/open work with a target date - set or update the Linear due date accordingly.',
    '- openTasks under activeProjects give current backlog/in-progress context even if not scheduled or completed in this range.',
    '- When creating or updating a Linear issue for a dashboard task or subtask, add its id (the "id" field here) to the Linear issue description as "dash:<id>" so future exports can match it instead of duplicating it.',
    '- unresolvedCompleted are completed-task records whose source task could not be found in the dashboard anymore (likely deleted) - flag these to me rather than guessing.',
    'Use your judgment on milestones/labels/priority mapping; this export intentionally leaves that bespoke rather than pre-deciding it.'
].join('\n');

// Context that's true of this data every time, not just on the first export -
// the kind of thing a work Claude session wouldn't know just from the JSON shape.
const LINEAR_EXPORT_CONTEXT = [
    'Context about this data:',
    "- This is a solo research-lab workflow (wet lab / computational biology), not a software team - project names are experimental workstreams (e.g. CRISPR screens, protocol dev), and tasks are often granular bench-work to-dos rather than user stories. Don't force an epic/story template onto them if it doesn't fit.",
    "- I'm the sole assignee on everything in this export - there's no team to route work to.",
    "- priority is a casual high/medium/low I set for my own planning, not a calibrated triage signal - map it to Linear's priority field but don't over-weight it.",
    '- Tasks and completed/scheduled items with no projectId are standalone personal to-dos with no formal project home. Ask me once which Linear project/team those should land in, then remember that for future runs instead of asking every time.',
    '- completedAt is when I marked it done in the dashboard, which can lag the actual work by a day or more - treat it as approximate.',
    "- scheduledInRange dates are my planning intent for that day, not a hard commitment - if one looks stale or unrealistic by the time you're reconciling, flag it to me rather than setting it as a firm due date."
].join('\n');

// Shown only on the very first export (detected via a local flag, not repo
// state) - the Linear side has nothing stamped with dash:<id> yet, so the
// framing for this run is different: pure creation, not reconciliation.
const LINEAR_EXPORT_FIRST_RUN_NOTE = [
    "This is the first export I've sent you from this dashboard.",
    "Nothing in Linear is stamped with a dash:<id> marker yet, so don't spend time searching for matches that can't exist - this run is pure creation.",
    'Before creating anything, ask me up front which Linear project/team each activeProjects entry should map to, and where standalone (no-projectId) items should land. Once I answer, remember those mappings for future exports rather than re-asking.'
].join('\n');

function buildLinearExportInstructions(isFirstExport) {
    const parts = [LINEAR_EXPORT_INSTRUCTIONS, LINEAR_EXPORT_CONTEXT];
    if (isFirstExport) {
        parts.push(LINEAR_EXPORT_FIRST_RUN_NOTE);
    }
    return parts.join('\n\n');
}

function toLocalDateKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// --- Saved export-folder handle (File System Access API), stored in IndexedDB ---
// localStorage can't hold a FileSystemDirectoryHandle; IndexedDB can.

const EXPORT_DIR_DB_NAME = 'dashboard-fs-handles';
const EXPORT_DIR_STORE_NAME = 'handles';
const EXPORT_DIR_KEY = 'linearExportDir';

function openExportDirDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(EXPORT_DIR_DB_NAME, 1);
        req.onupgradeneeded = () => {
            req.result.createObjectStore(EXPORT_DIR_STORE_NAME);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

async function getSavedExportDirHandle() {
    if (!window.indexedDB) return null;
    try {
        const db = await openExportDirDB();
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(EXPORT_DIR_STORE_NAME, 'readonly');
            const req = tx.objectStore(EXPORT_DIR_STORE_NAME).get(EXPORT_DIR_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
    } catch (err) {
        console.error('Could not read saved export folder:', err);
        return null;
    }
}

async function setSavedExportDirHandle(handle) {
    const db = await openExportDirDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(EXPORT_DIR_STORE_NAME, 'readwrite');
        tx.objectStore(EXPORT_DIR_STORE_NAME).put(handle, EXPORT_DIR_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function clearSavedExportDirHandle() {
    const db = await openExportDirDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(EXPORT_DIR_STORE_NAME, 'readwrite');
        tx.objectStore(EXPORT_DIR_STORE_NAME).delete(EXPORT_DIR_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

async function refreshLinearExportFolderLabel() {
    const handle = await getSavedExportDirHandle();
    if (handle) {
        elements.linearExportFolderLabel.textContent = handle.name;
        elements.linearExportClearFolderBtn?.classList.remove('hidden');
    } else {
        elements.linearExportFolderLabel.textContent = 'Downloads (default)';
        elements.linearExportClearFolderBtn?.classList.add('hidden');
    }
}

async function chooseLinearExportFolder() {
    if (!window.showDirectoryPicker) {
        showToast("This browser can't remember a folder - exports will go to Downloads", 'info');
        return;
    }
    try {
        const handle = await window.showDirectoryPicker();
        await setSavedExportDirHandle(handle);
        await refreshLinearExportFolderLabel();
        showToast('Export folder set', 'success');
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error('Folder selection failed:', err);
            showToast('Could not set export folder', 'error');
        }
    }
}

async function clearLinearExportFolder() {
    await clearSavedExportDirHandle();
    await refreshLinearExportFolderLabel();
    showToast('Export folder cleared - exports will go to Downloads', 'info');
}

function openLinearExportModal() {
    closeAllModals();
    elements.linearExportModal.classList.remove('hidden');

    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 7);
    const end = new Date(today);
    end.setDate(end.getDate() + 14);

    elements.linearExportStart.value = toLocalDateKey(start);
    elements.linearExportEnd.value = toLocalDateKey(end);

    refreshLinearExportFolderLabel();
}

// Resolves a completedTasks record to a title/project name. Records saved
// directly from a project task already carry a title; records saved as
// bare {projectId, taskId, subtaskId} references need a lookup against
// the live project data (see [[fix-github-sync]] note on completedTasks
// shape variance).
function resolveCompletedItemInfo(item) {
    const project = item.projectId ? state.data.projects?.find(p => p.id === item.projectId) : null;
    const task = project ? project.tasks?.find(t => t.id === item.taskId) : null;
    const subtask = (task && item.subtaskId) ? task.subtasks?.find(s => s.id === item.subtaskId) : null;

    const title = item.title || subtask?.title || task?.title || null;
    return {
        title,
        projectName: project?.name || null,
        parentTaskTitle: (item.subtaskId && task) ? task.title : null,
        resolved: !!title
    };
}

function getScheduledItemsInRange(startDate, endDate) {
    const results = [];

    // Merge live scheduledItems with any loaded archive years in range -
    // scheduledItems is one of the keys archiveOldData() sweeps out of
    // state.data once a date is >90 days old, so an old date only being
    // readable from state.archiveCache is the normal case, not an edge case.
    const entries = Object.entries(state.data.scheduledItems || {});
    for (let y = startDate.getFullYear(); y <= endDate.getFullYear(); y++) {
        entries.push(...Object.entries(state.archiveCache[y]?.scheduledItems || {}));
    }

    entries.forEach(([dateStr, items]) => {
        const d = getDateFromString(dateStr);
        if (d < startDate || d > endDate) return;

        items.forEach(item => {
            const project = state.data.projects?.find(p => p.id === item.projectId);
            const task = project?.tasks?.find(t => t.id === item.taskId);
            const subtask = (task && item.subtaskId) ? task.subtasks?.find(s => s.id === item.subtaskId) : null;
            const completed = subtask ? subtask.completed : task?.completed;
            if (completed) return; // shows up in completedInRange instead

            results.push({
                scheduledDate: dateStr,
                time: item.time || null,
                projectId: item.projectId || null,
                projectName: project?.name || null,
                taskId: item.taskId || null,
                taskTitle: task?.title || null,
                subtaskId: item.subtaskId || null,
                subtaskTitle: subtask?.title || null,
                priority: subtask?.priority || task?.priority || null
            });
        });
    });

    results.sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
    return results;
}

function getActiveProjectsSnapshot() {
    return (state.data.projects || [])
        .filter(p => !p.archived)
        .map(p => ({
            id: p.id,
            name: p.name,
            description: p.description || '',
            color: p.color || null,
            openTasks: (p.tasks || [])
                .filter(t => !t.completed)
                .map(t => ({
                    id: t.id,
                    title: t.title,
                    description: t.description || '',
                    priority: t.priority || null,
                    createdAt: t.createdAt || null,
                    openSubtasks: (t.subtasks || [])
                        .filter(s => !s.completed)
                        .map(s => ({ id: s.id, title: s.title, priority: s.priority || null }))
                }))
        }));
}

function gatherLinearExportData(startDate, endDate, isFirstExport) {
    const completedRaw = getAllCompletedTasksInRange(startDate, endDate);
    const completedInRange = [];
    const unresolvedCompleted = [];

    completedRaw.forEach(item => {
        const info = resolveCompletedItemInfo(item);
        const entry = {
            id: item.subtaskId || item.taskId || item.id || null,
            projectId: item.projectId || null,
            projectName: info.projectName,
            taskId: item.taskId || null,
            subtaskId: item.subtaskId || null,
            title: info.title,
            parentTaskTitle: info.parentTaskTitle,
            completedAt: item.completedAt,
            completionNotes: item.completionNotes || '',
            completionLinks: item.completionLinks || ''
        };
        if (info.resolved) {
            completedInRange.push(entry);
        } else {
            unresolvedCompleted.push(entry);
        }
    });

    completedInRange.sort((a, b) => a.completedAt.localeCompare(b.completedAt));

    return {
        generatedAt: new Date().toISOString(),
        range: {
            start: toLocalDateKey(startDate),
            end: toLocalDateKey(endDate)
        },
        instructions: buildLinearExportInstructions(isFirstExport),
        activeProjects: getActiveProjectsSnapshot(),
        completedInRange,
        unresolvedCompleted,
        scheduledInRange: getScheduledItemsInRange(startDate, endDate),
        progressUpdatesInRange: getProgressUpdatesForMonth(startDate, endDate)
    };
}

// Writes straight into the saved folder when the browser supports the File
// System Access API and permission is (or can be) granted; otherwise falls
// back to a normal browser download. Returns 'folder', 'download', or null.
async function writeLinearExportFile(filename, content) {
    const dirHandle = await getSavedExportDirHandle();
    if (dirHandle) {
        try {
            let permission = await dirHandle.queryPermission({ mode: 'readwrite' });
            if (permission !== 'granted') {
                permission = await dirHandle.requestPermission({ mode: 'readwrite' });
            }
            if (permission === 'granted') {
                const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(content);
                await writable.close();
                return 'folder';
            }
        } catch (err) {
            console.error('Writing to saved export folder failed, falling back to download:', err);
        }
    }

    try {
        const blob = new Blob([content], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        return 'download';
    } catch (err) {
        console.error('Download fallback failed:', err);
        return null;
    }
}

async function exportLinearData(e) {
    e.preventDefault();

    const startStr = elements.linearExportStart.value;
    const endStr = elements.linearExportEnd.value;
    if (!startStr || !endStr) {
        showToast('Please select a start and end date', 'error');
        return;
    }

    const startDate = getDateFromString(startStr);
    const endDate = getDateFromString(endStr);
    endDate.setHours(23, 59, 59, 999);

    if (startDate > endDate) {
        showToast('Start date must be before end date', 'error');
        return;
    }

    await ensureYearsLoadedForRange(startDate.getFullYear(), endDate.getFullYear());
    const isFirstExport = !localStorage.getItem(LINEAR_EXPORT_HAS_RUN_KEY);
    const data = gatherLinearExportData(startDate, endDate, isFirstExport);
    const content = JSON.stringify(data, null, 2);
    const filename = `linear-export-${toLocalDateKey(startDate)}_to_${toLocalDateKey(endDate)}.json`;

    const result = await writeLinearExportFile(filename, content);

    closeAllModals();
    if (result === 'folder' || result === 'download') {
        // Only mark first-export done once a write actually succeeded, so a
        // failed attempt doesn't silently lose the first-run instructions.
        localStorage.setItem(LINEAR_EXPORT_HAS_RUN_KEY, 'true');
    }
    if (result === 'folder') {
        showToast(`Exported to ${filename}`, 'success');
    } else if (result === 'download') {
        showToast('Exported to Downloads', 'success');
    } else {
        showToast('Export failed', 'error');
    }
}

async function exportReport(e) {
    e.preventDefault();

    const monthStr = elements.exportMonth.value;
    const format = elements.exportFormat.value;
    const [year, month] = monthStr.split('-').map(Number);

    const useTabbedFormat = elements.exportUseTabbedFormat?.checked ?? true;
    const includeProjectAiSummaries = elements.exportIncludeProjectAiSummaries?.checked ?? true;

    const options = {
        includeSubtasks: elements.exportIncludeSubtasks?.checked ?? true,
        includeDailyAppendix: elements.exportIncludeDailyAppendix?.checked ?? true,
        includeIncomplete: elements.exportIncludeIncomplete?.checked ?? false,
        includePlanned: elements.exportIncludePlanned?.checked ?? false,
        includeAiSummary: elements.exportIncludeAiSummary?.checked && currentAiSummary,
        useTabbedFormat,
        includeProjectAiSummaries
    };

    // Add AI summary to options if available
    if (options.includeAiSummary) {
        options.aiSummary = currentAiSummary;
    }

    // Add project AI summaries if available
    if (includeProjectAiSummaries && Object.keys(projectAiSummaries).length > 0) {
        options.projectAiSummaries = { ...projectAiSummaries };
    }

    await ensureYearsLoadedForRange(year, year);
    const reportData = gatherMonthlyReportData(year, month, options);

    // Handle PDF export separately
    if (format === 'pdf') {
        const htmlContent = useTabbedFormat
            ? generateTabbedHtmlReport(reportData, options)
            : generateHtmlReport(reportData, options);
        generatePdfReport(htmlContent, monthStr);
        return;
    }

    let content = '';
    let extension = '';
    let mimeType = 'text/plain';

    if (format === 'markdown') {
        content = useTabbedFormat
            ? generateTabbedMarkdownReport(reportData, options)
            : generateMarkdownReport(reportData, options);
        extension = 'md';
    } else if (format === 'html') {
        content = useTabbedFormat
            ? generateTabbedHtmlReport(reportData, options)
            : generateHtmlReport(reportData, options);
        extension = 'html';
        mimeType = 'text/html';
    } else if (format === 'json') {
        // Include AI summaries in JSON export
        if (options.includeAiSummary) {
            reportData.aiSummary = currentAiSummary;
        }
        if (options.includeProjectAiSummaries) {
            reportData.projectAiSummaries = projectAiSummaries;
        }
        content = JSON.stringify(reportData, null, 2);
        extension = 'json';
        mimeType = 'application/json';
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly-report-${monthStr}.${extension}`;
    a.click();
    URL.revokeObjectURL(url);

    closeAllModals();
    showToast('Report exported', 'success');
}

function generatePdfReport(htmlContent, monthStr) {
    closeAllModals();

    // Open report in new tab - user can use browser's Print > Save as PDF
    // This gives exact WYSIWYG output with proper formatting
    const newWindow = window.open('', '_blank');
    if (newWindow) {
        newWindow.document.write(htmlContent);
        newWindow.document.close();
        showToast('Report opened - use Ctrl+P to save as PDF', 'info');
    } else {
        // Fallback: download as HTML if popup blocked
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `monthly-report-${monthStr}.html`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Popup blocked - downloaded as HTML instead', 'warning');
    }
}

// ============================================
// DAY PDF EXPORT
// ============================================

function exportDayAsPdf(date) {
    const tasks = getTasksForDate(date, true);
    const completedTasks = tasks.filter(t => t.completedOnDay || t.completed);
    const incompleteTasks = tasks.filter(t => !(t.completedOnDay || t.completed));
    const dateSrc = getDataForDate(date);
    const dailyNotes = dateSrc.dailyNotes?.[date] || '';
    const summaryObj = dateSrc.dailySummaries?.[date];
    const dateLabel = formatDate(date);

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    function taskRow(t) {
        const projectTag = t.projectName ? `<span style="font-size:11px;color:#6b7280;margin-left:6px;">[${escapeHtml(t.projectName)}]</span>` : '';
        const notes = t.completionNotes ? `<div style="font-size:12px;color:#6b7280;margin-top:2px;padding-left:16px;">Notes: ${escapeHtml(t.completionNotes)}</div>` : '';
        let subtasksHtml = '';
        if (!t.isSubtask && !t.isStandalone && t.subtasks?.length) {
            const completedSubs = t.subtasks.filter(st => {
                const schedRef = getDataForDate(date).scheduledItems?.[date]?.find(
                    r => r.projectId === t.projectId && r.taskId === t.id && r.subtaskId === st.id
                );
                return schedRef?.completedOnDay || st.completed;
            });
            if (completedSubs.length) {
                subtasksHtml = completedSubs.map(st =>
                    `<div style="font-size:12px;color:#374151;padding-left:24px;margin-top:2px;">&#8627; ${escapeHtml(st.title)}</div>`
                ).join('');
            }
        }
        return `<div style="margin-bottom:8px;">
            <div style="display:flex;align-items:baseline;gap:4px;">
                <span style="color:#10b981;font-weight:600;">&#10003;</span>
                <span>${escapeHtml(t.title)}</span>${projectTag}
            </div>${notes}${subtasksHtml}
        </div>`;
    }

    let html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>Daily Summary — ${dateLabel}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 720px; margin: 40px auto; padding: 0 24px; color: #111827; line-height: 1.6; }
        h1 { font-size: 26px; font-weight: 700; margin-bottom: 4px; }
        .date { color: #6b7280; font-size: 14px; margin-bottom: 32px; }
        h2 { font-size: 15px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px; margin-top: 28px; margin-bottom: 14px; }
        .summary-text { font-size: 14px; white-space: pre-wrap; line-height: 1.7; color: #1f2937; }
        .reflections-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .reflection-box { background: #f9fafb; border-radius: 6px; padding: 12px; }
        .reflection-label { font-size: 11px; font-weight: 600; text-transform: uppercase; color: #9ca3af; margin-bottom: 4px; }
        .reflection-val { font-size: 13px; color: #374151; }
        .notes-text { font-size: 14px; white-space: pre-wrap; color: #374151; }
        @media print { body { margin: 20px; } }
    </style></head><body>
    <h1>Daily Summary</h1>
    <div class="date">${dateLabel}</div>`;

    if (summaryObj?.summary) {
        html += `<h2>Summary</h2><div class="summary-text">${escapeHtml(summaryObj.summary)}</div>`;
    }

    if (completedTasks.length) {
        html += `<h2>Completed (${completedTasks.length})</h2>`;
        completedTasks.forEach(t => { html += taskRow(t); });
    }

    if (incompleteTasks.length) {
        html += `<h2>Incomplete</h2>`;
        incompleteTasks.forEach(t => {
            html += `<div style="margin-bottom:6px;color:#6b7280;">&#9675; ${escapeHtml(t.title)}${t.projectName ? ` [${escapeHtml(t.projectName)}]` : ''}</div>`;
        });
    }

    if (dailyNotes) {
        html += `<h2>Daily Notes</h2><div class="notes-text">${escapeHtml(dailyNotes)}</div>`;
    }

    const r = summaryObj?.reflections;
    if (r && Object.values(r).some(v => v)) {
        html += `<h2>Reflections</h2><div class="reflections-grid">`;
        if (r.accomplishments) html += `<div class="reflection-box"><div class="reflection-label">Accomplishments</div><div class="reflection-val">${escapeHtml(r.accomplishments)}</div></div>`;
        if (r.effort) html += `<div class="reflection-box"><div class="reflection-label">More effort than expected</div><div class="reflection-val">${escapeHtml(r.effort)}</div></div>`;
        if (r.learned) html += `<div class="reflection-box"><div class="reflection-label">Learned / Decided / Unblocked</div><div class="reflection-val">${escapeHtml(r.learned)}</div></div>`;
        if (r.carryForward) html += `<div class="reflection-box"><div class="reflection-label">Carry Forward</div><div class="reflection-val">${escapeHtml(r.carryForward)}</div></div>`;
        html += `</div>`;
    }

    html += `</body></html>`;

    const win = window.open('', '_blank');
    if (win) {
        win.document.write(html);
        win.document.close();
        showToast('Opened — use Ctrl+P to save as PDF', 'info');
    } else {
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `daily-summary-${date}.html`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Popup blocked — downloaded as HTML', 'warning');
    }
}

// ============================================
// WEEKLY SUMMARY
// ============================================

let weeklyCurrentKey = null; // week start date string

function getWeekKeyForCurrentView() {
    // Returns the Sunday start date string for whichever week is visible
    if (state.calendarViewMode === 'week' && state.weekStartDate) {
        return getLocalDateString(state.weekStartDate);
    }
    // For month view, use the week containing today (or the calendar month's start)
    return getLocalDateString(getWeekStart(state.calendarDate));
}

async function openWeeklySummaryModal() {
    const apiKey = localStorage.getItem('anthropic_api_key');
    weeklyCurrentKey = getWeekKeyForCurrentView();
    await ensureYearLoaded(parseInt(weeklyCurrentKey.substring(0, 4)));
    const weekDates = getWeekDates(new Date(weeklyCurrentKey));

    const startLabel = formatDate(weekDates[0]);
    const endLabel = formatDate(weekDates[6]);
    elements.weeklySummaryModalTitle.textContent = `Weekly Summary — ${startLabel} to ${endLabel}`;

    if (!apiKey) {
        showWeeklyStep('no-key');
        elements.weeklySummaryModal.classList.remove('hidden');
        return;
    }

    // Build confirm overview: show which days have summaries + task counts
    const overviewRows = weekDates.map(d => {
        const tasks = getTasksForDate(d, true);
        const done = tasks.filter(t => t.completedOnDay || t.completed).length;
        const hasSummary = !!getDataForDate(d).dailySummaries?.[d]?.summary;
        const dayName = new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        return `<div class="weekly-overview-row">
            <span class="weekly-overview-day">${dayName}</span>
            <span class="weekly-overview-count">${done} task${done !== 1 ? 's' : ''} completed</span>
            ${hasSummary ? '<span class="weekly-overview-badge">has daily summary</span>' : ''}
        </div>`;
    });

    const existingSummary = getWeeklySummaryEntry(weeklyCurrentKey)?.summary;
    elements.weeklyConfirmOverview.innerHTML = `
        <p class="eod-step-intro">The weekly summary will use all task data, daily summaries, and reflection notes for this week.</p>
        <div class="weekly-overview-list">${overviewRows.join('')}</div>
        ${existingSummary ? '<p class="weekly-existing-note">A summary already exists for this week — generating will replace it.</p>' : ''}
    `;

    // If existing summary, show it in result step directly
    if (existingSummary) {
        elements.weeklySummaryText.value = existingSummary;
    }

    showWeeklyStep('confirm');
    elements.weeklySummaryModal.classList.remove('hidden');
}

function showWeeklyStep(step) {
    elements.weeklyStepConfirm.classList.add('hidden');
    elements.weeklyStepGenerating.classList.add('hidden');
    elements.weeklyStepResult.classList.add('hidden');
    elements.weeklyStepNoKey.classList.add('hidden');

    if (step === 'confirm') elements.weeklyStepConfirm.classList.remove('hidden');
    else if (step === 'generating') elements.weeklyStepGenerating.classList.remove('hidden');
    else if (step === 'result') elements.weeklyStepResult.classList.remove('hidden');
    else if (step === 'no-key') elements.weeklyStepNoKey.classList.remove('hidden');
}

function gatherWeekData(weekDates) {
    const days = weekDates.map(date => {
        const tasks = getTasksForDate(date, true);
        const completedTasks = tasks.filter(t => t.completedOnDay || t.completed);
        const incompleteTasks = tasks.filter(t => !(t.completedOnDay || t.completed));

        const taskDetails = completedTasks.map(t => {
            const detail = { title: t.title, isSubtask: !!t.isSubtask };
            if (t.projectName) detail.project = t.projectName;
            if (t.completionNotes) detail.notes = t.completionNotes;
            if (t.description) detail.description = t.description;
            if (!t.isSubtask && !t.isStandalone && t.subtasks?.length) {
                detail.completedSubtasks = t.subtasks
                    .filter(st => {
                        const ref = getDataForDate(date).scheduledItems?.[date]?.find(
                            r => r.projectId === t.projectId && r.taskId === t.id && r.subtaskId === st.id
                        );
                        return ref?.completedOnDay || st.completed;
                    })
                    .map(st => st.title);
            }
            return detail;
        });

        const progressUpdates = [];
        (state.data.projects || []).forEach(proj => {
            (proj.progressUpdates || []).forEach(upd => {
                if (upd.date?.startsWith(date)) {
                    progressUpdates.push({ project: proj.name, text: upd.text });
                }
            });
        });

        return {
            date,
            taskDetails,
            incompleteTasks: incompleteTasks.map(t => ({ title: t.title, project: t.projectName })),
            progressUpdates,
            dailyNotes: getDataForDate(date).dailyNotes?.[date] || '',
            dailySummary: getDataForDate(date).dailySummaries?.[date]?.summary || '',
            reflections: getDataForDate(date).dailySummaries?.[date]?.reflections || {}
        };
    });

    const totalCompleted = days.reduce((sum, d) => sum + d.taskDetails.length, 0);
    const weekStart = weekDates[0];
    const weekEnd = weekDates[6];

    return { days, totalCompleted, weekStart, weekEnd };
}

function buildWeeklyPrompt(weekData) {
    const startLabel = formatDate(weekData.weekStart);
    const endLabel = formatDate(weekData.weekEnd);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    let prompt = `You are helping someone write a thorough weekly summary for the week of ${startLabel} to ${endLabel}.\n\n`;
    prompt += `Total tasks completed this week: ${weekData.totalCompleted}\n\n`;

    weekData.days.forEach(day => {
        const d = new Date(day.date);
        const dayName = dayNames[d.getDay()];
        const dateLabel = formatDate(day.date);
        const hasActivity = day.taskDetails.length > 0 || day.progressUpdates.length > 0 || day.dailyNotes || day.dailySummary;

        if (!hasActivity) return;

        prompt += `## ${dayName}, ${dateLabel}\n`;

        if (day.taskDetails.length > 0) {
            prompt += `### Completed Tasks\n`;
            day.taskDetails.forEach(t => {
                const projectTag = t.project ? ` [${t.project}]` : '';
                prompt += `- ${t.title}${projectTag}\n`;
                if (t.notes) prompt += `  Completion notes: ${t.notes}\n`;
                if (t.description) prompt += `  Description: ${t.description}\n`;
                if (t.completedSubtasks?.length) {
                    t.completedSubtasks.forEach(st => { prompt += `  - Subtask: ${st}\n`; });
                }
            });
        }

        if (day.incompleteTasks.length > 0) {
            prompt += `### Incomplete\n`;
            day.incompleteTasks.forEach(t => {
                prompt += `- ${t.title}${t.project ? ` [${t.project}]` : ''}\n`;
            });
        }

        if (day.progressUpdates.length > 0) {
            prompt += `### Project Progress\n`;
            day.progressUpdates.forEach(u => { prompt += `- [${u.project}] ${u.text}\n`; });
        }

        if (day.dailyNotes) {
            prompt += `### Daily Notes\n${day.dailyNotes}\n`;
        }

        const r = day.reflections;
        const hasReflections = r && Object.values(r).some(v => v?.trim());
        if (day.dailySummary) {
            prompt += `### End-of-Day Summary\n${day.dailySummary}\n`;
        } else if (hasReflections) {
            prompt += `### Reflections\n`;
            if (r.accomplishments) prompt += `Accomplishments: ${r.accomplishments}\n`;
            if (r.effort) prompt += `More effort than expected: ${r.effort}\n`;
            if (r.learned) prompt += `Learned / decided / unblocked: ${r.learned}\n`;
            if (r.carryForward) prompt += `Carry forward: ${r.carryForward}\n`;
        }

        prompt += '\n';
    });

    prompt += `---\n`;
    prompt += `Write a thorough but well-structured weekly summary. Include:\n\n`;
    prompt += `1. **Week Overview** — 3-5 sentence paragraph covering the overall shape of the week, major themes, and pace\n`;
    prompt += `2. **Completed Work** — a detailed breakdown of all completed tasks and subtasks, organized by project or theme (not by day). Be specific and name the actual tasks. Include all subtasks. This section should be comprehensive.\n`;
    prompt += `3. **Recurring Themes & Patterns** — pull out cross-day themes from the reflections and notes (what was consistently hard, what momentum built, key decisions or insights)\n`;
    prompt += `4. **Carry Forward** — concrete items to bring into next week, pulled from incomplete tasks and reflection notes\n\n`;
    prompt += `Rules:\n`;
    prompt += `- Grounded entirely in the data above — no invented content\n`;
    prompt += `- Professional but natural tone\n`;
    prompt += `- Specific and concrete — use real task names\n`;
    prompt += `- Plain text only, no markdown headers (use plain section labels if needed)\n`;
    prompt += `- This will be saved and may be reviewed later, so it should be genuinely useful\n`;

    return prompt;
}

async function runWeeklySummaryGenerate() {
    const apiKey = localStorage.getItem('anthropic_api_key');
    if (!apiKey) {
        showToast('Please configure your Anthropic API key first', 'error');
        return;
    }

    showWeeklyStep('generating');

    try {
        const weekDates = getWeekDates(new Date(weeklyCurrentKey));
        const weekData = gatherWeekData(weekDates);
        const prompt = buildWeeklyPrompt(weekData);
        const summary = await callClaudeApi(apiKey, prompt);

        elements.weeklySummaryText.value = summary;
        showWeeklyStep('result');
    } catch (error) {
        console.error('Weekly summary error:', error);
        showToast(error.message || 'Failed to generate weekly summary', 'error');
        showWeeklyStep('confirm');
    }
}

async function saveWeeklySummary() {
    const summary = elements.weeklySummaryText.value.trim();
    if (!summary) {
        showToast('Summary is empty', 'error');
        return;
    }

    if (!state.data.weeklySummaries) state.data.weeklySummaries = {};
    await ensureYearLoaded(parseInt(weeklyCurrentKey.substring(0, 4)));
    const existing = getWeeklySummaryEntry(weeklyCurrentKey) || {};
    state.data.weeklySummaries[weeklyCurrentKey] = {
        summary,
        weekStart: weeklyCurrentKey,
        generatedAt: existing.generatedAt || new Date().toISOString(),
        editedAt: new Date().toISOString()
    };

    const saveOk = await saveData();
    closeAllModals();
    if (saveOk) showToast('Weekly summary saved', 'success');
}

function exportWeeklySummaryAsPdf() {
    const summary = elements.weeklySummaryText.value.trim();
    const weekDates = getWeekDates(new Date(weeklyCurrentKey));
    const weekData = gatherWeekData(weekDates);
    const startLabel = formatDate(weekData.weekStart);
    const endLabel = formatDate(weekData.weekEnd);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    let html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>Weekly Summary — ${startLabel} to ${endLabel}</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 740px; margin: 40px auto; padding: 0 24px; color: #111827; line-height: 1.7; }
        h1 { font-size: 26px; font-weight: 700; margin-bottom: 4px; }
        .subtitle { color: #6b7280; font-size: 14px; margin-bottom: 32px; }
        h2 { font-size: 15px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px; margin-top: 32px; margin-bottom: 14px; }
        h3 { font-size: 13px; font-weight: 600; color: #374151; margin: 16px 0 8px; }
        .summary-text { font-size: 14px; white-space: pre-wrap; color: #1f2937; }
        .day-block { margin-bottom: 24px; border-left: 3px solid #e5e7eb; padding-left: 16px; }
        .day-label { font-size: 14px; font-weight: 600; color: #374151; margin-bottom: 8px; }
        .task-row { font-size: 13px; margin-bottom: 4px; }
        .task-project { font-size: 11px; color: #9ca3af; margin-left: 4px; }
        .subtask { font-size: 12px; color: #6b7280; padding-left: 20px; }
        .notes-text { font-size: 13px; white-space: pre-wrap; color: #6b7280; }
        .reflection-row { font-size: 13px; color: #374151; margin-bottom: 4px; }
        .reflection-label { font-weight: 600; }
        @media print { body { margin: 20px; } }
    </style></head><body>
    <h1>Weekly Summary</h1>
    <div class="subtitle">${startLabel} &ndash; ${endLabel} &nbsp;&middot;&nbsp; ${weekData.totalCompleted} tasks completed</div>`;

    if (summary) {
        html += `<h2>Summary</h2><div class="summary-text">${escapeHtml(summary)}</div>`;
    }

    html += `<h2>Day-by-Day Breakdown</h2>`;
    weekData.days.forEach(day => {
        const d = new Date(day.date);
        const dayName = dayNames[d.getDay()];
        const hasActivity = day.taskDetails.length > 0 || day.progressUpdates.length > 0 || day.dailyNotes;
        if (!hasActivity) return;

        html += `<div class="day-block"><div class="day-label">${dayName}, ${formatDate(day.date)}</div>`;

        if (day.taskDetails.length) {
            html += `<h3>Completed (${day.taskDetails.length})</h3>`;
            day.taskDetails.forEach(t => {
                const projectTag = t.project ? `<span class="task-project">[${escapeHtml(t.project)}]</span>` : '';
                html += `<div class="task-row">&#10003; ${escapeHtml(t.title)}${projectTag}</div>`;
                if (t.notes) html += `<div class="subtask">Notes: ${escapeHtml(t.notes)}</div>`;
                (t.completedSubtasks || []).forEach(st => {
                    html += `<div class="subtask">&#8627; ${escapeHtml(st)}</div>`;
                });
            });
        }

        if (day.progressUpdates.length) {
            html += `<h3>Progress Updates</h3>`;
            day.progressUpdates.forEach(u => {
                html += `<div class="task-row">[${escapeHtml(u.project)}] ${escapeHtml(u.text)}</div>`;
            });
        }

        if (day.dailyNotes) {
            html += `<h3>Notes</h3><div class="notes-text">${escapeHtml(day.dailyNotes)}</div>`;
        }

        const r = day.reflections;
        const hasReflections = r && Object.values(r).some(v => v?.trim());
        if (hasReflections) {
            html += `<h3>Reflections</h3>`;
            if (r.accomplishments) html += `<div class="reflection-row"><span class="reflection-label">Accomplishments:</span> ${escapeHtml(r.accomplishments)}</div>`;
            if (r.effort) html += `<div class="reflection-row"><span class="reflection-label">More effort than expected:</span> ${escapeHtml(r.effort)}</div>`;
            if (r.learned) html += `<div class="reflection-row"><span class="reflection-label">Learned / Decided:</span> ${escapeHtml(r.learned)}</div>`;
            if (r.carryForward) html += `<div class="reflection-row"><span class="reflection-label">Carry forward:</span> ${escapeHtml(r.carryForward)}</div>`;
        }

        html += `</div>`;
    });

    html += `</body></html>`;

    const win = window.open('', '_blank');
    if (win) {
        win.document.write(html);
        win.document.close();
        showToast('Opened — use Ctrl+P to save as PDF', 'info');
    } else {
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `weekly-summary-${weeklyCurrentKey}.html`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Popup blocked — downloaded as HTML', 'warning');
    }
}

// ============================================
// END OF DAY SUMMARY
// ============================================

let eodCurrentDate = null;

function openEodSummaryModal(date) {
    const apiKey = localStorage.getItem('anthropic_api_key');
    eodCurrentDate = date;

    // Update modal title with date
    elements.eodSummaryModalTitle.textContent = `End of Day Summary — ${formatDate(date)}`;

    // Clear reflection fields
    elements.eodAccomplishments.value = '';
    elements.eodEffort.value = '';
    elements.eodLearned.value = '';
    elements.eodCarryForward.value = '';

    // Pre-fill from existing saved reflections if available
    const existing = getDataForDate(date).dailySummaries?.[date];
    if (existing?.reflections) {
        elements.eodAccomplishments.value = existing.reflections.accomplishments || '';
        elements.eodEffort.value = existing.reflections.effort || '';
        elements.eodLearned.value = existing.reflections.learned || '';
        elements.eodCarryForward.value = existing.reflections.carryForward || '';
    }

    if (!apiKey) {
        showEodStep('no-key');
    } else if (existing?.summary) {
        // Show existing summary in result step for easy re-editing
        elements.eodSummaryText.value = existing.summary;
        showEodStep('result');
    } else {
        showEodStep('reflect');
    }

    elements.eodSummaryModal.classList.remove('hidden');
}

function showEodStep(step) {
    elements.eodStepReflect.classList.add('hidden');
    elements.eodStepGenerating.classList.add('hidden');
    elements.eodStepResult.classList.add('hidden');
    elements.eodStepNoKey.classList.add('hidden');

    if (step === 'reflect') elements.eodStepReflect.classList.remove('hidden');
    else if (step === 'generating') elements.eodStepGenerating.classList.remove('hidden');
    else if (step === 'result') elements.eodStepResult.classList.remove('hidden');
    else if (step === 'no-key') elements.eodStepNoKey.classList.remove('hidden');
}

function gatherDayContext(date) {
    const tasks = getTasksForDate(date, true);
    const completedTasks = tasks.filter(t => t.completedOnDay || t.completed);

    const taskDetails = completedTasks.map(t => {
        const detail = { title: t.title, isSubtask: t.isSubtask || false };
        if (t.projectName) detail.project = t.projectName;
        if (t.completionNotes) detail.notes = t.completionNotes;
        if (t.description) detail.description = t.description;

        // Collect completed subtasks for this task
        if (!t.isSubtask && !t.isStandalone && t.subtasks?.length) {
            detail.completedSubtasks = t.subtasks
                .filter(st => {
                    // Check if subtask was completed on this specific day
                    const schedRef = getDataForDate(date).scheduledItems?.[date]?.find(
                        r => r.projectId === t.projectId && r.taskId === t.id && r.subtaskId === st.id
                    );
                    return schedRef?.completedOnDay || st.completed;
                })
                .map(st => st.title);
        }
        return detail;
    });

    // Progress updates from this day
    const progressUpdates = [];
    (state.data.projects || []).forEach(proj => {
        (proj.progressUpdates || []).forEach(upd => {
            if (upd.date && upd.date.startsWith(date)) {
                progressUpdates.push({ project: proj.name, text: upd.text });
            }
        });
    });

    const dailyNotes = getDataForDate(date).dailyNotes?.[date] || '';
    const incompleteTasks = tasks.filter(t => !(t.completedOnDay || t.completed));

    return { date, taskDetails, progressUpdates, dailyNotes, incompleteTasks };
}

function buildEodPrompt(context, reflections) {
    const dateFormatted = formatDate(context.date);
    let prompt = `You are helping someone write a concise end-of-day summary for ${dateFormatted}.\n\n`;

    prompt += `## Completed Work\n`;
    if (context.taskDetails.length === 0) {
        prompt += `No tasks were recorded as completed.\n`;
    } else {
        context.taskDetails.forEach(t => {
            const prefix = t.isSubtask ? '  - [subtask]' : '-';
            const projectTag = t.project ? ` [${t.project}]` : '';
            prompt += `${prefix} ${t.title}${projectTag}\n`;
            if (t.notes) prompt += `  Notes: ${t.notes}\n`;
            if (t.description) prompt += `  Description: ${t.description}\n`;
            if (t.completedSubtasks?.length) {
                t.completedSubtasks.forEach(st => { prompt += `    - ${st}\n`; });
            }
        });
    }

    if (context.progressUpdates.length > 0) {
        prompt += `\n## Project Progress Updates\n`;
        context.progressUpdates.forEach(u => {
            prompt += `- [${u.project}] ${u.text}\n`;
        });
    }

    if (context.dailyNotes) {
        prompt += `\n## Daily Notes\n${context.dailyNotes}\n`;
    }

    if (context.incompleteTasks.length > 0) {
        prompt += `\n## Incomplete / Carry-Forward\n`;
        context.incompleteTasks.forEach(t => {
            prompt += `- ${t.title}${t.projectName ? ` [${t.projectName}]` : ''}\n`;
        });
    }

    const hasReflections = reflections && Object.values(reflections).some(v => v.trim());
    if (hasReflections) {
        prompt += `\n## Reflection Notes\n`;
        if (reflections.accomplishments) prompt += `Biggest accomplishments: ${reflections.accomplishments}\n`;
        if (reflections.effort) prompt += `Took more effort than expected: ${reflections.effort}\n`;
        if (reflections.learned) prompt += `Learned / decided / unblocked: ${reflections.learned}\n`;
        if (reflections.carryForward) prompt += `Carry forward: ${reflections.carryForward}\n`;
    }

    prompt += `\n---\n`;
    prompt += `Write a concise daily summary with this structure:\n`;
    prompt += `1. A short overview paragraph (2-4 sentences) summarizing the day\n`;
    prompt += `2. A bullet list of main accomplishments (be specific, use task names)\n`;
    prompt += `3. A short "Carry Forward" section only if there are meaningful items to note\n\n`;
    prompt += `Rules:\n`;
    prompt += `- Grounded in the actual completed work listed above\n`;
    prompt += `- Concise and concrete — no filler phrases\n`;
    prompt += `- Professional but natural tone\n`;
    prompt += `- Do not invent accomplishments not mentioned in the data\n`;
    prompt += `- If no tasks were completed, still produce a useful reflection based on the notes\n`;
    prompt += `- Plain text only, no markdown headers\n`;

    return prompt;
}

async function runEodGenerate(skipReflections = false) {
    const apiKey = localStorage.getItem('anthropic_api_key');
    if (!apiKey) {
        showToast('Please configure your Anthropic API key first', 'error');
        return;
    }

    const reflections = skipReflections ? {} : {
        accomplishments: elements.eodAccomplishments.value.trim(),
        effort: elements.eodEffort.value.trim(),
        learned: elements.eodLearned.value.trim(),
        carryForward: elements.eodCarryForward.value.trim()
    };

    showEodStep('generating');

    try {
        const context = gatherDayContext(eodCurrentDate);
        const prompt = buildEodPrompt(context, reflections);
        const summary = await callClaudeApi(apiKey, prompt);

        elements.eodSummaryText.value = summary;

        // Store reflections on state for saving later
        elements.eodSummaryModal.dataset.reflections = JSON.stringify(skipReflections ? {} : {
            accomplishments: elements.eodAccomplishments.value.trim(),
            effort: elements.eodEffort.value.trim(),
            learned: elements.eodLearned.value.trim(),
            carryForward: elements.eodCarryForward.value.trim()
        });

        showEodStep('result');
    } catch (error) {
        console.error('EOD summary error:', error);
        showToast(error.message || 'Failed to generate summary', 'error');
        showEodStep('reflect');
    }
}

async function saveEodSummary() {
    const summary = elements.eodSummaryText.value.trim();
    if (!summary) {
        showToast('Summary is empty', 'error');
        return;
    }

    let reflections = {};
    try {
        reflections = JSON.parse(elements.eodSummaryModal.dataset.reflections || '{}');
    } catch (_) {}

    if (!state.data.dailySummaries) state.data.dailySummaries = {};

    const existing = state.data.dailySummaries[eodCurrentDate] || {};
    state.data.dailySummaries[eodCurrentDate] = {
        summary,
        reflections: Object.keys(reflections).length ? reflections : (existing.reflections || {}),
        generatedAt: existing.generatedAt || new Date().toISOString(),
        editedAt: new Date().toISOString()
    };

    const saveOk = await saveData();
    closeAllModals();
    if (saveOk) showToast('Summary saved', 'success');

    // Update button label if visible
    updateEodButtonLabel(eodCurrentDate);

    // Refresh day detail summary panel if open for same date
    if (state.selectedDate === eodCurrentDate) {
        renderDayDetailSummary(eodCurrentDate);
    }
}

function updateEodButtonLabel(date) {
    const today = getToday();
    if (date === today && elements.eodSummaryModal) {
        const btn = document.getElementById('today-eod-summary-btn');
        if (btn && getDataForDate(date).dailySummaries?.[date]) {
            btn.classList.add('btn-has-summary');
            btn.title = 'View / edit today\'s summary';
        }
    }
}

function refreshEodButtons() {
    if (!state.data) return;
    const today = getToday();
    const prevDate = state.selectedPreviousDate;

    const todayBtn = document.getElementById('today-eod-summary-btn');
    if (todayBtn) {
        const hasSummary = !!state.data.dailySummaries?.[today]?.summary;
        todayBtn.classList.toggle('btn-has-summary', hasSummary);
        todayBtn.title = hasSummary ? "View / edit today's summary" : 'Create end of day summary';
    }

    const prevBtn = document.getElementById('previous-eod-summary-btn');
    if (prevBtn && prevDate) {
        const hasSummary = !!getDataForDate(prevDate).dailySummaries?.[prevDate]?.summary;
        prevBtn.classList.toggle('btn-has-summary', hasSummary);
        prevBtn.title = hasSummary ? 'View / edit summary' : 'Create end of day summary';
    }
}

// ============================================
// EVENT LISTENERS
// ============================================

function initEventListeners() {
    // Auth
    elements.authBtn?.addEventListener('click', handleLogin);
    elements.logoutBtn?.addEventListener('click', handleLogout);

    // Navigation
    elements.navItems.forEach(item => {
        item.addEventListener('click', () => switchView(item.dataset.view));
    });

    // Add buttons
    document.getElementById('add-task-btn')?.addEventListener('click', () => openTaskModal());
    document.getElementById('add-project-btn')?.addEventListener('click', () => openProjectModal());
    document.getElementById('add-project-task-btn')?.addEventListener('click', () => {
        openTaskModal(null, state.currentProject);
    });
    document.getElementById('add-progress-btn')?.addEventListener('click', openProgressModal);
    document.getElementById('archive-project-btn')?.addEventListener('click', archiveProject);
    document.getElementById('back-to-projects')?.addEventListener('click', () => {
        // If the user arrived here from a goal, Back returns to that goal.
        if (typeof consumeGoalReturn === 'function' && consumeGoalReturn()) return;
        switchView('projects');
    });
    elements.exportBtn?.addEventListener('click', openExportModal);
    elements.linearExportBtn?.addEventListener('click', openLinearExportModal);
    elements.linearExportChooseFolderBtn?.addEventListener('click', chooseLinearExportFolder);
    elements.linearExportClearFolderBtn?.addEventListener('click', clearLinearExportFolder);
    elements.syncStatus?.addEventListener('click', () => {
        if (state.sync.status === 'error') saveData();
    });

    // Forms
    elements.taskForm?.addEventListener('submit', saveTask);
    elements.completeForm?.addEventListener('submit', completeTask);
    elements.projectForm?.addEventListener('submit', saveProject);
    elements.progressForm?.addEventListener('submit', saveProgress);
    elements.exportForm?.addEventListener('submit', exportReport);
    elements.linearExportForm?.addEventListener('submit', exportLinearData);
    elements.pencilInForm?.addEventListener('submit', savePencilInWindow);
    elements.pencilInClearBtn?.addEventListener('click', clearPencilInWindow);

    // AI Summary
    elements.aiSettingsToggle?.addEventListener('click', toggleAiSettings);
    elements.saveApiKeyBtn?.addEventListener('click', saveAnthropicApiKey);
    elements.generateAiSummaryBtn?.addEventListener('click', generateAiSummary);
    elements.exportMonth?.addEventListener('change', () => {
        resetAiSummary();
        resetProjectAiSummaries();
        populateProjectReportTabs();
    });
    elements.generateAllProjectAiBtn?.addEventListener('click', generateAllProjectAiSummaries);

    // Schedule dropdown
    elements.taskSchedule?.addEventListener('change', () => {
        elements.customDateGroup.classList.toggle('hidden', elements.taskSchedule.value !== 'custom');
        const isScheduled = elements.taskSchedule.value !== 'none';
        elements.taskTimeGroup?.classList.toggle('hidden', !isScheduled);
        if (!isScheduled) {
            elements.taskTimeToggle.checked = false;
            elements.taskTime.classList.add('hidden');
            elements.taskTime.value = '';
        }
    });

    // Time toggle handlers
    elements.taskTimeToggle?.addEventListener('change', () => {
        elements.taskTime.classList.toggle('hidden', !elements.taskTimeToggle.checked);
        if (!elements.taskTimeToggle.checked) elements.taskTime.value = '';
    });
    elements.scheduleTimeToggle?.addEventListener('change', () => {
        elements.scheduleTime.classList.toggle('hidden', !elements.scheduleTimeToggle.checked);
        if (!elements.scheduleTimeToggle.checked) elements.scheduleTime.value = '';
    });
    elements.rescheduleTimeToggle?.addEventListener('change', () => {
        elements.rescheduleTime.classList.toggle('hidden', !elements.rescheduleTimeToggle.checked);
        if (!elements.rescheduleTimeToggle.checked) elements.rescheduleTime.value = '';
    });

    // Schedule modal buttons
    document.querySelectorAll('.schedule-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const scheduleType = btn.dataset.schedule;
            let date;
            switch (scheduleType) {
                case 'today':
                    date = getToday();
                    break;
                case 'tomorrow':
                    date = getTomorrow();
                    break;
                case 'next-week':
                    date = getNextWeek();
                    break;
            }
            if (date) {
                scheduleTaskForDate(date);
            }
        });
    });

    elements.scheduleCustomBtn?.addEventListener('click', () => {
        const date = elements.scheduleCustomDate.value;
        if (date) {
            scheduleTaskForDate(date);
        } else {
            showToast('Please select a date', 'error');
        }
    });

    // Previous date navigation
    elements.previousDatePrev?.addEventListener('click', () => navigatePreviousDate(-1));
    elements.previousDateNext?.addEventListener('click', () => navigatePreviousDate(1));
    elements.previousDateInput?.addEventListener('change', (e) => selectPreviousDate(e.target.value));

    // Today and Previous daily notes save
    elements.todayNotesSave?.addEventListener('click', saveTodayNotes);
    elements.previousNotesSave?.addEventListener('click', savePreviousNotes);

    // Calendar navigation
    elements.calendarPrevBtn?.addEventListener('click', () => navigateCalendar(-1));
    elements.calendarNextBtn?.addEventListener('click', () => navigateCalendar(1));
    elements.calendarTodayBtn?.addEventListener('click', jumpToToday);

    // Calendar view toggle
    document.getElementById('calendar-view-month')?.addEventListener('click', () => setCalendarViewMode('month'));
    document.getElementById('calendar-view-week')?.addEventListener('click', () => setCalendarViewMode('week'));

    // Calendar filters
    elements.calendarProjectFilter?.addEventListener('change', handleCalendarProjectFilterChange);
    elements.calendarTaskFilter?.addEventListener('change', handleCalendarTaskFilterChange);
    elements.calendarFilterReset?.addEventListener('click', resetCalendarFilter);

    // Day detail navigation
    elements.dayDetailPrevBtn?.addEventListener('click', () => navigateDayDetail(-1));
    elements.dayDetailNextBtn?.addEventListener('click', () => navigateDayDetail(1));
    elements.dayDetailSaveNotes?.addEventListener('click', saveDailyNotes);
    elements.dayDetailAddBtn?.addEventListener('click', () => {
        // Store the selected date before closing the modal
        const dateForTask = state.selectedDate;
        // Close the day detail modal first so task modal is visible
        elements.dayDetailModal.classList.add('hidden');
        // Open task modal for adding to this specific date
        openTaskModal();
        elements.taskSchedule.value = 'custom';
        elements.customDateGroup.classList.remove('hidden');
        elements.taskCustomDate.value = dateForTask;
    });

    // Reschedule modal buttons
    document.querySelectorAll('#reschedule-modal .schedule-option').forEach(btn => {
        btn.addEventListener('click', () => {
            const scheduleType = btn.dataset.schedule;
            let date;
            switch (scheduleType) {
                case 'today':
                    date = getToday();
                    break;
                case 'tomorrow':
                    date = getTomorrow();
                    break;
                case 'next-week':
                    date = getNextWeek();
                    break;
            }
            if (date) {
                rescheduleTaskToDate(date);
            }
        });
    });

    elements.rescheduleCustomBtn?.addEventListener('click', () => {
        const date = elements.rescheduleCustomDate.value;
        if (date) {
            rescheduleTaskToDate(date);
        } else {
            showToast('Please select a date', 'error');
        }
    });

    // Task detail save button
    elements.taskDetailSaveBtn?.addEventListener('click', saveTaskNotes);

    // Weekly Summary
    document.getElementById('weekly-summary-btn')?.addEventListener('click', openWeeklySummaryModal);
    elements.weeklyGenerateBtn?.addEventListener('click', runWeeklySummaryGenerate);
    elements.weeklyRegenerateBtn?.addEventListener('click', () => showWeeklyStep('confirm'));
    elements.weeklySaveBtn?.addEventListener('click', saveWeeklySummary);
    elements.weeklyExportPdfBtn?.addEventListener('click', exportWeeklySummaryAsPdf);

    // Day detail summary buttons
    elements.dayDetailSummaryEditBtn?.addEventListener('click', () => {
        const date = state.selectedDate;
        if (date) {
            elements.dayDetailModal.classList.add('hidden');
            openEodSummaryModal(date);
        }
    });
    elements.dayDetailSummaryPdfBtn?.addEventListener('click', () => {
        if (state.selectedDate) exportDayAsPdf(state.selectedDate);
    });

    // EOD Summary
    document.getElementById('today-eod-summary-btn')?.addEventListener('click', () => openEodSummaryModal(getToday()));
    document.getElementById('previous-eod-summary-btn')?.addEventListener('click', () => {
        const date = state.selectedPreviousDate || getYesterday();
        openEodSummaryModal(date);
    });
    document.getElementById('day-detail-eod-btn')?.addEventListener('click', () => {
        const date = state.selectedDate;
        if (date) {
            elements.dayDetailModal.classList.add('hidden');
            openEodSummaryModal(date);
        }
    });
    elements.eodGenerateBtn?.addEventListener('click', () => runEodGenerate(false));
    elements.eodSkipBtn?.addEventListener('click', () => runEodGenerate(true));
    elements.eodSaveBtn?.addEventListener('click', saveEodSummary);
    elements.eodRegenerateBtn?.addEventListener('click', () => showEodStep('reflect'));

    // Theme toggle
    elements.themeToggle?.addEventListener('click', toggleTheme);

    // Modal close buttons
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
        btn.addEventListener('click', closeAllModals);
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', closeAllModals);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAllModals();
        if (e.key === 'n' && e.ctrlKey) {
            e.preventDefault();
            openTaskModal();
        }
    });
}

// ============================================
// INITIALIZE APP
// ============================================

function init() {
    initElements();
    initEventListeners();
    if (typeof initGoals === 'function') initGoals();
    initAuth();
    initAiSummary();
    // Keep the "Synced Xm ago" text fresh even when nothing else changes.
    setInterval(renderSyncStatus, 30000);
}

document.addEventListener('DOMContentLoaded', init);
