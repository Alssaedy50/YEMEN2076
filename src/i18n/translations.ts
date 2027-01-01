import { Language } from '../types/game';

export interface Translations {
  appName: string;
  appSubtitle: string;
  playNow: string;
  continueDrive: string;
  comingSoon: string;
  playable: string;
  selectHorizon: string;
  settings: string;
  close: string;
  language: string;
  arabic: string;
  english: string;
  graphicsQuality: string;
  qualityLow: string;
  qualityMedium: string;
  qualityHigh: string;
  audio: string;
  music: string;
  sfx: string;
  on: string;
  off: string;
  controls: string;
  modeArrows: string;
  modeWheel: string;
  modeGyro: string;
  autoAccelerate: string;
  autoAccelerateNote: string;
  gyroNote: string;
  gyroPermissionDenied: string;
  wheelHint: string;
  fullscreen: string;
  exitFullscreen: string;
  installApp: string;
  installIosTitle: string;
  installIosDesc: string;
  offlineReady: string;
  bestTime: string;
  topSpeed: string;
  landmarks: string;
  noRecord: string;
  speedUnit: string;
  distanceUnit: string;
  nitro: string;
  time: string;
  pause: string;
  resume: string;
  restart: string;
  mainMenu: string;
  pausedTitle: string;
  landmarkDiscovered: string;
  newDiscovery: string;
  finishTitle: string;
  finishSubtitle: string;
  completionTime: string;
  newRecord: string;
  orbsCollected: string;
  collisions: string;
  rank: string;
  shareResult: string;
  copiedToast: string;
  playAgain: string;
  desktopHint: string;
  steerLeft: string;
  steerRight: string;
  gas: string;
  brake: string;
  nitroBtn: string;
  webglErrorTitle: string;
  webglErrorBody: string;
  retryRender: string;
  provincePreviewLocked: string;
  distanceLabel: string;
  eraLabel: string;
  corridorLabel: string;
  routeHeader: string;
  rankLabels: {
    S: string;
    A: string;
    B: string;
    C: string;
  };
  muteToggle: string;
  airborne: string;
  resetSave: string;
  garage: string;
  garageSubtitle: string;
  confirmVehicle: string;
  statAccel: string;
  statGrip: string;
  nearMiss: string;
  nearMisses: string;
  surfaceShoulder: string;
  surfaceHeritage: string;
  atmosphere: string;
  atmoAuto: string;
  atmoSunset: string;
  atmoNight: string;
  atmoRain: string;
  atmoDay: string;
  grandPrixStart: string;
  driftBtn: string;
  wetGrip: string;
}

