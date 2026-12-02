/**
 * Seed script.
 *
 *   npm run db:seed            -> reference data + sample events (idempotent)
 *   npm run db:unseed          -> removes ONLY the sample events and sample users
 *
 * Sample data is clearly marked: every sample event has isSample = true (shown as a
 * "Sample" notice in the UI), the organisers are fictional and the sample
 * users use the reserved domain @sample.ciup.test.
 */
import { PrismaClient } from "@prisma/client";
import { addDaysToKey, dayKeyOf, parseLocalDateTime } from "../src/lib/dates";

const db = new PrismaClient();
const SAMPLE_DOMAIN = "@sample.ciup.test";

const CATEGORIES = [
  { slug: "culture", nameFr: "Culture", nameEn: "Culture", color: "#6B2F8A", bgColor: "#F3ECF8", sortOrder: 1 },
  { slug: "sport", nameFr: "Sport", nameEn: "Sport", color: "#1C6542", bgColor: "#E5F2EA", sortOrder: 2 },
  { slug: "talks", nameFr: "Conférences & débats", nameEn: "Talks & debates", color: "#1E4F8A", bgColor: "#E7EEF8", sortOrder: 3 },
  { slug: "workshops", nameFr: "Ateliers", nameEn: "Workshops", color: "#8A4210", bgColor: "#FBEBDF", sortOrder: 4 },
  { slug: "community", nameFr: "Vie de la communauté", nameEn: "Community", color: "#8A1F45", bgColor: "#F8E8EE", sortOrder: 5 },
];

type HouseSeed = { slug: string; nameFr: string; nameEn: string; isResidence: boolean; spaces: [string, string][] };

// Residences are real CIUP houses; shared sites are places everybody uses. Admins can edit all of this.
const COMMON: [string, string][] = [["Salon commun", "Common lounge"], ["Cuisine collective", "Shared kitchen"], ["Jardin", "Garden"]];
const HOUSES: HouseSeed[] = [
  { slug: "etats-unis", nameFr: "Fondation des États-Unis", nameEn: "Fondation des États-Unis", isResidence: true, spaces: COMMON },
  { slug: "japon", nameFr: "Maison du Japon", nameEn: "Maison du Japon", isResidence: true, spaces: COMMON },
  { slug: "inde", nameFr: "Maison de l’Inde", nameEn: "Maison de l’Inde", isResidence: true, spaces: COMMON },
  { slug: "franco-britannique", nameFr: "Collège franco-britannique", nameEn: "Collège franco-britannique", isResidence: true, spaces: COMMON },
  { slug: "deutsch-de-la-meurthe", nameFr: "Fondation Deutsch de la Meurthe", nameEn: "Fondation Deutsch de la Meurthe", isResidence: true, spaces: COMMON },
  { slug: "armeniens", nameFr: "Maison des étudiants arméniens", nameEn: "Armenian Students’ House", isResidence: true, spaces: COMMON },
  { slug: "maroc", nameFr: "Maison du Maroc", nameEn: "Maison du Maroc", isResidence: true, spaces: COMMON },
  { slug: "neerlandais", nameFr: "Collège néerlandais", nameEn: "Collège néerlandais", isResidence: true, spaces: COMMON },
  { slug: "maison-internationale", nameFr: "Maison internationale", nameEn: "Maison internationale", isResidence: false, spaces: [["Grand salon", "Grand salon"], ["Auditorium", "Auditorium"], ["Café", "Café"]] },
  { slug: "bibliotheque", nameFr: "Bibliothèque", nameEn: "Library", isResidence: false, spaces: [["Salle de lecture", "Reading room"]] },
  { slug: "restaurant-crous", nameFr: "Restaurant Crous", nameEn: "Crous Restaurant", isResidence: false, spaces: [["Salle de restaurant", "Dining hall"], ["Cafétéria", "Cafeteria"]] },
  { slug: "piscine", nameFr: "Piscine", nameEn: "Swimming Pool", isResidence: false, spaces: [["Bassin", "Pool"], ["Vestiaires", "Changing rooms"]] },
  { slug: "salle-de-musculation", nameFr: "Salle de musculation", nameEn: "Gym", isResidence: false, spaces: [["Plateau de musculation", "Weights area"], ["Salle de cardio", "Cardio room"]] },
];
// Sites dropped from the list: removed from the database by the seed (with their sample events).
const RETIRED_HOUSES = ["centre-sportif", "parc"];
// Generic space usable in any house; the organiser types the exact place.
const OTHER_SPACE = { nameFr: "Autre", nameEn: "Other", isOther: true, sortOrder: 99 };

