import { Language, ServiceItem } from '../types';

export const ADMIN_EMAIL = 'mjboorqureshi@gmail.com';
export const JOB_COMMISSION_RS = 100;
export const INITIAL_FREE_JOBS = 5;
export const DISPATCH_INTERVAL_MS = 120_000;

export const MCB_BANK_DETAILS = {
  bankName: 'MCB Bank',
  maskedLine: 'MCB Bank - **** **** 1234',
};

export const MANSEHRA_AREAS: { id: string; en: string; ur: string }[] = [
  { id: 'khaki', en: 'Khaki', ur: 'خاکی' },
  { id: 'bherkund', en: 'Bherkund', ur: 'بھیرکنڈ' },
  { id: 'college-doraha', en: 'College Doraha', ur: 'کالج دوراہہ' },
  { id: 'township', en: 'Township', ur: 'ٹاؤن شپ' },
  { id: 'lari-adda', en: 'Lari Adda', ur: 'لاری اڈہ' },
  { id: 'sher-bazar', en: 'Sher Bazar', ur: 'شیر بازار' },
  { id: 'ghazikot', en: 'Ghazikot', ur: 'غازی کوٹ' },
  { id: 'dab-1', en: 'Dab No.1', ur: 'ڈب نمبر 1' },
  { id: 'abbottabad-road', en: 'Abbottabad Road', ur: 'ایبٹ آباد روڈ' },
  { id: 'shinkiari-road', en: 'Shinkiari Road', ur: 'شنکیاری روڈ' },
];

export const KARIGAR_AREAS = MANSEHRA_AREAS;

function normalizeAreaKey(value: string): string {
  return value.trim().toLowerCase().replace(/[\s.]+/g, '');
}

export function findMansehraArea(areaValue: string) {
  const key = normalizeAreaKey(areaValue);
  return MANSEHRA_AREAS.find(
    (a) =>
      normalizeAreaKey(a.id) === key ||
      normalizeAreaKey(a.en) === key ||
      a.ur === areaValue.trim()
  );
}

export const MANSEHRA_CENTER = { lat: 34.3333, lng: 73.2000 };

// Strict Mansehra bounding box covering all 10 service areas:
// Khaki, Bherkund, College Doraha, Township, Lari Adda, Sher Bazar, Ghazikot, Dab No.1, Abbottabad Road, Shinkiari Road
export const MANSEHRA_BOUNDS = {
  north: 34.445,
  south: 34.275,
  west: 73.095,
  east: 73.265,
};

export function isInsideMansehra(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= MANSEHRA_BOUNDS.south &&
    lat <= MANSEHRA_BOUNDS.north &&
    lng >= MANSEHRA_BOUNDS.west &&
    lng <= MANSEHRA_BOUNDS.east
  );
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistanceLabel(km: number, lang: Language): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 10) * 10);
    return lang === 'ur' ? `${meters} میٹر دور` : `${meters} m away`;
  }
  const rounded = km < 10 ? km.toFixed(1) : Math.round(km).toString();
  return lang === 'ur' ? `${rounded} کلومیٹر دور` : `${rounded} km away`;
}

export function areasMatch(areaA: string, areaB: string): boolean {
  const resolvedA = findMansehraArea(areaA);
  const resolvedB = findMansehraArea(areaB);
  if (resolvedA && resolvedB) {
    return resolvedA.id === resolvedB.id;
  }
  return normalizeAreaKey(areaA) === normalizeAreaKey(areaB);
}

export const KARIGAR_EXPERIENCE_OPTIONS: { id: string; en: string; ur: string }[] = [
  { id: '1-year', en: '1 Year', ur: '1 سال' },
  { id: '2-3-years', en: '2–3 Years', ur: '2 سے 3 سال' },
  { id: '4-6-years', en: '4–6 Years', ur: '4 سے 6 سال' },
  { id: '7-plus-years', en: '7+ Years', ur: '7 سال سے زیادہ' },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'plumber',
    name: { en: 'Plumber', ur: 'پلمبر' },
    subtitle: {
      en: 'Taps, pipe leaks, geysers & water motor',
      ur: 'نلکے، پائپ لیکیج، گیزر اور واٹر موٹر',
    },
    visitFee: 500,
    visitLabel: { en: 'Visit Rs. 500', ur: 'وزٹ 500 روپے' },
    eta: { en: '30–45 min', ur: '30 سے 45 منٹ' },
    imagePath: '/src/assets/images/service_plumber_1797160176857.jpg',
    quickIssues: {
      en: ['Water pipe leakage', 'Kitchen sink tap replacement', 'Geyser or motor check'],
      ur: ['پانی کے پائپ کی لیکیج', 'کچن سنک نلکا تبدیلی', 'گیزر یا موٹر کی مرمت'],
    },
  },
  {
    id: 'electrician',
    name: { en: 'Electrician', ur: 'الیکٹریشن' },
    subtitle: {
      en: 'Wiring, UPS, breakers & switchboards',
      ur: 'وائرنگ، یو پی ایس، بریکر اور سوئچ بورڈ',
    },
    visitFee: 500,
    visitLabel: { en: 'Visit Rs. 500', ur: 'وزٹ 500 روپے' },
    eta: { en: '30–45 min', ur: '30 سے 45 منٹ' },
    imagePath: '/src/assets/images/service_electrician_1797160178002.jpg',
    quickIssues: {
      en: ['Breaker tripping / short circuit', 'UPS or inverter wiring', 'Ceiling fan & light fitting'],
      ur: ['بریکر ٹرپ یا شارٹ سرکٹ', 'یو پی ایس یا انورٹر وائرنگ', 'پنکھے اور لائٹ کی فٹنگ'],
    },
  },
  {
    id: 'ac-technician',
    name: { en: 'AC Technician', ur: 'اے سی ٹیکنیشن' },
    subtitle: {
      en: 'Master service, gas refill & cooling fix',
      ur: 'ماسٹر سروس، گیس ری فل اور کولنگ مرمت',
    },
    visitFee: 700,
    visitLabel: { en: 'Visit Rs. 700', ur: 'وزٹ 700 روپے' },
    eta: { en: '45–60 min', ur: '45 سے 60 منٹ' },
    imagePath: '/src/assets/images/service_ac_tech_1797160178161.jpg',
    quickIssues: {
      en: ['AC not cooling properly', 'General jet wash service', 'Water dripping indoor unit'],
      ur: ['اے سی کولنگ نہیں کر رہا', 'جنرل واش اور سروس', 'انڈور یونٹ سے پانی ٹپکنا'],
    },
  },
  {
    id: 'solar-technician',
    name: { en: 'Solar Technician', ur: 'سولر ٹیکنیشن' },
    subtitle: {
      en: 'Inverter setup, panel wash & fault check',
      ur: 'انورٹر سیٹ اپ، پینل واش اور فالٹ چیک',
    },
    visitFee: 800,
    visitLabel: { en: 'Visit Rs. 800', ur: 'وزٹ 800 روپے' },
    eta: { en: '60 min', ur: '60 منٹ' },
    imagePath: '/src/assets/images/service_solar_tech_1797160176785.jpg',
    quickIssues: {
      en: ['Hybrid inverter fault / error', 'Solar panel deep cleaning', 'Battery backup dropping fast'],
      ur: ['ہائبرڈ انورٹر ایرر', 'سولر پینلز کی صفائی', 'بیٹری بیک اپ کم ہونا'],
    },
  },
  {
    id: 'painter',
    name: { en: 'Painter', ur: 'پینٹر' },
    subtitle: {
      en: 'Interior walls, ceiling dampness & polish',
      ur: 'اندرونی دیواریں، نمی کا حل اور پالش',
    },
    visitFee: 600,
    visitLabel: { en: 'Visit Rs. 600', ur: 'وزٹ 600 روپے' },
    eta: { en: 'Same day', ur: 'اسی دن وزٹ' },
    imagePath: '/src/assets/images/service_painter_1797160176918.jpg',
    quickIssues: {
      en: ['Room repaint estimate', 'Wall dampness / seepage treatment', 'Door & window wood polish'],
      ur: ['کمرے کے پینٹ کا تخمینہ', 'دیوار کی نمی یا سیم کا علاج', 'دروازوں کی پالش'],
    },
  },
  {
    id: 'carpenter',
    name: { en: 'Carpenter', ur: 'کارپینٹر' },
    subtitle: {
      en: 'Doors, locks, kitchen cabinets & wardrobes',
      ur: 'دروازے، تالے، کچن کیبنٹ اور الماریاں',
    },
    visitFee: 600,
    visitLabel: { en: 'Visit Rs. 600', ur: 'وزٹ 600 روپے' },
    eta: { en: '45–60 min', ur: '45 سے 60 منٹ' },
    imagePath: '/src/assets/images/service_carpenter_1797160177115.jpg',
    quickIssues: {
      en: ['Door lock or hinge repair', 'Kitchen cabinet door alignment', 'Furniture assembly or repair'],
      ur: ['دروازے کا تالا یا قبضہ مرمت', 'کچن کیبنٹ کی مرمت', 'فرنیچر جوڑنا یا مرمت'],
    },
  },
  {
    id: 'cleaning',
    name: { en: 'Cleaning', ur: 'صفائی سروس' },
    subtitle: {
      en: 'Deep home wash, sofa, carpet & tank clean',
      ur: 'مکمل گھر کی صفائی، صوفہ، قالین اور ٹینکی',
    },
    visitFee: 1000,
    visitLabel: { en: 'Visit Rs. 1,000', ur: 'وزٹ 1,000 روپے' },
    eta: { en: 'Scheduled', ur: 'طے شدہ وقت' },
    visualVariant: 'cleaning',
    quickIssues: {
      en: ['Water tank cleaning', 'Sofa & carpet shampoo wash', 'Full kitchen or room deep clean'],
      ur: ['پانی کی ٹینکی کی صفائی', 'صوفہ اور قالین واش', 'کچن یا گھر کی مکمل صفائی'],
    },
  },
  {
    id: 'appliance-repair',
    name: { en: 'Appliance Repair', ur: 'اپلائنس ریپیئر' },
    subtitle: {
      en: 'Fridge, washing machine, microwave & oven',
      ur: 'فریج، واشنگ مشین، مائیکروویو اور اوون',
    },
    visitFee: 600,
    visitLabel: { en: 'Visit Rs. 600', ur: 'وزٹ 600 روپے' },
    eta: { en: '45–60 min', ur: '45 سے 60 منٹ' },
    visualVariant: 'appliance',
    quickIssues: {
      en: ['Fridge not cooling / compressor', 'Washing machine spin issue', 'Microwave or dispenser fault'],
      ur: ['فریج ٹھنڈا نہیں کر رہا', 'واشنگ مشین سپن کا مسئلہ', 'مائیکروویو یا ڈسپنسر خرابی'],
    },
  },
];

