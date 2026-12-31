/**
 * Goals tab
 *
 * A yearly goal register that sits *above* projects. Goals hold outcomes
 * (milestones, definition-of-done checklists, optional scorecards and
 * check-ins); day-to-day tasks stay in projects. A project task may carry an
 * optional `milestoneId` linking it to one milestone — that is the only
 * field this feature adds outside its own subtree.
 *
 * Data lives entirely under `state.data.goals`:
 *   {
 *     version, title, year, objective, principles: [string],
 *     startPeriod: 'YYYY-MM',          // first month a monthly check-in can be due
 *     createdAt,
 *     items: [{
 *       id, code, name, category, role, color, success,
 *       definition, startingPoint, notes,
 *       linkedProjectIds: [projectId],
 *       milestones:  [{ id, code, name, deliverable, status, targetDate, notes,
 *                       completedAt, statusHistory: [{ status, at }] }],
 *       checklists:  [{ id, title, items: [{ id, text, done }] }],
 *       actionItems: [{ id, text, done }],
 *       scorecard:   [{ id, metric, baseline, target, current }],
 *       checkIns:    [{ id, type: 'monthly'|'update', period: 'YYYY-MM', date,
 *                       createdAt, health, text, next }]
 *     }]
 *   }
 *
 * Nothing here is date-keyed at the top level, so the archive sweep in
 * archiveOldData() deliberately does not touch it.
 */

const GOAL_MILESTONE_STATUSES = [
    { id: 'not-started', label: 'Not started' },
    { id: 'in-progress', label: 'In progress' },
    { id: 'done', label: 'Done' },
    { id: 'blocked', label: 'Blocked' },
    { id: 'skipped', label: 'Skipped' }
];

const GOAL_HEALTH = [
    { id: 'on-track', label: 'On track' },
    { id: 'at-risk', label: 'At risk' },
    { id: 'off-track', label: 'Off track' }
];

// A month's check-in becomes "due" from this day of the month onward, and
// stays due through the following month if it was missed.
const GOAL_CHECKIN_OPENS_ON_DAY = 25;

const GOAL_COLOR_CHOICES = ['#2563eb', '#0f766e', '#7c3aed', '#c2410c', '#be123c', '#64748b'];

const goalsUi = {
    currentGoalId: null,
    expandedMilestones: new Set(),
    returnToGoalId: null,   // set when a goal sends the user to a project, so Back returns here
    fieldsModalSave: null,  // callback for the generic fields modal
    checkIn: null           // { mode: 'monthly'|'single', goalIds, editingId }
};

// ============================================
// SEED: 2027 PROFESSIONAL GOAL REGISTER
// ============================================

