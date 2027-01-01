import { isPublicLocale, type Locale } from "@/i18n.config";

type ContactCopy = {
  eyebrow: string;
  heading: string;
  subheading: string;
  formHeading: string;
  name: string;
  namePlaceholder: string;
  email: string;
  emailPlaceholder: string;
  phone: string;
  phoneOptional: string;
  phonePlaceholder: string;
  message: string;
  messagePlaceholder: string;
  submit: string;
  submitting: string;
  success: string;
  emergencyTitle: string;
  emergencyBody: string;
  faqLink: string;
  errors: Record<string, string>;
};

type FaqCopy = {
  eyebrow: string;
  heading: string;
  subheading: string;
  metaTitle: string;
  metaDescription: string;
  emptyTitle: string;
  emptyBody: string;
  englishFaqLink: string;
  contactCta: string;
  questionLabel: string;
};

type FooterCopy = {
  company: string;
  legal: string;
  connect: string;
  navigationLabel: string;
  legalNavigationLabel: string;
  socialNavigationLabel: string;
};

type MarketingCopy = {
  homeTitle: string;
  homeDescription: string;
  readArticle: string;
  featuredArticle: string;
  allPosts: string;
  allPostsDescription: string;
  searchArticlesLabel: string;
  searchArticlesPlaceholder: string;
  noArticlesFound: string;
  featuredProducts: string;
  featuredProductsDescription: string;
  exploreProducts: string;
  learnMore: string;
  viewProduct: string;
  featuredProduct: string;
  productsComingSoon: string;
  digitalMarketplace: string;
  marketplaceDescription: string;
  searchProductsLabel: string;
  searchProductsPlaceholder: string;
  allCategories: string;
  sortNewest: string;
  sortPriceLowHigh: string;
  sortPriceHighLow: string;
  noProductsFound: string;
  bookConsultation: string;
  recommended: string;
  contactUs: string;
  backToArticles: string;
  published: string;
  lastUpdated: string;
  publishedBy: string;
  editorialTeam: string;
  medicalDisclaimer: string;
  medicalDisclaimerLink: string;
  digitalProduct: string;
  unavailable: string;
  availableInstantly: string;
  accessAfterPurchase: string;
  whatsIncluded: string;
  noPreview: string;
  noImage: string;
  previousImage: string;
  nextImage: string;
  productGallery: string;
  mediaSlide: string;
  buyNow: string;
  getForFree: string;
  processing: string;
  paymentError: string;
  libraryEmpty: string;
  libraryEmptyBody: string;
  browseProducts: string;
  loading: string;
  errorTitle: string;
  errorBody: string;
  tryAgain: string;
};

type LegalCopy = {
  eyebrow: string;
  effectiveDate: string;
  lastUpdated: string;
  contactPage: string;
  contactBefore: string;
  contactAfter: string;
  privacyPolicy: string;
  termsAndConditions: string;
};

type PublicUiCopy = {
  common: {
    skipToContent: string;
    mainNavigationLabel: string;
    mobileNavigationLabel: string;
    openMenu: string;
    closeMenu: string;
    languageLabel: string;
    languageUnavailable: string;
    login: string;
    register: string;
    dashboard: string;
    accountMenu: string;
    accountLoading: string;
    signOut: string;
    signingOut: string;
    signOutError: string;
    notFoundTitle: string;
    notFoundBody: string;
    backToHome: string;
  };
  contact: ContactCopy;
  faq: FaqCopy;
  footer: FooterCopy;
  legal: LegalCopy;
  marketing: MarketingCopy;
};

