import type {
  AppNotification,
  AuditLog,
  CctvRequest,
  FinderResponse,
  RecoveryCase,
  Report,
  User,
} from "../types";

/* Demo database shape — persisted to localStorage under its own key so
   demo data is always kept separate from live backend data. */
export interface DemoDB {
  users: User[];
  reports: Report[];
  responses: FinderResponse[];
  cases: RecoveryCase[];
  notifications: AppNotification[];
  cctvRequests: CctvRequest[];
  auditLogs: AuditLog[];
  sessionUserId: string | null;
  seq: number;
}

const IMG = {
  backpack: "https://images.pexels.com/photos/3731256/pexels-photo-3731256.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  blueBackpack: "https://images.pexels.com/photos/13870707/pexels-photo-13870707.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  headphones: "https://images.pexels.com/photos/7772548/pexels-photo-7772548.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  headphonesCase: "https://images.pexels.com/photos/3394656/pexels-photo-3394656.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  bottle: "https://images.pexels.com/photos/9544546/pexels-photo-9544546.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  sunglasses: "https://images.pexels.com/photos/8054317/pexels-photo-8054317.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  wallet: "https://images.pexels.com/photos/8062364/pexels-photo-8062364.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  keys: "https://images.pexels.com/photos/15440423/pexels-photo-15440423.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  notebook: "https://images.pexels.com/photos/7718833/pexels-photo-7718833.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  glasses: "https://images.pexels.com/photos/5465839/pexels-photo-5465839.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
};

export const DEMO_STUDENT_EMAIL = "student@university.edu";
export const DEMO_STUDENT_PASSWORD = "student123";
export const DEMO_ADMIN_EMAIL = "admin@university.edu";
export const DEMO_ADMIN_PASSWORD = "admin123";

const daysAgo = (n: number, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 24, 0, 0);
  return d.toISOString();
};

