export const tourDict = {
  en: {
    // Shared tour chrome (TourOverlay.tsx)
    tourProgressLabel: 'Step {current} of {total}',
    tourSkipTour: 'Skip tour',
    tourBackButton: 'Back',
    tourNextButton: 'Next',
    tourFinishButton: 'Done',
    tourLabelWhy: 'Why',
    tourLabelWhen: 'When',
    tourLabelTip: 'Tip',

    // JourneyButton.tsx
    tourJourneyButtonLabel: 'Guided Tour',

    // Step: welcome
    tourStepWelcomeTitle: 'Welcome to Waw 👋',
    tourStepWelcomeWhat: 'This is your team workspace — where projects, tasks, schedules, and notes come together in one screen.',
    tourStepWelcomeWhy: "So you never have to jump between apps to know what's going on.",
    tourStepWelcomeWhen: 'Open it every morning to get a picture of your day.',
    tourStepWelcomeTip: 'You can skip this tour anytime, and replay it via the Guided Tour button.',

    // Step: pulse
    tourStepPulseTitle: 'Workspace Pulse',
    tourStepPulseWhat: "A quick snapshot of your team's state: active projects, open tasks, tasks completed this week, and member count.",
    tourStepPulseWhy: 'Gives you a feel for how the team is doing at a glance, without reading a report.',
    tourStepPulseWhen: 'Check it whenever you open the dashboard to catch big changes.',
    tourStepPulseTip: 'A number that spikes is usually a sign something needs attention — dig deeper.',

    // Step: focus
    tourStepFocusTitle: "Today's Focus",
    tourStepFocusWhat: 'A list of your own most urgent tasks — the overdue ones and the ones due today.',
    tourStepFocusWhy: 'Answers the most important question every morning: "What should I work on now?"',
    tourStepFocusWhen: "Use it as your personal daily to-do list; check items off as you finish them.",
    tourStepFocusTip: 'Clear the ones labeled "Overdue" first so they don\'t pile up.',

    // Step: timeline
    tourStepTimelineTitle: 'Work Timeline',
    tourStepTimelineWhat: "Your team's upcoming tasks, grouped by time: today, tomorrow, and this week.",
    tourStepTimelineWhy: 'Helps you plan ahead and avoid clashing deadlines.',
    tourStepTimelineWhen: 'Review it at the start of the day or when planning your week.',
    tourStepTimelineTip: 'Click any task to open its details and add notes.',

    // Step: activity
    tourStepActivityTitle: 'Team Activity',
    tourStepActivityWhat: 'A live feed of what changed: tasks moved, new comments, members joining.',
    tourStepActivityWhy: 'Answers "What changed today?" without needing a status meeting.',
    tourStepActivityWhen: 'Check it during the day to stay in sync with your teammates.',
    tourStepActivityTip: 'The latest activity appears at the top — scroll down to see earlier history.',

    // Step: momentum
    tourStepMomentumTitle: 'Project Momentum',
    tourStepMomentumWhat: 'Active projects and their progress — how many tasks are done out of the total.',
    tourStepMomentumWhy: 'Shows which projects are moving forward and which need a push.',
    tourStepMomentumWhen: 'Use it during your weekly session to review team progress.',
    tourStepMomentumTip: "Progress that hasn't moved in a while is usually a sign something's stuck.",

    // Step: nav-projects
    tourStepNavProjectsTitle: 'Projects',
    tourStepNavProjectsWhat: "Where all your team's projects live. Each project holds its own tasks, notes, and deadlines.",
    tourStepNavProjectsWhy: 'Separates work into clear containers so the team always knows the context.',
    tourStepNavProjectsWhen: 'Create a new project whenever you start a new initiative or client.',
    tourStepNavProjectsTip: 'Give it an icon and color so projects are easy to recognize at a glance.',

    // Step: nav-tasks
    tourStepNavTasksTitle: 'Tasks & Kanban Board',
    tourStepNavTasksWhat: 'All tasks in a list view or a kanban board you can drag between columns.',
    tourStepNavTasksWhy: 'Makes the status of work visible — from "To Do" all the way to "Done".',
    tourStepNavTasksWhen: "Drag a card when its status changes; set priorities and deadlines.",
    tourStepNavTasksTip: 'Drag a card to the "Done" column to celebrate the team\'s progress. 🎉',

    // Step: nav-calendar
    tourStepNavCalendarTitle: 'Calendar',
    tourStepNavCalendarWhat: "All your team's deadlines and schedules in one shared calendar view.",
    tourStepNavCalendarWhy: 'Prevents scheduling conflicts and missed deadlines.',
    tourStepNavCalendarWhen: 'Review it at the start of the week to see the upcoming workload.',
    tourStepNavCalendarTip: 'Pair it with the dashboard Timeline for daily planning.',

    // Step: nav-notes
    tourStepNavNotesTitle: 'Notes',
    tourStepNavNotesWhat: 'Collaborative documents for meeting minutes, SOPs, and project briefs.',
    tourStepNavNotesWhy: "Keeps the team's knowledge in one place instead of scattered across chats.",
    tourStepNavNotesWhen: 'Write down important decisions so the team has a single source of truth.',
    tourStepNavNotesTip: "Link a note to its related project so it's easy to find again.",

    // Step: nav-team
    tourStepNavTeamTitle: 'Team Members',
    tourStepNavTeamWhat: "Manage who's in the workspace and set their roles and access.",
    tourStepNavTeamWhy: 'Makes sure the right people have the right access.',
    tourStepNavTeamWhen: 'Invite new members or change roles as your team grows.',
    tourStepNavTeamTip: 'Use the "Viewer" role for clients who only need to keep an eye on things.',

    // Step: nav-settings
    tourStepNavSettingsTitle: 'Workspace Settings',
    tourStepNavSettingsWhat: "Set your workspace's name, logo, and preferences.",
    tourStepNavSettingsWhy: 'Makes the workspace feel like it belongs to your team.',
    tourStepNavSettingsWhen: 'Adjust it during initial setup or whenever your branding changes.',
    tourStepNavSettingsTip: 'The workspace logo appears in the sidebar and on invitations.',

    // Step: search
    tourStepSearchTitle: 'Search & Command Palette',
    tourStepSearchWhat: 'Search for anything — projects, tasks, notes — or run a quick command.',
    tourStepSearchWhy: 'The fastest way to get around without lifting your hands off the keyboard.',
    tourStepSearchWhen: "When you know what you're looking for but don't feel like clicking through menus.",
    tourStepSearchTip: 'Press ⌘K (or Ctrl+K) to open it from anywhere.',

    // Step: notifications
    tourStepNotificationsTitle: 'Notifications',
    tourStepNotificationsWhat: "Alerts when you're assigned, mentioned, or a deadline is coming up.",
    tourStepNotificationsWhy: 'So nothing important slips by unnoticed.',
    tourStepNotificationsWhen: 'Check it periodically; mark items as read to stay focused.',
    tourStepNotificationsTip: 'A blue dot means there are unread notifications.',

    // Step: finish
    tourStepFinishTitle: "You're all set! 🚀",
    tourStepFinishWhat: "That's the short tour. You can always replay it using this Guided Tour button.",
    tourStepFinishWhy: 'Waw is designed to be easy to learn as you go.',
    tourStepFinishWhen: 'Replay it whenever you forget something, or when a new member joins.',
    tourStepFinishTip: 'Start by creating your first project, then add a few tasks. Happy working!',
  },
};