const copy: Record<Locale, PublicUiCopy> = {
  en: {
    common: {
      skipToContent: "Skip to main content",
      mainNavigationLabel: "Main navigation",
      mobileNavigationLabel: "Mobile navigation",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      languageLabel: "Language",
      languageUnavailable: "unavailable",
      login: "Login",
      register: "Register",
      dashboard: "Dashboard",
      accountMenu: "Account menu",
      accountLoading: "Loading account",
      signOut: "Sign out",
      signingOut: "Signing out...",
      signOutError: "We couldn't sign you out. Please try again.",
      notFoundTitle: "Page not found",
      notFoundBody: "The page you are looking for does not exist or has been moved.",
      backToHome: "Back to home",
    },
    footer: {
      company: "Company",
      legal: "Legal",
      connect: "Connect",
      navigationLabel: "Company links",
      legalNavigationLabel: "Legal links",
      socialNavigationLabel: "Social media links",
    },
    legal: {
      eyebrow: "OnlineDoc Legal",
      effectiveDate: "Effective date",
      lastUpdated: "Last updated",
      contactPage: "Contact page",
      contactBefore: "Use our ",
      contactAfter: " to contact OnlineDoc.",
      privacyPolicy: "Privacy Policy",
      termsAndConditions: "Terms & Conditions",
    },
    marketing: {
      homeTitle: "Online health services",
      homeDescription: "Access trusted health information, explore healthcare services, and connect with healthcare professionals through OnlineDoc.",
      readArticle: "Read article",
      featuredArticle: "Featured article",
      allPosts: "All articles",
      allPostsDescription: "Clinical knowledge and health education from the OnlineDoc team.",
      searchArticlesLabel: "Search articles",
      searchArticlesPlaceholder: "Search articles...",
      noArticlesFound: "No articles match your search.",
      featuredProducts: "Featured resources",
      featuredProductsDescription: "Featured digital health resources from OnlineDoc clinicians.",
      exploreProducts: "Explore products",
      learnMore: "Learn more",
      viewProduct: "View",
      featuredProduct: "Featured product",
      productsComingSoon: "Digital health products coming soon",
      digitalMarketplace: "Digital health marketplace",
      marketplaceDescription: "Downloadable health products created by our clinicians.",
      searchProductsLabel: "Search products",
      searchProductsPlaceholder: "Search products...",
      allCategories: "All categories",
      sortNewest: "Newest",
      sortPriceLowHigh: "Price: Low to High",
      sortPriceHighLow: "Price: High to Low",
      noProductsFound: "No products found",
      bookConsultation: "Book consultation",
      recommended: "Recommended",
      contactUs: "Contact us",
      backToArticles: "Back to articles",
      published: "Published",
      lastUpdated: "Last updated",
      publishedBy: "Published by",
      editorialTeam: "OnlineDoc Healthcare",
      medicalDisclaimer: "This information is for general education and does not replace advice from a qualified health professional.",
      medicalDisclaimerLink: "Medical disclaimer",
      digitalProduct: "Digital product",
      unavailable: "Unavailable",
      availableInstantly: "Available instantly after claiming",
      accessAfterPurchase: "Access after purchase",
      whatsIncluded: "What's included",
      noPreview: "No preview available",
      noImage: "No image available",
      previousImage: "Previous image",
      nextImage: "Next image",
      productGallery: "Product media gallery",
      mediaSlide: "media",
      buyNow: "Buy now",
      getForFree: "Get for free",
      processing: "Processing...",
      paymentError: "Something went wrong. Please try again.",
      libraryEmpty: "Your library is empty",
      libraryEmptyBody: "Purchase digital products to see them here.",
      browseProducts: "Browse products",
      loading: "Loading content",
      errorTitle: "Something went wrong",
      errorBody: "We could not load this page right now. Please try again.",
      tryAgain: "Try again",
    },
    contact: {
      eyebrow: "Patient support",
      heading: "Contact OnlineDoc",
      subheading: "Send us a message about consultations, your account, or digital health products. Our support team will reply by email.",
      formHeading: "Send a message",
      name: "Full name",
      namePlaceholder: "Your name",
      email: "Email address",
      emailPlaceholder: "you@example.com",
      phone: "Phone number",
      phoneOptional: "optional",
      phonePlaceholder: "+254 700 000 000",
      message: "How can we help?",
      messagePlaceholder: "Tell us what you need help with. Please do not include sensitive medical details you would not want sent by email.",
      submit: "Send message",
      submitting: "Sending...",
      success: "Thank you. Your message has been sent and our support team will reply by email.",
      emergencyTitle: "Medical emergencies",
      emergencyBody: "Do not use this form for emergencies or urgent medical care. Seek immediate care from your nearest emergency service or healthcare facility.",
      faqLink: "Read frequently asked questions",
      errors: {
        invalid_payload: "Please check the form and try again.",
        name_required: "Please enter your name.",
        name_too_long: "Your name is too long.",
        email_required: "Please enter your email address.",
        email_invalid: "Please enter a valid email address.",
        email_too_long: "Your email address is too long.",
        phone_invalid: "Please enter a valid phone number.",
        phone_too_long: "Your phone number is too long.",
        message_required: "Please enter a message.",
        message_too_short: "Please add a little more detail to your message.",
        message_too_long: "Your message is too long.",
        rateLimited: "Too many messages were sent from this connection. Please wait and try again.",
        submit: "We could not send your message right now. Please try again later.",
      },
    },
    faq: {
      eyebrow: "Patient support",
      heading: "Frequently asked questions",
      subheading: "Answers about consultations, products, accounts, and using OnlineDoc.",
      metaTitle: "Frequently Asked Questions",
      metaDescription: "Find answers to common questions about OnlineDoc consultations, digital health products, accounts, and support.",
      emptyTitle: "No FAQs are available yet",
      emptyBody: "Our team is preparing answers to common questions. In the meantime, you can contact us directly.",
      englishFaqLink: "Read FAQs in English",
      contactCta: "Contact our team",
      questionLabel: "Question",
    },
  },
  sw: {
    common: {
      skipToContent: "Rukia maudhui makuu",
      mainNavigationLabel: "Urambazaji mkuu",
      mobileNavigationLabel: "Urambazaji wa simu",
      openMenu: "Fungua menyu",
      closeMenu: "Funga menyu",
      languageLabel: "Lugha",
      languageUnavailable: "haipatikani",
      login: "Ingia",
      register: "Jisajili",
      dashboard: "Dashibodi",
      accountMenu: "Menyu ya akaunti",
      accountLoading: "Inapakia akaunti",
      signOut: "Toka",
      signingOut: "Inatoka...",
      signOutError: "Hatukuweza kukutoa. Tafadhali jaribu tena.",
      notFoundTitle: "Ukurasa haukupatikana",
      notFoundBody: "Ukurasa unaoutafuta haupo au umehamishwa.",
      backToHome: "Rudi mwanzo",
    },
    footer: {
      company: "Kampuni",
      legal: "Kisheria",
      connect: "Ungana nasi",
      navigationLabel: "Viungo vya kampuni",
      legalNavigationLabel: "Viungo vya kisheria",
      socialNavigationLabel: "Viungo vya mitandao ya kijamii",
    },
    legal: {
      eyebrow: "Kisheria ya OnlineDoc",
      effectiveDate: "Tarehe ya kuanza kutumika",
      lastUpdated: "Imesasishwa",
      contactPage: "Ukurasa wa mawasiliano",
      contactBefore: "Tumia ",
      contactAfter: " kuwasiliana na OnlineDoc.",
      privacyPolicy: "Sera ya Faragha",
      termsAndConditions: "Masharti na Vigezo",
    },
    marketing: {
      homeTitle: "Huduma za afya mtandaoni",
      homeDescription: "Pata taarifa za afya zinazoaminika, chunguza huduma za afya, na wasiliana na wataalamu wa afya kupitia OnlineDoc.",
      readArticle: "Soma makala",
      featuredArticle: "Makala iliyoangaziwa",
      allPosts: "Makala zote",
      allPostsDescription: "Maarifa ya kimatibabu na elimu ya afya kutoka kwa timu ya OnlineDoc.",
      searchArticlesLabel: "Tafuta makala",
      searchArticlesPlaceholder: "Tafuta makala...",
      noArticlesFound: "Hakuna makala inayolingana na utafutaji wako.",
      featuredProducts: "Rasilimali zilizoangaziwa",
      featuredProductsDescription: "Rasilimali za afya mtandao zilizoangaziwa kutoka kwa madaktari wa OnlineDoc.",
      exploreProducts: "Gundua bidhaa",
      learnMore: "Jifunze zaidi",
      viewProduct: "Tazama",
      featuredProduct: "Bidhaa iliyoangaziwa",
      productsComingSoon: "Bidhaa za afya mtandao zinakuja hivi karibuni",
      digitalMarketplace: "Soko la afya mtandao",
      marketplaceDescription: "Bidhaa za afya zinazoweza kupakuliwa zilizoundwa na madaktari wetu.",
      searchProductsLabel: "Tafuta bidhaa",
      searchProductsPlaceholder: "Tafuta bidhaa...",
      allCategories: "Aina zote",
      sortNewest: "Mpya zaidi",
      sortPriceLowHigh: "Bei: Kutoka chini hadi juu",
      sortPriceHighLow: "Bei: Kutoka juu hadi chini",
      noProductsFound: "Hakuna bidhaa zilizopatikana",
      bookConsultation: "Weka miadi ya ushauri",
      recommended: "Inapendekezwa",
      contactUs: "Wasiliana nasi",
      backToArticles: "Rudi kwenye makala",
      published: "Imechapishwa",
      lastUpdated: "Imesasishwa",
      publishedBy: "Imechapishwa na",
      editorialTeam: "OnlineDoc Healthcare",
      medicalDisclaimer: "Taarifa hizi ni kwa elimu ya jumla na hazichukui nafasi ya ushauri kutoka kwa mtaalamu wa afya aliyehitimu.",
      medicalDisclaimerLink: "Kanusho la matibabu",
      digitalProduct: "Bidhaa ya kidijitali",
      unavailable: "Haipatikani",
      availableInstantly: "Inapatikana mara moja baada ya kuidai",
      accessAfterPurchase: "Ufikiaji baada ya ununuzi",
      whatsIncluded: "Kilichomo",
      noPreview: "Hakuna kionyeshi kinachopatikana",
      noImage: "Hakuna picha inayopatikana",
      previousImage: "Picha iliyotangulia",
      nextImage: "Picha inayofuata",
      productGallery: "Ghala la picha za bidhaa",
      mediaSlide: "media",
      buyNow: "Nunua sasa",
      getForFree: "Pata bila malipo",
      processing: "Inachakata...",
      paymentError: "Hitilafu imetokea. Tafadhali ujaribu tena.",
      libraryEmpty: "Maktaba yako ni tupu",
      libraryEmptyBody: "Nunua bidhaa za kidijitali ili kuziona hapa.",
      browseProducts: "Vinjari bidhaa",
      loading: "Inapakia maudhui",
      errorTitle: "Hitilafu imetokea",
      errorBody: "Hatukuweza kupakia ukurasa huu kwa sasa. Tafadhali ujaribu tena.",
      tryAgain: "Jaribu tena",
    },
    contact: {
      eyebrow: "Msaada kwa wagonjwa",
      heading: "Wasiliana na OnlineDoc",
      subheading: "Tutumie ujumbe kuhusu ushauri wa afya, akaunti yako, au bidhaa za afya mtandao. Timu yetu ya msaada itakujibu kwa barua pepe.",
      formHeading: "Tuma ujumbe",
      name: "Jina kamili",
      namePlaceholder: "Jina lako",
      email: "Barua pepe",
      emailPlaceholder: "wewe@mfano.com",
      phone: "Nambari ya simu",
      phoneOptional: "hiari",
      phonePlaceholder: "+254 700 000 000",
      message: "Tunawezaje kukusaidia?",
      messagePlaceholder: "Tueleze unahitaji msaada gani. Tafadhali usiweke taarifa nyeti za matibabu ambazo hupendi kuzituma kwa barua pepe.",
      submit: "Tuma ujumbe",
      submitting: "Inatuma...",
      success: "Asante. Ujumbe wako umetumwa na timu yetu ya msaada itakujibu kwa barua pepe.",
      emergencyTitle: "Dharura za matibabu",
      emergencyBody: "Usitumie fomu hii kwa dharura au huduma ya haraka ya matibabu. Tafuta huduma mara moja kutoka kwa huduma ya dharura au kituo cha afya kilicho karibu nawe.",
      faqLink: "Soma maswali yanayoulizwa mara kwa mara",
      errors: {
        invalid_payload: "Tafadhali angalia fomu na ujaribu tena.",
        name_required: "Tafadhali weka jina lako.",
        name_too_long: "Jina lako ni refu sana.",
        email_required: "Tafadhali weka barua pepe yako.",
        email_invalid: "Tafadhali weka barua pepe halali.",
        email_too_long: "Barua pepe yako ni ndefu sana.",
        phone_invalid: "Tafadhali weka nambari halali ya simu.",
        phone_too_long: "Nambari yako ya simu ni ndefu sana.",
        message_required: "Tafadhali andika ujumbe.",
        message_too_short: "Tafadhali ongeza maelezo kidogo kwenye ujumbe wako.",
        message_too_long: "Ujumbe wako ni mrefu sana.",
        rateLimited: "Ujumbe mwingi umetumwa kutoka kwenye muunganisho huu. Tafadhali subiri na ujaribu tena.",
        submit: "Hatukuweza kutuma ujumbe wako kwa sasa. Tafadhali ujaribu tena baadaye.",
      },
    },
    faq: {
      eyebrow: "Msaada kwa wagonjwa",
      heading: "Maswali yanayoulizwa mara kwa mara",
      subheading: "Majibu kuhusu ushauri wa afya, bidhaa, akaunti, na kutumia OnlineDoc.",
      metaTitle: "Maswali Yanayoulizwa Mara kwa Mara",
      metaDescription: "Pata majibu ya maswali ya kawaida kuhusu ushauri wa OnlineDoc, bidhaa za afya mtandao, akaunti, na msaada.",
      emptyTitle: "Bado hakuna maswali yanayoulizwa mara kwa mara",
      emptyBody: "Timu yetu inaandaa majibu ya maswali ya kawaida. Wakati huo huo, unaweza kuwasiliana nasi moja kwa moja.",
      englishFaqLink: "Soma maswali kwa Kiingereza",
      contactCta: "Wasiliana na timu yetu",
      questionLabel: "Swali",
    },
  },
};

export function getPublicUiCopy(locale: string): PublicUiCopy {
  return isPublicLocale(locale) ? copy[locale] : copy.en;
}
