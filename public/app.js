(() => {
  'use strict';

  const PROJECTS = {
    fedex: {
      name: 'fedex',
      title: 'FedEx - International shipment form',
      techStack: ['TypeScript', 'Angular 11', 'RxJS', 'cypress', 'playwright', 'karma', 'Jenkins'],
      description:
        'At FedEx I’ve worked on making the international shipment platform mobile friendly and I’ve worked on implementing the healthcare clinical trials shipment form where medical equipment can be shipped. Tech stack included: Angular (version 11), RxJS, Ngx, Gitlab, Jenkins and custom internal tooling.',
      impressions: [
        {
          imageUrl: '/assets/images/projects/fedex/fedex-shipment-form.png',
          alt: 'FedEx - International shipment form'
        },
        {
          imageUrl: '/assets/images/projects/fedex/fedex-site-form.png',
          alt: 'FedEx - Clinical Trials site form'
        }
      ]
    },
    vattenfall: {
      name: 'vattenfall',
      title: 'Vattenfall - Mijn Vattenfall',
      techStack: ['TypeScript', 'Angular 8, 9 & 10', 'nx', 'Storybook', 'redux', 'RxJS', 'cypress', 'jest', 'Monorepo', 'AngularJS'],
      description:
        "At Vattenfall I've worked on the redesign from Nuon to Vattenfall. The redesign contained rebuilding the whole Mijn Vattenfall application from AngularJS to Angular and changing the look and feel from the old Nuon style to that of Vattenfall. I've contributed to an internal component library with generic components that could be used across the company for multiple applications.",
      url: 'https://www.vattenfall.nl/service/mijn-vattenfall',
      impressions: [
        {
          imageUrl: '/assets/images/projects/vattenfall/mijn-vattenfall-home.png',
          alt: 'Mijn Vattenfall - Home'
        },
        {
          imageUrl: '/assets/images/projects/vattenfall/mijn-vattenfall-login.png',
          alt: 'Mijn Vattenfall - Login'
        },
        {
          imageUrl: '/assets/images/projects/vattenfall/mijn-vattenfall-password-forgotten.png',
          alt: 'Mijn Vattenfall - Password forgotten'
        }
      ]
    },
    rabobank: {
      name: 'rabobank',
      title: 'Rabobank - Mobile banking app (investment module)',
      techStack: ['TypeScript', 'Angular 6', 'NodeJS', 'MongoDB', 'ramda', 'd3', 'lerna', 'Monorepo', 'AngularJS'],
      description:
        "At the Rabobank I've worked on the investment module/sub-application within the mobile banking application. At first the investment application was a seperate hybrid app in the app store. This was later merged into the general mobile banking app and while merging the application almost all features were rebuilt. Most definitely one of my favorite projects!",
      impressionVideo: 'https://www.youtube.com/embed/5lCqExOBUXg'
    },
    'growth-keeper': {
      name: 'growth-keeper',
      title: 'Growth keeper',
      techStack: ['Angular 4', 'MongoDB', 'Express', 'NodeJS', 'TypeScript'],
      description:
        'Growth keeper was a side project I did in the winter of 2017 when the "crypto" market bullrun was at its peak. It\'s goal was to track and give scores to tokens that moved up in the coinmarketcap ranking. Though it\'s not fully operational anymore, it\'s still a project I very much enjoyed doing. 😄',
      url: 'https://growth-keeper.herokuapp.com/'
    },
    tippiq: {
      name: 'tippiq',
      title: 'Tippiq',
      techStack: ['AngularJS', 'NodeJS', 'Express', 'PostgreSQL'],
      description:
        'At the Tippiq website you could see what was going on in your neighbourhood. The job was fullstack though I mainly worked on the frontend of the webapp. The frameworks used on the frontend were AngularJS in combination with Bootstrap. On the backend it was NodeJS with ExpressJS and the database ran on PostgreSQL.'
    }
  };

  const pageWrapper = document.querySelector('.container-wrapper');
  const modal = document.getElementById('project-modal');
  const modalTitle = document.getElementById('project-modal-title');
  const modalBody = document.getElementById('project-modal-body');

  if (!modal || !modalTitle || !modalBody) {
    return;
  }

  let lastFocusedElement = null;
  let activeCarousel = null;

  function createLabel(text) {
    const label = document.createElement('span');
    label.className = 'project-label';
    label.textContent = text;
    return label;
  }

  function createChevronIcon(direction) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'carousel-control-icon');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('aria-hidden', 'true');

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('fill', 'currentColor');
    path.setAttribute(
      'd',
      direction === 'prev'
        ? 'M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0z'
        : 'M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708z'
    );
    svg.appendChild(path);
    return svg;
  }

  function createCarousel(impressions) {
    let currentIndex = 0;

    const carousel = document.createElement('div');
    carousel.className = 'carousel';
    carousel.setAttribute('role', 'region');
    carousel.setAttribute('aria-roledescription', 'carousel');
    carousel.setAttribute('aria-label', 'Project impressions');

    const slidesContainer = document.createElement('div');
    slidesContainer.className = 'carousel-slides';

    const slides = impressions.map((impression, index) => {
      const slide = document.createElement('div');
      slide.className = index === 0 ? 'carousel-slide active' : 'carousel-slide';

      const img = document.createElement('img');
      img.src = impression.imageUrl;
      img.alt = impression.alt;
      slide.appendChild(img);

      slidesContainer.appendChild(slide);
      return slide;
    });

    carousel.appendChild(slidesContainer);

    const indicators = [];

    function showSlide(nextIndex) {
      const total = slides.length;
      currentIndex = ((nextIndex % total) + total) % total;

      slides.forEach((slide, i) => {
        slide.classList.toggle('active', i === currentIndex);
      });

      indicators.forEach((btn, i) => {
        btn.classList.toggle('active', i === currentIndex);
        btn.setAttribute('aria-current', i === currentIndex ? 'true' : 'false');
      });
    }

    if (impressions.length > 1) {
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'carousel-control carousel-control-prev';
      prevBtn.setAttribute('aria-label', 'Previous slide');
      prevBtn.appendChild(createChevronIcon('prev'));
      prevBtn.addEventListener('click', () => showSlide(currentIndex - 1));

      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'carousel-control carousel-control-next';
      nextBtn.setAttribute('aria-label', 'Next slide');
      nextBtn.appendChild(createChevronIcon('next'));
      nextBtn.addEventListener('click', () => showSlide(currentIndex + 1));

      const indicatorsList = document.createElement('div');
      indicatorsList.className = 'carousel-indicators';

      impressions.forEach((_, index) => {
        const indicator = document.createElement('button');
        indicator.type = 'button';
        indicator.className = index === 0 ? 'carousel-indicator active' : 'carousel-indicator';
        indicator.setAttribute('aria-label', `Slide ${index + 1}`);
        indicator.setAttribute('aria-current', index === 0 ? 'true' : 'false');
        indicator.addEventListener('click', () => showSlide(index));
        indicators.push(indicator);
        indicatorsList.appendChild(indicator);
      });

      carousel.appendChild(prevBtn);
      carousel.appendChild(nextBtn);
      carousel.appendChild(indicatorsList);
    }

    activeCarousel = {
      prev: () => showSlide(currentIndex - 1),
      next: () => showSlide(currentIndex + 1)
    };

    return carousel;
  }

  function renderProject(project) {
    modalTitle.textContent = project.title;
    modalBody.textContent = '';
    activeCarousel = null;

    if (project.techStack && project.techStack.length > 0) {
      modalBody.appendChild(createLabel('Tech stack:'));
      const heading = document.createElement('h5');
      heading.className = 'tech-stack';
      project.techStack.forEach((tech) => {
        const badge = document.createElement('span');
        badge.className = 'tech-badge';
        badge.textContent = tech;
        heading.appendChild(badge);
      });
      modalBody.appendChild(heading);
    }

    modalBody.appendChild(createLabel('Description:'));
    const desc = document.createElement('p');
    desc.textContent = project.description;
    modalBody.appendChild(desc);

    if (project.url) {
      modalBody.appendChild(createLabel('Website:'));
      const linkWrapper = document.createElement('p');
      const link = document.createElement('a');
      link.className = 'more-link';
      link.href = project.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = project.url;
      linkWrapper.appendChild(link);
      modalBody.appendChild(linkWrapper);
    }

    if (project.impressions && project.impressions.length > 0) {
      const impressionsWrapper = document.createElement('div');
      impressionsWrapper.className = 'mb-2';
      impressionsWrapper.appendChild(createLabel('Impressions:'));
      impressionsWrapper.appendChild(createCarousel(project.impressions));
      modalBody.appendChild(impressionsWrapper);
    }

    if (project.impressionVideo && project.impressionVideo.startsWith('https://www.youtube.com/embed/')) {
      modalBody.appendChild(createLabel('Impression:'));
      const ratio = document.createElement('div');
      ratio.className = 'ratio-16x9';

      const iframe = document.createElement('iframe');
      iframe.src = project.impressionVideo;
      iframe.title = 'Project impression video';
      iframe.loading = 'lazy';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      ratio.appendChild(iframe);
      modalBody.appendChild(ratio);
    }
  }

  function getProjectNameFromLocation() {
    const searchParams = new URLSearchParams(window.location.search);
    const fromSearch = searchParams.get('project');
    if (fromSearch) {
      return fromSearch;
    }

    // Backwards compatibility with legacy Angular hash URLs (#/?project=...)
    const hash = window.location.hash;
    const queryIndex = hash.indexOf('?');
    if (queryIndex !== -1) {
      return new URLSearchParams(hash.slice(queryIndex + 1)).get('project');
    }

    return null;
  }

  function openProject(projectName, updateHistory = true) {
    const project = Object.prototype.hasOwnProperty.call(PROJECTS, projectName)
      ? PROJECTS[projectName]
      : null;

    if (!project) {
      closeModal(updateHistory);
      return;
    }

    if (modal.hidden) {
      lastFocusedElement = document.activeElement;
    }

    renderProject(project);
    modal.hidden = false;
    document.body.classList.add('modal-open');
    if (pageWrapper instanceof HTMLElement) {
      pageWrapper.inert = true;
    }

    if (updateHistory) {
      const nextUrl = `?project=${encodeURIComponent(project.name)}`;
      if (window.location.search !== nextUrl || window.location.hash) {
        window.history.pushState({ project: project.name }, '', nextUrl);
      }
    }

    const closeBtn = modal.querySelector('.btn-close');
    if (closeBtn instanceof HTMLElement) {
      closeBtn.focus();
    }
  }

  function closeModal(updateHistory = true) {
    if (!modal.hidden) {
      modal.hidden = true;
      modalBody.textContent = '';
      activeCarousel = null;
      document.body.classList.remove('modal-open');
      if (pageWrapper instanceof HTMLElement) {
        pageWrapper.inert = false;
      }

      if (lastFocusedElement instanceof HTMLElement) {
        lastFocusedElement.focus();
      }
      lastFocusedElement = null;
    }

    if (updateHistory && (window.location.search || window.location.hash)) {
      window.history.pushState({}, '', window.location.pathname);
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const projectTrigger = target.closest('[data-project]');
    if (projectTrigger instanceof HTMLElement) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
      openProject(projectTrigger.dataset.project, true);
      return;
    }

    if (target.closest('[data-modal-close]')) {
      event.preventDefault();
      closeModal(true);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (modal.hidden) {
      return;
    }

    if (event.key === 'Escape') {
      closeModal(true);
    } else if (event.key === 'ArrowLeft' && activeCarousel) {
      activeCarousel.prev();
    } else if (event.key === 'ArrowRight' && activeCarousel) {
      activeCarousel.next();
    }
  });

  window.addEventListener('popstate', () => {
    const projectName = getProjectNameFromLocation();
    if (projectName) {
      openProject(projectName, false);
    } else {
      closeModal(false);
    }
  });

  window.addEventListener('hashchange', () => {
    const projectName = getProjectNameFromLocation();
    if (projectName) {
      openProject(projectName, false);
    } else {
      closeModal(false);
    }
  });

  const initialProject = getProjectNameFromLocation();
  if (initialProject) {
    openProject(initialProject, false);
  }
})();
