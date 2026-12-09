import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FirebaseService } from '../firebase/firebase.service';
import { GutendexService } from '../catalog/gutendex.service';
import { BorrowStatus, ACTIVE_BORROW_STATUSES } from '../common/domain';
import { calculateFine } from './fine-calculator';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import { UpdateBorrowRequestDto } from './dto/update-borrow-request.dto';

@Injectable()
export class BorrowRequestsService {
  constructor(
    private readonly firebase: FirebaseService,
    private readonly catalog: GutendexService,
    private readonly config: ConfigService,
  ) {}

  async create(userId: string, dto: CreateBorrowRequestDto) {
    if (!userId) throw new BadRequestException('Authenticated user is invalid');
    const books = await Promise.all(dto.bookIds.map(async (id) => {
      const live = await this.catalog.findById(id).catch(() => null);
      if (live) return live;
      const local = await this.firebase.db.collection('books').doc(id).get();
      return local.exists ? { id: local.id, ...local.data(), publicDomainCandidate: false } : null;
    }));
    if (books.some((book) => !book)) throw new NotFoundException('One or more selected books could not be found in the live or librarian-managed catalogue');

    const db = this.firebase.db;
    const requests = db.collection('borrowRequests');
    const bookCollection = db.collection('books');
    const refs = dto.bookIds.map((id) => bookCollection.doc(id));
    const requestRefs = dto.bookIds.map(() => requests.doc());
    await db.runTransaction(async (tx) => {
      const bookSnapshots = await Promise.all(refs.map((ref) => tx.get(ref)));
      const [duplicateSnapshots, inventorySnapshots] = await Promise.all([
        Promise.all(dto.bookIds.map((bookId) =>
          tx.get(requests.where('userId', '==', userId).where('bookId', '==', bookId)
            .where('status', 'in', ACTIVE_BORROW_STATUSES).limit(1)))),
        Promise.all(dto.bookIds.map((bookId) =>
          tx.get(requests.where('bookId', '==', bookId).where('status', 'in', ACTIVE_BORROW_STATUSES)))),
      ]);
      if (duplicateSnapshots.some((snapshot) => !snapshot.empty)) {
        throw new BadRequestException('You already have an active request for one of these books.');
      }
      for (let index = 0; index < dto.bookIds.length; index++) {
        const book = books[index]!;
        if (!book.digitalAccess && inventorySnapshots[index].size >= Number(book.copies ?? 1)) {
          throw new BadRequestException('No copies of "' + book.title + '" are currently available.');
        }
        if (!bookSnapshots[index].exists) {
          tx.create(refs[index], {
            title: book.title, author: book.author, source: book.source, sourceId: book.sourceId,
            ebookUrl: book.ebookUrl, fullTextUrl: book.fullTextUrl, rightsStatus: book.rightsStatus,
            publicDomainCandidate: book.publicDomainCandidate, digitalAccess: book.digitalAccess ?? false,
            createdAt: new Date().toISOString(),
          });
        }
        tx.create(requestRefs[index], {
          userId, bookId: dto.bookIds[index], status: BorrowStatus.REQUESTED,
          requestedAt: new Date().toISOString(), dueDate: null, returnedAt: null, fineAmount: 0,
        });
      }
    });
    return Promise.all(requestRefs.map(async (ref, index) => ({
      id: ref.id, userId, bookId: dto.bookIds[index], book: books[index],
      status: BorrowStatus.REQUESTED, requestedAt: new Date().toISOString(),
    })));
  }

  async findAll() {
    const result = await this.firebase.db.collection('borrowRequests').orderBy('requestedAt', 'desc').get();
    return Promise.all(result.docs.map(async (doc) => {
      const data = doc.data();
      const [user, liveBook] = await Promise.all([
        this.firebase.db.collection('users').doc(data.userId).get(),
        this.catalog.findById(data.bookId).catch(() => null),
      ]);
      const member = user.data();
      const localBook = liveBook ? null : await this.firebase.db.collection('books').doc(data.bookId).get();
      const book = liveBook || (localBook?.exists ? { id: localBook.id, ...localBook.data() } : null);
      return { id: doc.id, ...data, user: member ? { id: user.id, name: member.name, email: member.email } : null, book };
    }));
  }

  async updateStatus(id: string, dto: UpdateBorrowRequestDto) {
    const ref = this.firebase.db.collection('borrowRequests').doc(id);
    await this.firebase.db.runTransaction(async (tx) => {
      const current = await tx.get(ref);
      if (!current.exists) throw new NotFoundException('Borrow request not found');
      const data = current.data()!;
      const update: Record<string, unknown> = { status: dto.status, updatedAt: new Date().toISOString() };
      if (dto.status === BorrowStatus.APPROVED || dto.status === BorrowStatus.BORROWED) {
        if (!data.dueDate) {
          const due = new Date();
          due.setUTCDate(due.getUTCDate() + 14);
          update.dueDate = due.toISOString();
        }
      }
      if (dto.status === BorrowStatus.RETURNED) {
        const returnedAt = dto.returnedAt ? new Date(dto.returnedAt) : new Date();
        if (Number.isNaN(returnedAt.getTime())) throw new BadRequestException('returnedAt must be a valid date');
        if (!data.dueDate) throw new BadRequestException('A due date must be set before return');
        const rate = Number(this.config.get<string>('BORROW_FINE_RATE_PER_DAY') ?? '50');
        if (!Number.isFinite(rate) || rate < 0) throw new BadRequestException('BORROW_FINE_RATE_PER_DAY must be non-negative');
        update.returnedAt = returnedAt.toISOString();
        update.fineAmount = calculateFine(new Date(data.dueDate), returnedAt, rate);
      }
      tx.update(ref, update);
    });
    const updated = await ref.get();
    return { id, ...updated.data() };
  }
}