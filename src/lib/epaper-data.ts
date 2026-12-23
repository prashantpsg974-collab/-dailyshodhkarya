export interface EpaperPage {
  pageNumber: number;
  code: string; // P1, P2, P3, P4
  title: string;
  subtitle: string;
  imageUrl: string;
}

export interface HeadlineSnippet {
  id: string;
  pageNumber: number;
  category: string;
  title: string;
  snippet: string;
  fullText: string;
  views: string;
}

export interface EditionOption {
  id: string;
  label: string;
  region: string;
}

export interface EditionData {
  date: string;
  displayDate: string;
  weekday: string;
  editionId: string;
  editionLabel: string;
  issueNumber: string;
  volume: string;
  pages: EpaperPage[];
  mostRead: HeadlineSnippet[];
}

export function getTodayIsoIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export const CANONICAL_SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.dailyshodhkarya.com"
).replace(/\/+$/, "");

export const CANONICAL_SITE_HOST = "www.dailyshodhkarya.com";

export function formatShortEnglishDate(dateStr?: string): string {
  if (!dateStr) return "";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const parsed = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function getCanonicalReaderUrl(
  dateStr: string,
  pageNumber = 1,
  editionId = "main"
): string {
  const safePage =
    Number.isFinite(pageNumber) && pageNumber >= 1 ? Math.floor(pageNumber) : 1;
  const safeEdition = (editionId || "main").trim() || "main";
  const basePath = `${CANONICAL_SITE_URL}/view/${dateStr}/${safePage}`;
  if (safeEdition === "main") {
    return basePath;
  }
  return `${basePath}?edition=${encodeURIComponent(safeEdition)}`;
}

export function getCanonicalOgImageUrl(
  dateStr: string,
  pageNumber = 1,
  ext: "jpg" | "png" = "jpg"
): string {
  const safePage =
    Number.isFinite(pageNumber) && pageNumber >= 1 ? Math.floor(pageNumber) : 1;
  return `${CANONICAL_SITE_URL}/og/${dateStr}/${safePage}.${ext}`;
}

export function getEditionPreviewStoragePath(
  publishDate: string,
  pageNumber = 1
): string {
  const safePage = Number.isFinite(pageNumber) && pageNumber >= 1 ? Math.floor(pageNumber) : 1;
  return `previews/${publishDate}-p${safePage}.jpg`;
}

export function getEditionOgPreviewStoragePath(
  publishDate: string,
  pageNumber = 1
): string {
  const safePage = Number.isFinite(pageNumber) && pageNumber >= 1 ? Math.floor(pageNumber) : 1;
  return `og-previews/${publishDate}-p${safePage}.jpg`;
}

export const TODAY_DATE = getTodayIsoIST();

export const NEWSPAPER_INFO = {
  name: "दैनिक शोध कार्य",
  englishName: "Dainik Shodhkarya",
  tagline: "सत्याचा शोध... समाजाचा बोध...",
  editor: "शेख इलियास अब्बास",
  divisionalOffice: "बस स्टॅण्ड रोड, राऊत नगर, जालना ४३१२०३ महाराष्ट्र",
  registeredOffice: "नवीन मोढा रोड, कन्हैय्या नगर, जालना ४३१२०३ महाराष्ट्र",
  phones: ["9422725251", "8421420020"],
  phonesDisplay: ["९४२२७२५२५१", "८४२१४२००२०"],
  email: "dailyshodhkarya@gmail.com",
  logoUrl: "/images/logo.jpg",
};

export const EDITIONS: EditionOption[] = [
  { id: "main", label: "मुख्य आवृत्ती (Main)", region: "जालना मुख्य" },
  { id: "jalna-city", label: "जालना शहर विशेष", region: "शहर" },
  { id: "marathwada", label: "मराठवाडा विभाग", region: "विभागीय" },
];

export const MARATHI_MONTHS = [
  "जानेवारी",
  "फेब्रुवारी",
  "मार्च",
  "एप्रिल",
  "मे",
  "जून",
  "जुलै",
  "ऑगस्ट",
  "सप्टेंबर",
  "ऑक्टोबर",
  "नोव्हेंबर",
  "डिसेंबर",
];

export const MARATHI_WEEKDAYS = [
  "रविवार",
  "सोमवार",
  "मंगळवार",
  "बुधवार",
  "गुरुवार",
  "शुक्रवार",
  "शनिवार",
];

export const MARATHI_WEEKDAYS_SHORT = ["रवि", "सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि"];

const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

export function toMarathiDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)] ?? d);
}

