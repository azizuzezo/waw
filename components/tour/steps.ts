// =============================================================================
// Guided "Journey" tour — step definitions.
// Each step targets an element via a [data-tour="..."] attribute and teaches:
// what it is, why it exists, when to use it, and a best-practice tip.
// =============================================================================

export type TourStep = {
  id: string;
  /** CSS selector of the element to highlight. Omit for a centered step. */
  target?: string;
  title: string;
  what: string;
  why?: string;
  when?: string;
  tip?: string;
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    target: '[data-tour="journey"]',
    title: 'Welcome to Waw 👋',
    what: 'This is your team workspace — where projects, tasks, schedules, and notes come together on one screen.',
    why: 'So you never have to jump between apps to know what is going on.',
    when: 'Open it every morning to get a picture of your day.',
    tip: 'You can skip this tour at any time and replay it from the Guided Tour button.',
  },
  {
    id: 'pulse',
    target: '[data-tour="pulse"]',
    title: 'Workspace Pulse',
    what: 'A quick snapshot of your team: active projects, open tasks, what was completed this week, and member count.',
    why: 'Gives you a feel for the state of the team at a glance, without reading reports.',
    when: 'Glance at it when you open the dashboard to catch big changes.',
    tip: 'A sudden jump in numbers usually means something needs attention — dig in.',
  },
  {
    id: 'focus',
    target: '[data-tour="focus"]',
    title: 'Today\'s Focus',
    what: 'Your own most urgent tasks — the overdue ones and the ones due today.',
    why: 'Answers the most important question every morning: "What should I work on right now?"',
    when: 'Use it as your personal daily to-do list; check items off as you finish.',
    tip: 'Clear the ones labeled "Overdue" first so they do not pile up.',
  },
  {
    id: 'timeline',
    target: '[data-tour="timeline"]',
    title: 'Work Timeline',
    what: 'Upcoming team tasks, grouped by time: today, tomorrow, and this week.',
    why: 'Helps you plan ahead and avoid colliding deadlines.',
    when: 'Review it at the start of the day or when planning your week.',
    tip: 'Click any task to open its details and add notes.',
  },
  {
    id: 'activity',
    target: '[data-tour="activity"]',
    title: 'Team Activity',
    what: 'A live stream of what changed: tasks moved, new comments, members joining.',
    why: 'Answers "What changed today?" without needing a status meeting.',
    when: 'Check it midday to stay aligned with your teammates.',
    tip: 'The latest activity appears at the top — scroll to see earlier history.',
  },
  {
    id: 'momentum',
    target: '[data-tour="momentum"]',
    title: 'Project Momentum',
    what: 'Active projects and their progress — how many tasks are done out of the total.',
    why: 'Shows which projects are moving and which need a push.',
    when: 'Use it in weekly sessions to review team progress.',
    tip: 'Progress that has not moved in a while usually means something is stuck.',
  },
  {
    id: 'nav-projects',
    target: '[data-tour="nav-projects"]',
    title: 'Projects',
    what: 'Where all your team projects live. Each project holds its own tasks, notes, and deadlines.',
    why: 'Separates work into clear containers so the team knows the context.',
    when: 'Create a new project whenever you start a new initiative or client.',
    tip: 'Give each project an icon and color so it is easy to recognize at a glance.',
  },
  {
    id: 'nav-tasks',
    target: '[data-tour="nav-tasks"]',
    title: 'Tasks & Kanban Board',
    what: 'All tasks in a list view or a kanban board you can drag between columns.',
    why: 'Makes work status visible — from "To Do" to "Done".',
    when: 'Move cards when status changes; set priorities and deadlines.',
    tip: 'Drag a card to the "Done" column to celebrate team progress. 🎉',
  },
  {
    id: 'nav-calendar',
    target: '[data-tour="nav-calendar"]',
    title: 'Calendar',
    what: 'All team deadlines and schedules in one shared calendar view.',
    why: 'Prevents schedule clashes and missed deadlines.',
    when: 'Review it at the start of the week to see the workload ahead.',
    tip: 'Pair it with the Timeline on the dashboard for daily planning.',
  },
  {
    id: 'nav-notes',
    target: '[data-tour="nav-notes"]',
    title: 'Notes',
    what: 'Collaborative documents for meeting minutes, SOPs, and project briefs.',
    why: 'Keeps team knowledge in one place instead of scattered across chat.',
    when: 'Write down important decisions so the team has a single source of truth.',
    tip: 'Link notes to related projects so they are easy to find again.',
  },
  {
    id: 'nav-team',
    target: '[data-tour="nav-team"]',
    title: 'Team Members',
    what: 'Manage who is in the workspace and set their roles and access.',
    why: 'Ensures the right people have the right access.',
    when: 'Invite new members or change roles as the team grows.',
    tip: 'Use the "Viewer" role for clients who only need to follow along.',
  },
  {
    id: 'nav-settings',
    target: '[data-tour="nav-settings"]',
    title: 'Workspace Settings',
    what: 'Set your workspace name, logo, and preferences.',
    why: 'Makes the workspace feel like your team\'s own.',
    when: 'Adjust it during initial setup or when your branding changes.',
    tip: 'Your workspace logo appears in the sidebar and on invitations.',
  },
  {
    id: 'search',
    target: '[data-tour="global-search"]',
    title: 'Search & Command Palette',
    what: 'Find anything — projects, tasks, notes — or run quick commands.',
    why: 'The fastest way to get around without lifting your hands from the keyboard.',
    when: 'When you know what you are looking for but do not want to click through menus.',
    tip: 'Press ⌘K (or Ctrl+K) to open it from anywhere.',
  },
  {
    id: 'notifications',
    target: '[data-tour="notifications"]',
    title: 'Notifications',
    what: 'Alerts when you are assigned something, mentioned, or a deadline is near.',
    why: 'So nothing important slips by.',
    when: 'Check them regularly; mark them as read to stay focused.',
    tip: 'A blue dot marks unread notifications.',
  },
  {
    id: 'finish',
    target: '[data-tour="journey"]',
    title: 'You are ready to work! 🚀',
    what: 'That is the short tour. You can always replay it from this Guided Tour button.',
    why: 'Waw is designed to be easy to learn as you go.',
    when: 'Replay it whenever you forget, or when a new member joins.',
    tip: 'Start by creating your first project, then add a few tasks. Happy working!',
  },
];