function buildGoalRegister2027() {
    const now = new Date().toISOString();
    const existingProjectIds = new Set((state.data.projects || []).map(p => p.id));
    const list = (arr = []) => arr.map(text => ({ id: generateId(), text, done: false }));

    const goal = (g) => ({
        id: 'goal_' + generateId(),
        code: g.code,
        name: g.name,
        category: g.category,
        role: g.role,
        color: g.color,
        success: g.success,
        definition: g.definition,
        startingPoint: g.startingPoint || '',
        notes: g.notes || '',
        linkedProjectIds: (g.linkedProjectIds || []).filter(id => existingProjectIds.has(id)),
        milestones: g.milestones.map(([code, name, deliverable]) => ({
            id: 'ms_' + generateId(),
            code, name, deliverable,
            status: 'not-started',
            targetDate: '',
            notes: '',
            completedAt: null,
            statusHistory: []
        })),
        checklists: (g.checklists || []).map(c => ({ id: generateId(), title: c.title, items: list(c.items) })),
        actionItems: list(g.actionItems),
        scorecard: (g.scorecard || []).map(([metric, baseline, target]) => ({
            id: generateId(), metric, baseline, target, current: ''
        })),
        checkIns: [],
        createdAt: now
    });

    return {
        version: 1,
        title: '2027 Professional Goals',
        year: 2027,
        startPeriod: '2027-01',
        createdAt: now,
        objective: 'Lead the development and deployment of scalable, reliable biological experimentation platforms while delivering high-quality scientific screening datasets and enabling other scientists to operate those platforms independently.',
        principles: [
            'Prioritize reliable scientific outputs over the discovery of a hit.',
            'Distinguish a validated experiment from a reusable production platform.',
            'Build capabilities that reduce organizational dependence on individual developers.'
        ],
        items: [
            goal({
                code: '1',
                name: 'Prompt-to-perturbation',
                category: 'Platform development',
                role: 'Project lead',
                color: '#2563eb',
                success: 'Agentic planning, reviewable deterministic execution, campaign provenance and analyzed results.',
                definition: 'Demonstrate Level 2 autonomy: a scientist supplies experimental intent; an agent generates a reviewable plan, a scientist approves it, and the integrated workcell executes the approved campaign with deterministic routines, supervised exception handling, complete provenance and analysis.',
                startingPoint: 'In 2026, demonstrated agentic A549 passage and longitudinal monitoring through MHS using the Vantage, PF400, Cytomat and Cytation. The new goal is campaign-level rather than procedure-level autonomy.',
                notes: 'Candidate demonstration: multi-donor macrophage differentiation with longitudinal imaging. Matched transcriptomics is a stretch goal. Dependencies: MHS, workcell availability and team contributions.',
                linkedProjectIds: ['mwvbwd6e93olhza42fn'], // MHS Development
                actionItems: [
                    'Define the demonstration, scientific constraints, supported operations and human approval boundaries.',
                    'Evaluate fully agentic, deterministic Python and hybrid execution approaches using controlled validation scenarios.',
                    'Develop a persistent, human-editable plan and execution record, with validation and version control.',
                    'Establish persistent task/state tracking, logging, fault escalation and recovery review.',
                    'Integrate reproducible data ingestion, QC and scientific reporting.'
                ],
                milestones: [
                    ['P1', 'Requirements defined', 'Project charter, use case and capability inventory.'],
                    ['P2', 'Architecture assessed', 'Comparative assessment and documented architecture decision.'],
                    ['P3', 'Planning and execution linked', 'Inspectable, reusable approved plan and routine artifacts.'],
                    ['P4', 'Supervision and provenance', 'Persistent state, execution logs and exception-handling demonstration.'],
                    ['P5', 'End-to-end validation', 'Pilot campaign, QC and reproducible analysis report.'],
                    ['P6', 'Scientific demonstration', 'Completed primary-cell campaign, documentation and benchmarking.']
                ],
                checklists: [{
                    title: 'Definition of done',
                    items: [
                        'A scientist can inspect, edit and approve the plan; routine execution does not require LLM reinterpretation.',
                        'Campaign progress and actual actions are recoverable and traceable.',
                        'Exceptions are handled within approved boundaries; consequential deviations require review.',
                        'Report and framework are reusable; human loading and scientific interpretation are acceptable.'
                    ]
                }]
            }),
            goal({
                code: '2',
                name: 'Automated FLEXArray',
                category: 'Platform productionization',
                role: 'Platform lead',
                color: '#0f766e',
                success: 'Integrated production workflow at the demonstrated scale, with minimal manual effort and independent use.',
                definition: 'Deliver a production-ready, modular, end-to-end FLEXArray sample preparation platform capable of processing hundreds to thousands of samples with minimal human intervention, handing pooled material to the sequencing core for library preparation.',
                startingPoint: 'Modules 1 and 2 are validated with the intended equipment. Operational tolerances are characterized and prior automated methods validated through sequencing. Module 3 requires implementation; workcell and engineering support are available.',
                notes: 'Remaining work by module — 1. Dissociation and fixation: integrate the validated workflow and establish the handoff. 2. Sample hashing: integrate the validated workflow and track sample identities. 3. Pooling and submission preparation: implement and validate the automation. End-to-end orchestration: Green Button Go coordination, sample tracking, scheduling and integrated validation.\n\nThe proposed two-hour target represents an approximately 83% labor reduction. Cell-level hashing assignment and sample-level recovery are distinct metrics; both matter.',
                linkedProjectIds: ['mu39fvpuyhq2d4m1yxe'], // FLEX Automation
                actionItems: [
                    'Define module interfaces, functional requirements and supported sample formats.',
                    'Pair with the automation engineer to develop Green Button Go proficiency.',
                    'Build and validate each standalone module and its data and material handoffs.',
                    'Integrate modules; characterize reliability, human intervention and sequencing output.',
                    'Establish documented operating procedures, collaborator intake and independent operation.'
                ],
                milestones: [
                    ['F1', 'Requirements approved', 'Module interface and workcell integration specification.'],
                    ['F2', 'Validated modules integrated', 'Standalone Green Button Go workflows for modules 1 and 2.'],
                    ['F3', 'Module 3 operational', 'Implemented and validated pooling/preparation workflow.'],
                    ['F4', 'Modules integrated', 'End-to-end orchestration with complete sample tracking.'],
                    ['F5', 'Scale validated', 'Benchmark sequencing dataset and performance comparison.'],
                    ['F6', 'Platform deployed', 'Collaborator campaign, operating documentation and handover.']
                ],
                checklists: [
                    {
                        title: 'Definition of done',
                        items: [
                            'All three modules operate independently and as an end-to-end integrated platform.',
                            'Production-scale sequencing performance meets the scorecard.',
                            'Routine work can be executed by another trained scientist without developer oversight.',
                            'Usable documentation and standardized collaborator project intake are in place.'
                        ]
                    },
                    {
                        title: 'Personal development: Green Button Go',
                        items: [
                            'Personally author at least one complete module with engineer mentorship and review.',
                            'Understand workflow scheduling, dependencies and instrument integration.',
                            'Independently modify, maintain and troubleshoot workflows.'
                        ]
                    }
                ],
                scorecard: [
                    ['Campaign scale', '3,456 input wells (9 x 384)', 'Match or exceed benchmark'],
                    ['Mapped single cells', 'Over 1 million mapped', 'Comparable at equivalent input / sequencing depth'],
                    ['Hands-on time', '12 hours over 3 days', 'At most 2 hours (proposed)'],
                    ['Unambiguous hashing assignment', 'About 45% historically; >85% with revised procedure', 'At least 85% at production scale'],
                    ['Sample-level recovery', 'Substantial historical sample loss', 'Measure and improve recovery'],
                    ['Routine inter-module transfers', 'Manual', 'No routine manual transfers'],
                    ['Independent operation', 'Developer-operated', 'At least one additional scientist'],
                    ['Scientific deployment', 'Demonstrated at scale', 'At least one collaborator campaign']
                ]
            }),
            goal({
                code: '3',
                name: 'Early-pooling SMARTSeq',
                category: 'Method and platform development',
                role: 'Method and platform developer',
                color: '#7c3aed',
                success: 'Validated early-pooling methodology and, if viable, integrated automation.',
                definition: 'Develop and validate a modified SMARTSeq methodology that pools samples after indexed oligo-dT capture rather than after tagmentation. If scientifically and economically viable, integrate it into an automated workflow to reduce labor, reagent usage and instrument occupancy.',
                startingPoint: 'Existing SMARTSeq is a team workhorse with individual automated steps, substantial manual transfers and approximately three working days of processing for 960 samples, including thermocycling. Early pooling has precedent but little internal feasibility evidence.',
                notes: 'Phase B (S5–S6) is conditional: if feasibility or economic benefit is insufficient, document learnings and close the method-development phase — mark S5/S6 as Skipped. Set quantitative improvement targets after baselining.',
                linkedProjectIds: ['mmfjn4b1w85dvswipdk'], // SMARTSeq TechDev
                actionItems: [
                    'Document the proposed approach and relevant scientific precedent.',
                    'Baseline the existing workflow: labor, elapsed time, reagent cost and instrument occupancy.',
                    'Assess small-scale feasibility and benchmark output quality and biological concordance.',
                    'Review scientific and economic evidence with subject-matter experts before engineering integration.',
                    'If viable, implement the automated workflow, validate it at scale and document independent operation.'
                ],
                milestones: [
                    ['S1', 'Baseline established', 'Current-method performance and cost assessment.'],
                    ['S2', 'Feasibility assessed', 'Small-scale evidence for the proposed modification.'],
                    ['S3', 'Method benchmarked', 'Comparative quality, biological concordance and economic assessment.'],
                    ['S4', 'Go/no-go decision', 'Documented decision on investment in automation.'],
                    ['S5', 'Workflow integrated', 'Validated automation workflow; ideally Green Button Go.'],
                    ['S6', 'Production validated', 'Approx. 960-sample demonstration and operating documentation.']
                ],
                checklists: [{
                    title: 'Definition of done',
                    items: [
                        'Scientific performance is comparable to the established workflow.',
                        'Measured reduction in reagent cost, hands-on effort and instrument occupancy.',
                        'Manual transfers minimized; workflow is documented and independently usable.'
                    ]
                }]
            }),
            goal({
                code: '4A',
                name: 'NK functional genomic screen',
                category: 'Scientific delivery',
                role: 'Execution lead',
                color: '#c2410c',
                success: 'Reliable, defensible initial 50-gene dataset delivered to stakeholders.',
                definition: 'Deliver and stand behind a reliable functional genomic screening dataset for the initial 50-gene target list. The outcome is a defensible dataset, not a guaranteed biological hit. Highest near-term screening priority.',
                startingPoint: 'Assay optimization largely complete, positive control established, two candidate donors selected and most automation built. Donor validation against intended target cells, remaining automation and analysis are outstanding.',
                notes: 'Dependencies: target nominations from biology leads and target cell provision by cell therapy manufacturing. Additional target lists are separately scoped extensions, not prerequisites for closing the initial campaign.',
                linkedProjectIds: ['mkltwpanzsdw6b96wbe'], // Natural Killer Cell CRISPR Screen
                actionItems: [
                    'Confirm donor suitability and complete remaining automation readiness work.',
                    'Align with biology and manufacturing collaborators on target list and material availability.',
                    'Define dataset acceptance criteria before reviewing results where feasible.',
                    'Execute the agreed campaign; document actual coverage and deviations.',
                    'Complete quality assessment, analysis and communication to stakeholders.'
                ],
                milestones: [
                    ['NK1', 'Donor readiness established', 'Documented suitability assessment.'],
                    ['NK2', 'Automation ready', 'Remaining validated automation protocols.'],
                    ['NK3', 'Initial campaign complete', '50-gene screening dataset and experimental metadata.'],
                    ['NK4', 'Quality assessed', 'Control performance, replicate and gene-level concordance report.'],
                    ['NK5', 'Data delivered', 'Interpretable analysis and stakeholder review.']
                ],
                checklists: [{
                    title: 'Definition of done',
                    items: [
                        'Positive controls clearly separate and negative controls behave as expected.',
                        'Replicate and same-gene measurements demonstrate appropriate consistency.',
                        'Predefined quality thresholds, experimental coverage and limitations are documented.',
                        'Stakeholders receive a reliable, interpretable dataset.'
                    ]
                }]
            }),
            goal({
                code: '4B',
                name: 'COPD endothelial screen',
                category: 'Scientific delivery',
                role: 'Automation and execution lead',
                color: '#be123c',
                success: 'Approximately 400-gene campaign executed; usable raw data and metadata delivered.',
                definition: 'Transfer the biological assay to a high-throughput format, execute the approximately 400-gene endothelial campaign and deliver raw imaging and sequencing data with quality documentation and metadata to the computational biology team.',
                startingPoint: 'Perturbation workflow validated. The biology team is evaluating the robustness of stress-related phenotypes. SMARTSeq is the anticipated readout; FLEXArray remains under consideration.',
                notes: 'Biology team owns assay development; Sam and team own transfer, automation and execution; computational collaborator owns downstream biological analysis. Do not depend on new early-pooling SMARTSeq for delivery.',
                linkedProjectIds: ['mu72dgvjcoi9jfphbqp'], // Endothelial COPD CRISPR Screen
                actionItems: [
                    'Agree on scientific scope, readout, final campaign size and assay readiness criteria.',
                    'Coordinate assay transfer with the biology team, including necessary high-throughput refinements.',
                    'Develop and validate required automation protocols.',
                    'Complete pilot validation and review readiness before the main campaign.',
                    'Execute the campaign and provide traceable data and QC records.'
                ],
                milestones: [
                    ['C1', 'Scope finalized', 'Agreed screening design and sequencing modality.'],
                    ['C2', 'Assay ready for transfer', 'Documented biology-team readiness assessment.'],
                    ['C3', 'Automation validated', 'High-throughput workflow and transfer validation.'],
                    ['C4', 'Pilot assessed', 'Pilot dataset and decision to proceed.'],
                    ['C5', 'Campaign executed', 'Complete imaging and sequencing outputs.'],
                    ['C6', 'Data handed over', 'Raw data, metadata and QC accepted by collaborator.']
                ],
                checklists: [{
                    title: 'Definition of done',
                    items: [
                        'Automation and assay transfer validated; agreed experimental coverage delivered.',
                        'Raw imaging and sequencing data, metadata and QC provided.',
                        'Computational collaborator confirms suitability for downstream analysis.'
                    ]
                }]
            }),
            goal({
                code: '4C',
                name: 'iAstro / iMicroglia screen',
                category: 'Capability transfer',
                role: 'Technical mentor',
                color: '#64748b',
                success: 'Successful knowledge transfer and independent project leadership.',
                definition: 'Enable the new project lead to independently manage the screening campaign, through a successful transfer of project knowledge, automation experience and technical support. SMARTSeq is anticipated for the iAstro portion.',
                startingPoint: '',
                notes: '',
                linkedProjectIds: ['mklu1lye4czo9brjznq'], // iAstro CRISPR Screen
                actionItems: [
                    'Consolidate and transfer existing project documentation and methods.',
                    'Train the new project lead on relevant automation tools and processes.',
                    'Support remaining automation and assay transfer as needed.',
                    'Provide SMARTSeq workflow mentorship and targeted troubleshooting.',
                    'Agree on handover expectations and avoid returning to routine project ownership.'
                ],
                milestones: [
                    ['I1', 'Knowledge transferred', 'Project and automation documentation handed over.'],
                    ['I2', 'Technical training complete', 'Demonstrated familiarity with required tools.'],
                    ['I3', 'Workflow support completed', 'Remaining agreed automation and transfer tasks supported.'],
                    ['I4', 'Independent operation', 'New lead can manage and execute the campaign.']
                ],
                checklists: [{
                    title: 'Definition of done',
                    items: ['The new project lead can operate independently, with no routine execution dependence on you.']
                }]
            })
        ]
    };
}

// ============================================
// HELPERS
// ============================================

