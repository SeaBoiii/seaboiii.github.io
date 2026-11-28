export const studies = [
  {
    world: 'lens', file: 'camera', name: 'Camera', title: 'The moving lens',
    description: 'A focus-and-zoom mechanism for long exposures.',
    alt: 'A silver rangefinder body, a knurled lens barrel and a teal glass element aligned along the optical axis.',
    assembly: 'Optical assembly', parts: 'Body / Barrel / Glass', control: 'Extend the lens', fallback: 'icm-buddy',
    link: '/work/icm-buddy/', action: 'Discover ICM Buddy',
  },
  {
    world: 'circuit', file: 'chip', name: 'Chip', title: 'Inside the package',
    description: 'An exploded study of a silicon die and its substrate.',
    alt: 'An illustrative processor package with separate substrate, silicon dies and metal heat spreader.',
    assembly: 'Package assembly', parts: 'Substrate / Die / Lid', control: 'Lift the chip lid', fallback: 'chip-challenge',
    link: '#experience', action: 'Explore my work at AMD',
  },
  {
    world: 'book', file: 'novel', name: 'Novel', title: 'The Ledger of Ash',
    description: 'A dark fantasy about a girl who can shift the weight of the world.',
    alt: 'A burgundy concept binding of The Ledger of Ash with gilt scales, a loose leaf and a cream page block.',
    assembly: 'Book binding', parts: 'Text block / Leaf / Board', control: 'Open the cover', fallback: 'novels-library',
    link: '/novel/the-ledger-of-ash/', action: 'Read the novel',
  },
] as const;

export type StudyWorld = typeof studies[number]['world'];
export const studyPath = '/showcase-assets/assemblies/';
