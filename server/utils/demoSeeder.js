const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const Organization = require('../models/Organization');
const User = require('../models/User');
const Bug = require('../models/Bug');
const Project = require('../models/Project');
const {
  generateProjectApiKey,
  buildCrashFingerprint,
} = require('../controllers/projectController');

const DEMO_ORG_NAME = 'RetroStudio Demo';
const DEMO_INVITE_CODE = 'DEMO2026';
const DEMO_ADMIN_EMAIL = 'demo@squashbugs.app';

const DEMO_USERS = [
  { name: 'Alex Rivera', email: DEMO_ADMIN_EMAIL, role: 'Admin' },
  { name: 'Priya Sharma', email: 'priya.demo@squashbugs.app', role: 'Member' },
  { name: 'Marcus Chen', email: 'marcus.demo@squashbugs.app', role: 'Member' },
];

const ensureDemoUser = async ({ name, email, role }, orgId) => {
  let user = await User.findOne({ email });

  if (!user) {
    const rawPassword = crypto.randomBytes(16).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(rawPassword, salt);

    user = await User.create({
      name,
      email,
      password: hashedPassword,
      organizationId: orgId,
      role,
    });
  } else {
    let needsSave = false;

    if (user.name !== name) {
      user.name = name;
      needsSave = true;
    }
    if (user.role !== role) {
      user.role = role;
      needsSave = true;
    }
    if (!user.organizationId || user.organizationId.toString() !== orgId.toString()) {
      user.organizationId = orgId;
      needsSave = true;
    }

    if (needsSave) {
      await user.save();
    }
  }

  return user;
};

const ensureDemoEntities = async () => {
  let org = await Organization.findOne({
    $or: [{ inviteCode: DEMO_INVITE_CODE }, { name: DEMO_ORG_NAME }],
  });

  if (!org) {
    org = await Organization.create({
      name: DEMO_ORG_NAME,
      inviteCode: DEMO_INVITE_CODE,
    });
  } else if (org.name !== DEMO_ORG_NAME || org.inviteCode !== DEMO_INVITE_CODE) {
    org.name = DEMO_ORG_NAME;
    org.inviteCode = DEMO_INVITE_CODE;
    await org.save();
  }

  const [alex, priya, marcus] = await Promise.all(
    DEMO_USERS.map((demoUser) => ensureDemoUser(demoUser, org._id))
  );

  if (!org.admin || org.admin.toString() !== alex._id.toString()) {
    org.admin = alex._id;
    await org.save();
  }

  return { org, adminUser: alex, priya, marcus };
};

const buildSampleProjects = ({ orgId, createdBy }) => [
  {
    name: 'Web Storefront',
    key: 'WEB',
    liveUrl: 'https://store.retrostudio.app',
    repoUrl: 'https://github.com/retrostudio/web-storefront',
    apiKey: generateProjectApiKey(),
    organizationId: orgId,
    createdBy,
  },
  {
    name: 'Mobile App',
    key: 'MOB',
    liveUrl: 'https://m.retrostudio.app',
    repoUrl: 'https://github.com/retrostudio/mobile-app',
    apiKey: generateProjectApiKey(),
    organizationId: orgId,
    createdBy,
  },
  {
    name: 'Payments API',
    key: 'PAY',
    liveUrl: 'https://api.retrostudio.app',
    repoUrl: 'https://github.com/retrostudio/payments-api',
    apiKey: generateProjectApiKey(),
    organizationId: orgId,
    createdBy,
  },
];

