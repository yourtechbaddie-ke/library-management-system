import { PrismaClient, Role } from '@prisma/client';
import { hash } from 'bcrypt';
const prisma = new PrismaClient();
const genres = [
  { name: 'Fiction', description: 'Novels and short stories' },
  { name: 'Science Fiction', description: 'Speculative and futuristic storytelling' },
  { name: 'History', description: 'Non-fiction accounts of the past' },
  { name: 'Technology', description: 'Computing, engineering and software' },
  { name: 'Mystery', description: 'Crime, detective and suspense' },
];
const books = [
  ['Things Fall Apart','Chinua Achebe','9780385474542',1958,3,'Fiction'],
  ['Half of a Yellow Sun','Chimamanda Ngozi Adichie','9780007200283',2006,2,'Fiction'],
  ['The Kite Runner','Khaled Hosseini','9781594631931',2003,4,'Fiction'],
  ['Dune','Frank Herbert','9780441013593',1965,3,'Science Fiction'],
  ['Neuromancer','William Gibson','9780441569595',1984,2,'Science Fiction'],
  ['The Left Hand of Darkness','Ursula K. Le Guin','9780441478125',1969,2,'Science Fiction'],
  ['Sapiens','Yuval Noah Harari','9780062316110',2011,5,'History'],
  ['Guns, Germs, and Steel','Jared Diamond','9780393317558',1997,2,'History'],
  ['The Fate of Africa','Martin Meredith','9781610396356',2005,2,'History'],
  ['Clean Code','Robert C. Martin','9780132350884',2008,4,'Technology'],
  ['The Pragmatic Programmer','Andrew Hunt and David Thomas','9780135957059',2019,3,'Technology'],
  ['Designing Data-Intensive Applications','Martin Kleppmann','9781449373320',2017,3,'Technology'],
  ['The Hound of the Baskervilles','Arthur Conan Doyle','9780140437867',1902,2,'Mystery'],
  ['And Then There Were None','Agatha Christie','9780062073488',1939,3,'Mystery'],
  ['The Girl with the Dragon Tattoo','Stieg Larsson','9780307454546',2005,2,'Mystery'],
  ['Gone Girl','Gillian Flynn','9780307588371',2012,3,'Mystery'],
] as const;
async function main() {
  const genreIds: Record<string, number> = {};
  for (const genre of genres) {
    const row = await prisma.genre.upsert({ where: { name: genre.name }, update: { description: genre.description }, create: genre });
    genreIds[genre.name] = row.id;
  }
  for (const [title, author, isbn, publishedYear, copies, genre] of books) {
    await prisma.book.upsert({ where: { isbn }, update: { title, author, publishedYear, copies, genreId: genreIds[genre] }, create: { title, author, isbn, publishedYear, copies, genreId: genreIds[genre] } });
  }
  const librarian = await prisma.user.upsert({ where: { email: 'librarian@example.com' }, update: { name: 'Lena Librarian', role: Role.LIBRARIAN }, create: { email: 'librarian@example.com', name: 'Lena Librarian', role: Role.LIBRARIAN } });
  const patron = await prisma.user.upsert({ where: { email: 'patron@example.com' }, update: { name: 'Pat Patron', role: Role.PATRON }, create: { email: 'patron@example.com', name: 'Pat Patron', role: Role.PATRON } });

  // Optional first-librarian bootstrap. Existing password hashes are preserved.
  // Set INITIAL_LIBRARIAN_EMAIL for an existing account; provide
  // INITIAL_LIBRARIAN_PASSWORD only when that account has no password hash yet.
  const bootstrapEmail = process.env.INITIAL_LIBRARIAN_EMAIL?.trim().toLowerCase();
  const bootstrapPassword = process.env.INITIAL_LIBRARIAN_PASSWORD;
  if (bootstrapEmail) {
    const existing = await prisma.user.findUnique({ where: { email: bootstrapEmail } });
    if (existing?.passwordHash) {
      await prisma.user.update({ where: { email: bootstrapEmail }, data: { role: Role.LIBRARIAN } });
    } else if (bootstrapPassword) {
      const passwordHash = await hash(bootstrapPassword, 12);
      await prisma.user.upsert({
        where: { email: bootstrapEmail },
        update: { role: Role.LIBRARIAN, passwordHash },
        create: {
          email: bootstrapEmail,
          name: process.env.INITIAL_LIBRARIAN_NAME?.trim() || 'Library Administrator',
          role: Role.LIBRARIAN,
          passwordHash,
        },
      });
    } else {
      console.warn('Librarian bootstrap skipped: provide INITIAL_LIBRARIAN_PASSWORD for an account without a password hash.');
    }
  }
  const dune = await prisma.book.findUniqueOrThrow({ where: { isbn: '9780441013593' } });
  const clean = await prisma.book.findUniqueOrThrow({ where: { isbn: '9780132350884' } });
  for (const review of [
    { bookId: dune.id, userId: patron.id, rating: 5, comment: 'A towering classic.' },
    { bookId: clean.id, userId: patron.id, rating: 4, comment: 'Practical and opinionated.' },
    { bookId: clean.id, userId: librarian.id, rating: 5 },
  ]) {
    await prisma.review.upsert({ where: { bookId_userId: { bookId: review.bookId, userId: review.userId } }, update: { rating: review.rating, comment: review.comment }, create: review });
  }
  // Reader-facing editorial metadata. Summaries are original descriptions;
  // detailed chapter contents are supplied only where a reliable public source exists.
  const editorial = [
    { isbn: '9780385474542', description: 'Chinua Achebe’s landmark novel follows Okonkwo, a respected Igbo wrestler and community leader, as colonial influence and Christian missionaries disrupt the traditions that shape his world.' },
    { isbn: '9780007200283', description: 'Set during the Nigerian Civil War, this novel follows interconnected lives in a country divided by conflict, love, class and the struggle to define home.' },
    { isbn: '9781594631931', description: 'A moving story of friendship, guilt and redemption that follows an Afghan man confronting the consequences of a childhood betrayal.' },
    { isbn: '9780441013593', description: 'On the desert planet Arrakis, Paul Atreides is drawn into political intrigue, ecological struggle and a conflict that could reshape the known universe.' },
    { isbn: '9780441569595', description: 'A washed-up computer hacker is pulled into a dangerous digital heist in a world shaped by powerful corporations, artificial intelligence and cybernetic culture.' },
    { isbn: '9780441478125', description: 'An envoy travels to the icy world of Gethen, where questions of gender, loyalty and political survival challenge everything he understands.' },
    { isbn: '9780062316110', description: 'Yuval Noah Harari surveys the history of humankind, exploring how shared stories, agriculture, empire, science and technology shaped societies.' },
    { isbn: '9780393317558', description: 'Jared Diamond examines how geography, environment and access to resources influenced the unequal development of human societies across continents.' },
    { isbn: '9781610396356', description: 'Martin Meredith traces the political, economic and social forces that shaped modern Africa, from colonial rule through independence and its aftermath.' },
    { isbn: '9780132350884', description: 'Robert C. Martin presents practical principles for writing readable, maintainable software and explains how disciplined craftsmanship improves codebases.' },
    { isbn: '9780135957059', description: 'A practical guide to software craftsmanship, encouraging developers to think critically, take responsibility and build adaptable systems.' },
    { isbn: '9781449373320', description: 'Martin Kleppmann explores the architecture of reliable, scalable and maintainable data systems, from storage engines to distributed processing.' },
    { isbn: '9780140437867', description: 'Sherlock Holmes and Dr. Watson investigate the mysterious death of Sir Charles Baskerville and the legend of a terrifying hound on Dartmoor.' },
    { isbn: '9780062073488', description: 'Ten strangers are invited to an isolated island, where a mysterious host and a sequence of deaths turn the gathering into a deadly puzzle.' },
    { isbn: '9780307454546', description: 'Journalist Mikael Blomkvist and hacker Lisbeth Salander investigate a wealthy family’s long-hidden disappearance and uncover a disturbing web of secrets.' },
    { isbn: '9780307588371', description: 'When Amy Dunne disappears, the public story of a marriage begins to unravel through competing accounts, media attention and carefully guarded secrets.' },
  ];
  for (const item of editorial) {
    await prisma.book.update({ where: { isbn: item.isbn }, data: item });
  }

  const houndContents = [
    'Mr. Sherlock Holmes','The Curse of the Baskervilles','The Problem','Sir Henry Baskerville',
    'Three Broken Threads','Baskerville Hall','The Stapletons of Merripit House',
    'First Report of Dr. Watson','The Light upon the Moor','Extract from the Diary of Dr. Watson',
    'The Man on the Tor','Death on the Moor','Fixing the Nets','The Hound of the Baskervilles','A Retrospection'
  ];
  const houndSummaries = [
    'Dr. Watson examines a visitor’s walking stick while Holmes demonstrates his remarkable powers of deduction.',
    'Dr. Mortimer recounts the Baskerville family legend and the terrifying circumstances surrounding Sir Charles’s death.',
    'Holmes and Watson assess the evidence and consider whether the family curse explains the events on the moor.',
    'Sir Henry Baskerville arrives in London, where warnings and suspicious incidents make his inheritance dangerous.',
    'Holmes investigates several seemingly unrelated clues, including a missing boot and an unidentified watcher.',
    'Watson accompanies Sir Henry to Baskerville Hall and observes the uneasy household and its troubled surroundings.',
    'Watson meets the Stapletons, whose knowledge of the moor and unusual family circumstances raise questions.',
    'In a report to Holmes, Watson describes the household, local residents and the strange sounds across the moor.',
    'Watson follows new leads across the moor and learns more about the people living near Baskerville Hall.',
    'Watson studies a diary that may clarify movements and events connected to the mystery.',
    'A figure on the moor and a series of observations bring the investigation closer to its hidden explanation.',
    'A frightening incident on the moor deepens the danger and forces Watson to reconsider what he has seen.',
    'Holmes’s plan begins to take shape as the investigators prepare to expose the person behind the threat.',
    'The trap is set and the truth about the hound and the Baskerville curse is revealed.',
    'Holmes explains the reasoning and evidence that resolved the case.'
  ];
  await prisma.book.update({
    where: { isbn: '9780140437867' },
    data: {
      chapterSummaries: JSON.stringify(houndSummaries.map((summary, index) => ({ chapter: index + 1, title: houndContents[index], summary }))),
      tableOfContents: JSON.stringify(houndContents.map((title, index) => ({ chapter: index + 1, title }))),
      readingPreview: 'Mr. Sherlock Holmes, who was usually very late in the mornings, save upon those not infrequent occasions when he was up all night, was seated at the breakfast table.',
      fullTextUrl: 'https://www.gutenberg.org/files/2852/2852-h/2852-h.htm',
      contentSourceUrl: 'https://www.gutenberg.org/ebooks/2852',
      rightsStatus: 'PUBLIC_DOMAIN'
    }
  });

  const spaces = [
    { name: 'Quiet Study Room', description: 'A small room for focused individual or group study.', capacity: 4, location: 'Library' },
    { name: 'Discussion Room', description: 'A bookable room for collaborative study sessions.', capacity: 8, location: 'Library' },
    { name: 'Main Reading Hall', description: 'Shared reading and study space.', capacity: 30, location: 'Library' },
  ];
  for (const space of spaces) {
    await prisma.space.upsert({
      where: { name: space.name },
      update: { description: space.description, capacity: space.capacity, location: space.location, isActive: true },
      create: space,
    });
  }

  console.log(`Seeded ${genres.length} genres, ${books.length} books, reader metadata, 2 users, 3 spaces and 3 reviews.`);
}
main().catch((error) => { console.error(error); process.exit(1); }).finally(async () => prisma.$disconnect());
