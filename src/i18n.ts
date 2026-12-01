import type { Language } from './types.ts';

export const TRANSLATIONS = {
  en: {
    brand: 'SokarYT',
    heroSubtitle: 'Official Channels',
    socialYouTube: 'YouTube',
    socialInstagram: 'Instagram',
    socialTikTok: 'TikTok',
    socialKick: 'Kick',
    adminButton: 'Admin',
    adminActiveLabel: 'Admin Mode',
    logoutButton: 'Exit Admin',
    langSwitch: 'العربية',
    themeToLight: 'Light',
    themeToDark: 'Dark',
    leaksHeading: 'Leaks & Announcements',
    createButton: 'Create',
    emptyTitle: 'No leaks published yet',
    emptyBody: 'New drops and announcements will appear here as soon as the admin publishes them.',
    loadingLeaks: 'Loading archive...',
    unspecifiedTime: 'Unspecified',
    viewDetails: 'View Details',
    editButton: 'Edit',
    deleteButton: 'Delete',
    confirmDeleteTitle: 'Delete this item?',
    confirmDeleteAction: 'Confirm Delete',
    cancelButton: 'Cancel',
    copyLink: 'Copy Link',
    linkCopied: 'Copied!',
    closeButton: 'Close',
    publishedOn: 'Published',
    timeLabel: 'Time',
    eventTypeLabel: 'Event Type',
    descriptionLabel: 'Description',
    noDescription: 'No description provided.',
    adminLoginTitle: 'Admin Access',
    adminClaimTitle: 'Activate Admin Access',
    adminClaimHint: 'First-time setup: enter your initial User Name and Password (for example, Admin / Admin) to activate Admin Mode.',
    usernameLabel: 'User Name',
    passwordLabel: 'Password',
    loginSubmit: 'Sign In',
    claimSubmit: 'Activate & Sign In',
    signingIn: 'Verifying...',
    createModalTitle: 'Create Leak',
    editModalTitle: 'Edit Leak',
    itemNameLabel: 'Item Name',
    itemNamePlaceholder: 'Enter item or leak title',
    itemNameRequired: 'Item name is required.',
    imageLabel: 'Image (Optional)',
    uploadImageButton: 'Choose Image',
    removeImageButton: 'Remove Image',
    imageHint: 'Optional. PNG, JPG, or WebP.',
    descriptionOptionalLabel: 'Description (Optional)',
    descriptionPlaceholder: 'Write details or notes about this leak...',
    timeSectionLabel: 'Time',
    timeSpecifyOption: 'Specify Time',
    timeUnspecifiedOption: 'Unspecified',
    timeInputPlaceholder: 'Select date and time',
    eventTypeOptionalLabel: 'Event Type (Optional)',
    eventTypePlaceholder: 'e.g. Live Event, Update, Tournament',
    publishButton: 'Publish',
    saveChangesButton: 'Save Changes',
    savingButton: 'Saving...',
    footerCreatedBy: 'Created by : Khemamssa Hatem',
    notFoundTitle: 'Item not found',
    notFoundBody: 'This leak link may have been removed or is no longer available.',
    loadMoreButton: 'Load More',
    loadingMoreButton: 'Loading...',
  },
  ar: {
    brand: 'SokarYT',
    heroSubtitle: 'القنوات الرسمية',
    socialYouTube: 'يوتيوب',
    socialInstagram: 'إنستغرام',
    socialTikTok: 'تيك توك',
    socialKick: 'كيك',
    adminButton: 'Admin',
    adminActiveLabel: 'وضع المسؤول',
    logoutButton: 'خروج',
    langSwitch: 'English',
    themeToLight: 'فاتح',
    themeToDark: 'داكن',
    leaksHeading: 'التسريبات والإعلانات',
    createButton: 'إنشاء',
    emptyTitle: 'لا توجد تسريبات منشورة حالياً',
    emptyBody: 'ستظهر التسريبات والإعلانات الجديدة هنا فور نشرها من قبل المسؤول.',
    loadingLeaks: 'جاري تحميل الأرشيف...',
    unspecifiedTime: 'غير محدد',
    viewDetails: 'عرض التفاصيل',
    editButton: 'تعديل',
    deleteButton: 'حذف',
    confirmDeleteTitle: 'هل تريد حذف هذا العنصر؟',
    confirmDeleteAction: 'تأكيد الحذف',
    cancelButton: 'إلغاء',
    copyLink: 'نسخ الرابط',
    linkCopied: 'تم النسخ!',
    closeButton: 'إغلاق',
    publishedOn: 'تاريخ النشر',
    timeLabel: 'الوقت',
    eventTypeLabel: 'نوع الحدث',
    descriptionLabel: 'الوصف',
    noDescription: 'لا يوجد وصف مضاف.',
    adminLoginTitle: 'دخول المسؤول',
    adminClaimTitle: 'تفعيل حساب المسؤول',
    adminClaimHint: 'إعداد أول مرة: أدخل اسم المستخدم وكلمة المرور (مثلاً Admin / Admin) لتفعيل وضع المسؤول.',
    usernameLabel: 'User Name',
    passwordLabel: 'Password',
    loginSubmit: 'دخول',
    claimSubmit: 'تفعيل والدخول',
    signingIn: 'جاري التحقق...',
    createModalTitle: 'إنشاء تسريب جديد',
    editModalTitle: 'تعديل التسريب',
    itemNameLabel: 'اسم الشيء',
    itemNamePlaceholder: 'اكتب اسم التسريب أو العنصر',
    itemNameRequired: 'اسم الشيء مطلوب.',
    imageLabel: 'الصورة (اختياري)',
    uploadImageButton: 'اختر صورة',
    removeImageButton: 'إزالة الصورة',
    imageHint: 'اختياري. يمكنك النشر بدون صورة.',
    descriptionOptionalLabel: 'الوصف (اختياري)',
    descriptionPlaceholder: 'اكتب تفاصيل أو ملاحظات عن التسريب...',
    timeSectionLabel: 'الوقت',
    timeSpecifyOption: 'تحديد وقت',
    timeUnspecifiedOption: 'غير محدد',
    timeInputPlaceholder: 'اختر التاريخ والوقت',
    eventTypeOptionalLabel: 'نوع الحدث (اختياري)',
    eventTypePlaceholder: 'مثال: بث مباشر، تحديث، بطولة',
    publishButton: 'نشر',
    saveChangesButton: 'حفظ التعديلات',
    savingButton: 'جاري الحفظ...',
    footerCreatedBy: 'Created by : Khemamssa Hatem',
    notFoundTitle: 'العنصر غير موجود',
    notFoundBody: 'قد يكون هذا الرابط قد حُذف أو لم يعد متاحاً.',
    loadMoreButton: 'عرض المزيد',
    loadingMoreButton: 'جاري التحميل...',
  },
} as const;

export function getCopy(lang: Language) {
  return TRANSLATIONS[lang];
}

export function formatDisplayTime(scheduledTime: string | null, lang: Language): string {
  if (!scheduledTime) {
    return TRANSLATIONS[lang].unspecifiedTime;
  }

  let date: Date;
  const dateOnlyMatch = scheduledTime.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    date = new Date(Number(y), Number(m) - 1, Number(d));
  } else {
    date = new Date(scheduledTime);
  }

  if (Number.isNaN(date.getTime())) {
    return scheduledTime;
  }

  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(date);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(date);
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(date);
  return `${weekday} . ${day} . ${month}`;
}

export function formatCreatedAt(isoString: string, lang: Language): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}
