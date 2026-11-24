export const studies = [
  {
    world: 'lens', file: 'camera', name: 'Camera', title: 'The moving lens',
    description: 'A focus-and-zoom mechanism for long exposures.',
    alt: 'Studio rendering of a machined silver and graphite camera with a telescoping lens.',
    link: '/work/icm-buddy/', action: 'Discover ICM Buddy',
  },
  {
    world: 'circuit', file: 'chip', name: 'Chip', title: 'Inside the package',
    description: 'An exploded study of a silicon die and its substrate.',
    alt: 'A silicon die with fine metal routing on a green chip substrate.',
    link: '#experience', action: 'Explore my work at AMD',
  },
  {
    world: 'book', file: 'novel', name: 'Novel', title: 'The Ledger of Ash',
    description: 'A dark fantasy about a girl who can shift the weight of the world.',
    alt: 'A clothbound edition of The Ledger of Ash with the original illustrated cover.',
    link: '/novel/the-ledger-of-ash/', action: 'Read the novel',
  },
] as const;

export type StudyWorld = typeof studies[number]['world'];
export const studyPath = '/showcase-assets/studies/';
