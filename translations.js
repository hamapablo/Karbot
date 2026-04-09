// Kurdish (Sorani) and English translations for KarBot

const translations = {
  en: {
    // Start Menu
    welcome: "Welcome to KarBot! 🤖\n\nChoose your role:",
    selectLanguage: "Select your language:\n🆔 زمانەکەت هەڵبژێرە:",
    
    // Roles
    worker: "👷 Worker",
    company: "🏢 Company",
    
    // Worker Menu
    workerMenu: "👷 *Worker Menu*\n\nChoose your profession or action:",
    officeWorker: "👨‍💼 Office Worker",
    mechanic: "👨‍🔧 Mechanic",
    chef: "👨‍🍳 Chef",
    teacher: "👨‍🏫 Teacher",
    driver: "🚗 Driver",
    staff: "👥 Staff",
    available: "🟢 Available",
    notAvailable: "🔴 Not Available",
    registerAsWorker: "📝 Register as Worker",
    findJobs: "🔍 Find Jobs",
    addCV: "📄 Add CV",
    backToStart: "⬅️ Back to Start",
    
    // Company Menu
    companyMenu: "🏢 *Company Menu*\n\nChoose an option:",
    registerCompany: "📝 Register Company",
    findWorkers: "🔍 Find Workers",
    myCompanyInfo: "🏢 My Company Info",
    myJobs: "📋 My Jobs",
    backToStartCompany: "⬅️ Back to Start",
    
    // Registration
    registrationStarted: "Let's get you registered! 📝\n\nPlease enter your *full name*:",
    enterAge: "Great! Now please enter your *age*:",
    enterCity: "Perfect! What *city* do you live in?",
    enterHours: "Nice! How many *hours per week* can you work?",
    uploadCV: "Almost done! 📄\n\nPlease upload your *CV* (as a document/file).\n\nOr type \"skip\" if you don't have one right now.",
    registrationComplete: "✅ *Registration Complete!*\n\nYour information has been saved successfully.\n\n📛 Name: {name}\n🎂 Age: {age}\n🏙️ City: {city}\n⏰ Hours/Week: {hours}\n📄 CV: {cv}\n\nUse /myinfo to view your profile anytime!",
    alreadyRegistered: "You are already registered! ✅\n\nUse /myinfo to view your information or /update to change it.",
    notRegistered: "You are not registered yet. Use /register to sign up!",
    
    // Company Registration
    companyRegistrationStarted: "Let's register your company! 🏢\n\nPlease enter your *company name*:",
    enterIndustry: "Great! What *industry* is your company in?",
    enterCompanyCity: "Perfect! What *city* is your company located in?",
    enterContactPerson: "Nice! Who is the *contact person* for your company?",
    enterPhone: "Almost done! 📞\n\nPlease enter your *phone number* (optional, type \"skip\" to skip):",
    companyRegistrationComplete: "✅ *Company Registration Complete!*\n\nYour company information has been saved successfully.\n\n🏭 Company: {company}\n🏭 Industry: {industry}\n🏙️ City: {city}\n👤 Contact Person: {contact}\n📞 Phone: {phone}\n\nUse /companyinfo to view your company profile anytime!",
    companyAlreadyRegistered: "Your company is already registered! ✅\n\nUse /companyinfo to view your company information.",
    companyNotRegistered: "Your company is not registered yet. Use \"📝 Register Company\" to register!",
    
    // Profile
    yourInformation: "👤 *Your Information:*\n\n📛 Name: {name}\n🎂 Age: {age}\n🏙️ City: {city}\n⏰ Hours/Week: {hours}\n📅 Registered: {date}",
    yourCV: "📄 Your CV: {filename}",
    yourCompanyInfo: "🏢 *Your Company Information:*\n\n🏭 Company: {company}\n🏭 Industry: {industry}\n🏙️ City: {city}\n👤 Contact Person: {contact}\n📞 Phone: {phone}\n📅 Registered: {date}",
    
    // Status Messages
    nowAvailable: "🟢 You are now AVAILABLE for work",
    nowNotAvailable: "🔴 You are now NOT available",
    cvUploaded: "✅ CV uploaded successfully.\n⏳ Waiting for admin verification.",
    cvSkipped: "CV upload skipped.",
    
    // Job Categories
    officeWorkerJobs: "👨‍💼 *Office Worker Jobs*\n\nAvailable office worker positions:",
    mechanicJobs: "👨‍🔧 *Mechanic Jobs*\n\nAvailable mechanic positions:",
    chefJobs: "👨‍🍳 *Chef Jobs*\n\nAvailable chef positions:",
    teacherJobs: "👨‍🏫 *Teacher Jobs*\n\nAvailable teacher positions:",
    
    // Find Jobs
    searchingJobs: "🔍 *Searching for jobs...*\n\nLooking for available positions in your field.",
    noJobsFound: "😔 No jobs found at the moment. Check back later!",
    jobsFound: "💼 *Found {count} job(s):*\n\n",
    
    // Find Workers
    searchingWorkers: "🔍 *Searching for workers...*\n\nLooking for available workers.",
    noWorkersFound: "😔 No workers found at the moment.",
    workersFound: "👷 *Found {count} worker(s):*\n\n",
    
    // Errors
    errorOccurred: "❌ An error occurred. Please try again.",
    invalidAge: "Please enter a valid age (16-100):",
    invalidHours: "Please enter valid hours per week (1-168):",
    enterValidAge: "Please enter a valid age (16-100):",
    enterValidHours: "Please enter valid hours per week (1-168):",
    
    // Help
    help: "🤖 *KarBot Help*\n\nAvailable commands:\n/start - Start the bot\n/register - Register as worker\n/update - Update your info\n/myinfo - View your info\n/companyinfo - View company info\n/getid - Get your Telegram ID\n/help - Show this help",
    
    // General
    backToMain: "⬅️ Back to Main",
    mainMenu: "Main menu",
    yourTelegramId: "Your Telegram ID is: {id}",
    // Future Work feature
    futureWork: "🔮 Future Work",
    futureWorkMenu: "🔮 *Future Work*\n\nChoose a service:",
    deliverFood: "🍕 Deliver Food",
    emergency: "🚨 Emergency",
    police: "📞 Police (122)",
    ambulance: "🚑 Ambulance (104)",
    fire: "🔥 Fire (115)",
    hospital: "🏥 Hospital (119)",
    callEmergency: "📞 Call Emergency (122)",
    back: "⬅️ Back"
  },
  
  ku: {
    // Start Menu
    welcome: "بەخێربێت بۆ کاربۆت! 🤖\n\nڕۆڵەکەت هەڵبژێرە:",
    selectLanguage: "زمانەکەت هەڵبژێرە:\n🆔 Select your language:",
    
    // Roles
    worker: "👷 کارکەر",
    company: "🏢 کۆمپانیا",
    
    // Worker Menu
    workerMenu: "👷 * menus کارکەر*\n\nپیشە یان کارێک هەڵبژێرە:",
    officeWorker: "👨‍💼 کارمەندی ئۆفیس",
    mechanic: "👨‍🔧 میکانیک",
    chef: "👨‍🍳 شێف",
    teacher: "👨‍🏫 مامۆستا",
    driver: "🚗 شوفێر",
    staff: "👥 ستاف",
    available: "🟢 بەردەستە",
    notAvailable: "🔴 بەردەست نییە",
    registerAsWorker: "📝 تۆمارکردن وەک کارکەر",
    findJobs: "🔍 کار بدۆزەرەوە",
    addCV: "📄 CV زیادبکە",
    backToStart: "⬅️ بگەڕێرەوە بۆ سەرەتا",
    
    // Company Menu
    companyMenu: "🏢 *مینیوی کۆمپانیا*\n\nهەڵبژاردەیەک هەڵبژێرە:",
    registerCompany: "📝 تۆمارکردنی کۆمپانیا",
    findWorkers: "🔍 کارکەر بدۆزەرەوە",
    myCompanyInfo: "🏢 زانیاری کۆمپانیاکەم",
    myJobs: "📋 کارەکانم",
    backToStartCompany: "⬅️ بگەڕێرەوە بۆ سەرەتا",
    
    // Registration
    registrationStarted: "تۆمارکردنەکەت دەست پێبکەین! 📝\n\nتکایە ناوی تەواوت بنووسە:",
    enterAge: "باشە! تەمەنەکەت بنووسە:",
    enterCity: "باشە! لە کوێ دەژیت؟",
    enterHours: "باشە! چەند کاتێک لە هەفتەیەکدا دەتوانیت کاربکەیت؟",
    uploadCV: "تەواو بوو! 📝\n\nتکایە CVـی خۆت بنووسە (وەک فایل).\n\nیان \"skip\" بنووسە ئەگەر CVـت نییە.",
    registrationComplete: "✅ *تۆمارکردنەکەت تەواوبوو!*\n\nزانیارییەکانت بە سەرکەوتوویی پاشەکەوتکران.\n\n📛 ناو: {name}\n🎂 تەمەن: {age}\n🏙️ شار: {city}\n╰️ کات لە هەفتە: {hours}\n📄 CV: {cv}\n\n/Myinfo بۆ بینینی پڕۆفایلەکەت بەکاربێنە",
    alreadyRegistered: "تۆ پێشتر تۆمارکراویت! ✅\n\n/Myinfo بۆ بینینی زانیارییەکان یان /update بۆ نوێکردنەوە.",
    notRegistered: "تۆ تۆمارنەکراویت. /register بەکاربێنە بۆ تۆمارکردن!",
    
    // Company Registration
    companyRegistrationStarted: "کۆمپانیاکەت تۆماربکەین! 🏢\n\nتکایە ناوی کۆمپانیاکەت بنووسە:",
    enterIndustry: "باشە! کارەکانی کۆمپانیاکەت لە چەتێکە؟",
    enterCompanyCity: "باشە! کۆمپانیاکەت لە کوێیە؟",
    enterContactPerson: "باشە! کێیە کەسی پەیوەندیکەر؟",
    enterPhone: "تەواو بوو! 📞\n\nتکایە ژمارەی فۆنەکەت بنووسە (ئارەوەییە، \"skip\" بنووسە بۆ تێپەڕکردن):",
    companyRegistrationComplete: "✅ *تۆمارکردنی کۆمپانیاکەت تەواوبوو!*\n\nزانیارییەکانی کۆمپانیاکەت بە سەرکەوتوویی پاشەکەوتکران.\n\n🏭 کۆمپانیا: {company}\n🏭 بوار: {industry}\n🏙️ شار: {city}\n👤 کەسی پەیوەندیکەر: {contact}\n📞 فۆن: {phone}\n\n/companyinfo بۆ بینینی پڕۆفایلی کۆمپانیاکەت بەکاربێنە",
    companyAlreadyRegistered: "کۆمپانیاکەت پێشتر تۆمارکراوە! ✅\n\n/companyinfo بۆ بینینی زانیارییەکان.",
    companyNotRegistered: "کۆمپانیاکەت تۆمارنەکراوە. \"📝 تۆمارکردنی کۆمپانیا\" بەکاربێنە!",
    
    // Profile
    yourInformation: "👤 *زانیارییەکانی تۆ:*\n\n📛 ناو: {name}\n🎂 تەمەن: {age}\n🏙️ شار: {city}\n⏰ کات لە هەفتە: {hours}\n📅 تۆمارکرا: {date}",
    yourCV: "📄 CVـی تۆ: {filename}",
    yourCompanyInfo: "🏢 *زانیارییەکانی کۆمپانیاکەت:*\n\n🏭 کۆمپانیا: {company}\n🏭 بوار: {industry}\n🏙️ شار: {city}\n👤 کەسی پەیوەندیکەر: {contact}\n📞 فۆن: {phone}\n📅 تۆمارکرا: {date}",
    
    // Status Messages
    nowAvailable: "🟢 ئێستا بەردەستیت بۆ کار",
    nowNotAvailable: "🔴 ئێستا بەردەست نیت",
    cvUploaded: "✅ CVـەکەت بە سەرکەوتوویی بارکرا.\n⏳ چاوەڕوانی پەسەندکردنە.",
    cvSkipped: "بارکردنی CV تێپەڕێنرا.",
    
    // Job Categories
    officeWorkerJobs: "👨‍💼 *کارەکانی کارمەندی ئۆفیس*\n\nکارە بەردەستەکان:",
    mechanicJobs: "👨‍🔧 *کارەکانی میکانیک*\n\nکارە بەردەستەکان:",
    chefJobs: "👨‍🍳 *کارەکانی شێف*\n\nکارە بەردەستەکان:",
    teacherJobs: "👨‍🏫 *کارەکانی مامۆستا*\n\nکارە بەردەستەکان:",
    
    // Find Jobs
    searchingJobs: "🔍 *گەڕان بەدوای کاردا...*\n\nبەدوای کارە بەردەستەکاندا دەگەڕێین.",
    noJobsFound: "😔 هیچ کارێک نەدۆزرایەوە. دواتر سەیری بکە!",
    jobsFound: "💼 * {count} کار دۆزرایەوە:*\n\n",
    
    // Find Workers
    searchingWorkers: "🔍 *گەڕان بەدوای کارکەراندا...*\n\nبەدوای کارکەرانی بەردەستدا دەگەڕێین.",
    noWorkersFound: "😔 هیچ کارکەرێک نەدۆزرایەوە.",
    workersFound: "👷 * {count} کارکەر دۆزرایەوە:*\n\n",
    
    // Errors
    errorOccurred: "❌ هەڵەیەک ڕوویدا. تکایە دووبارە هەوڵبدەرەوە.",
    invalidAge: "تکایە تەمەنێکی دروست بنووسە (16-100):",
    invalidHours: "تکایە کاتێکی دروست بنووسە لە هەفتەیەکدا (1-168):",
    enterValidAge: "تکایە تەمەنێکی دروست بنووسە (16-100):",
    enterValidHours: "تکایە کاتێکی دروست بنووسە (1-168):",
    
    // Help
    help: "🤖 *یارمەتی کاربۆت*\n\n فەرمانە بەردەستەکان:\n/start - دەستپێکردن\n/register - تۆمارکردن وەک کارکەر\n/update - نوێکردنەوەی زانیاری\n/myinfo - بینینی زانیاری\n/companyinfo - بینینی زانیاری کۆمپانیا\n/getid - بەدەستهێنانی IDـی تێلێگرام\n/help - یارمەتی",
    
    // General
    backToMain: "⬅️ بگەڕێرەوە بۆ سەرەکی",
    mainMenu: "مینیوی سەرەکی",
    yourTelegramId: "IDـی تێلێگرامەکەت: {id}",
    // Future Work feature (Kurdish)
    futureWork: "🔮 کارەکانی داهاتوو",
    futureWorkMenu: "🔮 *کارەکانی داهاتوو*\n\nخزمەتێک هەڵبژێرە:",
    deliverFood: "🍕 خزمەتی خۆراک",
    emergency: "🚨 ئەمەرجەنسی",
    police: "📞 Police (122)",
    ambulance: "🚑 Ambulance (104)",
    fire: "🔥 Fire (115)",
    hospital: "🏥 Hospital (119)",
    callEmergency: "📞 پەیوەندی بە ئەمەرجەنسی (122)",
    back: "⬅️ بگەڕێنەوە"
  }
};

// Helper function to get translation
function t(key, lang = 'en', params = {}) {
  const translation = translations[lang]?.[key] || translations['en'][key] || key;
  
  // Replace placeholders like {name}, {age}, etc.
  return translation.replace(/\{(\w+)\}/g, (match, param) => {
    return params[param] !== undefined ? params[param] : match;
  });
}

// Get user's language from database
function getUserLanguage(chatId) {
  return new Promise((resolve) => {
    const db = require('./database');
    db.query('SELECT language FROM users WHERE telegram_id = ?', [chatId], (err, results) => {
      if (err || results.length === 0) {
        resolve('en'); // Default to English
      } else {
        resolve(results[0].language || 'en');
      }
    });
  });
}

// Set user's language
function setUserLanguage(chatId, language) {
  const db = require('./database');
  db.query(
    'INSERT INTO users (telegram_id, language) VALUES (?, ?) ON DUPLICATE KEY UPDATE language = ?',
    [chatId, language, language],
    (err) => {
      if (err) console.error('Error saving language:', err);
    }
  );
}

module.exports = {
  translations,
  t,
  getUserLanguage,
  setUserLanguage
};