export const COPY: Record<
  Language,
  {
    brand: string;
    brandMansehra: string;
    headerSlogan: string;
    heroTagline: string;
    heroSubtitle: string;
    searchPlaceholder: string;
    servicesHeading: string;
    servicesCountSuffix: string;
    servingMansehra: string;
    verifiedPros: string;
    transparentRates: string;
    navHome: string;
    navBookings: string;
    navProfile: string;
    backToServices: string;
    visitChargesLabel: string;
    visitNote: string;
    fieldName: string;
    fieldNamePlaceholder: string;
    fieldMobile: string;
    fieldMobilePlaceholder: string;
    fieldArea: string;
    fieldAddress: string;
    fieldAddressPlaceholder: string;
    fieldIssue: string;
    fieldIssuePlaceholder: string;
    quickPickLabel: string;
    bookNowBtn: string;
    submitRequestBtn: string;
    errorRequired: string;
    errorMobile: string;
    bookingSentTitle: string;
    bookingSentDesc: string;
    viewMyBookings: string;
    bookingsHeading: string;
    bookingsSub: string;
    noBookingsTitle: string;
    noBookingsDesc: string;
    exploreServices: string;
    statusOpen: string;
    statusAccepted: string;
    statusCompleted: string;
    acceptedByLabel: string;
    technicianAssignedNote: string;
    callTechnician: string;
    whatsappTechnician: string;
    waitingNearestTech: string;
    dispatchCountdownPrefix: string;
    markDone: string;
    profileHeading: string;
    profileSub: string;
    saveProfile: string;
    profileSaved: string;
    languagePreference: string;
    noResults: string;
    clearSearch: string;
    switchRole: string;
    roleWelcomeSub: string;
    roleCustomerBtn: string;
    roleCustomerDesc: string;
    roleKarigarBtn: string;
    roleKarigarDesc: string;
    roleAdminLink: string;
    signOutBtn: string;
    karigarRegTitle: string;
    karigarRegSub: string;
    karigarTradeLabel: string;
    karigarTradesError: string;
    karigarExpLabel: string;
    karigarAreaLabel: string;
    karigarRegisterBtn: string;
    karigarSavedBtn: string;
    karigarAvailableJobs: string;
    karigarMyJobs: string;
    karigarWalletTab: string;
    karigarProfileTab: string;
    karigarFilterAll: string;
    karigarFilterMyTrade: string;
    karigarFilterAllAreas: string;
    karigarFilterMyArea: string;
    karigarMyAreaBadge: string;
    freeJobsRemainingLabel: string;
    walletBalanceLabel: string;
    jobCostFree: string;
    jobCostPaid: string;
    hiddenContactHint: string;
    acceptJobBtn: string;
    commissionLockTitle: string;
    commissionLockDesc: string;
    payCommissionBtn: string;
    balanceEmptyError: string;
    rechargeNowBtn: string;
    jobAcceptedTag: string;
    jobAcceptedToast: string;
    customerContactUnlocked: string;
    callCustomer: string;
    noJobsTitle: string;
    noJobsDesc: string;
    goAsCustomerTest: string;
    noAcceptedJobsTitle: string;
    noAcceptedJobsDesc: string;
    browseAvailableJobs: string;
    walletHeading: string;
    walletSub: string;
    rechargeAccountsTitle: string;
    mcbBankLabel: string;
    bankAccountNumberLabel: string;
    bankAccountTitleLabel: string;
    copyAccountBtn: string;
    copiedLabel: string;
    bankRechargeNote: string;
    rechargeAmountLabel: string;
    uploadScreenshotLabel: string;
    uploadScreenshotHint: string;
    submitRechargeBtn: string;
    rechargeSubmittedMsg: string;
    rechargeHistoryTitle: string;
    statusPending: string;
    statusApproved: string;
    statusRejected: string;
    adminTitle: string;
    adminSub: string;
    adminVerifyTitle: string;
    adminVerifyDesc: string;
    adminEnterBtn: string;
    adminWrongAccount: string;
    adminOverviewTab: string;
    adminRechargesTab: string;
    adminKarigarsTab: string;
    adminBookingsTab: string;
    adminFeedbackTab: string;
    adminComplaintsTab: string;
    adminTodaysBookings: string;
    adminTotalCommission: string;
    adminTotalKarigars: string;
    adminPendingRecharges: string;
    approveBtn: string;
    rejectBtn: string;
    noPendingRecharges: string;
    karigarJobsTakenLabel: string;
    mapPickerTitle: string;
    mapPickerSub: string;
    mapKarigarPickerTitle: string;
    mapKarigarPickerSub: string;
    locationSearchLabel: string;
    locationSearchPlaceholder: string;
    mapPinToggleBtn: string;
    mapHideBtn: string;
    mapUseGpsBtn: string;
    mapCenterAreaBtn: string;
    mapLocatingAddress: string;
    mapOutsideMansehraError: string;
    mapGpsUnavailableError: string;
    errorAreaRequired: string;
    mapOpenDirections: string;
    mapNearestBadge: string;
    mapSortedByNearest: string;
    feedbackTitle: string;
    feedbackSub: string;
    feedbackWorkDoneQ: string;
    feedbackYes: string;
    feedbackNo: string;
    feedbackRatingQ: string;
    feedbackBehaviorQ: string;
    behaviorExcellent: string;
    behaviorGood: string;
    behaviorAverage: string;
    behaviorPoor: string;
    feedbackCommentQ: string;
    feedbackCommentPlaceholder: string;
    feedbackSubmitBtn: string;
    feedbackSubmittedLabel: string;
    giveFeedbackBtn: string;
    complaintBtnLabel: string;
    complaintBannerTitle: string;
    complaintBannerSub: string;
    complaintModalTitle: string;
    complaintSub: string;
    complaintWorkerLabel: string;
    complaintWorkerPlaceholder: string;
    complaintDetailsLabel: string;
    complaintDetailsPlaceholder: string;
    complaintSubmitBtn: string;
    complaintSubmittedMsg: string;
    warnBtn: string;
    blockBtn: string;
    unblockBtn: string;
    removeBtn: string;
    karigarBlockedTitle: string;
    karigarBlockedDesc: string;
    karigarRemovedTitle: string;
    karigarRemovedDesc: string;
    karigarRemovedLoginError: string;
    warningBannerTitle: string;
    scheduleHeading: string;
    scheduleDateLabel: string;
    scheduleTimeLabel: string;
    urgentBookingBtn: string;
    urgentBookingActiveDesc: string;
    urgentBadge: string;
    issuePhotoBtn: string;
    issuePhotoHint: string;
    issuePhotoRemove: string;
    addMoreServicesBtn: string;
    hideMoreServicesBtn: string;
    selectedServicesTitle: string;
    totalPriceLabel: string;
    commissionPayBtn: string;
    adminPinSetupTitle: string;
    adminPinSetupDesc: string;
    adminPinLoginTitle: string;
    adminPinLoginDesc: string;
    adminPinPlaceholder: string;
    adminPinSubmitBtn: string;
    adminPinSetBtn: string;
    karigarLoginTab: string;
    karigarRegisterTab: string;
    karigarPasswordLabel: string;
    karigarPasswordPlaceholder: string;
    karigarConfirmPasswordLabel: string;
    karigarPasswordMismatch: string;
    karigarPasswordTooShort: string;
    karigarLoginBtn: string;
    karigarInvalidCredentials: string;
    karigarAlreadyRegisteredMsg: string;
    karigarLegacySetPassTitle: string;
    karigarLegacySetPassDesc: string;
    karigarSetPasswordBtn: string;
    biometricUnlockBtn: string;
    biometricUnlockSub: string;
    biometricBannerTitle: string;
    biometricBannerDesc: string;
    biometricEnableBtn: string;
    biometricEnabledLabel: string;
    biometricIframeNotice: string;
    openFullTabBtn: string;
    workerOnlineLabel: string;
    workerOfflineLabel: string;
    workerOfflineTitle: string;
    workerOfflineDesc: string;
    workerGoOnlineBtn: string;
    sosBtnLabel: string;
    sosModalTitle: string;
    sosModalDesc: string;
    sosNotePlaceholder: string;
    sosSendNowBtn: string;
    sosSentSuccess: string;
    adminSosTab: string;
    adminSosBannerTitle: string;
    adminSosOpenMap: string;
    adminSosResolveBtn: string;
    adminNoSosAlerts: string;
  }