export function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) {
    const now = getTodayIsoIST().split("-").map(Number);
    return new Date(now[0], now[1] - 1, now[2]);
  }
  return new Date(y, m - 1, d);
}

export function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatMarathiDate(dateStr: string): {
  full: string;
  short: string;
  weekday: string;
  dayMonth: string;
} {
  const dt = parseIsoDate(dateStr);
  const weekday = MARATHI_WEEKDAYS[dt.getDay()];
  const day = toMarathiDigits(dt.getDate());
  const month = MARATHI_MONTHS[dt.getMonth()];
  const year = toMarathiDigits(dt.getFullYear());
  return {
    weekday,
    dayMonth: `${day} ${month}`,
    short: `${day} ${month} ${year}`,
    full: `${weekday}, ${day} ${month} ${year}`,
  };
}

export function isDateAvailable(
  dateStr: string,
  maxDate: string = getTodayIsoIST(),
  extraDates?: string[]
): boolean {
  if (extraDates?.includes(dateStr)) return true;
  return dateStr >= "2026-01-01" && dateStr <= maxDate;
}

export const RECENT_EDITION_DATES: string[] = [];

const BASE_PAGES: EpaperPage[] = [
  {
    pageNumber: 1,
    code: "P1",
    title: "मुखपृष्ठ • मुख्य बातम्या",
    subtitle: "जालना शहरातील प्रमुख घडामोडी, विकास आराखडा आणि कृषी विशेष",
    imageUrl: "/pages/page-1.svg",
  },
  {
    pageNumber: 2,
    code: "P2",
    title: "जालना शहर व जिल्हा",
    subtitle: "नवीन मोढा बाजारभाव, तालुका बातम्या व नागरी प्रश्न",
    imageUrl: "/pages/page-2.svg",
  },
  {
    pageNumber: 3,
    code: "P3",
    title: "संपादकीय व महाराष्ट्र",
    subtitle: "अग्रलेख, वाचकांचा आवाज, राज्य व राष्ट्रीय घडामोडी",
    imageUrl: "/pages/page-3.svg",
  },
  {
    pageNumber: 4,
    code: "P4",
    title: "क्रीडा, व्यापार व कोडी",
    subtitle: "विभागीय क्रीडा स्पर्धा, सराफा दर, मनोरंजन व दैनिक सुडोकू",
    imageUrl: "/pages/page-4.svg",
  },
];

