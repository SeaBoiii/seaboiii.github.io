import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export interface ContentLink {
  label: string;
  href: string;
}

export interface ProjectSection {
  heading: string;
  body: string[];
}

export interface Project {
  slug: string;
  title: string;
  category: string;
  summary: string;
  year: string;
  image: string;
  alt: string;
  logo: string;
  role: string;
  scope: string;
  stack: string[];
  contribution: string;
  outcome: string;
  links: ContentLink[];
  sections: ProjectSection[];
}

export interface Book {
  slug: string;
  title: string;
  genre: string;
  opening: string;
  href: string;
  firstChapter: string;
  image: string;
}

export const profile = {
  name: 'Aleem Siddique',
  email: 'seaboiiigamer@gmail.com',
  github: 'https://github.com/SeaBoiii',
  linkedin: 'https://www.linkedin.com/in/a1e3m/',
  about: 'My curiosity started with a Minecraft server in 2013. Writing plugins became a way to build something people could actually use. Today, that same instinct takes me from semiconductor product development to camera mechanisms, browser AI, and fictional worlds. I enjoy understanding the constraints, trying the difficult idea, and making the result clear to someone else.',
  qualification: 'B.Eng. in Computer Engineering, Nanyang Technological University. Specialisations in Artificial Intelligence and Cyber Security.',
};

export const career = {
  company: 'AMD',
  role: 'Product Development Engineer',
  dates: '2022–present',
  summary: 'My team brings semi-custom processors into production for game consoles and handheld devices.',
  quality: 'I developed machine-learning methods that helped my team improve silicon quality while maintaining manufacturing yield and keeping test time steady.',
  products: ['Xbox', 'Steam Deck', 'PlayStation 5', 'PlayStation 5 Pro'],
  recognition: {
    year: '2024',
    title: '2nd place',
    event: 'Asia Technological Showcase',
  },
};