> = {
  en: {
    brand: 'Ghar Seva',
    brandMansehra: 'Ghar Seva — Mansehra',
    headerSlogan: 'Aapke Ghar Ke Maslon Ka Hal, Ek Call Ki Doori Par',
    heroTagline: 'Aapke Ghar Ke Maslon Ka Hal, Ek Call Ki Doori Par',
    heroSubtitle: 'Verified local technicians in Mansehra.',
    searchPlaceholder: 'Search plumber, electrician, AC, solar...',
    servicesHeading: 'Home Services',
    servicesCountSuffix: 'services ready',
    servingMansehra: 'Mansehra Home Service',
    verifiedPros: 'Verified Technicians',
    transparentRates: 'Fixed Visit Fee',
    navHome: 'Home',
    navBookings: 'My Bookings',
    navProfile: 'Profile',
    backToServices: 'Back to Services',
    visitChargesLabel: 'Inspection Visit Fee',
    visitNote: 'Adjusted in final bill if work proceeds',
    fieldName: 'Your Name (Naam)',
    fieldNamePlaceholder: 'e.g. Bilal Ahmed',
    fieldMobile: 'Mobile Number',
    fieldMobilePlaceholder: '03XX-XXXXXXX',
    fieldArea: 'Select Area',
    fieldAddress: 'Full House / Street Address',
    fieldAddressPlaceholder: 'House #, Street / Mohalla, near landmark...',
    fieldIssue: 'Describe Your Issue (Masla)',
    fieldIssuePlaceholder: 'Write what needs fixing or installation...',
    quickPickLabel: 'Common issues (tap to fill):',
    bookNowBtn: 'Request Service',
    submitRequestBtn: 'Send Service Request',
    errorRequired: 'Please fill in your name, mobile number, address, and issue.',
    errorMobile: 'Please enter a valid 11-digit Pakistani mobile number (03XXXXXXXXX).',
    bookingSentTitle: 'Request Sent to Nearest Technicians',
    bookingSentDesc:
      'Your request has been sent to the nearest verified technicians in Mansehra. As soon as a technician accepts, you will see their Name & Mobile Number in My Bookings.',
    viewMyBookings: 'Go to My Bookings',
    bookingsHeading: 'My Bookings',
    bookingsSub: 'Your live Ghar Seva service requests in Mansehra',
    noBookingsTitle: 'No bookings yet',
    noBookingsDesc: 'Choose a service from Home to send a request to nearby technicians.',
    exploreServices: 'Browse Home Services',
    statusOpen: 'Finding Nearest Technician',
    statusAccepted: 'Technician Assigned',
    statusCompleted: 'Completed',
    acceptedByLabel: 'Assigned Technician',
    technicianAssignedNote: 'Contact your technician directly below',
    callTechnician: 'Call Technician',
    whatsappTechnician: 'WhatsApp',
    waitingNearestTech: 'Sent to nearest technician · Passing to next nearest if unaccepted in',
    dispatchCountdownPrefix: 'Next technician in',
    markDone: 'Mark Completed',
    profileHeading: 'My Profile',
    profileSub: 'Save your Mansehra details for faster 1-tap requests',
    saveProfile: 'Save Details',
    profileSaved: 'Profile details saved for future requests',
    languagePreference: 'App Language',
    noResults: 'No matching service found.',
    clearSearch: 'Show all 8 services',
    switchRole: 'Switch Role',
    roleWelcomeSub: 'Choose how you want to use Ghar Seva in Mansehra today.',
    roleCustomerBtn: 'I am Customer',
    roleCustomerDesc: 'Book trusted plumbers, electricians, AC, solar & home experts',
    roleKarigarBtn: 'I am Technician / Worker',
    roleKarigarDesc: 'Get 5 Free Jobs on signup, accept nearest local jobs & manage wallet',
    roleAdminLink: 'Admin Dashboard',
    signOutBtn: 'Sign Out',
    karigarRegTitle: 'Technician / Worker Registration',
    karigarRegSub: 'Register with just your Name & Mobile Number (no login needed) and get 5 Free Jobs!',
    karigarTradeLabel:
      'Aap kon kon se kaam kar sakte hain? Jo jo aate hain sab select karein',
    karigarTradesError: 'Please select at least 1 skill / kaam.',
    karigarExpLabel: 'Experience',
    karigarAreaLabel: 'Working Area in Mansehra',
    karigarRegisterBtn: 'Register & Claim 5 Free Jobs',
    karigarSavedBtn: 'Update Technician Details',
    karigarAvailableJobs: 'Available Jobs',
    karigarMyJobs: 'My Jobs',
    karigarWalletTab: 'Wallet',
    karigarProfileTab: 'Profile',
    karigarFilterAll: 'All Trades',
    karigarFilterMyTrade: 'My Skills',
    karigarFilterAllAreas: 'All Areas (Nearest First)',
    karigarFilterMyArea: 'Only My Area',
    karigarMyAreaBadge: 'Your Area',
    freeJobsRemainingLabel: 'Free Jobs Baqi',
    walletBalanceLabel: 'Wallet Balance',
    jobCostFree: 'Free Job (Rs. 0)',
    jobCostPaid: 'Commission: Rs. 100',
    hiddenContactHint: 'Customer number & full address unlock after Accept Job',
    acceptJobBtn: 'Accept Job',
    commissionLockTitle: 'Commission Dein, Tabhi Request Khulegi',
    commissionLockDesc:
      'Your 5 free jobs are used. Recharge at least Rs. 100 commission to unlock and accept customer requests.',
    payCommissionBtn: 'Commission Pay Karein',
    balanceEmptyError: 'Commission Dein, Tabhi Request Khulegi',
    rechargeNowBtn: 'Commission Pay Karein',
    jobAcceptedTag: 'Accepted',
    jobAcceptedToast: 'Job accepted! Customer number and address are now unlocked in My Jobs.',
    customerContactUnlocked: 'Customer Contact Unlocked',
    callCustomer: 'Call Customer',
    noJobsTitle: 'No open jobs right now',
    noJobsDesc: 'When a nearby customer sends a request, it will appear here automatically.',
    goAsCustomerTest: 'Switch to I am Customer',
    noAcceptedJobsTitle: 'No accepted jobs yet',
    noAcceptedJobsDesc: 'Go to Available Jobs and tap Accept Job on an unlocked request.',
    browseAvailableJobs: 'View Available Jobs',
    walletHeading: 'Technician Wallet & Commission',
    walletSub: 'First 5 jobs are free. After 5 free jobs, Rs. 100 commission is required per job.',
    rechargeAccountsTitle: 'Send Commission to Admin Bank Account',
    mcbBankLabel: 'MCB Bank',
    bankAccountNumberLabel: 'Bank Account',
    bankAccountTitleLabel: 'Account Status',
    copyAccountBtn: 'Copy Account',
    copiedLabel: 'Copied',
    bankRechargeNote:
      'Send Rs. 100 or more to the bank account above and upload your payment receipt screenshot using Commission Pay Karein below.',
    rechargeAmountLabel: 'Amount Sent (Rs.)',
    uploadScreenshotLabel: 'Upload Payment Receipt Screenshot',
    uploadScreenshotHint: 'Tap to select receipt image (JPG / PNG)',
    submitRechargeBtn: 'Commission Pay Karein',
    rechargeSubmittedMsg: 'Payment Verification ke liye bhej di gayi hai',
    rechargeHistoryTitle: 'My Recharge Requests',
    statusPending: 'Pending Verification',
    statusApproved: 'Approved',
    statusRejected: 'Rejected',
    adminTitle: 'Admin Dashboard',
    adminSub: 'Live bookings, commission, technicians, feedback, complaints & recharge approvals',
    adminVerifyTitle: 'Admin PIN Access',
    adminVerifyDesc: 'Enter your 4-digit Admin PIN to open the dashboard.',
    adminEnterBtn: 'Unlock Admin Dashboard',
    adminWrongAccount: 'Incorrect 4-digit PIN.',
    adminOverviewTab: 'Overview',
    adminRechargesTab: 'Pending Recharge',
    adminKarigarsTab: 'Technicians',
    adminBookingsTab: 'Bookings',
    adminFeedbackTab: 'Feedback',
    adminComplaintsTab: 'Shikayat',
    adminTodaysBookings: 'Aaj ki Bookings',
    adminTotalCommission: 'Total Commission',
    adminTotalKarigars: 'Total Technicians',
    adminPendingRecharges: 'Pending Recharge',
    approveBtn: 'Approve',
    rejectBtn: 'Reject',
    noPendingRecharges: 'No pending recharge receipts right now.',
    karigarJobsTakenLabel: 'Total Jobs',
    mapPickerTitle: 'Set Your Location in Mansehra',
    mapPickerSub: 'Search your area or use GPS / Map Pin below.',
    mapKarigarPickerTitle: 'Set Your Work Location in Mansehra',
    mapKarigarPickerSub: 'Nearest customer requests to your location come to you first.',
    locationSearchLabel: 'Search Area / Mohalla',
    locationSearchPlaceholder: 'Apne ilaqe ka naam likhein (jaise Dab No.1, Bherkund)...',
    mapPinToggleBtn: 'Map par Pin Lagayen',
    mapHideBtn: 'Hide Map',
    mapUseGpsBtn: 'Use Current GPS',
    mapCenterAreaBtn: 'Jump to Selected Area',
    mapLocatingAddress: 'Fetching address...',
    mapOutsideMansehraError: 'Service is only available inside Mansehra. Please place your pin inside the boundary.',
    mapGpsUnavailableError: 'Unable to access GPS location. Please tap "Map par Pin Lagayen".',
    errorAreaRequired: 'Please type your area name or tap Use Current GPS.',
    mapOpenDirections: 'Directions',
    mapNearestBadge: 'Nearest',
    mapSortedByNearest: 'Sorted by Nearest Distance First',
    feedbackTitle: 'Rate Your Experience',
    feedbackSub: 'Your feedback helps us maintain quality service in Mansehra.',
    feedbackWorkDoneQ: '1. Was the work completed? (Kaam ho gaya?)',
    feedbackYes: 'Yes (Haan)',
    feedbackNo: 'No (Nahi)',
    feedbackRatingQ: '2. How was the work quality? (1 to 5 Stars)',
    feedbackBehaviorQ: '3. How was the worker’s behavior? (Bartao kaisa tha?)',
    behaviorExcellent: 'Excellent',
    behaviorGood: 'Good',
    behaviorAverage: 'Average',
    behaviorPoor: 'Poor',
    feedbackCommentQ: '4. Write your opinion (Apni raye likhein)',
    feedbackCommentPlaceholder: 'Share your honest feedback about the service...',
    feedbackSubmitBtn: 'Submit Feedback',
    feedbackSubmittedLabel: 'Feedback Submitted',
    giveFeedbackBtn: 'Give Feedback',
    complaintBtnLabel: 'Shikayat Darj Karein',
    complaintBannerTitle: 'Have an issue with a worker?',
    complaintBannerSub: 'Report directly to Ghar Seva Admin — we take strict action on complaints.',
    complaintModalTitle: 'Shikayat Darj Karein (File a Complaint)',
    complaintSub: 'Your complaint goes directly to the Admin Dashboard.',
    complaintWorkerLabel: 'Worker Name / Service',
    complaintWorkerPlaceholder: 'Enter worker name or select from recent bookings',
    complaintDetailsLabel: 'What did the worker do wrong?',
    complaintDetailsPlaceholder: 'Explain the issue clearly (overcharging, rude behavior, incomplete work)...',
    complaintSubmitBtn: 'Submit Complaint to Admin',
    complaintSubmittedMsg: 'Shikayat Darj ho gayi hai. Admin is par karwai karega.',
    warnBtn: 'Warning Dein',
    blockBtn: 'Block Karein',
    unblockBtn: 'Unblock',
    removeBtn: 'App Se Nikal Dein',
    karigarBlockedTitle: 'Account Temporarily Blocked',
    karigarBlockedDesc: 'Your Technician account has been blocked by Admin. You cannot view or accept new requests.',
    karigarRemovedTitle: 'Removed From App',
    karigarRemovedDesc: 'Admin has removed your account from Ghar Seva. You can no longer log in or receive jobs.',
    karigarRemovedLoginError: 'This number has been permanently removed from Ghar Seva by Admin and cannot register or log in.',
    warningBannerTitle: 'Admin Warning',
    scheduleHeading: 'Kab kaam karwana hai? Date aur Time select karein',
    scheduleDateLabel: 'Date (Calendar)',
    scheduleTimeLabel: 'Time',
    urgentBookingBtn: 'Urgent Booking',
    urgentBookingActiveDesc: 'URGENT: Sab se pehle qareebi workers ko priority par bheja jayega',
    urgentBadge: 'URGENT',
    issuePhotoBtn: 'Kharab cheez ki Photo bhejein',
    issuePhotoHint: 'AC, nalke, wiring ya board ki photo upload karein (optional)',
    issuePhotoRemove: 'Remove Photo',
    addMoreServicesBtn: 'Add More Services',
    hideMoreServicesBtn: 'Close Services List',
    selectedServicesTitle: 'Selected Services',
    totalPriceLabel: 'Total',
    commissionPayBtn: 'Commission Pay Karein',
    adminPinSetupTitle: 'Set 4-Digit Admin PIN',
    adminPinSetupDesc: 'Create your secret 4-digit PIN to protect Admin Dashboard.',
    adminPinLoginTitle: 'Enter 4-Digit Admin PIN',
    adminPinLoginDesc: 'Enter your 4-digit PIN to unlock Admin Dashboard immediately.',
    adminPinPlaceholder: '4-digit PIN',
    adminPinSubmitBtn: 'Open Dashboard',
    adminPinSetBtn: 'Save PIN & Open Dashboard',
    karigarLoginTab: 'Login (ID Kholein)',
    karigarRegisterTab: 'New Registration',
    karigarPasswordLabel: 'Password',
    karigarPasswordPlaceholder: 'Minimum 4 characters',
    karigarConfirmPasswordLabel: 'Confirm Password',
    karigarPasswordMismatch: 'Passwords do not match.',
    karigarPasswordTooShort: 'Password must be at least 4 characters.',
    karigarLoginBtn: 'Login with Password',
    karigarInvalidCredentials: 'Incorrect mobile number or password.',
    karigarAlreadyRegisteredMsg: 'This mobile number is already registered. Please log in with your password.',
    karigarLegacySetPassTitle: 'Set Your Account Password',
    karigarLegacySetPassDesc: 'Create a password once — after this, you can unlock with just your Fingerprint / Angutha.',
    karigarSetPasswordBtn: 'Save Password & Open ID',
    biometricUnlockBtn: 'Fingerprint / Angutha se ID Kholein',
    biometricUnlockSub: '1-tap biometric unlock saved on this device',
    biometricBannerTitle: 'Enable Fingerprint / Angutha Login',
    biometricBannerDesc: 'Next time open your ID with just 1 touch — no need to remember your password.',
    biometricEnableBtn: 'Enable Fingerprint',
    biometricEnabledLabel: 'Fingerprint / Angutha Login Active',
    biometricIframeNotice: 'Open app in a full browser tab to register or use Fingerprint on this device.',
    openFullTabBtn: 'Open in New Tab',
    workerOnlineLabel: 'Online · Kaam Aa Raha Hai',
    workerOfflineLabel: 'Offline · Koi Kaam Ya Call Nahi',
    workerOfflineTitle: 'Aap Abhi Offline Hain',
    workerOfflineDesc: 'When Offline, you will not receive any new customer requests or calls. Switch Online whenever you are ready to work.',
    workerGoOnlineBtn: 'Online Karein',
    sosBtnLabel: 'SOS Emergency',
    sosModalTitle: 'SOS Emergency Alert',
    sosModalDesc: 'If you are in trouble at a house or job site, send an instant emergency alert with your live location to Admin.',
    sosNotePlaceholder: 'Optional: describe situation or house landmark...',
    sosSendNowBtn: 'SEND SOS ALERT NOW',
    sosSentSuccess: 'SOS Alert sent! Admin has received your live location.',
    adminSosTab: 'SOS Alerts',
    adminSosBannerTitle: 'URGENT WORKER SOS EMERGENCY',
    adminSosOpenMap: 'Open Live Location',
    adminSosResolveBtn: 'Mark Resolved',
    adminNoSosAlerts: 'No SOS alerts right now.',
  },
  ur: {
    brand: 'گھر سیوا',
    brandMansehra: 'گھر سیوا — مانسہرہ',
    headerSlogan: 'آپ کے گھر کے مسائل کا حل، ایک کال کی دوری پر',
    heroTagline: 'آپ کے گھر کے مسائل کا حل، ایک کال کی دوری پر',
    heroSubtitle: 'مانسہرہ میں تصدیق شدہ مقامی ٹیکنیشنز۔',
    searchPlaceholder: 'پلمبر، الیکٹریشن، اے سی یا سولر تلاش کریں...',
    servicesHeading: 'گھریلو سروسز',
    servicesCountSuffix: 'سروسز دستیاب',
    servingMansehra: 'مانسہرہ ہوم سروس',
    verifiedPros: 'تصدیق شدہ ٹیکنیشنز',
    transparentRates: 'مقررہ وزٹ فیس',
    navHome: 'ہوم',
    navBookings: 'میری بکنگز',
    navProfile: 'پروفائل',
    backToServices: 'سروسز پر واپس',
    visitChargesLabel: 'وزٹ اور معائنہ فیس',
    visitNote: 'کام کرانے کی صورت میں بل میں ایڈجسٹ ہو گی',
    fieldName: 'آپ کا نام',
    fieldNamePlaceholder: 'مثلاً بلال احمد',
    fieldMobile: 'موبائل نمبر',
    fieldMobilePlaceholder: '03XX-XXXXXXX',
    fieldArea: 'علاقہ منتخب کریں',
    fieldAddress: 'مکمل گھر کا پتہ',
    fieldAddressPlaceholder: 'مکان نمبر، گلی / محلہ، قریبی مشہور جگہ...',
    fieldIssue: 'مسئلہ تفصیل سے لکھیں',
    fieldIssuePlaceholder: 'لکھیں کہ کیا مرمت یا کام کروانا ہے...',
    quickPickLabel: 'عام مسائل (ٹچ کر کے منتخب کریں):',
    bookNowBtn: 'سروس بک کریں',
    submitRequestBtn: 'سروس ریکویسٹ بھیجیں',
    errorRequired: 'براہ کرم اپنا نام، موبائل نمبر، پتہ اور مسئلہ درج کریں۔',
    errorMobile: 'براہ کرم درست 11 ہندسوں کا پاکستانی موبائل نمبر لکھیں (03XXXXXXXXX)۔',
    bookingSentTitle: 'ریکویسٹ قریبی ٹیکنیشنز کو بھیج دی گئی ہے',
    bookingSentDesc:
      'آپ کی درخواست آپ کے سب سے قریبی ٹیکنیشنز کے پاس چلی گئی ہے۔ جیسے ہی کوئی ٹیکنیشن قبول کرے گا، آپ کو اس کا نام اور نمبر "میری بکنگز" میں نظر آ جائے گا۔',
    viewMyBookings: 'میری بکنگز دیکھیں',
    bookingsHeading: 'میری بکنگز',
    bookingsSub: 'مانسہرہ میں آپ کی لائیو ہوم سروس درخواستیں',
    noBookingsTitle: 'ابھی کوئی بکنگ نہیں ہے',
    noBookingsDesc: 'ہوم پیج سے اپنی مطلوبہ سروس منتخب کریں اور قریبی ٹیکنیشن کو ریکویسٹ بھیجیں۔',
    exploreServices: 'ہوم سروسز دیکھیں',
    statusOpen: 'قریبی ٹیکنیشن تلاش کیا جا رہا ہے',
    statusAccepted: 'ٹیکنیشن مقرر ہو گیا',
    statusCompleted: 'مکمل ہو گئی',
    acceptedByLabel: 'مقررہ ٹیکنیشن',
    technicianAssignedNote: 'ٹیکنیشن سے براہِ راست رابطہ کریں',
    callTechnician: 'ٹیکنیشن کو کال کریں',
    whatsappTechnician: 'واٹس ایپ',
    waitingNearestTech: 'سب سے قریبی ٹیکنیشن کو بھیجی گئی ہے · قبول نہ کرنے پر اگلے ٹیکنیشن کو منتقل ہو گی:',
    dispatchCountdownPrefix: 'اگلا ٹیکنیشن',
    markDone: 'کام مکمل ہو گیا',
    profileHeading: 'میری پروفائل',
    profileSub: 'تیز بکنگ کے لیے اپنا پتہ اور نمبر محفوظ کریں',
    saveProfile: 'معلومات محفوظ کریں',
    profileSaved: 'آپ کی معلومات آئندہ بکنگ کے لیے محفوظ ہو گئیں',
    languagePreference: 'ایپ کی زبان',
    noResults: 'کوئی متعلقہ سروس نہیں ملی۔',
    clearSearch: 'تمام 8 سروسز دکھائیں',
    switchRole: 'کردار بدلیں',
    roleWelcomeSub: 'مانسہرہ میں گھر سیوا استعمال کرنے کے لیے اپنا کردار منتخب کریں۔',
    roleCustomerBtn: 'میں کسٹمر ہوں',
    roleCustomerDesc: 'پلمبر، الیکٹریشن، اے سی، سولر اور دیگر گھریلو سروسز بک کریں',
    roleKarigarBtn: 'میں ٹیکنیشن / ورکر ہوں',
    roleKarigarDesc: 'رجسٹریشن پر 5 مفت جابز حاصل کریں اور اپنے قریبی علاقے کے کام لیں',
    roleAdminLink: 'ایڈمن ڈیش بورڈ',
    signOutBtn: 'سائن آؤٹ',
    karigarRegTitle: 'ٹیکنیشن / ورکر رجسٹریشن',
    karigarRegSub: 'بغیر لاگ ان صرف نام اور موبائل نمبر سے رجسٹر کریں — 5 مفت جابز بالکل مفت!',
    karigarTradeLabel:
      'آپ کون کون سے کام کر سکتے ہیں؟ جو جو آتے ہیں سب منتخب کریں',
    karigarTradesError: 'براہ کرم کم از کم 1 کام منتخب کریں۔',
    karigarExpLabel: 'تجربہ',
    karigarAreaLabel: 'کام کا علاقہ',
    karigarRegisterBtn: 'رجسٹر کریں اور 5 مفت جابز حاصل کریں',
    karigarSavedBtn: 'ٹیکنیشن معلومات اپڈیٹ کریں',
    karigarAvailableJobs: 'دستیاب کام',
    karigarMyJobs: 'میرے کام',
    karigarWalletTab: 'والٹ',
    karigarProfileTab: 'پروفائل',
    karigarFilterAll: 'تمام ہنر',
    karigarFilterMyTrade: 'میرے منتخب کام',
    karigarFilterAllAreas: 'تمام علاقے (قریبی پہلے)',
    karigarFilterMyArea: 'صرف میرا علاقہ',
    karigarMyAreaBadge: 'آپ کا علاقہ',
    freeJobsRemainingLabel: 'مفت جابز باقی',
    walletBalanceLabel: 'والٹ بیلنس',
    jobCostFree: 'مفت جاب (0 روپے)',
    jobCostPaid: 'کمیشن فیس: 100 روپے',
    hiddenContactHint: 'کام قبول کرنے کے بعد کسٹمر کا نمبر اور مکمل پتہ ظاہر ہو گا',
    acceptJobBtn: 'کام قبول کریں',
    commissionLockTitle: 'کمیشن دیں، تبھی ریکویسٹ کھلے گی',
    commissionLockDesc:
      'آپ کی 5 مفت جابز مکمل ہو چکی ہیں۔ نئی ریکویسٹ کھولنے اور قبول کرنے کے لیے کم از کم 100 روپے والٹ ریچارج کریں۔',
    payCommissionBtn: 'کمیشن ادا کریں (Commission Pay Karein)',
    balanceEmptyError: 'کمیشن دیں، تبھی ریکویسٹ کھلے گی',
    rechargeNowBtn: 'کمیشن ادا کریں',
    jobAcceptedTag: 'قبول شدہ',
    jobAcceptedToast: 'کام قبول ہو گیا! کسٹمر کا نمبر اور پتہ "میرے کام" میں کھل گیا ہے۔',
    customerContactUnlocked: 'کسٹمر رابطہ تفصیلات',
    callCustomer: 'کسٹمر کو کال کریں',
    noJobsTitle: 'ابھی کوئی نیا کام دستیاب نہیں',
    noJobsDesc: 'جیسے ہی قریبی کسٹمر ریکویسٹ بھیجے گا، یہاں خودکار طور پر نظر آئے گا۔',
    goAsCustomerTest: 'کسٹمر حصے میں جائیں',
    noAcceptedJobsTitle: 'ابھی کوئی کام قبول نہیں کیا',
    noAcceptedJobsDesc: 'دستیاب کام میں جا کر کھلی ہوئی ریکویسٹ پر "کام قبول کریں" دبائیں۔',
    browseAvailableJobs: 'دستیاب کام دیکھیں',
    walletHeading: 'ٹیکنیشن والٹ اور کمیشن ادائیگی',
    walletSub: 'پہلی 5 جابز مفت ہیں۔ 5 مفت جابز کے بعد ہر جاب کے لیے 100 روپے کمیشن ضروری ہے۔',
    rechargeAccountsTitle: 'ایڈمن بینک اکاؤنٹ میں کمیشن بھیجیں',
    mcbBankLabel: 'ایم سی بی بینک',
    bankAccountNumberLabel: 'بینک اکاؤنٹ',
    bankAccountTitleLabel: 'اکاؤنٹ',
    copyAccountBtn: 'کاپی کریں',
    copiedLabel: 'کاپی ہو گیا',
    bankRechargeNote:
      'اوپر دیے گئے MCB بینک اکاؤنٹ میں کم از کم 100 روپے بھیجیں اور نیچے "کمیشن ادا کریں" بٹن کے ذریعے رسید کا اسکرین شاٹ اپلوڈ کریں۔',
    rechargeAmountLabel: 'بھیجی گئی رقم (روپے)',
    uploadScreenshotLabel: 'ادائیگی کی رسید (اسکرین شاٹ) اپلوڈ کریں',
    uploadScreenshotHint: 'رسید کی تصویر منتخب کرنے کے لیے ٹچ کریں',
    submitRechargeBtn: 'کمیشن ادا کریں (Commission Pay Karein)',
    rechargeSubmittedMsg: 'پیمنٹ تصدیق کے لیے بھیج دی گئی ہے',
    rechargeHistoryTitle: 'میری ریچارج درخواستیں',
    statusPending: 'تصدیق کا انتظار',
    statusApproved: 'منظور شدہ',
    statusRejected: 'مسترد شدہ',
    adminTitle: 'ایڈمن ڈیش بورڈ',
    adminSub: 'بکنگز، کل کمیشن، ٹیکنیشن تفصیلات، فیڈبیک، شکایات اور ریچارج منظوری',
    adminVerifyTitle: 'ایڈمن پن تصدیق',
    adminVerifyDesc: 'ایڈمن ڈیش بورڈ کھولنے کے لیے اپنا 4 ہندسوں کا PIN درج کریں۔',
    adminEnterBtn: 'ڈیش بورڈ کھولیں',
    adminWrongAccount: 'غلط 4 ہندسوں کا PIN درج کیا گیا ہے۔',
    adminOverviewTab: 'جائزہ',
    adminRechargesTab: 'زیر التواء ریچارج',
    adminKarigarsTab: 'ٹیکنیشنز / ورکرز',
    adminBookingsTab: 'بکنگز',
    adminFeedbackTab: 'فیڈبیک',
    adminComplaintsTab: 'شکایات',
    adminTodaysBookings: 'آج کی بکنگز',
    adminTotalCommission: 'کل کمیشن',
    adminTotalKarigars: 'کل ٹیکنیشنز',
    adminPendingRecharges: 'زیر التواء ریچارج',
    approveBtn: 'منظور کریں',
    rejectBtn: 'مسترد کریں',
    noPendingRecharges: 'اس وقت کوئی زیر التواء ریچارج رسید موجود نہیں۔',
    karigarJobsTakenLabel: 'کل جابز',
    mapPickerTitle: 'مانسہرہ میں اپنی لوکیشن سیٹ کریں',
    mapPickerSub: 'اپنے علاقے کا نام لکھیں یا نیچے دیے گئے بٹن استعمال کریں۔',
    mapKarigarPickerTitle: 'کام کی لوکیشن سیٹ کریں (مانسہرہ)',
    mapKarigarPickerSub: 'آپ کی لوکیشن کے سب سے قریب کسٹمر ریکویسٹ سب سے پہلے آپ کو ملے گی۔',
    locationSearchLabel: 'علاقے کا نام تلاش کریں',
    locationSearchPlaceholder: 'اپنے علاقے کا نام لکھیں (مثلاً Dab No.1، Bherkund)...',
    mapPinToggleBtn: 'نقشے پر پن لگائیں (Map Pin)',
    mapHideBtn: 'نقشہ بند کریں',
    mapUseGpsBtn: 'موجودہ GPS لوکیشن',
    mapCenterAreaBtn: 'منتخب علاقے پر جائیں',
    mapLocatingAddress: 'پتہ تلاش کیا جا رہا ہے...',
    mapOutsideMansehraError: 'یہ سروس صرف مانسہرہ کے اندر دستیاب ہے۔ براہ کرم مانسہرہ کے اندر پن لگائیں۔',
    mapGpsUnavailableError: 'GPS لوکیشن حاصل نہیں ہو سکی۔ براہ کرم "نقشے پر پن لگائیں" استعمال کریں۔',
    errorAreaRequired: 'براہ کرم اپنے علاقے کا نام لکھیں یا Use Current GPS دبائیں۔',
    mapOpenDirections: 'راستہ دیکھیں',
    mapNearestBadge: 'سب سے قریب',
    mapSortedByNearest: 'سب سے قریبی کام پہلے دکھائے جا رہے ہیں',
    feedbackTitle: 'اپنا تجربہ شیئر کریں (فیڈبیک)',
    feedbackSub: 'آپ کی رائے ہمیں مانسہرہ میں بہترین سروس برقرار رکھنے میں مدد دیتی ہے۔',
    feedbackWorkDoneQ: '1. کیا کام ہو گیا؟',
    feedbackYes: 'ہاں',
    feedbackNo: 'نہیں',
    feedbackRatingQ: '2. کام کیسا ہوا؟ (1 سے 5 ستارے)',
    feedbackBehaviorQ: '3. ورکر کا برتاؤ کیسا تھا؟',
    behaviorExcellent: 'بہت اچھا',
    behaviorGood: 'اچھا',
    behaviorAverage: 'مناسب',
    behaviorPoor: 'برا',
    feedbackCommentQ: '4. اپنی رائے لکھیں',
    feedbackCommentPlaceholder: 'کام اور ٹیکنیشن کے بارے میں اپنی رائے درج کریں...',
    feedbackSubmitBtn: 'فیڈبیک جمع کروائیں',
    feedbackSubmittedLabel: 'فیڈبیک جمع ہو گیا',
    giveFeedbackBtn: 'فیڈبیک دیں',
    complaintBtnLabel: 'شکایت درج کریں',
    complaintBannerTitle: 'کسی ورکر سے کوئی شکایت ہے؟',
    complaintBannerSub: 'سیدھا ایڈمن کو شکایت بھیجیں — غلط رویے یا زیادہ پیسوں پر سخت کارروائی ہو گی۔',
    complaintModalTitle: 'شکایت درج کریں',
    complaintSub: 'آپ کی شکایت براہِ راست ایڈمن ڈیش بورڈ میں جائے گی۔',
    complaintWorkerLabel: 'ورکر کا نام / سروس',
    complaintWorkerPlaceholder: 'ورکر کا نام لکھیں یا حالیہ بکنگ منتخب کریں',
    complaintDetailsLabel: 'ورکر نے کیا غلط کیا؟',
    complaintDetailsPlaceholder: 'اپنی شکایت تفصیل سے لکھیں...',
    complaintSubmitBtn: 'ایڈمن کو شکایت بھیجیں',
    complaintSubmittedMsg: 'شکایت درج ہو گئی ہے، ایڈمن اس پر کارروائی کرے گا۔',
    warnBtn: 'وارننگ دیں',
    blockBtn: 'بلاک کریں',
    unblockBtn: 'ان بلاک کریں',
    removeBtn: 'ایپ سے نکال دیں',
    karigarBlockedTitle: 'اکاؤنٹ عارضی طور پر بلاک ہے',
    karigarBlockedDesc: 'ایڈمن نے آپ کا اکاؤنٹ بلاک کر دیا ہے۔ آپ نئی ریکویسٹ نہیں دیکھ یا لے سکتے۔',
    karigarRemovedTitle: 'ایپ سے نکال دیا گیا ہے',
    karigarRemovedDesc: 'ایڈمن نے آپ کو گھر سیوا ایپ سے نکال دیا ہے۔ اب آپ اس نمبر سے لاگ ان نہیں کر سکتے۔',
    karigarRemovedLoginError: 'ایڈمن نے اس نمبر کو ایپ سے نکال دیا ہے، آپ دوبارہ رجسٹر یا لاگ ان نہیں کر سکتے۔',
    warningBannerTitle: 'ایڈمن وارننگ',
    scheduleHeading: 'کب کام کروانا ہے؟ تاریخ اور وقت منتخب کریں',
    scheduleDateLabel: 'تاریخ (کیلنڈر)',
    scheduleTimeLabel: 'وقت',
    urgentBookingBtn: 'ارجنٹ بکنگ (Urgent Booking)',
    urgentBookingActiveDesc: 'فوری: آپ کی درخواست سب سے پہلے قریبی ورکرز کو ترجیحی طور پر بھیجی جائے گی',
    urgentBadge: 'ارجنٹ / URGENT',
    issuePhotoBtn: 'خراب چیز کی تصویر بھیجیں',
    issuePhotoHint: 'خراب اے سی، نلکے یا بورڈ کی تصویر اپلوڈ کریں (اختیاری)',
    issuePhotoRemove: 'تصویر ہٹائیں',
    addMoreServicesBtn: 'مزید سروسز شامل کریں (Add More Services)',
    hideMoreServicesBtn: 'سروسز لسٹ بند کریں',
    selectedServicesTitle: 'منتخب سروسز',
    totalPriceLabel: 'کل رقم (Total)',
    commissionPayBtn: 'کمیشن ادا کریں (Commission Pay Karein)',
    adminPinSetupTitle: '4 ہندسوں کا ایڈمن PIN سیٹ کریں',
    adminPinSetupDesc: 'ایڈمن ڈیش بورڈ محفوظ رکھنے کے لیے 4 ہندسوں کا خفیہ PIN بنائیں۔',
    adminPinLoginTitle: '4 ہندسوں کا ایڈمن PIN درج کریں',
    adminPinLoginDesc: 'ایڈمن ڈیش بورڈ کھولنے کے لیے 4 ہندسوں کا PIN درج کریں۔',
    adminPinPlaceholder: '4 ہندسوں کا PIN',
    adminPinSubmitBtn: 'ڈیش بورڈ کھولیں',
    adminPinSetBtn: 'PIN محفوظ کریں اور کھولیں',
    karigarLoginTab: 'لاگ ان (ID کھولیں)',
    karigarRegisterTab: 'نئی رجسٹریشن',
    karigarPasswordLabel: 'پاس ورڈ',
    karigarPasswordPlaceholder: 'کم از کم 4 حروف یا ہندسے',
    karigarConfirmPasswordLabel: 'پاس ورڈ دوبارہ لکھیں',
    karigarPasswordMismatch: 'دونوں پاس ورڈ ایک جیسے نہیں ہیں۔',
    karigarPasswordTooShort: 'پاس ورڈ کم از کم 4 حروف کا ہونا ضروری ہے۔',
    karigarLoginBtn: 'پاس ورڈ سے لاگ ان کریں',
    karigarInvalidCredentials: 'موبائل نمبر یا پاس ورڈ غلط ہے۔',
    karigarAlreadyRegisteredMsg: 'یہ نمبر پہلے سے رجسٹر ہے، براہ کرم پاس ورڈ سے لاگ ان کریں۔',
    karigarLegacySetPassTitle: 'اپنا نیا پاس ورڈ سیٹ کریں',
    karigarLegacySetPassDesc: 'ایک بار پاس ورڈ بنائیں — اس کے بعد آپ صرف انگوٹھے / فنگر پرنٹ سے ID کھول سکیں گے۔',
    karigarSetPasswordBtn: 'پاس ورڈ محفوظ کریں اور ID کھولیں',
    biometricUnlockBtn: 'فنگر پرنٹ / انگوٹھے سے ID کھولیں',
    biometricUnlockSub: 'اس موبائل پر محفوظ — صرف انگوٹھا لگا کر ID کھولیں',
    biometricBannerTitle: 'فنگر پرنٹ / انگوٹھا لاگ ان آن کریں',
    biometricBannerDesc: 'اگلی بار پاس ورڈ یاد رکھے بغیر صرف انگوٹھے سے اپنی ID کھولیں۔',
    biometricEnableBtn: 'فنگر پرنٹ سیٹ کریں',
    biometricEnabledLabel: 'فنگر پرنٹ / انگوٹھا لاگ ان فعال ہے',
    biometricIframeNotice: 'اس ڈیوائس پر فنگر پرنٹ استعمال کرنے کے لیے ایپ کو نئے ٹیب میں کھولیں۔',
    openFullTabBtn: 'نئے ٹیب میں کھولیں',
    workerOnlineLabel: 'آن لائن · کام آ رہا ہے',
    workerOfflineLabel: 'آف لائن · کوئی کام یا کال نہیں',
    workerOfflineTitle: 'آپ ابھی آف لائن ہیں',
    workerOfflineDesc: 'آف لائن ہونے پر آپ کو کوئی نیا کام یا کال نہیں آئے گی۔ کام لینے کے لیے دوبارہ آن لائن کریں۔',
    workerGoOnlineBtn: 'آن لائن کریں',
    sosBtnLabel: 'ایمرجنسی SOS',
    sosModalTitle: 'ایمرجنسی SOS الرٹ',
    sosModalDesc: 'اگر آپ کو کسی گھر یا کام کی جگہ کوئی خطرہ یا مشکل پیش آئے تو فوراً اپنی لائیو لوکیشن کے ساتھ ایڈمن کو SOS الرٹ بھیجیں۔',
    sosNotePlaceholder: 'اختیاری: صورتحال یا گھر کی تفصیل لکھیں...',
    sosSendNowBtn: 'فوراً SOS الرٹ بھیجیں',
    sosSentSuccess: 'SOS الرٹ بھیج دیا گیا! ایڈمن کو آپ کی لائیو لوکیشن مل گئی ہے۔',
    adminSosTab: 'ایمرجنسی SOS',
    adminSosBannerTitle: 'فوری ایمرجنسی: ورکر SOS الرٹ',
    adminSosOpenMap: 'لائیو لوکیشن دیکھیں',
    adminSosResolveBtn: 'حل شدہ نشان لگائیں',
    adminNoSosAlerts: 'اس وقت کوئی SOS ایمرجنسی الرٹ نہیں ہے۔',
  },
};
