import { GutendexService } from '../catalog/gutendex.service';

describe('live public-domain catalogue provider', () => {
  const originalFetch = global.fetch;
  afterEach(() => { global.fetch = originalFetch; });

  it('maps a real catalogue response and only exposes conservative public-domain candidates', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        count: 2, next: null, previous: null,
        results: [
          { id: 1342, title: 'Pride and Prejudice', authors: [{ name: 'Austen, Jane', birth_year: 1775, death_year: 1817 }], subjects: ['Love stories'], copyright: false, formats: { 'text/html': 'https://www.gutenberg.org/ebooks/1342.html' }, download_count: 100 },
          { id: 9999, title: 'Unverified translation', authors: [{ name: 'Unknown, Author', death_year: null }], subjects: [], copyright: false, formats: {} },
        ],
      }),
    }) as unknown as typeof fetch;

    const result = await new GutendexService().search('pride', 1);
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      id: 'gutenberg-1342',
      title: 'Pride and Prejudice',
      author: 'Austen, Jane',
      publicDomainCandidate: true,
      source: 'Project Gutenberg via Gutendex',
    });
    expect(String((global.fetch as jest.Mock).mock.calls[0][0])).toContain('copyright=false');
  });

  it('fails clearly rather than inventing or returning sample books when the live source is unavailable', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('network unavailable')) as unknown as typeof fetch;
    await expect(new GutendexService().search('', 1)).rejects.toThrow('live public-domain book catalogue');
  });
});