// Fictitious external organisations renting spaces of the Cité.
const ORGANISERS = [
  { key: "horizon", name: "Fondation Horizon Santé" },
  { key: "alteris", name: "Groupe Altéris" },
  { key: "nova", name: "Nova Events" },
  { key: "lumen", name: "Studio Lumen" },
  { key: "europa", name: "Réseau Europa Campus" },
  { key: "capavenir", name: "Institut Cap Avenir" },
];

type Seed = {
  org: string;
  title: string;
  desc: string;
  cat: string;
  house: string; // house slug
  space: string; // French name of the space in that house, or "Autre"
  impact: "LIMITED" | "CLOSED";
  note: string; // what it changes for residents
  pass?: string; // bracelet / pass residents need
  /** days from today (0 = today) */
  days: number;
  start: string;
  end: string;
  recurrence?: "WEEKLY";
  weeks?: number; // number of weekly repetitions after the first
  custom?: string;
};

// One or two examples per house and facility (closed / limited, pass, weekly series).
const PUBLISHED: Seed[] = [
  { org: "horizon", days: 0, start: "08:00", end: "18:30", cat: "talks", house: "maison-internationale", space: "Auditorium", impact: "CLOSED", title: "Colloque international de santé publique", desc: "Deux journées de conférences et d’ateliers réunissant chercheurs, médecins et décideurs autour de la prévention en santé publique. Environ 400 participants sont attendus.", pass: "Bracelet vert « Maison internationale », à retirer à l’accueil sur présentation de votre carte de résident.", note: "Auditorium et foyer fermés aux résidents de 7h30 à 19h. Le café reste accessible par l’entrée latérale." },
  { org: "alteris", days: 0, start: "14:00", end: "19:00", cat: "workshops", house: "japon", space: "Salon commun", impact: "CLOSED", title: "Séminaire de direction", desc: "Séminaire stratégique annuel de l’équipe de direction d’une entreprise privée, avec ateliers et déjeuner sur place.", note: "Salon commun privatisé. Accès aux étages par l’entrée arrière." },
  { org: "capavenir", days: 2, start: "12:00", end: "14:30", cat: "community", house: "restaurant-crous", space: "Salle de restaurant", impact: "LIMITED", title: "Déjeuner de séminaire", desc: "Déjeuner assis pour les 120 participants d’un séminaire de formation.", note: "La moitié de la salle est réservée de 11h30 à 14h30 ; le service aux résidents continue, prévoyez plus d’attente." },
  { org: "europa", days: 3, start: "19:00", end: "21:00", cat: "sport", house: "piscine", space: "Bassin", impact: "LIMITED", title: "Entraînement d’un club de natation", desc: "Entraînement hebdomadaire d’un club de natation extérieur, chaque semaine le même soir.", note: "Quatre lignes d’eau sur six réservées au club ; deux lignes restent ouvertes aux résidents.", recurrence: "WEEKLY", weeks: 6 },
  { org: "nova", days: 5, start: "07:00", end: "12:00", cat: "sport", house: "salle-de-musculation", space: "Plateau de musculation", impact: "CLOSED", title: "Tournage d’une vidéo de fitness", desc: "Tournage d’une vidéo promotionnelle pour une marque d’équipement sportif.", pass: "Bracelet jaune « Salle de musculation » pour accéder à la salle de cardio, à retirer à l’accueil.", note: "Plateau de musculation fermé jusqu’à midi. La salle de cardio reste ouverte." },
  { org: "nova", days: 1, start: "18:00", end: "21:00", cat: "community", house: "etats-unis", space: "Salon commun", impact: "LIMITED", title: "Réception de partenaires", desc: "Réception privée organisée par une agence événementielle pour ses clients et partenaires.", pass: "Badge résident à présenter à l’entrée ; les invités extérieurs passent par un contrôle de sécurité.", note: "Hall d’entrée filtré par un service de sécurité : présentez votre carte de résident." },
  { org: "alteris", days: 6, start: "09:00", end: "12:00", cat: "workshops", house: "etats-unis", space: "Salon commun", impact: "LIMITED", title: "Conseil d’administration", desc: "Réunion trimestrielle du conseil d’administration d’une entreprise privée.", note: "Une partie du salon est réservée ; merci de limiter le bruit." },
  { org: "capavenir", days: 8, start: "09:00", end: "18:00", cat: "talks", house: "japon", space: "Salon commun", impact: "CLOSED", title: "Conférence annuelle", desc: "Conférence annuelle d’un institut de formation : interventions, tables rondes et cocktail.", pass: "Bracelet bleu « Maison du Japon » pour accéder aux étages, à retirer à l’accueil de la maison.", note: "Salon commun et hall fermés de 8h à 18h30." },
  { org: "capavenir", days: 3, start: "13:00", end: "18:00", cat: "workshops", house: "inde", space: "Salon commun", impact: "CLOSED", title: "Session de formation professionnelle", desc: "Formation continue pour adultes sur la gestion de projet, organisée par un institut privé.", note: "Salon commun réservé. La cuisine collective reste accessible." },
  { org: "europa", days: 5, start: "10:00", end: "17:00", cat: "talks", house: "franco-britannique", space: "Salon commun", impact: "CLOSED", title: "Journée d’étude", desc: "Journée d’étude universitaire sur les migrations étudiantes en Europe, avec tables rondes.", note: "Salon commun fermé ; bruit possible dans le hall aux pauses." },
  { org: "lumen", days: 11, start: "07:00", end: "19:00", cat: "culture", house: "maroc", space: "Jardin", impact: "CLOSED", title: "Tournage d’une publicité", desc: "Tournage d’un spot publicitaire dans le jardin de la maison.", note: "Jardin fermé, véhicules techniques devant la maison." },
  { org: "horizon", days: 4, start: "18:00", end: "22:30", cat: "culture", house: "maison-internationale", space: "Auditorium", impact: "CLOSED", title: "Gala de remise de prix", desc: "Soirée de gala d’une fondation : remise de prix à des projets de recherche, suivie d’un dîner.", pass: "Bracelet vert « Maison internationale » obligatoire après 18h pour traverser le hall.", note: "Auditorium et parvis fermés de 16h à 23h. Accès résidents par la porte nord." },
  { org: "lumen", days: 2, start: "10:00", end: "16:00", cat: "culture", house: "bibliotheque", space: "Salle de lecture", impact: "LIMITED", title: "Tournage d’un documentaire", desc: "Tournage d’un documentaire sur l’histoire de la Cité internationale, avec interviews dans la salle de lecture.", note: "La moitié de la salle de lecture est fermée ; silence demandé pendant les prises." },
  { org: "lumen", days: 7, start: "18:00", end: "23:00", cat: "culture", house: "deutsch-de-la-meurthe", space: "Salon commun", impact: "CLOSED", title: "Concert privé", desc: "Concert de musique de chambre pour les invités d’un mécène, suivi d’un cocktail.", note: "Salon commun fermé de 16h à 23h30 ; musique audible dans le hall jusqu’à 23h." },
  { org: "europa", days: 10, start: "10:00", end: "17:00", cat: "talks", house: "armeniens", space: "Salon commun", impact: "LIMITED", title: "Rencontre interuniversitaire", desc: "Rencontre entre délégations d’universités partenaires, avec présentations et déjeuner.", note: "La moitié du salon est réservée ; la cuisine collective reste ouverte." },
  { org: "capavenir", days: 12, start: "09:00", end: "16:00", cat: "workshops", house: "neerlandais", space: "Cuisine collective", impact: "CLOSED", title: "Atelier culinaire d’entreprise", desc: "Atelier de cuisine pour l’équipe d’une entreprise privée (team building).", note: "Cuisine collective fermée de 8h30 à 17h." },
  { org: "nova", days: 9, start: "08:00", end: "13:00", cat: "sport", house: "piscine", space: "Bassin", impact: "CLOSED", title: "Compétition de natation inter-entreprises", desc: "Compétition amicale entre salariés de plusieurs entreprises.", note: "Piscine fermée aux résidents jusqu’à 13h." },
  { org: "alteris", days: 6, start: "12:00", end: "15:00", cat: "community", house: "restaurant-crous", space: "Cafétéria", impact: "CLOSED", title: "Déjeuner privatisé", desc: "Déjeuner de fin de séminaire pour les salariés d’une entreprise.", note: "Cafétéria fermée de 11h30 à 15h ; la salle de restaurant reste ouverte." },
  { org: "lumen", days: 10, start: "18:00", end: "21:00", cat: "culture", house: "bibliotheque", space: "Salle de lecture", impact: "CLOSED", title: "Lancement d’un livre", desc: "Soirée de lancement d’un livre de photographie, avec lectures et signature.", note: "Salle de lecture fermée à partir de 17h." },
  { org: "capavenir", days: 11, start: "17:00", end: "20:00", cat: "sport", house: "salle-de-musculation", space: "Salle de cardio", impact: "LIMITED", title: "Cours de coaching privé", desc: "Séance de coaching collectif pour les clients d’une salle de sport partenaire.", note: "La moitié des machines de cardio est réservée de 17h à 20h." },
];