export const projects: Project[] = [
  {
    slug: 'icm-buddy',
    title: 'ICM Buddy',
    category: 'Hardware and photography',
    summary: 'A camera attachment that turns the focus and zoom rings with motors during a long exposure, so a photographer can repeat a movement exactly.',
    year: '2022',
    image: '/showcase-assets/media/icm-prototype.webp',
    alt: 'The ICM Buddy prototype attached to a DSLR, with stepper motors controlling the lens rings',
    logo: '/showcase-assets/logos/icm-buddy.webp',
    role: 'Hardware, firmware and interaction design',
    scope: 'University final-year project',
    stack: ['C++', 'Arduino Nano', 'AccelStepper', 'TFT / EEPROM', 'Electronics'],
    contribution: 'I designed and built the hardware and firmware, including lens calibration, movement sequences and the on-device controls.',
    outcome: 'ICM Buddy moves the focus and zoom rings during a long exposure so a photographer can repeat the same movement.',
    links: [
      { label: 'View source', href: 'https://github.com/SeaBoiii/FYP' },
      { label: 'Read project report', href: 'https://github.com/SeaBoiii/FYP/blob/main/.documents/ICM_Buddy_Final_Report.pdf' },
      { label: 'Watch original demo', href: 'https://www.youtube.com/watch?v=y02GOHybE4I' },
    ],
    sections: [
      {
        heading: 'Giving a creative gesture a repeatable mechanism.',
        body: [
          'Moving a camera lens during a long exposure can turn a familiar scene into trails, rings and tunnels of light. The gesture is expressive, but repeating the same focus and zoom motion by hand is difficult. ICM Buddy was my final-year project at NTU: a way to give photographers deliberate control over that movement.',
          'I started with little camera knowledge and learned the photographic problem alongside the electronics. The aim was to help both experienced and new photographers explore long exposures through preset movements and custom sequences.',
        ],
      },
      {
        heading: 'From motors to a usable photographic tool.',
        body: [
          'Two stepper motors drive the focus and zoom rings. An Arduino Nano coordinates their movements with shutter timing, while a small TFT display and joystick provide controls on the device itself. Calibration establishes the permitted lens travel before a sequence starts.',
          'My contribution connected the mechanism, circuit and firmware into a working prototype. Stored calibration and selectable patterns made it usable without a connected computer; the project documentation also includes the schematic and PCB design.',
        ],
      },
      {
        heading: 'The constraint was inside the controller.',
        body: [
          'The ATmega microcontroller has limited program space and memory. Calibration, motor control, menus and custom movements all had to fit in that budget. I worked through the firmware to reduce its footprint while retaining the behaviour that made the device useful.',
          'That constraint shaped the project as much as the physical mechanism did. A successful motion was only part of the problem: the controls also had to make setup understandable and protect the lens from movement beyond its calibrated range.',
        ],
      },
      {
        heading: 'The result is visible in the photographs.',
        body: [
          'The completed prototype produced documented long-exposure images using focus, zoom and combined movements. The report shows the setup and photographic results, including Singapore architecture transformed through controlled lens movement.',
          'This project taught me to treat firmware, hardware and the person operating them as one system. It remains a useful example of how a strict engineering constraint can create room for artistic exploration.',
        ],
      },
    ],
  },
  {
    slug: 'ai-rover',
    title: 'AI Rover Challenge',
    category: 'Robotics simulator',
    summary: 'A browser simulator where students give a rover sensors, rules and a small classifier, then watch which rule made it move, turn or stop.',
    year: '2026',
    image: '/showcase-assets/media/rover.webp',
    alt: 'AI Rover Challenge mission simulator with a rover map, telemetry and ordered control rules',
    logo: '/showcase-assets/logos/ai-rover.webp',
    role: 'Simulation, learning tools and interfaces',
    scope: 'Independent STEM learning project',
    stack: ['React', 'TypeScript', 'Phaser', 'Zustand', 'Vitest / Playwright'],
    contribution: 'I built the simulator, the five missions, and the tools for choosing components, teaching the classifier and writing rules.',
    outcome: 'Students can step through five browser missions and see which rule made their rover move, turn or stop.',
    links: [
      { label: 'Try the challenge', href: 'https://seaboiii.github.io/amd_robotics/' },
      { label: 'View source', href: 'https://github.com/SeaBoiii/amd_robotics' },
    ],
    sections: [
      {
        heading: 'Robotics begins with cause and effect.',
        body: [
          'AI Rover Challenge gives secondary-school learners a way to explore robotics without physical robots, accounts or cloud services. They choose components, train a small classifier, write ordered control rules and run missions in a Singapore-inspired environment.',
          'The learning journey follows the full loop: sense, analyse, decide, move, test and improve. Five missions introduce these ideas progressively, from movement and obstacle avoidance to AI-assisted control and a rescue challenge.',
        ],
      },
      {
        heading: 'Build it, run it, understand it.',
        body: [
          'Component choices involve a budget and practical trade-offs. The AI lab exposes class balance and a confusion matrix. The programming lab turns an ordered IF/THEN list into readable pseudocode, while the simulator shows telemetry, sensor readings and a decision log.',
          'My contribution brings those stages into one learning system. Learners can step through a run, rewind it and compare a changed design. Mission reports explain the outcome, and an engineering notebook keeps design decisions and reflections together.',
        ],
      },
      {
        heading: 'The simulation has to stand on its own.',
        body: [
          'Simulation and rendering are separate layers. The same behaviour can be examined through the graphical scene or an accessible text grid when WebGL is unavailable. This makes the important engineering concepts usable on more of the machines a classroom may have.',
          'The scoring model values completion, reliability, energy, safety and responsible AI alongside speed. Physical hardware integration is future adapter work; the current public project is a virtual simulator.',
        ],
      },
      {
        heading: 'A learning environment that explains its decisions.',
        body: [
          'The public project includes the simulator, five missions, local progress storage, developer documentation and guides for students and educators. Its test suite covers simulation behaviour, scoring, rules and the workshop journey.',
          'This is an independent public project with AMD-themed educational content. Compute comparisons in its technology corner are illustrative teaching material, rather than measurements of AMD products.',
        ],
      },
    ],
  },
  {
    slug: 'train-a-tiny-ai',
    title: 'Train a Tiny AI',
    category: 'Machine learning in the browser',
    summary: 'A hands-on lesson where visitors draw a few examples, label them, and test what the model learned. Once installed, it runs without a connection.',
    year: '2026',
    image: '/showcase-assets/media/tiny-ai.webp',
    alt: 'Train a Tiny AI interface with a drawing canvas, labelled examples and live prediction controls',
    logo: '/showcase-assets/logos/train-a-tiny-ai.webp',
    role: 'Interactive workflow and local inference',
    scope: 'Independent STEM learning project',
    stack: ['React', 'TypeScript', 'ONNX Runtime Web', 'WebNN / WebGPU', 'Python'],
    contribution: 'I built the drawing, teaching and prediction flow, integrated the ONNX model, and packaged the model and runtime so nothing depends on a server.',
    outcome: 'Learners can train a classifier in their browser, test a new example and see which class it predicts.',
    links: [{ label: 'View source', href: 'https://github.com/SeaBoiii/amd_trainatinyai' }],
    sections: [
      {
        heading: 'Let people teach the model themselves.',
        body: [
          'Machine learning is easier to understand when a learner can change the examples and see the effect. I built Train a Tiny AI for a STEM-booth setting, where visitors draw shapes or symbols, label their examples and test new drawings.',
          'The app is designed to run offline after a one-time installation. That makes the lesson practical in a booth setting and keeps its central interaction independent of a cloud service.',
        ],
      },
      {
        heading: 'Two pathways, two different lessons.',
        body: [
          'The teachable pathway uses a small nearest-neighbour classifier built from the visitor’s drawings. A separate pretrained ONNX Shape Sorter recognises circles, triangles, squares and stars. The first makes training tangible; the second introduces how an existing model can run on available hardware.',
          'My work connects the canvas, examples and predictions into a clear learning flow. I also integrated ONNX Runtime Web and the locally packaged model and runtime files, so inference does not require a CDN.',
        ],
      },
      {
        heading: 'Detect capability, then use it.',
        body: [
          'Accelerator availability depends on the browser, hardware and runtime. The application attempts available WebNN and WebGPU backends, verifies a usable session, and falls back to the CPU when acceleration cannot run.',
          'The active backend is shown in the interface. The model running on an accelerator is the pretrained Shape Sorter; the visitor-trained classifier is a separate pathway. Making that distinction explicit keeps the demonstration understandable.',
        ],
      },
      {
        heading: 'A small interface for a big idea.',
        body: [
          'The result is a local drawing-and-prediction experience with a reproducible offline setup and a Python tool for regenerating the shape model. Learners can compare examples and predictions rather than simply watching a prepared animation.',
          'This is an independent public learning project with an AMD theme. It illustrates machine-learning concepts and browser inference; it is separate from my semiconductor product development work.',
        ],
      },
    ],
  },
  {
    slug: 'crosswinds-in-sapa',
    title: 'Crosswinds in Sapa',
    category: 'Interactive fiction',
    summary: 'A visual novel about an engineer, five relationships and one decision. It remembers every choice, and the ending depends on all of them.',
    year: 'Ongoing',
    image: '/showcase-assets/media/crosswinds-prologue.webp',
    alt: 'Original Crosswinds prologue artwork depicting five relationships and the mountains of Sapa',
    logo: '/showcase-assets/logos/crosswinds-in-sapa.webp',
    role: 'Narrative experience, game engine and authoring tools',
    scope: 'Independent interactive fiction',
    stack: ['JavaScript', 'HTML / CSS', 'JSON', 'Python', 'GitHub Pages'],
    contribution: 'I built the story player that tracks relationships across branching scenes, and a node-based editor for writing and testing them.',
    outcome: 'The story tracks decisions across five relationships and uses their accumulated effects to choose an ending.',
    links: [
      { label: 'Play the story', href: 'https://seaboiii.github.io/visual_novel/' },
      { label: 'View source', href: 'https://github.com/SeaBoiii/visual_novel' },
    ],
    sections: [
      {
        heading: 'Choices that leave an afterimage.',
        body: [
          'Crosswinds in Sapa follows a Singaporean engineer facing a personal decision through five relationships. The story moves through work, friendship, travel and memory. Choices affect affection, trust and tension, so an ending depends on the accumulated journey.',
          'I wanted the interaction to carry part of the storytelling. A choice should do more than lead to the next paragraph: its effect can stay with a relationship and change what becomes possible later.',
        ],
      },
      {
        heading: 'Narrative structure becomes a small engine.',
        body: [
          'Scenes, choices and their effects are represented as structured data. The player updates relationship state, follows scene links and evaluates ending conditions. Local save slots, a story log and a back control make it possible to explore more than one route.',
          'My contribution brings the narrative and the browser system together. The engine supports condition-based endings instead of reducing every path to a single last decision.',
        ],
      },
      {
        heading: 'Build tools for the person writing the story.',
        body: [
          'A visual node graph makes the scene structure visible, with pan and zoom for exploring the branches. Scene editing, ending-rule controls and a live preview provide a way to revise both the words and their behaviour.',
          'JSON import and export keep the story portable. A local Python development server supports the editor’s file operations, while the published player remains a self-contained static website.',
        ],
      },
      {
        heading: 'Writing and software share the same space.',
        body: [
          'The public project includes a playable story and its authoring tools. It demonstrates how I think about state, navigation and content when the interface is itself part of the creative work.',
          'It sits alongside the novel library as a different form of writing: one invites a reader to follow a story, while the other invites them to participate in its direction.',
        ],
      },
    ],
  },
];