const buildSampleBugs = ({ orgId, adminUser, priya, marcus, projects }) => {
  const [webProject, mobileProject, paymentsProject] = projects;
  const now = Date.now();
  const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000);

  return [
    {
      title: 'Checkout submit button freezes on Safari mobile',
      description:
        "When customers tap 'Complete Purchase' on iOS Safari 17+ after autofilling their shipping address, the button enters a disabled spinner state and never triggers the payment intent request. Network inspection shows the touch event handler throws an unhandled TypeError inside the form validation hook when Apple Pay availability is checked asynchronously. Refreshing the checkout page clears the form state and forces users to re-enter their card details.",
      status: 'To Do',
      priority: 'Critical',
      source: 'Auto-Captured',
      pageUrl: 'https://store.retrostudio.app/checkout',
      fingerprint: buildCrashFingerprint(
        webProject._id.toString(),
        'Checkout submit button freezes on Safari mobile',
        ''
      ),
      occurrences: 7,
      lastSeenAt: new Date(),
      isRegression: true,
      tags: ['Auto-Captured', 'Frontend', 'Mobile', 'Checkout'],
      organizationId: orgId,
      projectId: webProject._id,
      createdBy: null,
      assignedTo: priya._id,
      comments: [
        {
          text: 'Reproduced this consistently on iPhone 15 Safari — looks related to the async Apple Pay check blocking submit.',
          createdBy: priya._id,
          createdAt: hoursAgo(2),
        },
        {
          text: 'Regression detected: This previously squashed crash occurred again in production (hit #7).',
          createdBy: null,
          authorName: 'Squash Monitor',
          createdAt: hoursAgo(0.1),
        },
      ],
      createdAt: hoursAgo(3),
      updatedAt: hoursAgo(0.1),
    },
    {
      title: 'JWT token refresh fails silently after 24h idle session',
      description:
        'If a user leaves their dashboard tab open overnight and clicks any board card after 24 hours, the background token validation returns 401 without redirecting to login or surfacing an error banner. Pending mutations appear stuck until the user manually reloads the browser window.',
      status: 'To Do',
      priority: 'High',
      source: 'Manual',
      pageUrl: 'https://m.retrostudio.app/account/session',
      tags: ['Auth', 'Security', 'Backend'],
      organizationId: orgId,
      projectId: mobileProject._id,
      createdBy: marcus._id,
      assignedTo: null,
      comments: [],
      createdAt: hoursAgo(7),
      updatedAt: hoursAgo(7),
    },
    {
      title: 'Dark contrast issue on empty-state badge tooltips',
      description:
        'Tooltip labels rendered over light-cream empty-state badges use muted beige text on a #FDF8EE surface, falling below WCAG AA contrast guidelines on low-brightness laptop displays.',
      status: 'To Do',
      priority: 'Low',
      source: 'Manual',
      pageUrl: 'https://store.retrostudio.app/wishlist',
      tags: ['UI', 'Accessibility'],
      organizationId: orgId,
      projectId: webProject._id,
      createdBy: priya._id,
      assignedTo: adminUser._id,
      comments: [],
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(14),
    },
    {
      title: 'Duplicate webhook events double-charging annual upgrades',
      description:
        'When the billing provider retries an invoice.payment_succeeded webhook within 500ms during network spikes, our webhook handler processes both deliveries concurrently because there is no idempotency check on the event ID. Two annual plan customers were billed twice before the second transaction settled.',
      status: 'In Progress',
      priority: 'Critical',
      source: 'Auto-Captured',
      pageUrl: 'https://api.retrostudio.app/v1/webhooks/stripe',
      fingerprint: buildCrashFingerprint(
        paymentsProject._id.toString(),
        'Duplicate webhook events double-charging annual upgrades',
        ''
      ),
      occurrences: 3,
      lastSeenAt: hoursAgo(1),
      isRegression: false,
      tags: ['Auto-Captured', 'Payments', 'API', 'Backend'],
      organizationId: orgId,
      projectId: paymentsProject._id,
      createdBy: null,
      assignedTo: marcus._id,
      comments: [
        {
          text: 'Pulled the Stripe delivery logs — both retries arrived 180ms apart with the exact same event_id.',
          createdBy: marcus._id,
          createdAt: hoursAgo(5),
        },
        {
          text: 'Adding a unique index on processedWebhookEvents.eventId before acquiring the upgrade lock.',
          createdBy: adminUser._id,
          createdAt: hoursAgo(4),
        },
      ],
      createdAt: hoursAgo(10),
      updatedAt: hoursAgo(4),
    },
    {
      title: 'CSV export truncates bug descriptions containing commas',
      description:
        'Exporting the sprint bug report generates unquoted CSV cells, causing descriptions with commas or line breaks to spill across adjacent columns when opened in Excel and Google Sheets.',
      status: 'In Progress',
      priority: 'Medium',
      source: 'Manual',
      pageUrl: 'https://api.retrostudio.app/reports/export',
      tags: ['Export', 'Data'],
      organizationId: orgId,
      projectId: paymentsProject._id,
      createdBy: marcus._id,
      assignedTo: adminUser._id,
      comments: [],
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(12),
    },
    {
      title: 'Kanban drag-and-drop flickers on slow network responses',
      description:
        'Dragging a card between columns briefly snaps the card back to its previous column before the PUT /api/bugs/:id response resolves, causing visual flicker on throttled 3G connections.',
      status: 'Squashed',
      priority: 'High',
      source: 'Manual',
      pageUrl: 'https://m.retrostudio.app/board',
      tags: ['Frontend', 'UX'],
      organizationId: orgId,
      projectId: mobileProject._id,
      createdBy: adminUser._id,
      assignedTo: priya._id,
      comments: [
        {
          text: 'Implemented optimistic UI rollback — verified fixed!',
          createdBy: priya._id,
          createdAt: hoursAgo(18),
        },
      ],
      createdAt: hoursAgo(30),
      updatedAt: hoursAgo(18),
    },
  ];
};

const seedDemoProjectsAndBugs = async ({ orgId, adminUser, priya, marcus }) => {
  await Bug.deleteMany({ organizationId: orgId });
  await Project.deleteMany({ organizationId: orgId });

  const insertedProjects = await Project.insertMany(
    buildSampleProjects({ orgId, createdBy: adminUser._id })
  );

  const sampleBugs = buildSampleBugs({
    orgId,
    adminUser,
    priya,
    marcus,
    projects: insertedProjects,
  });
  await Bug.insertMany(sampleBugs);
};

const ensureDemoWorkspace = async () => {
  const { org, adminUser, priya, marcus } = await ensureDemoEntities();
  const [existingBugCount, existingProjectCount] = await Promise.all([
    Bug.countDocuments({ organizationId: org._id }),
    Project.countDocuments({ organizationId: org._id }),
  ]);

  if (existingProjectCount === 0 || existingBugCount === 0) {
    await seedDemoProjectsAndBugs({
      orgId: org._id,
      adminUser,
      priya,
      marcus,
    });
  }

  return { org, adminUser };
};

const resetDemoWorkspace = async () => {
  const { org, adminUser, priya, marcus } = await ensureDemoEntities();
  await seedDemoProjectsAndBugs({
    orgId: org._id,
    adminUser,
    priya,
    marcus,
  });

  return { org, adminUser };
};

module.exports = {
  DEMO_ORG_NAME,
  DEMO_INVITE_CODE,
  DEMO_ADMIN_EMAIL,
  ensureDemoWorkspace,
  resetDemoWorkspace,
};
