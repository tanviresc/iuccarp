import type { SupportedLanguage } from '@iuccarp/shared';

export type NotificationEventType =
  | 'EMAIL_CONFIRMATION_CODE'
  | 'PASSWORD_RESET_CODE'
  | 'ACCOUNT_VERIFICATION'
  | 'PROPOSAL_DECISION'
  | 'SUPERVISOR_FEEDBACK'
  | 'APPLICATION_STATUS'
  | 'POSTING_DECISION'
  | 'INTERVIEW_SCHEDULED'
  | 'INTERNSHIP_LOG_REVIEW'
  | 'MENTORSHIP_REQUEST'
  | 'MEETUP_CONFIRMATION'
  | 'RESEARCH_UPDATE';

interface LocalizedTemplate {
  title: string;
  body: string;
}

const TEMPLATES: Record<
  NotificationEventType,
  Record<SupportedLanguage, (vars: Record<string, string>) => LocalizedTemplate>
> = {
  EMAIL_CONFIRMATION_CODE: {
    en: (v) => ({
      title: 'Confirm Your EWU Portal Email',
      body: `Hello ${v.name ?? 'User'}, your 6-digit email confirmation code is: ${v.code ?? ''}. It expires in 15 minutes.`,
    }),
    bn: (v) => ({
      title: 'আপনার ইডব্লিউইউ পোর্টাল ইমেইল নিশ্চিত করুন',
      body: `হ্যালো ${v.name ?? 'ব্যবহারকারী'}, আপনার ৬-অঙ্কের ইমেইল নিশ্চিতকরণ কোড হলো: ${v.code ?? ''}। এটি ১৫ মিনিট পর মেয়াদোত্তীর্ণ হবে।`,
    }),
  },
  PASSWORD_RESET_CODE: {
    en: (v) => ({
      title: 'Password Recovery Code',
      body: `Your password recovery code is ${v.code ?? ''}. Valid for ${v.ttlText ?? '15 minutes'}.`,
    }),
    bn: (v) => ({
      title: 'পাসওয়ার্ড পুনরুদ্ধার কোড',
      body: `আপনার পাসওয়ার্ড পুনরুদ্ধার কোড হলো ${v.code ?? ''}। মেয়াদ: ${v.ttlText ?? '১৫ মিনিট'}।`,
    }),
  },
  ACCOUNT_VERIFICATION: {
    en: (v) => ({
      title: 'Account Verification Update',
      body: v.reason
        ? `Hello ${v.name ?? 'User'}, your verification status is now: ${v.status ?? 'updated'}. Reason: ${v.reason}`
        : `Hello ${v.name ?? 'User'}, your account status is now: ${v.status ?? 'updated'}.`,
    }),
    bn: (v) => ({
      title: 'অ্যাকাউন্ট যাচাইকরণ আপডেট',
      body: v.reason
        ? `হ্যালো ${v.name ?? 'ব্যবহারকারী'}, আপনার অ্যাকাউন্টের বর্তমান অবস্থা: ${v.status ?? 'আপডেট হয়েছে'}। কারণ: ${v.reason}`
        : `হ্যালো ${v.name ?? 'ব্যবহারকারী'}, আপনার অ্যাকাউন্টের বর্তমান অবস্থা: ${v.status ?? 'আপডেট হয়েছে'}।`,
    }),
  },
  PROPOSAL_DECISION: {
    en: (v) => ({
      title: 'Capstone Proposal Decision',
      body: `Your proposal "${v.title ?? 'Capstone'}" status changed to ${v.status ?? 'updated'}.`,
    }),
    bn: (v) => ({
      title: 'ক্যাপস্টোন প্রস্তাবনার সিদ্ধান্ত',
      body: `আপনার "${v.title ?? 'ক্যাপস্টোন'}" প্রস্তাবনার অবস্থা এখন: ${v.status ?? 'আপডেট হয়েছে'}।`,
    }),
  },
  SUPERVISOR_FEEDBACK: {
    en: (v) => ({
      title: 'New Supervisor Feedback',
      body: `Your supervisor posted feedback on milestone "${v.milestone ?? 'Submission'}".`,
    }),
    bn: (v) => ({
      title: 'সুপারভাইজারের নতুন মতামত',
      body: `আপনার সুপারভাইজার "${v.milestone ?? 'সাবমিশন'}" মাইলস্টোনে মতামত দিয়েছেন।`,
    }),
  },
  APPLICATION_STATUS: {
    en: (v) => ({
      title: 'Job Application Status Changed',
      body: `Your application for "${v.posting ?? 'Position'}" is now ${v.status ?? 'updated'}.`,
    }),
    bn: (v) => ({
      title: 'চাকরির আবেদনের অবস্থা পরিবর্তন',
      body: `"${v.posting ?? 'পদ'}" পদে আপনার আবেদনের অবস্থা এখন: ${v.status ?? 'আপডেট হয়েছে'}।`,
    }),
  },
  POSTING_DECISION: {
    en: (v) => ({
      title: 'Job Posting Review Decision',
      body: v.reason
        ? `Your posting "${v.posting ?? 'Job'}" status is now ${v.status ?? 'updated'}. Reason: ${v.reason}`
        : `Your posting "${v.posting ?? 'Job'}" status is now ${v.status ?? 'updated'}.`,
    }),
    bn: (v) => ({
      title: 'চাকরির বিজ্ঞপ্তি পর্যালোচনার সিদ্ধান্ত',
      body: v.reason
        ? `আপনার "${v.posting ?? 'বিজ্ঞপ্তি'}" পোস্টটির অবস্থা এখন: ${v.status ?? 'আপডেট হয়েছে'}। কারণ: ${v.reason}`
        : `আপনার "${v.posting ?? 'বিজ্ঞপ্তি'}" পোস্টটির অবস্থা এখন: ${v.status ?? 'আপডেট হয়েছে'}।`,
    }),
  },
  INTERVIEW_SCHEDULED: {
    en: (v) => ({
      title: 'Interview Scheduled',
      body: `An interview for "${v.posting ?? 'Position'}" has been scheduled on ${v.scheduledAt ?? ''} (${v.mode ?? ''}): ${v.locationOrLink ?? ''}.`,
    }),
    bn: (v) => ({
      title: 'সাক্ষাৎকারের সময়সূচি নির্ধারিত',
      body: `"${v.posting ?? 'পদ'}" পদের জন্য ${v.scheduledAt ?? ''} তারিখে (${v.mode ?? ''}) সাক্ষাৎকার নির্ধারণ করা হয়েছে: ${v.locationOrLink ?? ''}।`,
    }),
  },
  INTERNSHIP_LOG_REVIEW: {
    en: (v) => ({
      title: 'Internship Progress Log Reviewed',
      body: `Your progress log "${v.period ?? 'Report'}" has been reviewed.`,
    }),
    bn: (v) => ({
      title: 'ইন্টার্নশিপ অগ্রগতি প্রতিবেদন পর্যালোচনা',
      body: `আপনার "${v.period ?? 'প্রতিবেদন'}" অগ্রগতি প্রতিবেদন পর্যালোচনা করা হয়েছে।`,
    }),
  },
  MENTORSHIP_REQUEST: {
    en: (v) => ({
      title: 'Mentorship Request Update',
      body: `Mentorship request regarding "${v.topic ?? 'Career'}" is now ${v.status ?? 'updated'}.`,
    }),
    bn: (v) => ({
      title: 'মেন্টরশিপ অনুরোধের আপডেট',
      body: `"${v.topic ?? 'ক্যারিয়ার'}" বিষয়ক মেন্টরশিপ অনুরোধের অবস্থা: ${v.status ?? 'আপডেট হয়েছে'}।`,
    }),
  },
  MEETUP_CONFIRMATION: {
    en: (v) => ({
      title: 'Annual Meetup Slot Confirmed',
      body: `Your 1-on-1 meetup slot (${v.slot ?? 'scheduled'}) is confirmed.`,
    }),
    bn: (v) => ({
      title: 'বার্ষিক মিটআপ স্লট নিশ্চিত হয়েছে',
      body: `আপনার ১-টু-১ মিটআপ স্লট (${v.slot ?? 'নির্ধারিত'}) নিশ্চিত করা হয়েছে।`,
    }),
  },
  RESEARCH_UPDATE: {
    en: (v) => ({
      title: 'Research Application / Continuation Update',
      body: `Your ${v.kind ?? 'research request'} for "${v.title ?? 'Project'}" is now ${v.status ?? 'updated'}${v.role ? ` (Assigned Role: ${v.role})` : ''}.`,
    }),
    bn: (v) => ({
      title: 'গবেষণা আবেদন / ধারাবাহিকতা আপডেট',
      body: `"${v.title ?? 'প্রকল্প'}"-এর জন্য আপনার ${v.kind ?? 'গবেষণা অনুরোধ'} এখন ${v.status ?? 'আপডেট হয়েছে'}${v.role ? ` (নির্ধারিত ভূমিকা: ${v.role})` : ''}।`,
    }),
  },
};

export function renderNotificationTemplate(
  eventType: NotificationEventType,
  language: SupportedLanguage,
  vars: Record<string, string> = {}
): LocalizedTemplate {
  return TEMPLATES[eventType][language](vars);
}