// escapeHtml() in app.js doesn't escape quotes, so it isn't safe inside
// attributes. Use this for everything rendered by the goals feature.
function gEsc(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function gColor(value) {
    return /^#[0-9a-fA-F]{3,8}$/.test(value || '') ? value : '#64748b';
}

function goalsRegister() {
    return state.data?.goals || null;
}

function goalsList() {
    return goalsRegister()?.items || [];
}

function getGoal(goalId) {
    return goalsList().find(g => g.id === goalId) || null;
}

function goalStatusLabel(statusId) {
    return GOAL_MILESTONE_STATUSES.find(s => s.id === statusId)?.label || 'Not started';
}

function goalHealthLabel(healthId) {
    return GOAL_HEALTH.find(h => h.id === healthId)?.label || '';
}

function goalsPeriodKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function goalsPeriodLabel(key) {
    if (!/^\d{4}-\d{2}$/.test(key || '')) return key || '';
    const [y, m] = key.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function goalMilestoneProgress(goal) {
    const counted = (goal.milestones || []).filter(m => m.status !== 'skipped');
    const done = counted.filter(m => m.status === 'done').length;
    return { done, total: counted.length, pct: counted.length ? Math.round((done / counted.length) * 100) : 0 };
}

function sortedCheckIns(goal) {
    return (goal.checkIns || []).slice().sort((a, b) =>
        (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
}

function latestCheckIn(goal) {
    return sortedCheckIns(goal)[0] || null;
}

function isGoalTaskDone(task) {
    const hasSubtasks = task.subtasks && task.subtasks.length > 0;
    return !!(task.completed || (hasSubtasks && task.subtasks.every(st => st.completed)));
}

function goalTaskCompletedAt(task) {
    if (task.completedAt) return task.completedAt;
    if (task.subtasks?.length && task.subtasks.every(st => st.completed)) {
        return task.subtasks.map(st => st.completedAt || '').sort().pop() || null;
    }
    return null;
}

function findMilestoneById(milestoneId) {
    if (!milestoneId) return null;
    for (const goal of goalsList()) {
        const milestone = (goal.milestones || []).find(m => m.id === milestoneId);
        if (milestone) return { goal, milestone };
    }
    return null;
}

// All top-level project tasks (including archived projects) linked to a milestone.
function tasksForMilestone(milestoneId) {
    const out = [];
    (state.data.projects || []).forEach(project => {
        (project.tasks || []).forEach(task => {
            if (task.milestoneId === milestoneId) out.push({ task, project });
        });
    });
    return out;
}

function goalLinkedProjects(goal) {
    return (goal.linkedProjectIds || [])
        .map(id => (state.data.projects || []).find(p => p.id === id))
        .filter(Boolean);
}

// Union of tasks in linked projects and tasks linked to any of this goal's milestones.
function goalRelatedTasks(goal) {
    const seen = new Set();
    const out = [];
    const add = (task, project) => {
        const key = `${project.id}|${task.id}`;
        if (seen.has(key)) return;
        seen.add(key);
        out.push({ task, project });
    };
    goalLinkedProjects(goal).forEach(p => (p.tasks || []).forEach(t => add(t, p)));
    (goal.milestones || []).forEach(m => tasksForMilestone(m.id).forEach(({ task, project }) => add(task, project)));
    return out;
}

function getDueGoalCheckInPeriod() {
    const reg = goalsRegister();
    if (!reg || goalsList().length === 0) return null;
    const now = new Date();
    const ref = now.getDate() >= GOAL_CHECKIN_OPENS_ON_DAY ? now : new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const period = goalsPeriodKey(ref);
    if (reg.startPeriod && period < reg.startPeriod) return null;
    const done = goalsList().some(g => (g.checkIns || []).some(c => c.type === 'monthly' && c.period === period));
    return done ? null : period;
}

function nextCheckInOpensLabel() {
    const now = new Date();
    const reg = goalsRegister();
    let target = new Date(now.getFullYear(), now.getMonth(), GOAL_CHECKIN_OPENS_ON_DAY);
    if (now.getDate() >= GOAL_CHECKIN_OPENS_ON_DAY) target = new Date(now.getFullYear(), now.getMonth() + 1, GOAL_CHECKIN_OPENS_ON_DAY);
    if (reg?.startPeriod && goalsPeriodKey(target) < reg.startPeriod) {
        const [y, m] = reg.startPeriod.split('-').map(Number);
        target = new Date(y, m - 1, GOAL_CHECKIN_OPENS_ON_DAY);
    }
    return target.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function goalsShortDate(isoOrDate) {
    if (!isoOrDate) return '';
    const d = /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate) ? getDateFromString(isoOrDate) : new Date(isoOrDate);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// ============================================
// PERSISTENCE + RE-RENDER
// ============================================

function rerenderGoals() {
    if (!state.data) return;
    renderGoalsNavBadge();
    if (state.currentView === 'goals') renderGoalsView();
    else if (state.currentView === 'goal-detail') renderGoalDetail();
}

async function goalsCommit(successMessage) {
    state.data.lastUpdated = new Date().toISOString();
    rerenderGoals();
    const ok = await saveData();
    if (ok && successMessage) showToast(successMessage, 'success');
    return ok;
}

// Called from app.js renderAllViews() so goals stay in sync after any data change.
function renderGoalsAfterDataChange() {
    rerenderGoals();
}

// Called from app.js switchView().
function onGoalsViewSwitch(viewName) {
    if (viewName !== 'project-detail') goalsUi.returnToGoalId = null;
    if (viewName === 'goals') renderGoalsView();
    if (viewName === 'goal-detail') {
        document.querySelector('.nav-item[data-view="goals"]')?.classList.add('active');
    }
}

// Called from app.js's project-detail Back button. Returns true if it handled navigation.
function consumeGoalReturn() {
    const goalId = goalsUi.returnToGoalId;
    goalsUi.returnToGoalId = null;
    if (goalId && getGoal(goalId)) {
        openGoalDetail(goalId);
        return true;
    }
    return false;
}

function renderGoalsNavBadge() {
    const badge = document.getElementById('goals-nav-badge');
    if (!badge) return;
    badge.classList.toggle('hidden', !getDueGoalCheckInPeriod());
}

// ============================================
// GOALS OVERVIEW
// ============================================

function renderGoalsView() {
    const root = document.getElementById('goals-root');
    if (!root || !state.data) return;
    const reg = goalsRegister();

    if (!reg) {
        root.innerHTML = `
            <div class="view-header"><h2>Goals</h2></div>
            <div class="goals-empty">
                <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                    <circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>
                </svg>
                <h3>Track your yearly goals</h3>
                <p>Goals sit above projects: each one holds milestones, a definition of done and monthly check-ins, and links to the projects where the day-to-day tasks live.</p>
                <div class="goals-empty-actions">
                    <button class="btn btn-primary" data-goals-action="import-2027">Import 2027 Goal Register</button>
                    <button class="btn btn-ghost" data-goals-action="start-blank">Start blank</button>
                </div>
            </div>`;
        return;
    }

    const goals = goalsList();
    const due = getDueGoalCheckInPeriod();
    const allMilestones = goals.flatMap(g => (g.milestones || []).filter(m => m.status !== 'skipped'));
    const doneMilestones = allMilestones.filter(m => m.status === 'done').length;
    const inProgress = allMilestones.filter(m => m.status === 'in-progress').length;
    const blocked = allMilestones.filter(m => m.status === 'blocked').length;
    const atRisk = goals.filter(g => ['at-risk', 'off-track'].includes(latestCheckIn(g)?.health)).length;

    root.innerHTML = `
        <div class="view-header">
            <h2>${gEsc(reg.title || `${reg.year} Goals`)}</h2>
            <div class="view-header-actions">
                <button class="btn btn-secondary" data-goals-action="monthly-checkin">Monthly check-in</button>
                <button class="btn btn-primary" data-goals-action="new-goal">New goal</button>
            </div>
        </div>

        ${due ? `
            <div class="goals-checkin-banner">
                <div>
                    <strong>${gEsc(goalsPeriodLabel(due))} check-in is due</strong>
                    <span>Take a few minutes to record progress and health for each goal.</span>
                </div>
                <button class="btn btn-primary btn-sm" data-goals-action="monthly-checkin">Start check-in</button>
            </div>` : ''}

        <div class="goals-objective">
            <div class="goals-objective-head">
                <span class="goals-eyebrow">Overarching objective</span>
                <button class="btn btn-ghost btn-sm" data-goals-action="edit-objective">Edit</button>
            </div>
            <p>${reg.objective ? gEsc(reg.objective) : '<em>No objective set.</em>'}</p>
            ${(reg.principles || []).length ? `
                <ul class="goals-principles">${reg.principles.map(p => `<li>${gEsc(p)}</li>`).join('')}</ul>` : ''}
        </div>

        <div class="goals-stats">
            <div class="goals-stat"><span class="goals-stat-value">${doneMilestones}/${allMilestones.length}</span><span class="goals-stat-label">Milestones done</span></div>
            <div class="goals-stat"><span class="goals-stat-value">${inProgress}</span><span class="goals-stat-label">In progress</span></div>
            <div class="goals-stat"><span class="goals-stat-value">${blocked}</span><span class="goals-stat-label">Blocked</span></div>
            <div class="goals-stat"><span class="goals-stat-value">${atRisk}</span><span class="goals-stat-label">Goals at risk</span></div>
            <div class="goals-stat"><span class="goals-stat-value goals-stat-small">${due ? 'Due now' : gEsc(nextCheckInOpensLabel())}</span><span class="goals-stat-label">Next check-in</span></div>
        </div>

        ${goals.length ? `<div class="goals-grid">${goals.map(renderGoalCard).join('')}</div>`
            : '<p class="empty-state">No goals yet. Add one with “New goal”.</p>'}
    `;
}

function renderGoalCard(goal) {
    const progress = goalMilestoneProgress(goal);
    const latest = latestCheckIn(goal);
    const related = goalRelatedTasks(goal);
    const openTasks = related.filter(({ task }) => !isGoalTaskDone(task)).length;
    const current = (goal.milestones || []).find(m => m.status === 'in-progress' || m.status === 'blocked')
        || (goal.milestones || []).find(m => m.status === 'not-started');

    return `
        <div class="goal-card" data-goals-action="open-goal" data-goal-id="${gEsc(goal.id)}" style="--goal-color: ${gColor(goal.color)}" tabindex="0">
            <div class="goal-card-top">
                <span class="goal-code">${gEsc(goal.code)}</span>
                ${latest?.health ? `<span class="goal-health health-${gEsc(latest.health)}">${gEsc(goalHealthLabel(latest.health))}</span>` : ''}
            </div>
            <h3>${gEsc(goal.name)}</h3>
            <div class="goal-role">${gEsc(goal.role)}${goal.category ? ` · ${gEsc(goal.category)}` : ''}</div>
            <p class="goal-success">${gEsc(goal.success)}</p>
            <div class="ms-strip">
                ${(goal.milestones || []).map(m => `
                    <span class="ms-pip ms-${gEsc(m.status)}" title="${gEsc(`${m.code} · ${m.name} — ${goalStatusLabel(m.status)}`)}">${gEsc(m.code)}</span>
                `).join('')}
            </div>
            <div class="goal-progress">
                <div class="goal-progress-bar"><span style="width: ${progress.pct}%"></span></div>
                <span>${progress.done}/${progress.total} milestones</span>
            </div>
            ${current ? `<div class="goal-current">Next: <strong>${gEsc(current.code)}</strong> ${gEsc(current.name)}</div>` : ''}
            <div class="goal-card-meta">
                <span>${openTasks} open task${openTasks === 1 ? '' : 's'}</span>
                <span>${latest ? `Last check-in ${gEsc(goalsShortDate(latest.date))}` : 'No check-ins yet'}</span>
            </div>
        </div>`;
}

// ============================================
// GOAL DETAIL
// ============================================

function openGoalDetail(goalId) {
    goalsUi.currentGoalId = goalId;
    renderGoalDetail();
    switchView('goal-detail');
    document.querySelector('.content')?.scrollTo?.(0, 0);
}

function renderGoalDetail() {
    const root = document.getElementById('goal-detail-root');
    if (!root || !state.data) return;
    const goal = getGoal(goalsUi.currentGoalId);
    if (!goal) {
        root.innerHTML = `
            <div class="view-header"><button class="btn btn-ghost" data-goals-action="back">← Goals</button></div>
            <p class="empty-state">This goal no longer exists.</p>`;
        return;
    }

    const progress = goalMilestoneProgress(goal);
    const latest = latestCheckIn(goal);

    root.innerHTML = `
        <div class="view-header goal-detail-header" style="--goal-color: ${gColor(goal.color)}">
            <button class="btn btn-ghost" data-goals-action="back">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
                Goals
            </button>
            <div class="goal-detail-titles">
                <span class="goals-eyebrow">Goal ${gEsc(goal.code)}${goal.category ? ` · ${gEsc(goal.category)}` : ''}</span>
                <h2>${gEsc(goal.name)}</h2>
            </div>
            <div class="project-actions">
                <button class="btn btn-primary" data-goals-action="add-update">Add update</button>
                <button class="btn btn-secondary" data-goals-action="edit-goal">Edit</button>
                <button class="btn btn-ghost" data-goals-action="delete-goal">Delete</button>
            </div>
        </div>

        <div class="goal-detail-layout" style="--goal-color: ${gColor(goal.color)}">
            <div class="goal-main">
                <section class="goal-panel goal-summary">
                    <div class="goal-summary-top">
                        <div>
                            <span class="goals-eyebrow">Role</span>
                            <div class="goal-summary-role">${gEsc(goal.role) || '—'}</div>
                        </div>
                        <div class="goal-summary-progress">
                            <div class="goal-progress">
                                <div class="goal-progress-bar"><span style="width: ${progress.pct}%"></span></div>
                                <span>${progress.done}/${progress.total} milestones · ${progress.pct}%</span>
                            </div>
                            ${latest?.health ? `<span class="goal-health health-${gEsc(latest.health)}">${gEsc(goalHealthLabel(latest.health))}</span>` : ''}
                        </div>
                    </div>
                    ${goal.success ? `<div class="goal-field"><span class="goals-eyebrow">Definition of success</span><p>${gEsc(goal.success)}</p></div>` : ''}
                    ${goal.definition ? `<div class="goal-field"><span class="goals-eyebrow">Goal definition</span><p>${formatNotesWithLinks(goal.definition)}</p></div>` : ''}
                    ${goal.startingPoint ? `<div class="goal-field"><span class="goals-eyebrow">Starting point</span><p>${formatNotesWithLinks(goal.startingPoint)}</p></div>` : ''}
                    ${goal.notes ? `<div class="goal-callout">${formatNotesWithLinks(goal.notes)}</div>` : ''}
                </section>

                <section class="goal-panel">
                    <div class="section-header">
                        <h3>Milestones &amp; deliverables</h3>
                        <button class="btn btn-secondary btn-sm" data-goals-action="add-milestone">Add milestone</button>
                    </div>
                    <div class="ms-list">
                        ${(goal.milestones || []).length
                            ? goal.milestones.map((m, i) => renderMilestoneRow(goal, m, i)).join('')
                            : '<p class="empty-state-small">No milestones yet.</p>'}
                    </div>
                </section>

                <section class="goal-panel">
                    <div class="section-header">
                        <h3>Linked project tasks</h3>
                        <button class="btn btn-ghost btn-sm" data-goals-action="edit-goal">Link projects</button>
                    </div>
                    ${renderLinkedProjectTasks(goal)}
                </section>

                ${goal.scorecard?.length ? renderScorecardPanel(goal) : ''}
            </div>

            <div class="goal-side">
                <section class="goal-panel">
                    <div class="section-header">
                        <h3>Check-ins</h3>
                        <button class="btn btn-ghost btn-sm" data-goals-action="add-update">Add</button>
                    </div>
                    ${renderCheckInTimeline(goal)}
                </section>

                ${(goal.checklists || []).map(c => renderChecklistPanel(goal, c)).join('')}

                <section class="goal-panel">
                    <div class="section-header"><h3>Action items</h3></div>
                    ${renderChecklistItems(goal.actionItems || [], 'action', null)}
                    ${renderAddItemForm('action', null, 'Add an action item…')}
                </section>

                <div class="goal-side-extras">
                    <button class="btn btn-ghost btn-sm" data-goals-action="add-checklist">+ Add checklist</button>
                    ${goal.scorecard?.length ? '' : '<button class="btn btn-ghost btn-sm" data-goals-action="add-metric">+ Add scorecard metric</button>'}
                </div>
            </div>
        </div>
    `;
}

function renderMilestoneRow(goal, m, index) {
    const expanded = goalsUi.expandedMilestones.has(m.id);
    const linked = tasksForMilestone(m.id);
    const linkedDone = linked.filter(({ task }) => isGoalTaskDone(task)).length;
    const last = index === goal.milestones.length - 1;

    return `
        <div class="ms-row ms-${gEsc(m.status)} ${expanded ? 'expanded' : ''}" data-ms-id="${gEsc(m.id)}">
            <div class="ms-row-main" data-goals-action="toggle-milestone" data-ms-id="${gEsc(m.id)}">
                <select class="ms-status-select ms-${gEsc(m.status)}" data-ms-status="${gEsc(m.id)}" title="Milestone status">
                    ${GOAL_MILESTONE_STATUSES.map(s => `<option value="${s.id}" ${s.id === m.status ? 'selected' : ''}>${s.label}</option>`).join('')}
                </select>
                <span class="ms-code">${gEsc(m.code)}</span>
                <div class="ms-text">
                    <div class="ms-name">${gEsc(m.name)}</div>
                    ${m.deliverable ? `<div class="ms-deliverable">${gEsc(m.deliverable)}</div>` : ''}
                </div>
                <div class="ms-meta">
                    ${m.targetDate ? `<span class="ms-badge" title="Target date">◷ ${gEsc(goalsShortDate(m.targetDate))}</span>` : ''}
                    ${linked.length ? `<span class="ms-badge" title="Linked tasks done">${linkedDone}/${linked.length} tasks</span>` : ''}
                    ${m.notes ? '<span class="ms-badge" title="Has notes">✎</span>' : ''}
                </div>
                <span class="ms-chevron" aria-hidden="true">▸</span>
            </div>
            ${expanded ? `
                <div class="ms-expand">
                    ${m.notes ? `<div class="ms-notes">${formatNotesWithLinks(m.notes)}</div>` : '<div class="ms-notes ms-notes-empty">No notes yet — use Edit to record evidence, links or decisions.</div>'}
                    <div class="ms-linked">
                        <span class="goals-eyebrow">Linked tasks</span>
                        ${linked.length ? linked.map(({ task, project }) => `
                            <div class="goal-task-row ${isGoalTaskDone(task) ? 'done' : ''}">
                                <span class="goal-task-check">${isGoalTaskDone(task) ? '✓' : '○'}</span>
                                <button class="goal-task-title" data-goals-action="open-project" data-project-id="${gEsc(project.id)}">${gEsc(task.title)}</button>
                                <span class="goal-task-project" style="--project-color: ${gColor(project.color)}">${gEsc(project.name)}</span>
                                <button class="goal-icon-btn" data-goals-action="unlink-task" data-project-id="${gEsc(project.id)}" data-task-id="${gEsc(task.id)}" title="Unlink from milestone">×</button>
                            </div>`).join('')
                        : '<p class="empty-state-small">No tasks linked. Link tasks from “Linked project tasks” below or from the task editor.</p>'}
                    </div>
                    ${m.statusHistory?.length ? `<div class="ms-history">Last status change: ${gEsc(goalStatusLabel(m.statusHistory[m.statusHistory.length - 1].status))} on ${gEsc(goalsShortDate(m.statusHistory[m.statusHistory.length - 1].at))}</div>` : ''}
                    <div class="ms-expand-actions">
                        <button class="btn btn-secondary btn-sm" data-goals-action="edit-milestone" data-ms-id="${gEsc(m.id)}">Edit</button>
                        <button class="btn btn-ghost btn-sm" data-goals-action="move-milestone" data-dir="-1" data-ms-id="${gEsc(m.id)}" ${index === 0 ? 'disabled' : ''}>↑ Move up</button>
                        <button class="btn btn-ghost btn-sm" data-goals-action="move-milestone" data-dir="1" data-ms-id="${gEsc(m.id)}" ${last ? 'disabled' : ''}>↓ Move down</button>
                        <button class="btn btn-ghost btn-sm goal-danger" data-goals-action="delete-milestone" data-ms-id="${gEsc(m.id)}">Delete</button>
                    </div>
                </div>` : ''}
        </div>`;
}

function renderLinkedProjectTasks(goal) {
    const projects = goalLinkedProjects(goal);
    if (!projects.length) {
        return '<p class="empty-state-small">No projects linked yet. Use “Link projects” to connect the projects where this goal’s work happens.</p>';
    }
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;

    return projects.map(project => {
        const tasks = project.tasks || [];
        const open = tasks.filter(t => !isGoalTaskDone(t));
        const recentDone = tasks.filter(t => isGoalTaskDone(t) && new Date(goalTaskCompletedAt(t) || 0).getTime() >= cutoff)
            .sort((a, b) => (goalTaskCompletedAt(b) || '').localeCompare(goalTaskCompletedAt(a) || ''));

        return `
            <div class="goal-project-block">
                <div class="goal-project-head">
                    <span class="goal-project-dot" style="background: ${gColor(project.color)}"></span>
                    <button class="goal-project-name" data-goals-action="open-project" data-project-id="${gEsc(project.id)}">${gEsc(project.name)}${project.archived ? ' <em>(archived)</em>' : ''}</button>
                    <span class="goal-project-counts">${open.length} open · ${recentDone.length} done in last 30 days</span>
                </div>
                ${open.length ? open.map(task => renderGoalTaskLinkRow(goal, task, project)).join('') : '<p class="empty-state-small">No open tasks.</p>'}
                ${recentDone.length ? `
                    <details class="goal-recent-done">
                        <summary>Recently completed (${recentDone.length})</summary>
                        ${recentDone.map(task => renderGoalTaskLinkRow(goal, task, project)).join('')}
                    </details>` : ''}
            </div>`;
    }).join('');
}

function renderGoalTaskLinkRow(goal, task, project) {
    const linkedElsewhere = task.milestoneId && !(goal.milestones || []).some(m => m.id === task.milestoneId)
        ? findMilestoneById(task.milestoneId) : null;
    const done = isGoalTaskDone(task);
    return `
        <div class="goal-task-row ${done ? 'done' : ''}">
            <span class="goal-task-check">${done ? '✓' : '○'}</span>
            <button class="goal-task-title" data-goals-action="open-project" data-project-id="${gEsc(project.id)}">${gEsc(task.title)}</button>
            <select class="goal-task-ms-select" data-task-ms="${gEsc(project.id)}|${gEsc(task.id)}" title="Link to a milestone">
                <option value="">No milestone</option>
                ${(goal.milestones || []).map(m => `<option value="${gEsc(m.id)}" ${task.milestoneId === m.id ? 'selected' : ''}>${gEsc(m.code)} · ${gEsc(m.name)}</option>`).join('')}
                ${linkedElsewhere ? `<option value="${gEsc(task.milestoneId)}" selected>${gEsc(linkedElsewhere.goal.code)} / ${gEsc(linkedElsewhere.milestone.code)} (other goal)</option>` : ''}
            </select>
        </div>`;
}

function renderCheckInTimeline(goal) {
    const entries = sortedCheckIns(goal);
    if (!entries.length) {
        return '<p class="empty-state-small">No check-ins yet. Monthly check-ins open on the 25th; you can add an update any time.</p>';
    }
    return `<div class="checkin-list">${entries.map(c => `
        <div class="checkin-item">
            <div class="checkin-item-head">
                <span class="checkin-date">${gEsc(goalsShortDate(c.date))}</span>
                <span class="checkin-type">${c.type === 'monthly' ? `Monthly · ${gEsc(goalsPeriodLabel(c.period))}` : 'Update'}</span>
                ${c.health ? `<span class="goal-health health-${gEsc(c.health)}">${gEsc(goalHealthLabel(c.health))}</span>` : ''}
                <span class="checkin-item-actions">
                    <button class="goal-icon-btn" data-goals-action="edit-checkin" data-checkin-id="${gEsc(c.id)}" title="Edit">✎</button>
                    <button class="goal-icon-btn" data-goals-action="delete-checkin" data-checkin-id="${gEsc(c.id)}" title="Delete">×</button>
                </span>
            </div>
            ${c.text ? `<div class="checkin-text">${formatNotesWithLinks(c.text)}</div>` : ''}
            ${c.next ? `<div class="checkin-next"><strong>Next:</strong> ${formatNotesWithLinks(c.next)}</div>` : ''}
        </div>`).join('')}</div>`;
}

function renderChecklistPanel(goal, checklist) {
    const done = checklist.items.filter(i => i.done).length;
    return `
        <section class="goal-panel">
            <div class="section-header">
                <h3>${gEsc(checklist.title)} <span class="goal-count">${done}/${checklist.items.length}</span></h3>
                <span>
                    <button class="goal-icon-btn" data-goals-action="rename-checklist" data-list-id="${gEsc(checklist.id)}" title="Rename">✎</button>
                    <button class="goal-icon-btn" data-goals-action="delete-checklist" data-list-id="${gEsc(checklist.id)}" title="Delete checklist">×</button>
                </span>
            </div>
            ${renderChecklistItems(checklist.items, 'check', checklist.id)}
            ${renderAddItemForm('check', checklist.id, 'Add a criterion…')}
        </section>`;
}

function renderChecklistItems(items, kind, listId) {
    if (!items.length) return '<p class="empty-state-small">Nothing here yet.</p>';
    return `<ul class="goal-checklist">${items.map(item => `
        <li class="${item.done ? 'done' : ''}">
            <label>
                <input type="checkbox" data-goal-item-toggle="${kind}" data-list-id="${gEsc(listId || '')}" data-item-id="${gEsc(item.id)}" ${item.done ? 'checked' : ''}>
                <span>${gEsc(item.text)}</span>
            </label>
            <span class="goal-item-actions">
                <button class="goal-icon-btn" data-goals-action="edit-item" data-kind="${kind}" data-list-id="${gEsc(listId || '')}" data-item-id="${gEsc(item.id)}" title="Edit">✎</button>
                <button class="goal-icon-btn" data-goals-action="delete-item" data-kind="${kind}" data-list-id="${gEsc(listId || '')}" data-item-id="${gEsc(item.id)}" title="Delete">×</button>
            </span>
        </li>`).join('')}</ul>`;
}

function renderAddItemForm(kind, listId, placeholder) {
    return `
        <form class="goal-add-item" data-goal-add-item="${kind}" data-list-id="${gEsc(listId || '')}">
            <input type="text" name="text" placeholder="${gEsc(placeholder)}" autocomplete="off">
            <button type="submit" class="btn btn-ghost btn-sm">Add</button>
        </form>`;
}

function renderScorecardPanel(goal) {
    return `
        <section class="goal-panel">
            <div class="section-header">
                <h3>Performance scorecard</h3>
                <button class="btn btn-secondary btn-sm" data-goals-action="add-metric">Add metric</button>
            </div>
            <div class="goal-table-wrap">
                <table class="goal-scorecard">
                    <thead><tr><th>Metric</th><th>Baseline</th><th>Target</th><th>Current</th><th></th></tr></thead>
                    <tbody>
                        ${goal.scorecard.map(row => `
                            <tr>
                                <td class="goal-metric-name">${gEsc(row.metric)}</td>
                                <td>${gEsc(row.baseline)}</td>
                                <td>${gEsc(row.target)}</td>
                                <td class="goal-metric-current">${row.current ? gEsc(row.current) : '<span class="goal-muted">—</span>'}</td>
                                <td class="goal-metric-actions">
                                    <button class="goal-icon-btn" data-goals-action="edit-metric" data-metric-id="${gEsc(row.id)}" title="Edit">✎</button>
                                    <button class="goal-icon-btn" data-goals-action="delete-metric" data-metric-id="${gEsc(row.id)}" title="Delete">×</button>
                                </td>
                            </tr>`).join('')}
                    </tbody>
                </table>
            </div>
        </section>`;
}

// ============================================
// GENERIC FIELDS MODAL
// ============================================

/**
 * fields: [{ key, label, type: 'text'|'textarea'|'date'|'select'|'color'|'checks', value,
 *            options?: [{ value, label }], required?, placeholder?, hint? }]
 */
function openGoalFieldsModal({ title, fields, submitLabel = 'Save', onSave }) {
    document.getElementById('goal-fields-title').textContent = title;
    document.getElementById('goal-fields-submit').textContent = submitLabel;
    const body = document.getElementById('goal-fields-body');

    body.innerHTML = fields.map(f => {
        const id = `goal-field-${f.key}`;
        const hint = f.hint ? `<small>${gEsc(f.hint)}</small>` : '';
        let control = '';
        switch (f.type) {
            case 'textarea':
                control = `<textarea id="${id}" name="${f.key}" rows="${f.rows || 3}" placeholder="${gEsc(f.placeholder || '')}" ${f.required ? 'required' : ''}>${gEsc(f.value)}</textarea>`;
                break;
            case 'select':
                control = `<select id="${id}" name="${f.key}">${f.options.map(o => `<option value="${gEsc(o.value)}" ${o.value === f.value ? 'selected' : ''}>${gEsc(o.label)}</option>`).join('')}</select>`;
                break;
            case 'color':
                control = `<div class="color-picker">${GOAL_COLOR_CHOICES.map(c => `
                    <label class="color-option">
                        <input type="radio" name="${f.key}" value="${c}" ${c === f.value ? 'checked' : ''}>
                        <span class="color-swatch" style="background: ${c}"></span>
                    </label>`).join('')}</div>`;
                break;
            case 'checks':
                control = f.options.length ? `<div class="goal-checks">${f.options.map(o => `
                    <label class="goal-check-option">
                        <input type="checkbox" name="${f.key}" value="${gEsc(o.value)}" ${(f.value || []).includes(o.value) ? 'checked' : ''}>
                        <span>${gEsc(o.label)}</span>
                    </label>`).join('')}</div>` : '<p class="empty-state-small">No projects available.</p>';
                break;
            default:
                control = `<input type="${f.type === 'date' ? 'date' : 'text'}" id="${id}" name="${f.key}" value="${gEsc(f.value)}" placeholder="${gEsc(f.placeholder || '')}" ${f.required ? 'required' : ''} autocomplete="off">`;
        }
        return `<div class="form-group"><label for="${id}">${gEsc(f.label)}</label>${control}${hint}</div>`;
    }).join('');

    goalsUi.fieldsModalSave = (form) => {
        const values = {};
        fields.forEach(f => {
            if (f.type === 'checks') {
                values[f.key] = Array.from(form.querySelectorAll(`input[name="${f.key}"]:checked`)).map(i => i.value);
            } else if (f.type === 'color') {
                values[f.key] = form.querySelector(`input[name="${f.key}"]:checked`)?.value || f.value;
            } else {
                values[f.key] = (form.elements[f.key]?.value ?? '').trim();
            }
        });
        return onSave(values);
    };

    document.getElementById('goal-fields-modal').classList.remove('hidden');
    setTimeout(() => body.querySelector('input[type="text"], textarea')?.focus(), 50);
}

async function handleGoalFieldsSubmit(e) {
    e.preventDefault();
    if (!goalsUi.fieldsModalSave) return;
    const save = goalsUi.fieldsModalSave;
    const result = save(e.target);
    if (result === false) return; // validation failed; keep modal open
    goalsUi.fieldsModalSave = null;
    closeAllModals();
    await result;
}

// ============================================
// GOAL / MILESTONE / ITEM ACTIONS
// ============================================

function openGoalEditor(goal = null) {
    const projectOptions = (state.data.projects || [])
        .filter(p => !p.archived || (goal?.linkedProjectIds || []).includes(p.id))
        .map(p => ({ value: p.id, label: p.archived ? `${p.name} (archived)` : p.name }));

    openGoalFieldsModal({
        title: goal ? 'Edit goal' : 'New goal',
        submitLabel: goal ? 'Save goal' : 'Create goal',
        fields: [
            { key: 'code', label: 'Number / code', type: 'text', value: goal?.code || String(goalsList().length + 1), placeholder: 'e.g. 4A' },
            { key: 'name', label: 'Goal name', type: 'text', value: goal?.name || '', required: true },
            { key: 'role', label: 'Your role', type: 'text', value: goal?.role || '' },
            { key: 'category', label: 'Category', type: 'text', value: goal?.category || '', placeholder: 'e.g. Platform development' },
            { key: 'success', label: 'Definition of success', type: 'textarea', rows: 2, value: goal?.success || '' },
            { key: 'definition', label: 'Goal definition', type: 'textarea', value: goal?.definition || '' },
            { key: 'startingPoint', label: 'Starting point', type: 'textarea', value: goal?.startingPoint || '' },
            { key: 'notes', label: 'Notes, dependencies, caveats', type: 'textarea', value: goal?.notes || '' },
            { key: 'color', label: 'Color', type: 'color', value: goal?.color || GOAL_COLOR_CHOICES[goalsList().length % GOAL_COLOR_CHOICES.length] },
            { key: 'linkedProjectIds', label: 'Linked projects', type: 'checks', value: goal?.linkedProjectIds || [], options: projectOptions,
              hint: 'Open tasks from linked projects appear on the goal, where you can link them to milestones.' }
        ],
        onSave: (v) => {
            if (!v.name) { showToast('Goal name is required', 'error'); return false; }
            if (goal) {
                Object.assign(goal, v);
                return goalsCommit('Goal saved');
            }
            const newGoal = {
                id: 'goal_' + generateId(),
                ...v,
                milestones: [],
                checklists: [{ id: generateId(), title: 'Definition of done', items: [] }],
                actionItems: [],
                scorecard: [],
                checkIns: [],
                createdAt: new Date().toISOString()
            };
            goalsRegister().items.push(newGoal);
            goalsUi.currentGoalId = newGoal.id;
            const p = goalsCommit('Goal created');
            switchView('goal-detail');
            renderGoalDetail();
            return p;
        }
    });
}

function openMilestoneEditor(goal, milestone = null) {
    const prefix = (goal.milestones?.[0]?.code || '').replace(/\d+$/, '') || 'M';
    openGoalFieldsModal({
        title: milestone ? `Edit milestone ${milestone.code}` : 'Add milestone',
        submitLabel: milestone ? 'Save milestone' : 'Add milestone',
        fields: [
            { key: 'code', label: 'ID', type: 'text', value: milestone?.code || `${prefix}${(goal.milestones || []).length + 1}` },
            { key: 'name', label: 'Milestone', type: 'text', value: milestone?.name || '', required: true },
            { key: 'deliverable', label: 'Deliverable', type: 'textarea', rows: 2, value: milestone?.deliverable || '' },
            { key: 'status', label: 'Status', type: 'select', value: milestone?.status || 'not-started',
              options: GOAL_MILESTONE_STATUSES.map(s => ({ value: s.id, label: s.label })) },
            { key: 'targetDate', label: 'Target date (optional)', type: 'date', value: milestone?.targetDate || '' },
            { key: 'notes', label: 'Notes / evidence', type: 'textarea', rows: 4, value: milestone?.notes || '',
              hint: 'Links are clickable. Markdown links [text](url) work too.' }
        ],
        onSave: (v) => {
            if (!v.name) { showToast('Milestone name is required', 'error'); return false; }
            if (milestone) {
                const status = v.status;
                delete v.status;
                Object.assign(milestone, v);
                setMilestoneStatus(milestone, status);
            } else {
                const m = { id: 'ms_' + generateId(), ...v, status: 'not-started', completedAt: null, statusHistory: [] };
                setMilestoneStatus(m, v.status);
                goal.milestones = goal.milestones || [];
                goal.milestones.push(m);
            }
            return goalsCommit('Milestone saved');
        }
    });
}

function setMilestoneStatus(milestone, status) {
    if (!status || milestone.status === status) return;
    milestone.status = status;
    milestone.statusHistory = milestone.statusHistory || [];
    milestone.statusHistory.push({ status, at: new Date().toISOString() });
    milestone.completedAt = status === 'done' ? new Date().toISOString() : null;
}

function clearTaskLinksToMilestones(milestoneIds) {
    const ids = new Set(milestoneIds);
    (state.data.projects || []).forEach(p => (p.tasks || []).forEach(t => {
        if (t.milestoneId && ids.has(t.milestoneId)) delete t.milestoneId;
    }));
}

function findProjectTask(projectId, taskId) {
    const project = (state.data.projects || []).find(p => p.id === projectId);
    return project?.tasks?.find(t => t.id === taskId) || null;
}

function getItemList(goal, kind, listId) {
    if (kind === 'action') return goal.actionItems || (goal.actionItems = []);
    return (goal.checklists || []).find(c => c.id === listId)?.items || null;
}

function handleGoalsClick(e) {
    const el = e.target.closest('[data-goals-action]');
    if (!el) return;
    // Clicks on controls inside a milestone row shouldn't toggle the row.
    if (el.dataset.goalsAction === 'toggle-milestone' && e.target.closest('select, button, a, input')) return;

    const action = el.dataset.goalsAction;
    const goal = getGoal(goalsUi.currentGoalId);
    const reg = goalsRegister();

    switch (action) {
        case 'import-2027':
            state.data.goals = buildGoalRegister2027();
            goalsCommit('2027 goal register imported');
            break;
        case 'start-blank': {
            const now = new Date();
            state.data.goals = {
                version: 1, title: `${now.getFullYear()} Goals`, year: now.getFullYear(),
                startPeriod: goalsPeriodKey(now), createdAt: now.toISOString(),
                objective: '', principles: [], items: []
            };
            goalsCommit();
            break;
        }
        case 'open-goal':
            openGoalDetail(el.dataset.goalId);
            break;
        case 'back':
            switchView('goals');
            break;
        case 'new-goal':
            openGoalEditor(null);
            break;
        case 'edit-goal':
            if (goal) openGoalEditor(goal);
            break;
        case 'delete-goal':
            if (goal && confirm(`Delete goal “${goal.name}”? Its milestones, checklists and check-ins will be removed. Project tasks are kept.`)) {
                clearTaskLinksToMilestones((goal.milestones || []).map(m => m.id));
                reg.items = reg.items.filter(g => g.id !== goal.id);
                goalsUi.currentGoalId = null;
                switchView('goals');
                goalsCommit('Goal deleted');
            }
            break;
        case 'edit-objective':
            openGoalFieldsModal({
                title: 'Edit objective',
                fields: [
                    { key: 'title', label: 'Page title', type: 'text', value: reg.title || '' },
                    { key: 'objective', label: 'Overarching objective', type: 'textarea', rows: 4, value: reg.objective || '' },
                    { key: 'principles', label: 'Operating principles (one per line)', type: 'textarea', rows: 4, value: (reg.principles || []).join('\n') }
                ],
                onSave: (v) => {
                    reg.title = v.title;
                    reg.objective = v.objective;
                    reg.principles = v.principles.split('\n').map(s => s.trim()).filter(Boolean);
                    return goalsCommit('Saved');
                }
            });
            break;
        case 'monthly-checkin':
            openCheckInModal({ mode: 'monthly' });
            break;
        case 'add-update':
            if (goal) openCheckInModal({ mode: 'single', goalId: goal.id });
            break;
        case 'edit-checkin': {
            if (!goal) break;
            const entry = (goal.checkIns || []).find(c => c.id === el.dataset.checkinId);
            if (!entry) break;
            if (entry.type === 'monthly') openCheckInModal({ mode: 'monthly', period: entry.period });
            else openCheckInModal({ mode: 'single', goalId: goal.id, editingId: entry.id });
            break;
        }
        case 'delete-checkin':
            if (goal && confirm('Delete this check-in?')) {
                goal.checkIns = (goal.checkIns || []).filter(c => c.id !== el.dataset.checkinId);
                goalsCommit();
            }
            break;
        case 'toggle-milestone': {
            const id = el.dataset.msId;
            if (goalsUi.expandedMilestones.has(id)) goalsUi.expandedMilestones.delete(id);
            else goalsUi.expandedMilestones.add(id);
            renderGoalDetail();
            break;
        }
        case 'add-milestone':
            if (goal) openMilestoneEditor(goal, null);
            break;
        case 'edit-milestone': {
            const m = goal?.milestones.find(x => x.id === el.dataset.msId);
            if (m) openMilestoneEditor(goal, m);
            break;
        }
        case 'move-milestone': {
            if (!goal) break;
            const i = goal.milestones.findIndex(x => x.id === el.dataset.msId);
            const j = i + Number(el.dataset.dir);
            if (i < 0 || j < 0 || j >= goal.milestones.length) break;
            [goal.milestones[i], goal.milestones[j]] = [goal.milestones[j], goal.milestones[i]];
            goalsCommit();
            break;
        }
        case 'delete-milestone': {
            const m = goal?.milestones.find(x => x.id === el.dataset.msId);
            if (m && confirm(`Delete milestone ${m.code} “${m.name}”? Linked tasks are kept but unlinked.`)) {
                clearTaskLinksToMilestones([m.id]);
                goal.milestones = goal.milestones.filter(x => x.id !== m.id);
                goalsCommit('Milestone deleted');
            }
            break;
        }
        case 'unlink-task': {
            const task = findProjectTask(el.dataset.projectId, el.dataset.taskId);
            if (task) { delete task.milestoneId; goalsCommit(); }
            break;
        }
        case 'open-project':
            goalsUi.returnToGoalId = state.currentView === 'goal-detail' ? goalsUi.currentGoalId : null;
            renderProjectDetail(el.dataset.projectId);
            // renderProjectDetail -> switchView clears returnToGoalId only for non-project views, so it survives.
            break;
        case 'add-checklist':
            if (!goal) break;
            openGoalFieldsModal({
                title: 'Add checklist',
                fields: [{ key: 'title', label: 'Checklist title', type: 'text', value: '', required: true, placeholder: 'e.g. Acceptance criteria' }],
                onSave: (v) => {
                    if (!v.title) return false;
                    goal.checklists = goal.checklists || [];
                    goal.checklists.push({ id: generateId(), title: v.title, items: [] });
                    return goalsCommit();
                }
            });
            break;
        case 'rename-checklist': {
            const list = goal?.checklists.find(c => c.id === el.dataset.listId);
            if (!list) break;
            openGoalFieldsModal({
                title: 'Rename checklist',
                fields: [{ key: 'title', label: 'Checklist title', type: 'text', value: list.title, required: true }],
                onSave: (v) => { if (!v.title) return false; list.title = v.title; return goalsCommit(); }
            });
            break;
        }
        case 'delete-checklist': {
            const list = goal?.checklists.find(c => c.id === el.dataset.listId);
            if (list && confirm(`Delete checklist “${list.title}”?`)) {
                goal.checklists = goal.checklists.filter(c => c.id !== list.id);
                goalsCommit();
            }
            break;
        }
        case 'edit-item': {
            const items = goal && getItemList(goal, el.dataset.kind, el.dataset.listId);
            const item = items?.find(i => i.id === el.dataset.itemId);
            if (!item) break;
            openGoalFieldsModal({
                title: 'Edit item',
                fields: [{ key: 'text', label: 'Text', type: 'textarea', rows: 3, value: item.text, required: true }],
                onSave: (v) => { if (!v.text) return false; item.text = v.text; return goalsCommit(); }
            });
            break;
        }
        case 'delete-item': {
            const items = goal && getItemList(goal, el.dataset.kind, el.dataset.listId);
            const idx = items ? items.findIndex(i => i.id === el.dataset.itemId) : -1;
            if (idx >= 0 && confirm('Delete this item?')) {
                items.splice(idx, 1);
                goalsCommit();
            }
            break;
        }
        case 'add-metric':
        case 'edit-metric': {
            if (!goal) break;
            const row = action === 'edit-metric' ? goal.scorecard.find(r => r.id === el.dataset.metricId) : null;
            openGoalFieldsModal({
                title: row ? 'Edit metric' : 'Add scorecard metric',
                fields: [
                    { key: 'metric', label: 'Metric', type: 'text', value: row?.metric || '', required: true },
                    { key: 'baseline', label: 'Baseline', type: 'text', value: row?.baseline || '' },
                    { key: 'target', label: 'Success criterion / target', type: 'text', value: row?.target || '' },
                    { key: 'current', label: 'Current value', type: 'text', value: row?.current || '', placeholder: 'Latest measured value' }
                ],
                onSave: (v) => {
                    if (!v.metric) return false;
                    if (row) Object.assign(row, v);
                    else { goal.scorecard = goal.scorecard || []; goal.scorecard.push({ id: generateId(), ...v }); }
                    return goalsCommit('Scorecard updated');
                }
            });
            break;
        }
        case 'delete-metric':
            if (goal && confirm('Delete this metric?')) {
                goal.scorecard = goal.scorecard.filter(r => r.id !== el.dataset.metricId);
                goalsCommit();
            }
            break;
    }
}

function handleGoalsChange(e) {
    const goal = getGoal(goalsUi.currentGoalId);
    const t = e.target;

    if (t.dataset.msStatus && goal) {
        const m = goal.milestones.find(x => x.id === t.dataset.msStatus);
        if (m) { setMilestoneStatus(m, t.value); goalsCommit(`${m.code}: ${goalStatusLabel(t.value)}`); }
        return;
    }
    if (t.dataset.taskMs) {
        const [projectId, taskId] = t.dataset.taskMs.split('|');
        const task = findProjectTask(projectId, taskId);
        if (!task) return;
        if (t.value) task.milestoneId = t.value;
        else delete task.milestoneId;
        goalsCommit();
        return;
    }
    if (t.dataset.goalItemToggle && goal) {
        const items = getItemList(goal, t.dataset.goalItemToggle, t.dataset.listId);
        const item = items?.find(i => i.id === t.dataset.itemId);
        if (item) { item.done = t.checked; goalsCommit(); }
    }
}

function handleGoalsSubmit(e) {
    const form = e.target.closest('[data-goal-add-item]');
    if (!form) return;
    e.preventDefault();
    const goal = getGoal(goalsUi.currentGoalId);
    const text = form.elements.text.value.trim();
    if (!goal || !text) return;
    const items = getItemList(goal, form.dataset.goalAddItem, form.dataset.listId);
    if (!items) return;
    items.push({ id: generateId(), text, done: false });
    goalsCommit().then(() => {
        // Keep focus in the add box so several items can be entered quickly.
        document.querySelector(`[data-goal-add-item="${form.dataset.goalAddItem}"][data-list-id="${CSS.escape(form.dataset.listId)}"] input`)?.focus();
    });
}

// ============================================
// CHECK-INS
// ============================================

function goalSinceSummary(goal, sinceIso) {
    const since = sinceIso || goal.createdAt || goalsRegister()?.createdAt || '1970-01-01';
    const completed = goalRelatedTasks(goal).filter(({ task }) => {
        const at = goalTaskCompletedAt(task);
        return isGoalTaskDone(task) && at && at > since;
    });
    const msChanges = (goal.milestones || [])
        .filter(m => (m.statusHistory || []).some(h => h.at > since))
        .map(m => `${m.code} → ${goalStatusLabel(m.status)}`);
    return { completed, msChanges };
}

function openCheckInModal({ mode, goalId = null, editingId = null, period = null }) {
    const goals = mode === 'single' ? [getGoal(goalId)].filter(Boolean) : goalsList();
    if (!goals.length) { showToast('Add a goal first', 'error'); return; }

    const periodKey = period || getDueGoalCheckInPeriod() || goalsPeriodKey(new Date());
    goalsUi.checkIn = { mode, goalIds: goals.map(g => g.id), editingId };

    const editing = editingId ? (goals[0].checkIns || []).find(c => c.id === editingId) : null;
    document.getElementById('goal-checkin-title').textContent =
        mode === 'monthly' ? 'Monthly check-in' : (editing ? `Edit update · ${goals[0].name}` : `Add update · ${goals[0].name}`);

    const body = document.getElementById('goal-checkin-body');
    const header = mode === 'monthly'
        ? `<div class="form-group">
               <label for="goal-checkin-period">Month</label>
               <input type="month" id="goal-checkin-period" value="${gEsc(periodKey)}" required>
               <small>Each goal gets one monthly entry per month. Leave a goal blank to skip it.</small>
           </div>`
        : `<div class="form-group">
               <label for="goal-checkin-date">Date</label>
               <input type="date" id="goal-checkin-date" value="${gEsc(editing?.date || getToday())}" required>
           </div>`;

    body.innerHTML = header + goals.map(goal => {
        const existing = mode === 'monthly'
            ? (goal.checkIns || []).find(c => c.type === 'monthly' && c.period === periodKey)
            : editing;
        const previous = sortedCheckIns(goal).find(c => c.id !== existing?.id);
        const since = goalSinceSummary(goal, previous?.createdAt);
        const progress = goalMilestoneProgress(goal);
        const sinceBits = [];
        if (since.completed.length) sinceBits.push(`${since.completed.length} task${since.completed.length === 1 ? '' : 's'} completed`);
        if (since.msChanges.length) sinceBits.push(since.msChanges.join(', '));

        return `
            <div class="checkin-goal" data-checkin-goal="${gEsc(goal.id)}" style="--goal-color: ${gColor(goal.color)}">
                <div class="checkin-goal-head">
                    <span class="goal-code">${gEsc(goal.code)}</span>
                    <strong>${gEsc(goal.name)}</strong>
                    <span class="checkin-goal-progress">${progress.done}/${progress.total} milestones</span>
                </div>
                <div class="checkin-since">
                    ${previous ? `Since ${gEsc(goalsShortDate(previous.date))}` : 'So far'}:
                    ${sinceBits.length ? gEsc(sinceBits.join(' · ')) : 'no recorded task or milestone changes'}
                    ${since.completed.length ? `<details><summary>Show tasks</summary><ul>${since.completed.slice(0, 12).map(({ task }) => `<li>${gEsc(task.title)}</li>`).join('')}</ul></details>` : ''}
                </div>
                <div class="health-picker" role="radiogroup" aria-label="Health">
                    ${GOAL_HEALTH.map(h => `
                        <label class="health-option health-${h.id}">
                            <input type="radio" name="health-${gEsc(goal.id)}" value="${h.id}" ${existing?.health === h.id ? 'checked' : ''}>
                            <span>${h.label}</span>
                        </label>`).join('')}
                </div>
                <textarea name="text" rows="3" placeholder="Progress, wins, blockers…">${gEsc(existing?.text || '')}</textarea>
                <input type="text" name="next" placeholder="Focus for next period (optional)" value="${gEsc(existing?.next || '')}" autocomplete="off">
            </div>`;
    }).join('');

    document.getElementById('goal-checkin-modal').classList.remove('hidden');
}

async function handleGoalCheckInSubmit(e) {
    e.preventDefault();
    const ctx = goalsUi.checkIn;
    if (!ctx) return;
    const now = new Date().toISOString();
    let saved = 0;

    if (ctx.mode === 'monthly') {
        const period = document.getElementById('goal-checkin-period').value;
        if (!/^\d{4}-\d{2}$/.test(period)) { showToast('Pick a month', 'error'); return; }
        ctx.goalIds.forEach(goalId => {
            const goal = getGoal(goalId);
            const block = document.querySelector(`[data-checkin-goal="${CSS.escape(goalId)}"]`);
            if (!goal || !block) return;
            const health = block.querySelector(`input[name="health-${CSS.escape(goalId)}"]:checked`)?.value || '';
            const text = block.querySelector('textarea[name="text"]').value.trim();
            const next = block.querySelector('input[name="next"]').value.trim();
            goal.checkIns = goal.checkIns || [];
            const existing = goal.checkIns.find(c => c.type === 'monthly' && c.period === period);
            if (!health && !text && !next) {
                if (existing) goal.checkIns = goal.checkIns.filter(c => c !== existing);
                return;
            }
            if (existing) Object.assign(existing, { health, text, next, updatedAt: now });
            else goal.checkIns.push({ id: generateId(), type: 'monthly', period, date: getToday(), createdAt: now, health, text, next });
            saved++;
        });
        if (!saved) { showToast('Nothing entered — add a note or health for at least one goal', 'error'); return; }
    } else {
        const goal = getGoal(ctx.goalIds[0]);
        const block = document.querySelector(`[data-checkin-goal="${CSS.escape(ctx.goalIds[0])}"]`);
        if (!goal || !block) return;
        const date = document.getElementById('goal-checkin-date').value || getToday();
        const health = block.querySelector(`input[name="health-${CSS.escape(goal.id)}"]:checked`)?.value || '';
        const text = block.querySelector('textarea[name="text"]').value.trim();
        const next = block.querySelector('input[name="next"]').value.trim();
        if (!health && !text && !next) { showToast('Add a note or health status', 'error'); return; }
        goal.checkIns = goal.checkIns || [];
        const existing = ctx.editingId ? goal.checkIns.find(c => c.id === ctx.editingId) : null;
        if (existing) Object.assign(existing, { date, period: date.slice(0, 7), health, text, next, updatedAt: now });
        else goal.checkIns.push({ id: generateId(), type: 'update', period: date.slice(0, 7), date, createdAt: now, health, text, next });
        saved = 1;
    }

    goalsUi.checkIn = null;
    closeAllModals();
    await goalsCommit(ctx.mode === 'monthly' ? `Check-in saved for ${saved} goal${saved === 1 ? '' : 's'}` : 'Update saved');
}

// ============================================
// TASK MODAL + TASK LIST INTEGRATION
// ============================================

// Fills the optional "Goal milestone" picker in the task modal. Hidden when there
// are no goals, no project selected, or the task is a subtask.
function populateTaskMilestoneSelect(projectId, selectedId = null, { isSubtask = false } = {}) {
    const group = document.getElementById('task-milestone-group');
    const select = document.getElementById('task-milestone');
    if (!group || !select) return;

    const goals = goalsList().filter(g => (g.milestones || []).length);
    if (!goals.length || !projectId || isSubtask) {
        group.classList.add('hidden');
        select.innerHTML = '';
        return;
    }

    const linkedFirst = goals.slice().sort((a, b) =>
        Number((b.linkedProjectIds || []).includes(projectId)) - Number((a.linkedProjectIds || []).includes(projectId)));

    select.innerHTML = '<option value="">No milestone</option>' + linkedFirst.map(g => `
        <optgroup label="${gEsc(`${g.code}. ${g.name}${(g.linkedProjectIds || []).includes(projectId) ? '' : ' (not linked to this project)'}`)}">
            ${g.milestones.map(m => `<option value="${gEsc(m.id)}">${gEsc(m.code)} · ${gEsc(m.name)}${m.status === 'done' ? ' ✓' : ''}</option>`).join('')}
        </optgroup>`).join('');
    select.value = selectedId && findMilestoneById(selectedId) ? selectedId : '';
    group.classList.remove('hidden');
}

// Returns the chosen milestone id (or null for none), or undefined when the
// picker isn't shown — in which case the caller must leave the task's link alone.
function readTaskMilestoneSelection() {
    const group = document.getElementById('task-milestone-group');
    const select = document.getElementById('task-milestone');
    if (!group || !select || group.classList.contains('hidden')) return undefined;
    return select.value || null;
}

function goalMilestoneChipHTML(task) {
    const found = findMilestoneById(task?.milestoneId);
    if (!found) return '';
    const { goal, milestone } = found;
    return `<span class="task-milestone-chip" style="--goal-color: ${gColor(goal.color)}" title="${gEsc(`Goal ${goal.code}: ${goal.name} — ${goalStatusLabel(milestone.status)}`)}">◆ ${gEsc(milestone.code)} · ${gEsc(milestone.name)}</span>`;
}

// ============================================
// INIT
// ============================================

function initGoals() {
    document.getElementById('goals-root')?.addEventListener('click', handleGoalsClick);
    const detail = document.getElementById('goal-detail-root');
    detail?.addEventListener('click', handleGoalsClick);
    detail?.addEventListener('change', handleGoalsChange);
    detail?.addEventListener('submit', handleGoalsSubmit);

    document.getElementById('goals-root')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && e.target.matches('.goal-card')) openGoalDetail(e.target.dataset.goalId);
    });

    document.getElementById('goal-fields-form')?.addEventListener('submit', handleGoalFieldsSubmit);
    document.getElementById('goal-checkin-form')?.addEventListener('submit', handleGoalCheckInSubmit);

    // Switching the month in a monthly check-in reloads that month's entries.
    document.getElementById('goal-checkin-body')?.addEventListener('change', (e) => {
        if (e.target.id !== 'goal-checkin-period' || !/^\d{4}-\d{2}$/.test(e.target.value)) return;
        const typed = Array.from(document.querySelectorAll('#goal-checkin-body textarea, #goal-checkin-body input[name="next"]'))
            .some(el => el.value.trim() && el.defaultValue.trim() !== el.value.trim());
        if (typed && !confirm('Switch month? Unsaved notes in this form will be replaced with that month’s entries.')) {
            e.target.value = e.target.defaultValue;
            return;
        }
        openCheckInModal({ mode: 'monthly', period: e.target.value });
    });

    // Repopulate the milestone picker when the task's project changes.
    document.getElementById('task-project')?.addEventListener('change', (e) => {
        const current = document.getElementById('task-milestone')?.value || null;
        populateTaskMilestoneSelect(e.target.value, current, { isSubtask: !!document.getElementById('task-parent-id')?.value });
    });

    // Keep the "check-in due" badge fresh across midnight / month boundaries.
    setInterval(renderGoalsNavBadge, 60 * 60 * 1000);
}