const STORY_TEMPLATES: HeadlineSnippet[] = [
  {
    id: "story-1",
    pageNumber: 1,
    category: "मुख्य बातमी",
    title: "जालना शहराच्या पाणीपुरवठा व रस्ते विकासासाठी २४० कोटींच्या आराखड्यास मंजुरी",
    snippet:
      "नवीन मोढा, बस स्टॅण्ड रोड आणि राऊत नगर परिसरातील जलवाहिन्यांचे नूतनीकरण व रस्त्यांचे काँक्रिटीकरण होणार.",
    fullText:
      "जालना शहरातील वाढती लोकसंख्या आणि पाण्याची गरज लक्षात घेऊन राज्य शासनाच्या नगरविकास विभागाने २४० कोटी रुपयांच्या एकात्मिक विकास आराखड्यास अंतिम मंजुरी दिली आहे. या निधीतून शहरातील मुख्य जलवाहिन्यांचे नूतनीकरण, चार नवीन उच्च दाब जलकुंभ उभारणी आणि २८ किलोमीटर रस्त्यांचे डांबरीकरण व काँक्रिटीकरण केले जाणार आहे. विशेषतः बस स्टॅण्ड रोड, राऊत नगर, कन्हैय्या नगर आणि नवीन मोढा परिसरातील वाहतूक कोंडी सोडवण्यासाठी प्राधान्य देण्यात येणार असल्याचे महापालिका प्रशासनाने स्पष्ट केले.",
    views: "४,८२० वाचक",
  },
  {
    id: "story-2",
    pageNumber: 2,
    category: "बाजार समिती",
    title: "नवीन मोढा बाजार समितीत तूर व सोयाबीनची विक्रमी आवक; शेतकऱ्यांना चांगला दर",
    snippet:
      "तूर प्रती क्विंटल १०,४५० रुपयांपर्यंत तर सोयाबीनला ५,१०० रुपये भाव मिळाल्याने शेतकऱ्यांमध्ये समाधान.",
    fullText:
      "जालना येथील नवीन मोढा कृषी उत्पन्न बाजार समितीत आज तूर, सोयाबीन आणि हरभऱ्याची मोठी आवक नोंदवली गेली. व्यापाऱ्यांकडून मिळालेल्या स्पर्धात्मक बोलीमुळे शेतकऱ्यांना अपेक्षित भाव मिळाल्याचे दिसून आले. तूर प्रती क्विंटल ९,२०० ते १०,४५० रुपये दरात विकली गेली, तर सोयाबीनला ४,६५० ते ५,१०० रुपयांचा भाव मिळाला. ई-नाम प्रणाली व पारदर्शक वजनकाट्यांमुळे शेतमालाच्या व्यवहारांना वेग आला आहे.",
    views: "३,६४० वाचक",
  },
  {
    id: "story-3",
    pageNumber: 3,
    category: "संपादकीय",
    title: "लोकहिताचा पत्रकारिता धर्म आणि डिजिटल युगातील आव्हाने — संपादकीय",
    snippet:
      "अचूक, सत्यावर आधारित आणि जनहिताला प्राधान्य देणारी माहिती समाजासमोर मांडणे हेच खरे ध्येय.",
    fullText:
      "माहितीच्या महापुरात सत्य आणि अफवा यांतील सीमारेषा धूसर होत असताना जबाबदार पत्रकारितेची गरज पूर्वीपेक्षा अधिक वाढली आहे. जालना आणि मराठवाड्यातील सर्वसामान्य नागरिकांचे प्रश्न, शेतकऱ्यांच्या समस्या आणि तरुणांच्या रोजगाराच्या अपेक्षा यांना केंद्रस्थानी ठेवून 'दैनिक शोध कार्य' कार्यरत आहे. डिजिटल ई-पेपरच्या माध्यमातून आता वाचक जगातील कोणत्याही कोपऱ्यातून आपल्या शहराच्या घडामोडींशी जोडले जाऊ शकतात.",
    views: "३,१९० वाचक",
  },
  {
    id: "story-4",
    pageNumber: 1,
    category: "कृषी विशेष",
    title: "मोसंबी व कापूस उत्पादकांना मिळणार थेट ऑनलाईन बाजारपेठ व शीतगृह सुविधा",
    snippet:
      "ई-नाम प्रणालीच्या विस्तारासह जालना जिल्ह्यात मोसंबी निर्यातीसाठी आधुनिक प्रतवारी केंद्र कार्यान्वित.",
    fullText:
      "जालना कृषी उत्पन्न बाजार समितीत ई-नाम प्रणाली अधिक सक्षम करण्यात आली असून शेतकऱ्यांना थेट ऑनलाईन लिलावातून उच्चांकी दर मिळत आहेत. मोसंबी निर्यातीस चालना देण्यासाठी शीतगृह सुविधा वाढवली जाणार असल्याचे पणन मंडळाने जाहीर केले. आधुनिक प्रतवारी केंद्रामुळे शेतमालाचा दर्जा टिकून राहण्यास मोठी मदत होत आहे.",
    views: "२,८७० वाचक",
  },
  {
    id: "story-5",
    pageNumber: 3,
    category: "महाराष्ट्र",
    title: "समृद्धी महामार्ग व जालना ड्राय पोर्टमुळे मराठवाड्यात गुंतवणूक व रोजगार वाढला",
    snippet:
      "पोलाद, बियाणे व कृषी प्रक्रिया उद्योगांत ४,८०० कोटींचे सामंजस्य करार; १५ हजार नवे रोजगार.",
    fullText:
      "मुंबई-नागपूर समृद्धी महामार्ग पूर्ण क्षमतेने सुरू झाल्यानंतर जालना, छत्रपती संभाजीनगर आणि लगतच्या जिल्ह्यांत औद्योगिक गुंतवणुकीचा ओघ वेगाने वाढत आहे. जालना येथील ड्राय पोर्ट कार्यान्वित झाल्यामुळे पोलाद, बियाणे आणि कृषी प्रक्रिया उद्योगांना आंतरराष्ट्रीय बाजारपेठेची दारे खुली झाली आहेत. स्थानिक अभियांत्रिकी व आयटीआय पदवीधरांना घरच्या घरीच रोजगाराच्या संधी उपलब्ध होत आहेत.",
    views: "२,५१० वाचक",
  },
  {
    id: "story-6",
    pageNumber: 4,
    category: "क्रीडा व व्यापार",
    title: "विभागीय क्रिकेट व कुस्ती स्पर्धेत जालन्याची सुवर्ण कामगिरी; सोने-चांदी दरात वाढ",
    snippet:
      "१९ वर्षांखालील क्रिकेट संघाचा शानदार विजय, तर सराफा बाजारात सोने ७८,४०० रुपये प्रतितोळा.",
    fullText:
      "छत्रपती संभाजीनगर येथे पार पडलेल्या विभागीय शालेय क्रिकेट व कुस्ती स्पर्धेत जालना जिल्ह्याच्या संघांनी चमकदार कामगिरी करत विजेतेपद पटकावले. दरम्यान, जालना सराफा बाजारात २४ कॅरेट सोन्याचा दर ७८,४०० रुपये प्रति १० ग्रॅम तर चांदीचा दर ९१,२०० रुपये प्रति किलोवर पोहोचला आहे.",
    views: "२,१४० वाचक",
  },
];

