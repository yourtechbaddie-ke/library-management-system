# Public-domain book research and rights notes

## Purpose

This project uses a live catalogue from Project Gutenberg through the community-maintained Gutendex API. The application does not seed, invent, download, or rehost a demonstration book catalogue. Search results are fetched at runtime and the reader is linked to the official Project Gutenberg ebook landing page.

## Real published works to start with

These are real published books currently listed in Project Gutenberg's catalogue. Project Gutenberg marks the linked ebooks as public domain in the United States. The author death years also fall well before the 50-year post-mortem term in section 23(2) of Kenya's Copyright Act, subject to any separate rights in a particular edition, translation, illustrations or other contributions.

| Published work | Author | Original publication | Author died | Project Gutenberg |
|---|---|---:|---:|---|
| Pride and Prejudice | Jane Austen | 1813 | 1817 | https://www.gutenberg.org/ebooks/1342 |
| Frankenstein; or, The Modern Prometheus | Mary Wollstonecraft Shelley | 1818 | 1851 | https://www.gutenberg.org/ebooks/84 |
| Alice's Adventures in Wonderland | Lewis Carroll | 1865 | 1898 | https://www.gutenberg.org/ebooks/11 |
| The Adventures of Sherlock Holmes | Arthur Conan Doyle | 1892 | 1930 | https://www.gutenberg.org/ebooks/1661 |

## Rights-screening rule used by the application

The live catalogue asks Gutendex for records with `copyright=false`, meaning Project Gutenberg's US public-domain classification. The application applies an additional conservative screen: every named author must have a known death year no later than 1975. The app then labels the record **Public-domain candidate**, not guaranteed copyright-free.

Kenya's Copyright Act section 23(2) gives literary works a term of 50 years after the end of the year in which the author dies. Section 23(4) addresses joint authorship by reference to the last surviving author. This means the single-author death-year rule cannot conclusively clear anonymous works, joint works, translators, editors, illustrations, modern introductions, or other edition-specific contributions.

Project Gutenberg itself states that readers outside the United States must check the law of their own country before using an ebook. Therefore:
- the app links to Project Gutenberg's official book page;
- it does not copy or host book files, cover images, illustrations or Project Gutenberg edition material;
- it does not describe every result as unconditionally free for commercial redistribution;
- users must verify the rights for the exact text/edition before reproducing or redistributing it.

## Sources

- Kenya Copyright Act, section 23: https://new.kenyalaw.org/akn/ke/act/2001/12/eng%402019-10-02/source.pdf#page=17
- Project Gutenberg, Pride and Prejudice: https://www.gutenberg.org/ebooks/1342
- Project Gutenberg, Frankenstein: https://www.gutenberg.org/ebooks/84
- Project Gutenberg, Alice's Adventures in Wonderland: https://www.gutenberg.org/ebooks/11
- Project Gutenberg, The Adventures of Sherlock Holmes: https://www.gutenberg.org/ebooks/1661
- Gutendex API documentation: https://github.com/garethbjohnson/gutendex

This document is a technical rights-screening record, not legal advice.
