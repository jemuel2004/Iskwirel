/* The example data behind "Look around first" on the welcome screen.
   Due dates are counted from today, so it never looks out of date. */
(function (Isk) {
  'use strict';

  Isk.sampleData = function (name) {
    const due = (days) => Isk.ymd(Isk.addDays(Isk.now(), days)), ago = (days) => Isk.addDays(Isk.now(), -days).getTime();
    /** Rows of cards; a text by itself is the topic of those that follow. */
    const cards = (prefix, rows) => {
      let topic = '';
      return rows.map((row, i) => {
        if (typeof row === 'string') { topic = row; return null; }
        const [term, meaning, streak = 0] = row;
        return { id: `${prefix}${i}`, term, meaning, streak, topic };
      }).filter(Boolean);
    };
    return {
      name,
      welcomed: true,
      sample: true,
      setupHidden: true,
      subjects: [
        { id: 'bio', name: 'Biology', color: 'leaf' },
        { id: 'math', name: 'Math', color: 'sky' },
        { id: 'hist', name: 'History', color: 'clay' },
        { id: 'eng', name: 'English', color: 'plum' },
        { id: 'pe', name: 'PE', color: 'lagoon' },
      ],
      classes: [
        { id: 'c1', subjectId: 'math', days: [1, 3, 5], start: '08:00', end: '09:30', room: 'Rm 204', teacher: 'Ms. Reyes' },
        { id: 'c2', subjectId: 'bio', days: [1, 3, 5], start: '10:00', end: '11:30', room: 'Lab 2', teacher: 'Mr. Santos' },
        { id: 'c3', subjectId: 'eng', days: [1, 3, 5], start: '13:00', end: '14:30', room: 'Rm 108', teacher: '' },
        { id: 'c4', subjectId: 'hist', days: [2, 4], start: '09:00', end: '10:30', room: 'Rm 301', teacher: 'Ms. Cruz' },
        { id: 'c5', subjectId: 'pe', days: [2, 4], start: '14:00', end: '16:00', room: 'Gym', teacher: '' },
        { id: 'c6', subjectId: 'math', days: [6], start: '09:00', end: '10:00', room: 'Online', teacher: 'Ms. Reyes' },
      ],
      todos: [
        { id: 't1', title: 'Biology quiz on cell parts', kind: 'quiz', subjectId: 'bio', due: due(2), time: '10:00', done: false },
        { id: 't2', title: 'Math worksheet 4', kind: 'assignment', subjectId: 'math', due: due(1), time: null, done: false },
        { id: 't3', title: 'History report outline', kind: 'project', subjectId: 'hist', due: due(5), time: null, done: false },
        { id: 't4', title: 'Buy intermediate pad', kind: 'task', subjectId: null, due: due(0), time: null, done: true },
      ],
      reviewers: [
        {
          id: 'r1', title: 'The cell and its parts', subjectId: 'bio', from: 'Lesson 3 - The Cell.pptx', updatedAt: ago(1),
          notes: [
            '# What a cell is', 'The cell is the smallest unit of life. Every living thing is made of one cell or of many, and every cell comes from another cell.',
            '# Parts of the cell', 'Each part of a cell has its own job, and the cell stays alive only when all of them work together. The cell membrane surrounds the cell and controls what enters and leaves it. The nucleus holds the DNA and directs what the cell does.',
            '# Plant and animal cells', 'Plant and animal cells share most of their parts, but a plant cell has two more. Its cell wall gives it a firm shape, and its chloroplasts make food from sunlight.',
            '# How cells divide', 'Mitosis is the division of one cell into two cells that are the same. The body needs it to grow and to replace cells that are worn out.',
          ].join('\n'),
          cards: cards('b', [
            'What a cell is',
            ['Cell', 'the smallest unit of life', 2],
            ['Types of cells', 'Prokaryotic; Eukaryotic'],
            ['Prokaryotic cell', 'has no nucleus'],
            ['Eukaryotic cell', 'keeps its DNA inside a nucleus'],
            'Parts of the cell',
            ['Nucleus', 'holds the DNA and directs what the cell does', 2],
            ['Cell membrane', 'controls what enters and leaves the cell', 3],
            ['Cytoplasm', 'a jelly-like fluid that fills the cell', 2],
            ['Mitochondria', 'release energy from food for the cell to use', 1],
            ['Ribosome', 'builds proteins', 2],
            ['Golgi apparatus', 'packs and ships proteins'],
            ['Vacuole', 'stores water, food and waste'],
            ['Lysosome', 'breaks down waste and worn-out cell parts'],
            'Plant and animal cells',
            ['Chloroplast', 'makes food from sunlight in plant cells', 1],
            ['Cell wall', 'gives plant cells a firm shape'],
            ['Plant cell', 'Cell wall: Present. Chloroplasts: Present. Vacuole: One, very large'],
            ['Animal cell', 'Cell wall: Absent. Chloroplasts: Absent. Vacuole: Several, small'],
            'How cells divide',
            ['Mitosis', 'the division of one cell into two cells that are the same'],
            ['Stages of mitosis', 'Prophase; Metaphase; Anaphase; Telophase'],
          ]),
        },
        {
          id: 'r2', title: 'Heroes and key dates', subjectId: 'hist', updatedAt: ago(3),
          notes: '# Heroes of the nation\nFilipinos fought for their freedom with the pen as well as with the sword. The novels of Jose Rizal opened the eyes of many, and the Katipunan turned that anger into a revolution.',
          cards: cards('h', [
            'Heroes of the nation',
            ['Lapulapu', 'led the defeat of Magellan at Mactan in 1521'],
            ['Jose Rizal', 'wrote Noli Me Tangere and El Filibusterismo', 2],
            ['Andres Bonifacio', 'helped found the Katipunan in 1892', 1],
            ['Melchora Aquino', 'cared for wounded Katipuneros and is known as Tandang Sora'],
            ['Apolinario Mabini', 'was called the Brains of the Revolution'],
            ['Emilio Aguinaldo', 'the first President of the Philippines', 1],
            'Key dates',
            ['1521', 'Battle of Mactan'],
            ['July 7, 1892', 'Founding of the Katipunan'],
            ['December 30, 1896', 'Execution of Jose Rizal'],
            ['June 12, 1898', 'Declaration of independence in Kawit, Cavite'],
            'The Philippines',
            ['Main island groups', 'Luzon; Visayas; Mindanao', 2],
          ]),
        },
      ],
      attempts: [
        { id: 'a1', from: 'reviewer', fromId: 'r1', title: 'The cell and its parts', got: 7, points: 10, at: ago(1) },
      ],
      days: { [due(-1)]: 10, [due(-2)]: 6 },
    };
  };
})(window.Isk = window.Isk || {});