/** The library belongs to the fiction chapter; its case study keeps its own page. */
export const library: Project =
  {
    slug: 'novels-library',
    title: 'Novels Library',
    category: 'Writing and publishing',
    summary: 'The website that publishes my fiction: a searchable catalogue and a reader that remembers your page.',
    year: 'Ongoing',
    image: '/showcase-assets/media/novels-archive.webp',
    alt: 'The current dark novel library with its three-dimensional collection of Aleem’s actual book covers',
    logo: '/showcase-assets/logos/novels-library.webp',
    role: 'Writing, content workflow and reader development',
    scope: 'Independent publishing project',
    stack: ['Next.js', 'TypeScript', 'Markdown', 'Python', 'Static export'],
    contribution: 'I write the stories, and I built the publishing workflow, the library and the chapter reader around them.',
    outcome: 'Readers can find a story by genre, choose an ending where available and pick up at their saved place.',
    links: [
      { label: 'Find a story', href: '/novel/' },
      { label: 'View reader source', href: 'https://github.com/SeaBoiii/seaboiii.github.io/tree/main/web' },
    ],
    sections: [
      {
        heading: 'Make room for the story.',
        body: [
          'Writing is another way I explore how people make choices and how systems shape their lives. The library brings contemporary romance, speculative thrillers and fantasy into one place, while giving each story its own cover, description and chapter index.',
          'As the collection grew, the publishing problem became a software problem too: how to organise chapters consistently, help readers choose a story and preserve a comfortable place to read.',
        ],
      },
      {
        heading: 'A content workflow with a clear source of truth.',
        body: [
          'Stories and chapter metadata live in Markdown. The reader builds static pages from that source, with titles, genres, series relationships and chapter ordering carried into the library. Python utilities support authoring and image preparation.',
          'My contribution combines the writing with the tools around it. Keeping the source separate from its presentation lets the library grow without manually rebuilding each chapter’s navigation.',
        ],
      },
      {
        heading: 'Discovery outside. Focus inside.',
        body: [
          'The library supports text search, genre and status filters, series grouping and sorting. Inside a chapter, readers have font and layout settings, a theme choice, a table of contents and keyboard navigation.',
          'Progress and bookmarks are stored locally, so readers can return to a chapter on the same browser. Stories with branching epilogues present a choice of endings and a way to visit the alternatives.',
        ],
      },
      {
        heading: 'An ongoing publishing practice.',
        body: [
          'The result is a growing library with a dedicated reader, rather than a collection of disconnected files. The portfolio presents a few starting points; the full library holds the broader collection.',
          'The work shows a different side of the same engineering instinct: understand the content, give it a reliable structure and let the person using it concentrate on what matters.',
        ],
      },
    ],
  };