/** English versions of the sample texts, keyed by the French title. */
const EN: Record<string, { title: string; desc: string; note: string; pass?: string }> = {
  "Colloque international de santé publique": { title: "International public health conference", desc: "Two days of talks and workshops bringing together researchers, doctors and policy makers around prevention in public health. About 400 participants are expected.", note: "Auditorium and foyer closed to residents from 7:30am to 7pm. The café stays open via the side entrance.", pass: "Green “Maison internationale” bracelet, to collect at reception with your resident card." },
  "Séminaire de direction": { title: "Management seminar", desc: "Annual strategy seminar of a private company’s management team, with workshops and lunch on site.", note: "Common lounge booked privately. Use the rear entrance to reach the upper floors." },
  "Déjeuner de séminaire": { title: "Seminar lunch", desc: "Seated lunch for the 120 participants of a training seminar.", note: "Half of the dining hall is booked from 11:30am to 2:30pm; residents are still served, expect a longer wait." },
  "Entraînement d’un club de natation": { title: "Swimming club training", desc: "Weekly training of an outside swimming club, on the same evening every week.", note: "Four of the six lanes are booked for the club; two lanes stay open to residents." },
  "Tournage d’une vidéo de fitness": { title: "Fitness video shoot", desc: "Shooting of a promotional video for a sports equipment brand.", note: "Weights area closed until noon. The cardio room stays open.", pass: "Yellow “Salle de musculation” bracelet to reach the cardio room, to collect at reception." },
  "Réception de partenaires": { title: "Partners’ reception", desc: "Private reception held by an events agency for its clients and partners.", note: "Security check at the entrance hall: show your resident card.", pass: "Show your resident badge at the entrance; outside guests go through a security check." },
  "Conseil d’administration": { title: "Board meeting", desc: "Quarterly board meeting of a private company.", note: "Part of the lounge is booked; please keep the noise down." },
  "Conférence annuelle": { title: "Annual conference", desc: "Annual conference of a training institute: talks, round tables and a reception.", note: "Common lounge and hall closed from 8am to 6:30pm.", pass: "Blue “Maison du Japon” bracelet to reach the upper floors, to collect at the house reception." },
  "Session de formation professionnelle": { title: "Professional training session", desc: "Adult training course on project management, run by a private institute.", note: "Common lounge booked. The shared kitchen stays open." },
  "Journée d’étude": { title: "Study day", desc: "Academic study day on student migration in Europe, with round tables.", note: "Common lounge closed; possible noise in the hall during breaks." },
  "Tournage d’une publicité": { title: "Commercial shoot", desc: "Shooting of an advertisement in the house garden.", note: "Garden closed; technical vehicles parked in front of the house." },
  "Gala de remise de prix": { title: "Awards gala", desc: "A foundation’s gala evening: awards for research projects, followed by dinner.", note: "Auditorium and forecourt closed from 4pm to 11pm. Residents’ access via the north door.", pass: "Green “Maison internationale” bracelet required after 6pm to cross the hall." },
  "Tournage d’un documentaire": { title: "Documentary shoot", desc: "Shooting of a documentary on the history of the Cité internationale, with interviews in the reading room.", note: "Half of the reading room is closed; please keep quiet during takes." },
  "Concert privé": { title: "Private concert", desc: "Chamber music concert for a patron’s guests, followed by a reception.", note: "Common lounge closed from 4pm to 11:30pm; music can be heard in the hall until 11pm." },
  "Rencontre interuniversitaire": { title: "Inter-university meeting", desc: "Meeting between delegations of partner universities, with presentations and lunch.", note: "Half of the lounge is booked; the shared kitchen stays open." },
  "Atelier culinaire d’entreprise": { title: "Corporate cooking workshop", desc: "Cooking workshop for a private company’s team (team building).", note: "Shared kitchen closed from 8:30am to 5pm." },
  "Compétition de natation inter-entreprises": { title: "Corporate swimming competition", desc: "Friendly competition between employees of several companies.", note: "Pool closed to residents until 1pm." },
  "Déjeuner privatisé": { title: "Private lunch", desc: "End-of-seminar lunch for a company’s employees.", note: "Cafeteria closed from 11:30am to 3pm; the dining hall stays open." },
  "Lancement d’un livre": { title: "Book launch", desc: "Launch evening for a photography book, with readings and a signing.", note: "Reading room closed from 5pm." },
  "Cours de coaching privé": { title: "Private coaching class", desc: "Group coaching session for the clients of a partner gym.", note: "Half of the cardio machines are booked from 5pm to 8pm." },
};