export const translations: Record<Language, Translations> = {
  ar: {
    appName: 'اليمن 2076',
    appSubtitle: 'آفاق المستقبل',
    playNow: 'ابدأ القيادة',
    continueDrive: 'متابعة',
    comingSoon: 'قريباً',
    playable: 'متاح للعب',
    selectHorizon: 'اختر أفق الرحلة',
    settings: 'الإعدادات',
    close: 'إغلاق',
    language: 'اللغة',
    arabic: 'العربية',
    english: 'English',
    graphicsQuality: 'جودة الرسوميات',
    qualityLow: 'منخفضة',
    qualityMedium: 'متوسطة',
    qualityHigh: 'عالية',
    audio: 'الصوت',
    music: 'الموسيقى',
    sfx: 'المؤثرات',
    on: 'تشغيل',
    off: 'إيقاف',
    controls: 'وضع التوجيه',
    modeArrows: 'أزرار الأسهم',
    modeWheel: 'المقود (السكان)',
    modeGyro: 'إمالة الهاتف',
    autoAccelerate: 'تسارع تلقائي',
    autoAccelerateNote: 'قيادة مستمرة دون الحاجة لضغط زر التسارع',
    gyroNote: 'أمِل جهازك للتوجيه يميناً ويساراً (تختفي أزرار التوجيه من الشاشة)',
    gyroPermissionDenied: 'لم يُمنح إذن مستشعر الحركة، تم التبديل إلى أزرار الأسهم.',
    wheelHint: 'السكان',
    fullscreen: 'ملء الشاشة',
    exitFullscreen: 'إنهاء ملء الشاشة',
    installApp: 'تثبيت التطبيق',
    installIosTitle: 'التثبيت على آيفون / آيباد',
    installIosDesc: 'اضغط على زر المشاركة في Safari ثم اختر "إضافة إلى الشاشة الرئيسية".',
    offlineReady: 'يعمل بدون إنترنت',
    bestTime: 'أفضل وقت',
    topSpeed: 'أعلى سرعة',
    landmarks: 'المعالم',
    noRecord: '--:--',
    speedUnit: 'كم/س',
    distanceUnit: 'م',
    nitro: 'نيترو',
    time: 'الوقت',
    pause: 'إيقاف مؤقت',
    resume: 'استئناف',
    restart: 'إعادة المحاولة',
    mainMenu: 'القائمة الرئيسية',
    pausedTitle: 'الرحلة متوقفة',
    landmarkDiscovered: 'اكتشاف معلم',
    newDiscovery: 'جديد',
    finishTitle: 'وصلت إلى باب اليمن',
    finishSubtitle: 'صنعاء 2076 · اكتملت الرحلة بنجاح',
    completionTime: 'زمن الإنجاز',
    newRecord: 'رقم قياسي جديد',
    orbsCollected: 'كرات الطاقة',
    collisions: 'الاحتكاكات',
    rank: 'التصنيف',
    shareResult: 'نسخ بطاقة النتيجة',
    copiedToast: 'تم نسخ النتيجة للمشاركة',
    playAgain: 'العب مجدداً',
    desktopHint: 'WASD أو الأسهم للقيادة · Shift للانجراف · Space للنيترو · P إيقاف مؤقت',
    steerLeft: 'يسار',
    steerRight: 'يمين',
    gas: 'تسارع',
    brake: 'فرامل',
    nitroBtn: 'نيترو',
    webglErrorTitle: 'تعذر تشغيل العرض ثلاثي الأبعاد',
    webglErrorBody: 'تم فقدان سياق WebGL أو أن الجهاز لا يدعمه حالياً. يمكنك إعادة المحاولة.',
    retryRender: 'إعادة التشغيل',
    provincePreviewLocked: 'قريباً في التحديثات القادمة',
    distanceLabel: '2.6 كم',
    eraLabel: 'عام 2076',
    corridorLabel: 'حزيز ← باب اليمن',
    routeHeader: 'محطات المسار',
    rankLabels: {
      S: 'أسطوري',
      A: 'ممتاز',
      B: 'رائع',
      C: 'مكتمل',
    },
    muteToggle: 'كتم الصوت',
    airborne: 'قفزة نيترو',
    resetSave: 'مسح السجل المحلي',
    garage: 'المرآب · المركبات',
    garageSubtitle: 'اختر مركبتك بفيزياء قيادة وتماسك مختلف',
    confirmVehicle: 'تأكيد الاختيار',
    statAccel: 'التسارع',
    statGrip: 'التماسك والثبات',
    nearMiss: 'تفادٍ قريب! +12 نيترو',
    nearMisses: 'التفادي القريب',
    surfaceShoulder: 'حافة ترابية',
    surfaceHeritage: 'حجر صنعاء القديمة',
    atmosphere: 'الأجواء والطقس',
    atmoAuto: 'تلقائي',
    atmoSunset: 'غروب',
    atmoNight: 'ليل',
    atmoRain: 'مطر',
    atmoDay: 'نهار',
    grandPrixStart: 'جائزة صنعاء الكبرى 2076',
    driftBtn: 'انجراف',
    wetGrip: 'طريق مبلل',
  },
  en: {
    appName: 'Yemen 2076',
    appSubtitle: 'Future Horizons',
    playNow: 'Start Drive',
    continueDrive: 'Continue',
    comingSoon: 'Coming Soon',
    playable: 'Playable',
    selectHorizon: 'Select Horizon',
    settings: 'Settings',
    close: 'Close',
    language: 'Language',
    arabic: 'العربية',
    english: 'English',
    graphicsQuality: 'Graphics Quality',
    qualityLow: 'Low',
    qualityMedium: 'Medium',
    qualityHigh: 'High',
    audio: 'Audio',
    music: 'Music',
    sfx: 'SFX',
    on: 'On',
    off: 'Off',
    controls: 'Steering Mode',
    modeArrows: 'Arrows',
    modeWheel: 'Steering Wheel',
    modeGyro: 'Gyroscope',
    autoAccelerate: 'Auto-Accelerate',
    autoAccelerateNote: 'Cruise automatically without holding the Gas pedal',
    gyroNote: 'Tilt your device to steer (left steering buttons are hidden)',
    gyroPermissionDenied: 'Motion sensor permission denied. Switched to Arrow buttons.',
    wheelHint: 'Wheel',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    installApp: 'Install App',
    installIosTitle: 'Install on iPhone / iPad',
    installIosDesc: 'Tap Share in Safari, then select "Add to Home Screen".',
    offlineReady: 'Offline Ready',
    bestTime: 'Best Time',
    topSpeed: 'Top Speed',
    landmarks: 'Landmarks',
    noRecord: '--:--',
    speedUnit: 'KM/H',
    distanceUnit: 'm',
    nitro: 'Nitro',
    time: 'Time',
    pause: 'Pause',
    resume: 'Resume',
    restart: 'Restart',
    mainMenu: 'Main Menu',
    pausedTitle: 'Paused',
    landmarkDiscovered: 'Landmark Discovered',
    newDiscovery: 'New',
    finishTitle: 'Welcome to Bab Al-Yemen',
    finishSubtitle: 'Sanaa 2076 · Corridor Complete',
    completionTime: 'Completion Time',
    newRecord: 'New Record',
    orbsCollected: 'Energy Orbs',
    collisions: 'Bumps',
    rank: 'Rank',
    shareResult: 'Copy Result Card',
    copiedToast: 'Result copied to clipboard',
    playAgain: 'Play Again',
    desktopHint: 'WASD / Arrows Drive · Shift Drift · Space Nitro · P Pause',
    steerLeft: 'Left',
    steerRight: 'Right',
    gas: 'Gas',
    brake: 'Brake',
    nitroBtn: 'Nitro',
    webglErrorTitle: '3D Display Interrupted',
    webglErrorBody: 'WebGL context was lost or is unavailable on this device. Tap below to recover.',
    retryRender: 'Retry Display',
    provincePreviewLocked: 'Coming in a future update',
    distanceLabel: '2.6 km',
    eraLabel: 'Year 2076',
    corridorLabel: 'Hizyaz → Bab Al-Yemen',
    routeHeader: 'Corridor Anchors',
    rankLabels: {
      S: 'Legend',
      A: 'Ace',
      B: 'Great',
      C: 'Finished',
    },
    muteToggle: 'Mute Audio',
    airborne: 'Nitro Jump',
    resetSave: 'Reset Local Save',
    garage: 'Garage · Vehicles',
    garageSubtitle: 'Pick a ride with unique grip, gears & boost physics',
    confirmVehicle: 'Confirm Vehicle',
    statAccel: 'Acceleration',
    statGrip: 'Grip & Handling',
    nearMiss: 'Near Miss! +12 Nitro',
    nearMisses: 'Near Misses',
    surfaceShoulder: 'Dusty Shoulder',
    surfaceHeritage: 'Old Sanaa Stone',
    atmosphere: 'Atmosphere & Weather',
    atmoAuto: 'Auto',
    atmoSunset: 'Sunset',
    atmoNight: 'Night',
    atmoRain: 'Rain',
    atmoDay: 'Day',
    grandPrixStart: 'SANAA GRAND PRIX 2076',
    driftBtn: 'Drift',
    wetGrip: 'Wet Road',
  },
};
