import {
  fetchOpenLibraryPublicDomainBatch,
  mapOpenLibraryDocToInventory,
  OpenLibraryDoc,
  runOpenLibraryFirestoreIngestion,
} from './open-library-ingestion.service';

function makeDocs(prefix: string, count: number): OpenLibraryDoc[] {
  return Array.from({ length: count }, (_, idx) => ({
    key: `/works/${prefix}${idx + 1}W`,
    title: `Classic Volume ${prefix} #${idx + 1}`,
    author_name: [`Author ${idx + 1}`],
    first_publish_year: 1850 + (idx % 60),
    subject: ['Classic Literature', 'Fiction'],
    language: ['eng'],
    cover_i: 1000 + idx,
    edition_count: 50 - (idx % 10),
    public_scan_b: true,
  }));
}

describe('Open Library public-domain Firestore ingestion service', () => {
  it('maps eligible pre-1928 public-scan Open Library records and rejects non-public scans', () => {
    const accepted = mapOpenLibraryDocToInventory({
      key: '/works/OL66554W',
      title: 'Pride and Prejudice',
      author_name: ['Jane Austen'],
      first_publish_year: 1813,
      subject: ['Accessible book', 'Fiction', 'Courtship'],
      language: ['eng'],
      cover_i: 12345,
      edition_count: 2500,
      public_scan_b: true,
    });
    expect(accepted).toMatchObject({
      id: 'ol-OL66554W',
      title: 'Pride and Prejudice',
      author: 'Jane Austen',
      publishedYear: 1813,
      genreName: 'Fiction',
      publicDomainCandidate: true,
      source: 'Open Library Ingestion',
    });

    expect(
      mapOpenLibraryDocToInventory({
        key: '/works/OL999W',
        title: 'Restricted Work',
        author_name: ['Author'],
        public_scan_b: false,
      }),
    ).toBeNull();
  });

  it('fetches and ingests at least 50 live copyright-free books across pages with idempotent deduplication', async () => {
    const page1 = makeDocs('P1_', 35);
    const page2 = makeDocs('P2_', 35);
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ numFound: 170, docs: page1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ numFound: 170, docs: page2 }),
      });

    const writes: Array<{ id: string; data: Record<string, unknown> }> = [];
    const batchCommit = jest.fn(async () => undefined);
    const db: any = {
      collection: jest.fn(() => ({
        select: jest.fn(() => ({
          get: jest.fn(async () => ({
            docs: [{ id: 'ol-P1_1W' }, { id: 'ol-P1_2W' }],
          })),
        })),
        doc: jest.fn((id: string) => ({ id })),
      })),
      batch: jest.fn(() => ({
        set: jest.fn((ref: { id: string }, data: Record<string, unknown>) =>
          writes.push({ id: ref.id, data }),
        ),
        commit: batchCommit,
      })),
    };

    const result = await runOpenLibraryFirestoreIngestion(db, {
      targetCount: 55,
      copies: 3,
      createdBy: 'librarian-uid',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.fetched).toBe(55);
    expect(result.skipped).toBe(2);
    expect(result.created).toBe(53);
    expect(writes).toHaveLength(53);
    expect(writes[0].data).toMatchObject({
      copies: 3,
      availableCopies: 3,
      publicDomainCandidate: true,
      source: 'Open Library Ingestion',
      createdBy: 'librarian-uid',
    });
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });

  it('throws cleanly without seeded fallback when Open Library fails', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
    });

    await expect(
      fetchOpenLibraryPublicDomainBatch({
        targetCount: 50,
        fetchImpl: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toThrow('Open Library returned HTTP 503.');
  });
});