export function getEditionByDate(
  dateStr: string = getTodayIsoIST(),
  editionId: string = "main",
  maxDate: string = getTodayIsoIST()
): EditionData {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) && dateStr >= "2026-01-01"
    ? dateStr
    : maxDate;
  const formatted = formatMarathiDate(safeDate);
  const edition = EDITIONS.find((e) => e.id === editionId) ?? EDITIONS[0];

  // Compute deterministic mock issue number based on date difference from 2026-01-01
  const dt = parseIsoDate(safeDate);
  const startOfYear = new Date(dt.getFullYear(), 0, 1);
  const dayOfYear = Math.max(
    1,
    Math.floor((dt.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  const todayIso = getTodayIsoIST();
  // Rotate or slightly customize lead snippet order for older dates so archive feels alive
  const shift = dayOfYear % STORY_TEMPLATES.length;
  const rotatedStories =
    safeDate === todayIso || safeDate === maxDate
      ? STORY_TEMPLATES
      : [
          ...STORY_TEMPLATES.slice(shift),
          ...STORY_TEMPLATES.slice(0, shift),
        ].map((item, idx) => ({
          ...item,
          id: `${safeDate}-${item.id}`,
          title:
            idx === 0
              ? `${formatted.dayMonth} विशेष: ${item.title}`
              : item.title,
        }));

  return {
    date: safeDate,
    displayDate: formatted.full,
    weekday: formatted.weekday,
    editionId: edition.id,
    editionLabel: edition.label,
    issueNumber: toMarathiDigits(dayOfYear),
    volume: "वर्ष १२ वे",
    pages: BASE_PAGES,
    mostRead: rotatedStories,
  };
}
