import type { PortalAreaKey } from './homeImages';

export interface AreaWorkflowStep {
  title: string;
  summary: string;
  actionTo: string;
  actionLabel: string;
}

export interface AreaDefinition {
  slug: PortalAreaKey;
  eyebrow: string;
  title: string;
  shortDesc: string;
  pillarHeadline: string;
  pillarCopy: string;
  audienceLine: string;
  heroTitle: string;
  heroSubtitle: string;
  kpis: Array<{ value: string; label: string }>;
  workflows: AreaWorkflowStep[];
  roleCards: Array<{ role: string; summary: string; signupRole: string }>;
}

export const AREA_CATALOG: AreaDefinition[] = [
  {
    slug: 'capstone',
    eyebrow: 'CAPSTONE HUB',
    title: 'Capstone Archive & Supervision',
    shortDesc: 'Search past theses, test idea originality, submit proposals, and collaborate.',
    pillarHeadline: 'Turn capstone ideas into archived research.',
    pillarCopy:
      'Browse past EWU projects with Limitations & Future Work highlighted, star and discuss standout archives, match with faculty topics, and track every milestone in one workspace.',
    audienceLine: 'Students · Faculty · Supervisors · Admin',
    heroTitle: 'ONE WORKSPACE FROM FIRST IDEA TO FINAL ARCHIVE.',
    heroSubtitle:
      'Discover faculty-offered topics, check idea originality against past capstones, manage team proposals before deadlines, and share feedback on archived work.',
    kpis: [
      { value: '15+', label: 'Archived capstones indexed' },
      { value: '★ & 💬', label: 'Stars & threaded feedback' },
      { value: '4 Steps', label: 'Topic to final milestone' },
      { value: '100%', label: 'Limitations & future work documented' },
    ],
    workflows: [
      {
        title: '1. Explore Capstone Archive',
        summary:
          'Filter past projects by domain, technology, supervisor, or year in a spacious single-column reading view. Star notable projects and join author-moderated comment threads.',
        actionTo: '/app/capstone/archive',
        actionLabel: 'Open Archive in Portal',
      },
      {
        title: '2. Run Originality Check on Ideas',
        summary:
          'Post draft concepts on the Idea Board, compare similarity against archived abstracts automatically, and collect structured advice from EWU faculty.',
        actionTo: '/app/capstone/ideas',
        actionLabel: 'Open Idea Board',
      },
      {
        title: '3. Submit Team Proposals & Track Milestones',
        summary:
          'Form capstone teams, claim open supervisor topic slots before the server-enforced deadline, upload reports safely, and receive milestone reviews.',
        actionTo: '/app/capstone/proposals',
        actionLabel: 'Open Proposals',
      },
    ],
    roleCards: [
      {
        role: 'Students',
        summary: 'Search archive, form teams, submit proposals, and track supervisor feedback.',
        signupRole: 'student',
      },
      {
        role: 'Faculty Supervisors',
        summary: 'Publish topic slots, advise student ideas, and review milestone uploads.',
        signupRole: 'faculty',
      },
      {
        role: 'Admin & Career Office',
        summary: 'Archive completed projects with required limitations & future work metadata.',
        signupRole: 'admin',
      },
    ],
  },
  {
    slug: 'career',
    eyebrow: 'CAREER & INTERNSHIPS',
    title: 'Portfolios & Verified Hiring',
    shortDesc: 'Build digital portfolios, apply with recruiter screening answers, and schedule interviews.',
    pillarHeadline: 'Structured applications that let skills speak.',
    pillarCopy:
      'Students build verifiable digital portfolios with PDF CVs and apply through dedicated screening-question pages. Verified employers review full candidate pitches in one place.',
    audienceLine: 'Students · Verified Employers · Career Office',
    heroTitle: 'LAUNCH EARLY CAREERS WITH STRUCTURED HIRING.',
    heroSubtitle:
      'Present your portfolio, projects, and CV to verified employers—and apply through dedicated screening pages tailored to each internship or role.',
    kpis: [
      { value: 'Custom Q&A', label: 'Recruiter screening per posting' },
      { value: 'PDF CV', label: 'Virus-checked portfolio uploads' },
      { value: '3 Levels', label: 'Portfolio visibility controls' },
      { value: '1-to-1', label: 'Built-in interview scheduling' },
    ],
    workflows: [
      {
        title: '1. Curate Your Digital Portfolio & Privacy',
        summary:
          'Add projects, internships, certifications, and ECA highlights, attach your PDF CV, and choose Private, Verified Employers, or All Users visibility.',
        actionTo: '/app/career/portfolio',
        actionLabel: 'Open Portfolio Builder',
      },
      {
        title: '2. Apply Through Dedicated Screening Pages',
        summary:
          'Every job/internship opens a dedicated application workspace where you write a tailored candidate pitch and answer the recruiter’s custom screening questions.',
        actionTo: '/app/career/jobs',
        actionLabel: 'Browse Job Board',
      },
      {
        title: '3. Review Applicants & Schedule Interviews',
        summary:
          'Verified employers create postings with custom screening prompts, review candidate descriptions side-by-side with portfolios, and book onsite or online interviews.',
        actionTo: '/app/career/postings',
        actionLabel: 'Employer Workspace',
      },
    ],
    roleCards: [
      {
        role: 'Students',
        summary: 'Build a verified portfolio, answer screening prompts, and track interview invites.',
        signupRole: 'student',
      },
      {
        role: 'Employers',
        summary: 'Publish Career-Office-approved roles with custom questions and review full pitches.',
        signupRole: 'employer',
      },
    ],
  },
  {
    slug: 'alumni',
    eyebrow: 'ALUMNI & MEETUPS',
    title: 'Alumni Network & Annual Meetups',
    shortDesc: 'Connect with verified graduates, request mentorship, and book 1-on-1 meetup slots.',
    pillarHeadline: 'Real mentorship without leaking private data.',
    pillarCopy:
      'Granular field-level privacy lets alumni share career paths safely while students request referrals, explore graduate startups, and book race-safe 1-on-1 meetup slots.',
    audienceLine: 'Students · Verified Alumni · Admin',
    heroTitle: 'GRADUATES & STUDENTS GROWING TOGETHER.',
    heroSubtitle:
      'Discover EWU alumni by company, batch, and industry, send mentorship or referral requests, and reserve 1-on-1 time at Annual Meetups.',
    kpis: [
      { value: 'Verified', label: 'Student-to-alumni transitions' },
      { value: 'Field-Level', label: 'Privacy toggles per field' },
      { value: 'Atomic Locks', label: 'Conflict-free 1-on-1 slot booking' },
      { value: 'Live Feed', label: 'Alumni career stories & showcases' },
    ],
    workflows: [
      {
        title: '1. Search the Verified Alumni Directory',
        summary:
          'Filter graduates by organization, industry, graduation batch, or career track while respecting each alumnus’s explicit field visibility settings.',
        actionTo: '/app/alumni/directory',
        actionLabel: 'Explore Directory',
      },
      {
        title: '2. Request Mentorship or Job Referrals',
        summary:
          'Students send focused mentorship or referral requests directly in-platform, with instant email and notification updates when alumni respond.',
        actionTo: '/app/alumni/mentorship',
        actionLabel: 'Open Mentorship',
      },
      {
        title: '3. Join Annual Meetups & Book Showcases',
        summary:
          'Alumni host startup showcases and publish 1-on-1 advising slots; students RSVP and claim exact time slots backed by transactional database locking.',
        actionTo: '/app/alumni/meetup',
        actionLabel: 'Open Meetup Hub',
      },
    ],
    roleCards: [
      {
        role: 'Students',
        summary: 'Browse mentors, request advice/referrals, and book 1-on-1 meetup slots.',
        signupRole: 'student',
      },
      {
        role: 'Alumni',
        summary: 'Control privacy field-by-field, mentor students, and showcase startups.',
        signupRole: 'alumni',
      },
    ],
  },
  {
    slug: 'research',
    eyebrow: 'RESEARCH & RA LABS',
    title: 'Faculty Expertise & RA Openings',
    shortDesc: 'Discover faculty PIs, apply for Research Assistantships, and continue completed labs.',
    pillarHeadline: 'Step directly into active EWU research.',
    pillarCopy:
      'Search faculty research domains and active labs, submit RA applications before server deadlines, or propose follow-on continuations for completed studies.',
    audienceLine: 'Students · Faculty PIs · Researchers',
    heroTitle: 'CONNECT WITH ACTIVE LABS & RESEARCH LEADS.',
    heroSubtitle:
      'Explore faculty expertise profiles, apply to Research Assistant openings, and submit continuation proposals on completed projects.',
    kpis: [
      { value: 'PI Labs', label: 'Domain-indexed faculty profiles' },
      { value: 'RA Roles', label: 'Deadline-checked applications' },
      { value: 'Continuations', label: 'Extend completed research' },
      { value: 'RBAC-Safe', label: 'Dedicated PI lab workspace' },
    ],
    workflows: [
      {
        title: '1. Browse Faculty Expertise & Active Studies',
        summary:
          'Filter EWU faculty researchers by proficiency domain, view active vs completed projects, and understand each lab’s focus before reaching out.',
        actionTo: '/app/research/expertise',
        actionLabel: 'Explore Faculty Expertise',
      },
      {
        title: '2. Apply for Research Assistant Openings',
        summary:
          'Submit statements of interest to open RA roles posted by Principal Investigators, track status updates, and receive team-role assignments.',
        actionTo: '/app/research/openings',
        actionLabel: 'Open RA Board',
      },
      {
        title: '3. Manage Labs & Continuation Requests (PIs)',
        summary:
          'Faculty PIs publish RA openings, assign accepted students to project roles, and approve or decline student continuation proposals.',
        actionTo: '/app/research/pi',
        actionLabel: 'Open PI Workspace',
      },
    ],
    roleCards: [
      {
        role: 'Students',
        summary: 'Find matching faculty PIs, apply for RA roles, and propose research continuations.',
        signupRole: 'student',
      },
      {
        role: 'Faculty PIs',
        summary: 'Publish domain expertise, recruit RAs, and lead research continuations.',
        signupRole: 'faculty',
      },
    ],
  },
];

export function getAreaBySlug(slug: string | undefined): AreaDefinition | undefined {
  return AREA_CATALOG.find((a) => a.slug === slug);
}