/** Everything with a page under /work/. */
export const caseStudies: Project[] = [...projects, library];

const bookSelections = [
  { slug: 'the-ledger-of-ash', title: 'The Ledger of Ash', genre: 'Dark fantasy' },
  { slug: 'second-skin', title: 'Second Skin', genre: 'Speculative thriller' },
  { slug: 'crossroads-of-the-heart', title: 'Crossroads of the Heart', genre: 'Contemporary romance' },
];

// Read the same Markdown metadata as the reader at build time. Never ship Node
// filesystem access in an interactive island.
const novelRoot = [path.resolve(process.cwd(), '../novel'), path.resolve(process.cwd(), 'novel')]
  .find((candidate) => fs.existsSync(candidate));

function readBookMetadata(filename: string | undefined): Record<string, unknown> {
  if (!filename || !fs.existsSync(filename)) return {};
  const source = fs.readFileSync(filename, 'utf8');
  const frontmatter = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!frontmatter) return {};
  const data: unknown = parse(frontmatter[1], { schema: 'core' });
  return data !== null && typeof data === 'object' && !Array.isArray(data)
    ? data as Record<string, unknown>
    : {};
}

/** The novel's own first lines, so the sample can never drift from the text. */
function readOpening(filename: string | undefined): string {
  if (!filename || !fs.existsSync(filename)) return '';
  const body = fs.readFileSync(filename, 'utf8').replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n/, '');
  const paragraph = body.split(/\r?\n\s*\r?\n/).map(text => text.trim()).find(text => text && !/^[#*_-]/.test(text)) ?? '';
  const prose = paragraph.replace(/\s+/g, ' ').replace(/\s*--\s*/g, '—').replace(/[*_]/g, '').replace(/'/g, '’');
  const sentences = prose.match(/[^.!?]+[.!?]+[”"]?\s*/g) ?? [prose];
  let opening = '';
  for (const sentence of sentences) {
    if (opening && opening.length + sentence.length > 260) break;
    opening += sentence;
  }
  return opening.trim();
}

export const books: Book[] = bookSelections.map((selection) => {
  const directory = novelRoot ? path.join(novelRoot, selection.slug) : undefined;
  const metadata = readBookMetadata(directory && path.join(directory, 'index.md'));
  const title = typeof metadata.Title === 'string' ? metadata.Title.trim() || selection.title : selection.title;
  return {
    ...selection,
    title,
    opening: readOpening(directory && path.join(directory, 'Chapter1.md')),
    href: `/novel/${selection.slug}/`,
    firstChapter: `/novel/${selection.slug}/Chapter1/`,
    image: `/images/${selection.slug}-cover-640.webp`,
  };
});

const novelSlugs = novelRoot
  ? fs.readdirSync(novelRoot, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && fs.existsSync(path.join(novelRoot, entry.name, 'index.md')))
      .map(entry => entry.name)
  : [];
export const novelCount = novelSlugs.length;

/** Covers for the wall in the fiction chapter, spread so neighbours differ. */
const imageRoot = novelRoot ? path.resolve(novelRoot, '../images') : '';
const covers = novelSlugs.filter(slug => fs.existsSync(path.join(imageRoot, `${slug}-cover-320.webp`)));
export const coverRows = [0, 1, 2].map(row => covers
  .filter((_, index) => index % 3 === row)
  .map(slug => `/images/${slug}-cover-320.webp`));