async function removeSamples() {
  const events = await db.event.deleteMany({ where: { isSample: true } });
  const users = await db.user.deleteMany({ where: { email: { endsWith: SAMPLE_DOMAIN } } });
  console.log(`Removed ${events.count} sample events and ${users.count} sample users.`);
}

async function main() {
  if (process.argv.includes("--remove-samples")) {
    await removeSamples();
    return;
  }

  // Reference data: created if missing, never overwritten (admins may have edited them).
  for (const c of CATEGORIES) {
    await db.category.upsert({ where: { slug: c.slug }, update: {}, create: c });
  }
  const houseIds: Record<string, string> = {};
  const spaceIds: Record<string, string> = {}; // "slug/Name FR" -> venue id
  for (const [i, h] of HOUSES.entries()) {
    const house = await db.house.upsert({
      where: { slug: h.slug },
      update: {},
      create: { slug: h.slug, nameFr: h.nameFr, nameEn: h.nameEn, isResidence: h.isResidence, sortOrder: i + 1 },
    });
    houseIds[h.slug] = house.id;
    for (const [j, [fr, en]] of h.spaces.entries()) {
      const existing = await db.venue.findFirst({ where: { houseId: house.id, nameFr: fr } });
      const venue = existing ?? (await db.venue.create({ data: { houseId: house.id, nameFr: fr, nameEn: en, sortOrder: j + 1 } }));
      spaceIds[`${h.slug}/${fr}`] = venue.id;
    }
  }
  // Retired sites: drop their sample events, then the site itself if no real event uses it.
  for (const slug of RETIRED_HOUSES) {
    const house = await db.house.findUnique({ where: { slug }, select: { id: true } });
    if (!house) continue;
    await db.event.deleteMany({ where: { houseId: house.id, isSample: true } });
    if ((await db.event.count({ where: { houseId: house.id } })) === 0) {
      await db.event.deleteMany({ where: { isSample: true, venue: { houseId: house.id } } });
      await db.house.delete({ where: { id: house.id } });
      console.log(`Removed the retired site “${slug}”.`);
    } else console.log(`Kept “${slug}”: real events still use it (remove it in the admin).`);
  }
  // --if-empty (used when the server starts on Render): reference data only, unless the
  // database has no events yet. SEED_SAMPLES=refresh forces a full re-seed of the samples.
  if (process.argv.includes("--if-empty") && process.env.SEED_SAMPLES !== "refresh") {
    const events = await db.event.count();
    if (events > 0) {
      console.log(`Seed skipped: the database already has ${events} event(s). Set SEED_SAMPLES=refresh to re-create the samples.`);
      return;
    }
  }

  const other = (await db.venue.findFirst({ where: { isOther: true, houseId: null } })) ?? (await db.venue.create({ data: OTHER_SPACE }));
  const categories = Object.fromEntries((await db.category.findMany()).map((c) => [c.slug, c.id]));
  const spaceOf = (house: string, space: string) => (space === "Autre" ? other.id : spaceIds[`${house}/${space}`]);

  // Sample organisers and events (re-created on every run).
  await db.event.deleteMany({ where: { isSample: true } });
  const users: Record<string, string> = {};
  for (const o of ORGANISERS) {
    const email = `sample-${o.key}${SAMPLE_DOMAIN}`;
    const u = await db.user.upsert({
      where: { email },
      update: { name: o.name, organisation: o.name },
      create: { email, name: o.name, organisation: o.name, emailVerified: new Date() },
    });
    users[o.key] = u.id;
  }
  const orgName = Object.fromEntries(ORGANISERS.map((o) => [o.key, o.name]));

  const now = new Date();
  const today = dayKeyOf(now);
  const contact = (key: string) => `sample-${key}${SAMPLE_DOMAIN}`;

  let count = 0;
  for (const s of PUBLISHED) {
    const date = addDaysToKey(today, s.days);
    const startAt = parseLocalDateTime(date, s.start)!;
    const endAt = parseLocalDateTime(date, s.end)!;
    const recurrenceEnd = s.recurrence ? parseLocalDateTime(addDaysToKey(date, 7 * (s.weeks ?? 4)), "23:59") : null;
    await db.event.create({
      data: {
        title: s.title,
        description: s.desc,
        categoryId: categories[s.cat],
        startAt,
        endAt,
        venueId: spaceOf(s.house, s.space),
        houseId: houseIds[s.house],
        spaceImpact: s.impact,
        restrictionNote: s.note,
        accessPass: s.pass ?? null,
        titleEn: EN[s.title]?.title ?? null,
        descriptionEn: EN[s.title]?.desc ?? null,
        restrictionNoteEn: EN[s.title]?.note ?? null,
        accessPassEn: EN[s.title]?.pass ?? null,
        customLocation: s.custom ?? null,
        audience: "PUBLIC",
        organiserName: orgName[s.org],
        contactEmail: contact(s.org),
        recurrence: s.recurrence ?? "NONE",
        recurrenceEnd,
        status: "PUBLISHED",
        reviewedAt: new Date(),
        isSample: true,
        createdById: users[s.org],
      },
    });
    count++;
  }

  // A few submissions in other states so the review queue and "My events" are not empty.
  const inDays = (n: number, time: string) => parseLocalDateTime(addDaysToKey(today, n), time)!;
  const others = [
    { org: "alteris", status: "PENDING" as const, days: 5, start: "09:00", end: "17:00", cat: "workshops", house: "neerlandais", space: "Salon commun", impact: "CLOSED" as const, note: "Salon commun privatisé.", title: "Séminaire commercial", desc: "Séminaire d’entreprise." },
    { org: "lumen", status: "PENDING" as const, days: 9, start: "07:00", end: "20:00", cat: "culture", house: "maroc", space: "Jardin", impact: "LIMITED" as const, note: "Zone de tournage balisée dans le jardin.", title: "Tournage d’un long métrage", desc: "Tournage en extérieur." },
    { org: "europa", status: "DRAFT" as const, days: 20, start: "09:00", end: "18:00", cat: "talks", house: "maison-internationale", space: "Auditorium", impact: "CLOSED" as const, note: "", title: "Congrès annuel", desc: "" },
    { org: "nova", status: "REJECTED" as const, days: 7, start: "20:00", end: "02:00", cat: "community", house: "japon", space: "Jardin", impact: "CLOSED" as const, note: "", title: "Soirée privée", desc: "Soirée privée avec DJ.", reason: "Les soirées privées en extérieur ne sont pas autorisées dans les maisons." },
  ];
  for (const o of others) {
    await db.event.create({
      data: {
        title: o.title,
        description: o.desc,
        categoryId: categories[o.cat],
        startAt: inDays(o.days, o.start),
        endAt: inDays(o.days, o.end),
        venueId: spaceOf(o.house, o.space),
        houseId: houseIds[o.house],
        spaceImpact: o.impact,
        restrictionNote: o.note || null,
        organiserName: orgName[o.org],
        contactEmail: contact(o.org),
        status: o.status,
        rejectionReason: "reason" in o ? o.reason : null,
        isSample: true,
        createdById: users[o.org],
      },
    });
    count++;
  }

  // Sample organisers from earlier versions of the seed.
  await db.user.deleteMany({
    where: { email: { endsWith: SAMPLE_DOMAIN, notIn: ORGANISERS.map((o) => `sample-${o.key}${SAMPLE_DOMAIN}`) }, events: { none: {} } },
  });

  // Legacy flat venues (from before houses existed) that no event uses any more.
  const legacy = await db.venue.deleteMany({ where: { houseId: null, isOther: false, events: { none: {} } } });
  if (legacy.count) console.log(`Removed ${legacy.count} legacy venues without a house.`);

  console.log(`Seeded ${CATEGORIES.length} categories, ${HOUSES.length} houses and ${count} SAMPLE events (isSample = true).`);
  console.log("Remove them any time with: npm run db:unseed");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