export function buildSeed(): DemoDB {
  const users: User[] = [
    {
      id: "u-student",
      name: "Aisha Rahman",
      email: DEMO_STUDENT_EMAIL,
      rollNumber: "CS-2023-042",
      department: "Computer Science",
      role: "STUDENT",
      anonymousId: "STU-8F3K2",
      status: "ACTIVE",
      createdAt: daysAgo(120),
    },
    {
      id: "u-admin",
      name: "Lost & Found Office",
      email: DEMO_ADMIN_EMAIL,
      rollNumber: "—",
      department: "Administration",
      role: "ADMIN",
      anonymousId: "ADM-0001",
      status: "ACTIVE",
      createdAt: daysAgo(300),
    },
    { id: "u-bilal", name: "Bilal Ahmed", email: "bilal.ahmed@university.edu", rollNumber: "EE-2022-117", department: "Electrical Engineering", role: "STUDENT", anonymousId: "STU-2M9QX", status: "ACTIVE", createdAt: daysAgo(90) },
    { id: "u-sara", name: "Sara Khan", email: "sara.khan@university.edu", rollNumber: "CS-2024-008", department: "Computer Science", role: "STUDENT", anonymousId: "STU-7P4LD", status: "ACTIVE", createdAt: daysAgo(60) },
    { id: "u-omar", name: "Omar Farooq", email: "omar.farooq@university.edu", rollNumber: "ME-2023-231", department: "Mechanical Engineering", role: "STUDENT", anonymousId: "STU-5T8WN", status: "ACTIVE", createdAt: daysAgo(45) },
    { id: "u-hira", name: "Hira Malik", email: "hira.malik@university.edu", rollNumber: "IT-2022-064", department: "Information Technology", role: "STUDENT", anonymousId: "STU-9C1ZA", status: "ACTIVE", createdAt: daysAgo(30) },
    { id: "u-danish", name: "Danish Ali", email: "danish.ali@university.edu", rollNumber: "CE-2024-190", department: "Civil Engineering", role: "STUDENT", anonymousId: "STU-3H6RE", status: "ACTIVE", createdAt: daysAgo(20) },
    { id: "u-maha", name: "Maha Tariq", email: "maha.tariq@university.edu", rollNumber: "CS-2023-155", department: "Computer Science", role: "STUDENT", anonymousId: "STU-6B2JK", status: "ACTIVE", createdAt: daysAgo(15) },
  ];

  const reports: Report[] = [
    {
      id: "r-1", trackingId: "FND-2026-000101", type: "LOST", title: "Black backpack with laptop sleeve",
      category: "Bags & Wallets",
      description: "Lost my black backpack somewhere between the Main Library and the Central Cafeteria. It has a 15-inch laptop sleeve inside, a blue water bottle in the side pocket, and a small red keychain on the front zipper. The backpack has a slightly worn left strap.",
      location: "Main Library", date: daysAgo(1).slice(0, 10), time: "11:30",
      imageUrl: IMG.backpack,
      additionalInfo: "Contains a university ID card and a CS textbook (Introduction to Algorithms).",
      status: "IN_RECOVERY", reporterId: "u-student", reporterAnonymousId: "STU-8F3K2", origin: "STUDENT",
      createdAt: daysAgo(1, 12), updatedAt: daysAgo(0, 9), responsesCount: 1,
    },
    {
      id: "r-2", trackingId: "FND-2026-000102", type: "FOUND", title: "Black wireless headphones",
      category: "Electronics",
      description: "Found a pair of black over-ear wireless headphones on a bench near the Central Cafeteria. They look fairly new and still have charge. I have kept them safely — please describe the brand and any scratches to claim.",
      location: "Central Cafeteria", date: daysAgo(0).slice(0, 10), time: "09:15",
      imageUrl: IMG.headphones,
      additionalInfo: "Found near the outdoor seating area, close to the vending machines.",
      status: "OPEN", reporterId: "u-bilal", reporterAnonymousId: "STU-2M9QX", origin: "STUDENT",
      createdAt: daysAgo(0, 10), updatedAt: daysAgo(0, 10), responsesCount: 0,
    },
    {
      id: "r-3", trackingId: "FND-2026-000103", type: "LOST", title: "Blue insulated water bottle",
      category: "Sports & Fitness",
      description: "Lost a blue insulated steel water bottle at the Sports Complex gym. It has a dent near the base and a sticker of a mountain on the side. The cap is black with a small handle.",
      location: "Sports Complex", date: daysAgo(2).slice(0, 10), time: "17:45",
      imageUrl: IMG.bottle,
      additionalInfo: "750ml capacity. Last seen near the treadmill area.",
      status: "OPEN", reporterId: "u-sara", reporterAnonymousId: "STU-7P4LD", origin: "STUDENT",
      createdAt: daysAgo(2, 18), updatedAt: daysAgo(2, 18), responsesCount: 0,
    },
    {
      id: "r-4", trackingId: "FND-2026-000104", type: "FOUND", title: "Green-framed sunglasses",
      category: "Accessories",
      description: "Found green-framed sunglasses on a desk in Lecture Hall B after the morning lecture. No case with them. They are in good condition with no scratches on the lenses.",
      location: "Lecture Hall B", date: daysAgo(1).slice(0, 10), time: "12:00",
      imageUrl: IMG.sunglasses,
      additionalInfo: "Found on the third row, left side.",
      status: "OPEN", reporterId: "u-omar", reporterAnonymousId: "STU-5T8WN", origin: "STUDENT",
      createdAt: daysAgo(1, 13), updatedAt: daysAgo(1, 13), responsesCount: 0,
    },
    {
      id: "r-5", trackingId: "FND-2026-000105", type: "LOST", title: "Brown leather wallet",
      category: "Bags & Wallets",
      description: "Lost a brown leather bifold wallet near the Bus Stop this morning. It contains my student ID, a debit card, and some cash. The wallet has a small coin pocket and visible stitching on the edges.",
      location: "Bus Stop", date: daysAgo(0).slice(0, 10), time: "08:20",
      imageUrl: IMG.wallet,
      additionalInfo: "Reward offered. Please contact through FindIt only.",
      status: "OPEN", reporterId: "u-hira", reporterAnonymousId: "STU-9C1ZA", origin: "STUDENT",
      createdAt: daysAgo(0, 8), updatedAt: daysAgo(0, 8), responsesCount: 0,
    },
    {
      id: "r-6", trackingId: "FND-2026-000106", type: "FOUND", title: "Keys with leather keychain",
      category: "Keys",
      description: "Found a set of three keys on a brown leather keychain near the Engineering Block entrance. One key has a small blue tag. I have handed a description to the office — claim with details.",
      location: "Engineering Block", date: daysAgo(3).slice(0, 10), time: "14:30",
      imageUrl: IMG.keys,
      additionalInfo: "Keys appear to be for a locker and a bicycle.",
      status: "OPEN", reporterId: "u-danish", reporterAnonymousId: "STU-3H6RE", origin: "STUDENT",
      createdAt: daysAgo(3, 15), updatedAt: daysAgo(3, 15), responsesCount: 0,
    },
    {
      id: "r-7", trackingId: "FND-2026-000107", type: "LOST", title: "A5 notebook with green cover",
      category: "Stationery",
      description: "Lost an A5 notebook with a green cover in Computer Lab 2. It contains handwritten notes for the Data Structures course and a few loose pages. My name is written inside the front cover.",
      location: "Computer Lab 2", date: daysAgo(4).slice(0, 10), time: "16:10",
      imageUrl: IMG.notebook,
      additionalInfo: "Very important for upcoming midterms.",
      status: "OPEN", reporterId: "u-maha", reporterAnonymousId: "STU-6B2JK", origin: "STUDENT",
      createdAt: daysAgo(4, 17), updatedAt: daysAgo(4, 17), responsesCount: 0,
    },
    {
      id: "r-8", trackingId: "FND-2026-000108", type: "FOUND", title: "Blue eyeglasses in black case",
      category: "Accessories",
      description: "Found blue-framed eyeglasses inside a black hard case on a table in the Auditorium lobby. Prescription lenses, no visible damage. Kept safely with me.",
      location: "Auditorium", date: daysAgo(2).slice(0, 10), time: "10:40",
      imageUrl: IMG.glasses,
      additionalInfo: "Case has a small scratch on the corner.",
      status: "OPEN", reporterId: "u-bilal", reporterAnonymousId: "STU-2M9QX", origin: "STUDENT",
      createdAt: daysAgo(2, 11), updatedAt: daysAgo(2, 11), responsesCount: 0,
    },
    {
      id: "r-9", trackingId: "FND-2026-000109", type: "FOUND", title: "Blue backpack with leather straps",
      category: "Bags & Wallets",
      description: "A blue backpack with brown leather straps was left at the Lost & Found office by a visitor. It contains a hoodie and a paperback novel. Registered by the office — claim at the office with ID.",
      location: "Admin Block", date: daysAgo(5).slice(0, 10), time: "09:00",
      imageUrl: IMG.blueBackpack,
      additionalInfo: "Office registration. Please bring your university ID to collect.",
      status: "OPEN", reporterId: "u-admin", reporterAnonymousId: "ADM-0001", origin: "OFFICE",
      createdAt: daysAgo(5, 9), updatedAt: daysAgo(5, 9), responsesCount: 0,
    },
    {
      id: "r-10", trackingId: "FND-2026-000110", type: "LOST", title: "White headphones in travel case",
      category: "Electronics",
      description: "Lost white wireless headphones inside a black travel case somewhere in the Student Union. The case has a small dent on one corner. The headphones were a gift, so they mean a lot to me.",
      location: "Student Union", date: daysAgo(6).slice(0, 10), time: "13:20",
      imageUrl: IMG.headphonesCase,
      additionalInfo: "Last seen near the gaming area couches.",
      status: "RESOLVED", reporterId: "u-student", reporterAnonymousId: "STU-8F3K2", origin: "STUDENT",
      createdAt: daysAgo(6, 14), updatedAt: daysAgo(1, 11), responsesCount: 1,
    },
    {
      id: "r-11", trackingId: "FND-2026-000111", type: "LOST", title: "Calculator (scientific)",
      category: "Electronics",
      description: "Lost a scientific calculator in Lecture Hall A. It is a dark grey model with a blue screen cover. Left it on the desk after the mathematics lecture.",
      location: "Lecture Hall A", date: daysAgo(3).slice(0, 10), time: "15:00",
      status: "OPEN", reporterId: "u-omar", reporterAnonymousId: "STU-5T8WN", origin: "STUDENT",
      createdAt: daysAgo(3, 16), updatedAt: daysAgo(3, 16), responsesCount: 0,
    },
  ];

  const responses: FinderResponse[] = [
    {
      id: "fr-1", referenceId: "RSP-2026-000201", reportId: "r-1", finderId: "u-bilal",
      finderAnonymousId: "STU-2M9QX",
      description: "I found a black backpack on the bench outside the Main Library this morning. It matches the description — laptop sleeve inside, blue bottle in the side pocket, and a red keychain on the front zipper. I have kept it safely and can bring it to the Lost & Found office.",
      additionalInfo: "The backpack was on the bench near the library entrance steps.",
      imageUrl: IMG.backpack,
      status: "CASE_CREATED", createdAt: daysAgo(0, 9),
    },
    {
      id: "fr-2", referenceId: "RSP-2026-000202", reportId: "r-10", finderId: "u-sara",
      finderAnonymousId: "STU-7P4LD",
      description: "I found white headphones in a black case under one of the couches in the Student Union. The case has a small dent on the corner, matching your description.",
      status: "CASE_CREATED", createdAt: daysAgo(2, 12),
    },
  ];

  const cases: RecoveryCase[] = [
    {
      id: "c-1", trackingId: "RCV-2026-000301", reportId: "r-1", responseId: "fr-1",
      ownerId: "u-student", finderId: "u-bilal", status: "READY_FOR_COLLECTION",
      history: [
        { id: "e1", status: "FINDER_RESPONDED", label: "Finder responded", description: "Bilal Ahmed (STU-2M9QX) submitted a finder response for the lost backpack.", actor: "Student", createdAt: daysAgo(0, 9) },
        { id: "e2", status: "AWAITING_DEPOSIT", label: "Awaiting deposit", description: "Finder was instructed to bring the item to the Lost & Found office (Admin Block, Room 104).", actor: "System", createdAt: daysAgo(0, 9) },
        { id: "e3", status: "ITEM_RECEIVED", label: "Item received by office", description: "Admin physically received the backpack and verified the finder's identity at the office.", actor: "Admin", createdAt: daysAgo(0, 11) },
        { id: "e4", status: "READY_FOR_COLLECTION", label: "Ready for collection", description: "Item verified and approved for collection. Owner notified with collection instructions.", actor: "Admin", createdAt: daysAgo(0, 11) },
      ],
      createdAt: daysAgo(0, 9), updatedAt: daysAgo(0, 11),
    },
    {
      id: "c-2", trackingId: "RCV-2026-000302", reportId: "r-10", responseId: "fr-2",
      ownerId: "u-student", finderId: "u-sara", status: "COLLECTED",
      history: [
        { id: "e1", status: "FINDER_RESPONDED", label: "Finder responded", description: "Sara Khan (STU-7P4LD) submitted a finder response for the white headphones.", actor: "Student", createdAt: daysAgo(2, 12) },
        { id: "e2", status: "AWAITING_DEPOSIT", label: "Awaiting deposit", description: "Finder was instructed to bring the item to the Lost & Found office.", actor: "System", createdAt: daysAgo(2, 12) },
        { id: "e3", status: "ITEM_RECEIVED", label: "Item received by office", description: "Admin physically received the headphones and verified the finder's identity.", actor: "Admin", createdAt: daysAgo(2, 15) },
        { id: "e4", status: "READY_FOR_COLLECTION", label: "Ready for collection", description: "Item verified and approved for collection.", actor: "Admin", createdAt: daysAgo(2, 15) },
        { id: "e5", status: "COLLECTED", label: "Item collected", description: "Owner verified their identity and collected the item at the office.", actor: "Admin", createdAt: daysAgo(1, 11) },
      ],
      createdAt: daysAgo(2, 12), updatedAt: daysAgo(1, 11),
    },
    {
      id: "c-3", trackingId: "RCV-2026-000303", reportId: "r-6", claimId: "cl-1",
      ownerId: "u-hira", finderId: "u-danish", status: "AWAITING_DEPOSIT",
      history: [
        { id: "e1", status: "OPEN", label: "Claim submitted", description: "Hira Malik submitted an ownership claim for the keys found near the Engineering Block.", actor: "Student", createdAt: daysAgo(1, 10) },
        { id: "e2", status: "AWAITING_DEPOSIT", label: "Awaiting deposit", description: "Claim accepted for review. Finder instructed to deposit the item at the office for verification.", actor: "Admin", createdAt: daysAgo(1, 12) },
      ],
      createdAt: daysAgo(1, 10), updatedAt: daysAgo(1, 12),
    },
  ];

  const notifications: AppNotification[] = [
    { id: "n-1", userId: "u-student", type: "FINDER_RESPONSE", title: "Finder response received", message: "A student responded to your lost report “Black backpack with laptop sleeve”.", link: "/reports/r-1", read: false, createdAt: daysAgo(0, 9) },
    { id: "n-2", userId: "u-student", type: "READY_FOR_COLLECTION", title: "Your item is ready for collection", message: "Your backpack has been received and verified at the Lost & Found office. Bring your university ID to collect it.", link: "/app/recovery/c-1", read: false, createdAt: daysAgo(0, 11) },
    { id: "n-3", userId: "u-student", type: "CASE_COMPLETED", title: "Recovery case completed", message: "Your white headphones were collected successfully. Case RCV-2026-000302 is closed.", link: "/app/recovery/c-2", read: true, createdAt: daysAgo(1, 11) },
    { id: "n-4", userId: "u-bilal", type: "DEPOSIT_INSTRUCTIONS", title: "Deposit instructions", message: "Thank you for responding. Please bring the backpack to the Lost & Found office (Admin Block, Room 104) between 9 AM and 4 PM.", link: "/app/recovery/c-1", read: false, createdAt: daysAgo(0, 9) },
    { id: "n-5", userId: "u-hira", type: "CLAIM_UPDATE", title: "Claim update", message: "Your claim for the keys is under review. The finder has been asked to deposit the item at the office.", link: "/app/recovery/c-3", read: true, createdAt: daysAgo(1, 12) },
    { id: "n-6", userId: "u-admin", type: "PENDING_RESPONSE", title: "Pending finder response", message: "A finder response needs review for report FND-2026-000101.", link: "/admin/responses", read: false, createdAt: daysAgo(0, 9) },
    { id: "n-7", userId: "u-admin", type: "CCTV_REQUEST", title: "New CCTV request", message: "A student submitted a CCTV footage review request for the Main Library.", link: "/admin/cctv", read: false, createdAt: daysAgo(1, 14) },
  ];

  const cctvRequests: CctvRequest[] = [
    {
      id: "cv-1", referenceId: "CCTV-2026-000401", studentId: "u-student", studentName: "Aisha Rahman",
      reportId: "r-1", location: "Main Library", date: daysAgo(1).slice(0, 10), timeRange: "11:00 – 12:30",
      reason: "I lost my backpack between the library entrance and the cafeteria. CCTV footage from the library entrance camera may show where I left it.",
      status: "PENDING", createdAt: daysAgo(1, 14),
    },
    {
      id: "cv-2", referenceId: "CCTV-2026-000402", studentId: "u-hira", studentName: "Hira Malik",
      reportId: "r-5", location: "Bus Stop", date: daysAgo(0).slice(0, 10), timeRange: "07:45 – 08:45",
      reason: "My wallet was lost at the bus stop this morning. The bus stop camera may capture the moment it fell from my bag.",
      status: "PENDING", createdAt: daysAgo(0, 13),
    },
  ];

  const auditLogs: AuditLog[] = [
    { id: "a-1", adminId: "u-admin", adminName: "Lost & Found Office", action: "ITEM_RECEIVED", target: "RCV-2026-000301", description: "Confirmed physical receipt of the black backpack from finder STU-2M9QX.", createdAt: daysAgo(0, 11) },
    { id: "a-2", adminId: "u-admin", adminName: "Lost & Found Office", action: "COLLECTION_CONFIRMED", target: "RCV-2026-000302", description: "Confirmed collection of white headphones by owner STU-8F3K2 after ID verification.", createdAt: daysAgo(1, 11) },
    { id: "a-3", adminId: "u-admin", adminName: "Lost & Found Office", action: "OFFICE_ITEM_REGISTERED", target: "FND-2026-000109", description: "Registered a blue backpack submitted directly to the office as a FOUND report.", createdAt: daysAgo(5, 9) },
    { id: "a-4", adminId: "u-admin", adminName: "Lost & Found Office", action: "CLAIM_REVIEWED", target: "RCV-2026-000303", description: "Accepted ownership claim for keys (FND-2026-000106) and requested deposit from finder.", createdAt: daysAgo(1, 12) },
  ];

  return {
    users,
    reports,
    responses,
    cases,
    notifications,
    cctvRequests,
    auditLogs,
    sessionUserId: null,
    seq: 1000,
  };
}
