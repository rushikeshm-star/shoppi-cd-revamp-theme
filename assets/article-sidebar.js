/**
 * Builds a table of contents from article headings and highlights the active item on scroll.
 */
if (!customElements.get('article-toc')) {
  class ArticleToc extends HTMLElement {
    connectedCallback() {
      this.contentEl = document.querySelector(this.dataset.contentSelector || '.article__content');
      this.listEl = this.querySelector('[data-toc-list]');
      this.listStyle = this.dataset.listStyle || 'number';
      this.headingSelector = 'h2, h3';

      if (!this.contentEl || !this.listEl) return;

      this.build();
      if (this.items.length === 0) {
        this.closest('.article-sidebar__block')?.classList.add('hidden');
        return;
      }

      this.listEl.closest('.article-sidebar__block')?.classList.remove('hidden');
      this.bindScrollSpy();
    }

    build() {
      const headings = [...this.contentEl.querySelectorAll(this.headingSelector)];
      this.items = [];

      headings.forEach((heading, index) => {
        if (!heading.id) {
          const slug = heading.textContent
            .trim()
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .replace(/\s+/g, '-');
          heading.id = slug ? `${slug}-${index + 1}` : `section-${index + 1}`;
        }

        const item = document.createElement('li');
        item.className = `article-toc__item article-toc__item--${heading.tagName.toLowerCase()}`;

        const link = document.createElement('a');
        link.className = 'article-toc__link';
        link.href = `#${heading.id}`;
        link.textContent = heading.textContent.trim();
        link.addEventListener('click', (evt) => {
          evt.preventDefault();
          heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
          history.replaceState(null, '', `#${heading.id}`);
        });

        item.appendChild(link);
        this.listEl.appendChild(item);
        this.items.push({ heading, link, item });
      });

      this.listEl.classList.add(`article-toc__list--${this.listStyle}`);
    }

    bindScrollSpy() {
      const headerOffset = Number.parseInt(
        getComputedStyle(document.documentElement).getPropertyValue('--header-height').replace('px', ''),
        10
      ) || 0;

      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              this.setActive(entry.target.id);
            }
          });
        },
        {
          rootMargin: `-${headerOffset + 32}px 0px -60% 0px`,
          threshold: 0
        }
      );

      this.items.forEach(({ heading }) => observer.observe(heading));
    }

    setActive(id) {
      this.items.forEach(({ link, item }) => {
        const isActive = link.getAttribute('href') === `#${id}`;
        item.classList.toggle('is-active', isActive);
        link.classList.toggle('is-active', isActive);
      });
    }
  }

  customElements.define('article-toc', ArticleToc);
}
