export const tours = [
  {
    id: 'labs', title: 'Labs',
    stops: [
      { id: 'scikit-learn-in-rust', prompt: 'Open the K-means notebook. Add a fourth shuttle stop. Do the riders save as much walking as they did with the third?' },
      { id: 'tabrivet-rust-tabular-deep-learning', prompt: 'Find “What if 8 rings becomes 80?” Switch between the original and altered labels. Which loss gives the smaller error each time?' },
      { id: 'CircuitBench', prompt: 'Run the first circuit and hold the pushbutton. Watch the input on D2 and the output on D8 as the LED lights up.' },
      { id: 'spectralab-3d-oscilloscope', prompt: 'Open the phase cancellation lab. Turn B Phase until the green sum goes flat, then try 442 Hz and count the pulses.' },
      { id: 'riftbound', prompt: 'Explore Emerald Frontier. Cross the river in the Skipper, then try swimming across in a new game. Listen for the difference in the radio reply.' },
    ],
  },
  {
    id: 'agents', title: 'AI agents',
    stops: [
      { id: 'agents.md', prompt: 'Start with the instructions. Choose a coding assistant and find out which files it reads before a task.' },
      { id: 'ailoop', prompt: 'Try a run in the simulated terminal. Pause the loop, check its status and resume it.' },
      { id: 'coding-agent-observability', prompt: 'Follow a failed run through its trace. Compare the time spent on a model call with the time spent checking the result.' },
    ],
  },
  {
    id: 'languages', title: 'Languages',
    stops: [
      { id: 'learn-spanish-immersion', prompt: 'Choose Recall Spanish and ask where the station is. Reveal the answer, then try ordering a coffee.' },
      { id: 'language-chinese', prompt: 'Listen to a Mandarin phrase at slow speed. Say it back, then compare your rhythm with the phrase at normal speed.' },
      { id: 'ai-poems', prompt: 'Pick a language and browse the opening lines. Read one aloud before opening the full poem.' },
    ],
  },
  {
    id: 'puzzles', title: 'Puzzles',
    stops: [
      { id: 'mental-math-sprint', prompt: 'Start without a timer. Check a warm-up answer and try another example before your first sprint.' },
      { id: 'play-sudoku-online', prompt: 'Switch on board focus. Look for a row with one missing digit, then check your answer against its column.' },
      { id: 'ai-word-puzzle', prompt: 'Start with the across clues. Switch to unsolved clues and use the crossing letters to narrow down your next word.' },
    ],
  },
];
