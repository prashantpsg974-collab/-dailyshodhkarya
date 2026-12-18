export interface EditionPage {
  pageNumber: number;
  id: string;
  section: string;
  title: string;
  headline: string;
  summary: string;
  imageSrc: string;
  readTime: string;
  highlights: string[];
}

export interface EditionDateOption {
  value: string;
  label: string;
  shortLabel: string;
  issueNumber: string;
  volume: string;
}

export const PUBLICATION = {
  name: "The Daily Chronicle",
  tagline: "Independent Journalism Since 1924",
  cityEdition: "City Morning Edition",
  price: "₹5.00 • Digital Free Preview",
  weather: "18°C Clear • AQI 38",
};

export const EDITION_DATES: EditionDateOption[] = [
  {
    value: "2026-12-18",
    label: "Friday, December 18, 2026 (Today)",
    shortLabel: "Dec 18, 2026",
    issueNumber: "No. 352",
    volume: "Vol. CII",
  },
  {
    value: "2026-12-17",
    label: "Thursday, December 17, 2026",
    shortLabel: "Dec 17, 2026",
    issueNumber: "No. 351",
    volume: "Vol. CII",
  },
  {
    value: "2026-12-16",
    label: "Wednesday, December 16, 2026",
    shortLabel: "Dec 16, 2026",
    issueNumber: "No. 350",
    volume: "Vol. CII",
  },
  {
    value: "2026-12-15",
    label: "Tuesday, December 15, 2026",
    shortLabel: "Dec 15, 2026",
    issueNumber: "No. 349",
    volume: "Vol. CII",
  },
];

export const EDITION_PAGES: EditionPage[] = [
  {
    pageNumber: 1,
    id: "page-1",
    section: "Front Page",
    title: "National & World Lead",
    headline: "Global Transit Pact Reshapes Urban Corridors for 2027",
    summary:
      "Twelve metropolitan alliances commit $48 billion to zero-emission regional rail, unified smart-card fares, and clean grid capacity.",
    imageSrc: "/demo/page-1.svg",
    readTime: "4 min read",
    highlights: [
      "Unified smart-card ticketing across 12 metro regions",
      "Clean grid hits 42% share during winter peak",
      "Regional publishers report 34% higher e-paper retention",
    ],
  },
  {
    pageNumber: 2,
    id: "page-2",
    section: "Metro & Civic",
    title: "Harbor District & City Desk",
    headline: "Harbor District Transit Hub Opens With Solar Roof Plaza",
    summary:
      "New waterfront interchange connects ferry piers, light rail, and 1,200 bicycle bays while saving commuters 14 minutes per trip.",
    imageSrc: "/demo/page-2.svg",
    readTime: "3 min read",
    highlights: [
      "1.8 MW canopy solar generation on site",
      "16 neighborhood libraries launch evening reading labs",
      "2027 civic capital allocation breakdown ($955M)",
    ],
  },
  {
    pageNumber: 3,
    id: "page-3",
    section: "Business & Markets",
    title: "Markets, Tech & Economy",
    headline: "Semiconductor & Grid Stocks Rally on Strong Q4 Orders",
    summary:
      "Edge-AI chipmakers and industrial automation lift the Chronicle 100 index +1.42% to close the week at 24,812.",
    imageSrc: "/demo/page-3.svg",
    readTime: "4 min read",
    highlights: [
      "Chronicle 100 Index up +6.8% month-to-date",
      "Digital e-paper ad CPMs and dwell time climb in Q4",
      "Cold-chain AI logistics startup closes $28M Series B",
    ],
  },
  {
    pageNumber: 4,
    id: "page-4",
    section: "Opinion & Sports",
    title: "Editorial, Arts & Sports Desk",
    headline: "City United Clinches Winter Derby in Stoppage Time, 2–1",
    summary:
      "Alongside Kabir Rao's 93rd-minute winner, today's editorial explores why finite daily editions build deeper reader trust.",
    imageSrc: "/demo/page-4.svg",
    readTime: "5 min read",
    highlights: [
      "Editorial: Why finite editions matter in an infinite feed",
      "Architecture review: Civic Museum's restored glass atrium",
      "Winter Cup standings: City United moves 3 points clear",
    ],
  },
];

export function triggerPageDownload(page: EditionPage, dateValue: string) {
  const link = document.createElement("a");
  link.href = page.imageSrc;
  link.download = `the-daily-chronicle-${dateValue}-page-${page.pageNumber}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
